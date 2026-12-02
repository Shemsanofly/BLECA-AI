-- Run after 001_schema.sql in the standalone PostgreSQL database.

alter table roadmap_items add column if not exists reason text;

-- Exact cosine similarity keeps local setup independent of a pgvector install.
create or replace function cosine_similarity(a double precision[], b double precision[])
returns double precision
language sql immutable strict as $$
  select coalesce(
    sum(x.value * y.value) /
      nullif(sqrt(sum(x.value * x.value) * sum(y.value * y.value)), 0),
    0
  )::double precision
  from unnest(a) with ordinality as x(value, position)
  join unnest(b) with ordinality as y(value, position) using (position);
$$;

-- Vector search restricted to APPROVED materials only.
create or replace function match_material_chunks(
  query_embedding double precision[],
  match_count int default 5,
  p_course_id uuid default null
) returns table (id uuid, material_id uuid, content text, similarity float)
language sql stable as $$
  select c.id, c.material_id, c.content,
         cosine_similarity(c.embedding, query_embedding) as similarity
  from material_chunks c
  join learning_materials m on m.id = c.material_id
  where m.is_approved
    and (p_course_id is null or m.course_id = p_course_id)
    and c.embedding is not null
  order by cosine_similarity(c.embedding, query_embedding) desc
  limit greatest(0, least(coalesce(match_count, 5), 20));
$$;
