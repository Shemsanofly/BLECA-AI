from contextlib import contextmanager
import copy
from functools import lru_cache
from dataclasses import dataclass
import json
import re
from typing import Any, Iterator
from uuid import UUID

from sqlalchemy import MetaData, Table as SQLTable, create_engine, delete, false, inspect, select, text, update
from sqlalchemy.engine import Connection, Engine
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.dialects.sqlite import insert as sqlite_insert

from app.core.config import get_settings


class Database:
    """Small parameterized SQL interface for the application database."""

    def __init__(self, engine: Engine):
        self.engine = engine
        self.metadata = MetaData()
        self._storage_client = None
        self._foreign_keys: dict[str, list[dict[str, Any]]] = {}

    def foreign_keys(self, name: str) -> list[dict[str, Any]]:
        """Foreign keys of a table, read from the catalogue once per process (the schema only
        changes through migrations, which run before the app starts)."""
        if name not in self._foreign_keys:
            self._foreign_keys[name] = inspect(self.engine).get_foreign_keys(name)
        return self._foreign_keys[name]

    def _table(self, name: str) -> SQLTable:
        if not re.fullmatch(r"[a-z_][a-z0-9_]*", name):
            raise ValueError("Invalid table name")
        if name not in self.metadata.tables:
            self.metadata.reflect(bind=self.engine, only=[name])
        try:
            return self.metadata.tables[name]
        except KeyError as exc:
            raise ValueError(f"Unknown database table: {name}") from exc

    def table(self, name: str) -> "TableQuery":
        return TableQuery(self, self._table(name))

    def rpc(self, name: str, params: dict[str, Any]):
        return RPCQuery(self, name, params)

    def _execute_rpc(self, name: str, params: dict[str, Any]):
        if name == "save_course_quiz":
            statement = text("select save_course_quiz(:p_course_id, :p_created_by, :p_title, "
                             ":p_pass_mark, cast(:p_questions as jsonb)) as id")
            values = {**params, "p_questions": json.dumps(params["p_questions"])}
        elif name == "match_material_chunks":
            statement = text("select * from match_material_chunks(:query_embedding, :match_count, "
                             ":p_course_ids)")
            values = {**params, "p_course_ids": params.get("p_course_ids") or None}
        else:
            raise ValueError(f"Unsupported database function: {name}")
        with self.engine.begin() as connection:
            rows = [_normalize(dict(row)) for row in connection.execute(statement, values).mappings().all()]
        return QueryResult(rows, len(rows))

    @property
    def storage(self):
        """Lazily construct Supabase Storage; application data stays in PostgreSQL."""
        if self._storage_client is None:
            settings = get_settings()
            if not settings.supabase_url or not settings.supabase_service_role_key:
                raise RuntimeError("Supabase Storage credentials are required for file operations")
            from supabase import create_client
            self._storage_client = create_client(settings.supabase_url,
                                                 settings.supabase_service_role_key)
        return self._storage_client.storage

    def execute(self, statement: str, params: dict[str, Any] | None = None) -> int:
        with self.engine.begin() as connection:
            result = connection.execute(text(statement), params or {})
            return result.rowcount

    def fetch_all(self, statement: str, params: dict[str, Any] | None = None) -> list[dict[str, Any]]:
        with self.engine.connect() as connection:
            result = connection.execute(text(statement), params or {})
            return [_normalize(dict(row)) for row in result.mappings().all()]

    def fetch_one(self, statement: str, params: dict[str, Any] | None = None) -> dict[str, Any] | None:
        with self.engine.connect() as connection:
            row = connection.execute(text(statement), params or {}).mappings().first()
            return _normalize(dict(row)) if row is not None else None

    def insert_returning(self, statement: str, params: dict[str, Any] | None = None) -> dict[str, Any] | None:
        with self.engine.begin() as connection:
            row = connection.execute(text(statement), params or {}).mappings().first()
            return _normalize(dict(row)) if row is not None else None

    @contextmanager
    def transaction(self) -> Iterator[Connection]:
        """Group several statements so they all commit, or all roll back, together."""
        with self.engine.begin() as connection:
            yield connection

    @contextmanager
    def _connection(self, connection: Connection | None) -> Iterator[Connection]:
        """Reuse a caller's connection, or open a short-lived read connection."""
        if connection is not None:
            yield connection
        else:
            with self.engine.connect() as fresh:
                yield fresh

    @contextmanager
    def _transaction(self, connection: Connection | None) -> Iterator[Connection]:
        """Reuse a caller's transaction, or run the statement in its own transaction."""
        if connection is not None:
            yield connection
        else:
            with self.engine.begin() as fresh:
                yield fresh


@dataclass
class QueryResult:
    data: list[dict[str, Any]]
    count: int | None = None


def _normalize(value):
    """Return UUIDs in the JSON-compatible form previously produced by PostgREST."""
    if isinstance(value, UUID):
        return str(value)
    if isinstance(value, dict):
        return {key: _normalize(item) for key, item in value.items()}
    if isinstance(value, (list, tuple)):
        return [_normalize(item) for item in value]
    return value


class RPCQuery:
    def __init__(self, database: Database, name: str, params: dict[str, Any]):
        self.database, self.name, self.params = database, name, params

    def execute(self) -> QueryResult:
        return self.database._execute_rpc(self.name, self.params)


def _split_projection(value: str) -> tuple[list[str], list[tuple[str, str]]]:
    fields: list[str] = []
    relations: list[tuple[str, str]] = []
    depth = 0
    start = 0
    parts = []
    for index, char in enumerate(value):
        if char == "(":
            depth += 1
        elif char == ")":
            depth -= 1
        elif char == "," and depth == 0:
            parts.append(value[start:index].strip())
            start = index + 1
    parts.append(value[start:].strip())
    for part in filter(None, parts):
        match = re.fullmatch(r"([a-z_][a-z0-9_]*)\((.*)\)", part)
        if match:
            relations.append((match.group(1), match.group(2)))
        else:
            fields.append(part)
    return fields, relations


class TableQuery:
    """Implements the small table-query subset used by existing services over SQLAlchemy."""

    def __init__(self, database: Database, table: SQLTable):
        self.database, self.table_def = database, table
        self.projection = "*"
        self.filters = []
        self.orderings = []
        self.row_limit = None
        self.count_exact = False
        self.operation = "select"
        self.values = None
        self.conflict = None

    def select(self, columns: str = "*", count: str | None = None):
        self.projection = columns
        self.count_exact = count == "exact"
        return self

    def _column(self, name: str):
        if name not in self.table_def.c:
            raise ValueError(f"Unknown column {self.table_def.name}.{name}")
        return self.table_def.c[name]

    @property
    def not_(self):
        return _NotFilter(self)

    def eq(self, name: str, value: Any):
        self.filters.append(self._column(name).is_(None) if value is None else self._column(name) == value)
        return self

    def neq(self, name: str, value: Any):
        self.filters.append(self._column(name).is_not(None) if value is None else self._column(name) != value)
        return self

    def gte(self, name: str, value: Any):
        self.filters.append(self._column(name) >= value)
        return self

    def is_(self, name: str, value: str, negate: bool = False):
        expression = (self._column(name).is_(None) if value == "null"
                      else self._column(name).is_(value == "true"))
        self.filters.append(~expression if negate else expression)
        return self

    def in_(self, name: str, values: list[Any]):
        self.filters.append(self._column(name).in_(values) if values else false())
        return self

    def order(self, name: str, desc: bool = False):
        column = self._column(name)
        self.orderings.append(column.desc() if desc else column.asc())
        return self

    def limit(self, amount: int):
        self.row_limit = amount
        return self

    def insert(self, values: dict[str, Any] | list[dict[str, Any]]):
        # SQLAlchemy builds a multi-row INSERT from the first row's keys and silently
        # ignores extra keys in later rows, so refuse rows with different columns.
        if isinstance(values, list) and len({frozenset(row) for row in values}) > 1:
            raise ValueError("All rows in a multi-row insert must have the same columns")
        self.operation, self.values = "insert", values
        return self

    def upsert(self, values: dict[str, Any] | list[dict[str, Any]], on_conflict: str | None = None):
        self.operation, self.values, self.conflict = "upsert", values, on_conflict
        return self

    def update(self, values: dict[str, Any]):
        self.operation, self.values = "update", values
        return self

    def delete(self):
        self.operation = "delete"
        return self

    def _load_rows(self, table: SQLTable, projection: str, filters=None,
                   orderings=None, row_limit=None,
                   connection: Connection | None = None, key: str | None = None) -> list[dict[str, Any]]:
        """Rows of `table` with nested relations. Each relation is loaded with one query for
        all parent rows (not one per row). `key` is a column the caller needs to group the
        rows by; it is returned even when the projection leaves it out."""
        fields, relations = _split_projection(projection)
        select_all = not fields or "*" in fields
        columns = list(table.c) if select_all else [table.c[name] for name in fields if name in table.c]
        hidden_columns = set()
        relation_specs = []
        for relation, sub_projection in relations:
            related = self.database._table(relation)
            forward = next((fk for fk in self.database.foreign_keys(table.name)
                            if fk["referred_table"] == relation), None)
            reverse = None
            if forward:
                join_column = forward["constrained_columns"][0]
            else:
                reverse = next((fk for fk in self.database.foreign_keys(relation)
                                if fk["referred_table"] == table.name), None)
                if not reverse:
                    raise ValueError(f"No foreign key relates {table.name} to {relation}")
                join_column = reverse["referred_columns"][0]
            if not select_all and join_column not in fields:
                columns.append(table.c[join_column])
                hidden_columns.add(join_column)
            relation_specs.append((relation, sub_projection, related, forward, reverse))
        if key is not None and not select_all and key not in fields and key not in hidden_columns:
            columns.append(table.c[key])
        hidden_columns.discard(key)  # the caller strips it after grouping
        statement = select(*columns).select_from(table)
        if filters:
            from sqlalchemy import and_
            statement = statement.where(and_(*filters))
        if orderings:
            statement = statement.order_by(*orderings)
        if row_limit is not None:
            statement = statement.limit(row_limit)
        with self.database._connection(connection) as active:
            rows = [_normalize(dict(row)) for row in active.execute(statement).mappings().all()]
        if relation_specs and rows:
            for relation, sub_projection, related, forward, reverse in relation_specs:
                if forward:
                    local_column, remote_column = forward["constrained_columns"][0], forward["referred_columns"][0]
                else:
                    local_column, remote_column = reverse["referred_columns"][0], reverse["constrained_columns"][0]
                values = list(dict.fromkeys(row.get(local_column) for row in rows if row.get(local_column) is not None))
                children = (self._load_rows(related, sub_projection, [related.c[remote_column].in_(values)],
                                            connection=connection, key=remote_column) if values else [])
                sub_fields, _ = _split_projection(sub_projection)
                strip = bool(sub_fields) and "*" not in sub_fields and remote_column not in sub_fields
                grouped: dict[Any, list[dict[str, Any]]] = {}
                for child in children:
                    group = child[remote_column] if not strip else child.pop(remote_column)
                    grouped.setdefault(group, []).append(child)
                used: set[Any] = set()
                for row in rows:
                    group = row.get(local_column)
                    matches = grouped.get(group, [])
                    if group in used:  # several rows point at the same record: give each its own copy
                        matches = copy.deepcopy(matches)
                    used.add(group)
                    row[relation] = (matches[0] if matches else None) if forward else list(matches)
        for row in rows:
            for column in hidden_columns:
                row.pop(column, None)
        return rows

    def execute(self, connection: Connection | None = None) -> QueryResult:
        """Run the query. Pass ``connection`` (from ``Database.transaction()``) to
        make it part of a larger transaction; otherwise it runs on its own."""
        if self.operation == "select":
            rows = self._load_rows(self.table_def, self.projection, self.filters,
                                   self.orderings, self.row_limit, connection)
            return QueryResult(rows, len(rows) if self.count_exact else None)
        if self.operation == "insert":
            statement = self.table_def.insert().values(self.values).returning(*self.table_def.c)
        elif self.operation == "upsert":
            values = self.values
            insert_fn = pg_insert if self.database.engine.dialect.name == "postgresql" else sqlite_insert
            statement = insert_fn(self.table_def).values(values)
            keys = ([key.strip() for key in self.conflict.split(",") if key.strip()]
                    if self.conflict else [column.name for column in self.table_def.primary_key.columns])
            if not keys:
                raise ValueError("Upsert requires on_conflict columns")
            for key in keys:
                self._column(key)
            updates = {column.name: getattr(statement.excluded, column.name)
                       for column in self.table_def.c if column.name not in keys
                       and (not isinstance(values, dict) or column.name in values)}
            if updates:
                statement = statement.on_conflict_do_update(index_elements=keys, set_=updates)
            else:
                statement = statement.on_conflict_do_nothing(index_elements=keys)
            statement = statement.returning(*self.table_def.c)
        elif self.operation == "update":
            statement = update(self.table_def).where(*self.filters).values(**self.values).returning(*self.table_def.c)
        else:
            statement = delete(self.table_def).where(*self.filters).returning(*self.table_def.c)
        with self.database._transaction(connection) as active:
            rows = [_normalize(dict(row)) for row in active.execute(statement).mappings().all()]
        return QueryResult(rows, len(rows) if self.count_exact else None)


class _NotFilter:
    def __init__(self, query: TableQuery):
        self.query = query

    def is_(self, name: str, value: str):
        return self.query.is_(name, value, negate=True)


@lru_cache

def get_db() -> Database:
    settings = get_settings()
    if not settings.database_url:
        raise RuntimeError("DATABASE_URL is required to access application data")
    engine = create_engine(settings.database_url, pool_pre_ping=True)
    return Database(engine)


def reset_db() -> None:
    """Dispose the cached engine; useful during process shutdown and tests."""
    if get_db.cache_info().currsize:
        get_db().engine.dispose()
    get_db.cache_clear()
