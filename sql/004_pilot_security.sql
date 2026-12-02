-- Apply after 001_schema.sql, 002_ai_support.sql, and 003_demo_seed.sql.
-- The standalone database is private to FastAPI. JWT and record-level
-- authorization checks run in the backend before this database is queried.

-- Replace the course search with an approved-material allow-list search.
drop function if exists match_material_chunks(double precision[], integer, uuid);

create or replace function match_material_chunks(
  query_embedding double precision[],
  match_count integer default 5,
  p_course_ids uuid[] default '{}'::uuid[]
) returns table (id uuid, material_id uuid, content text, similarity float)
language sql stable as $$
  select c.id, c.material_id, c.content,
         cosine_similarity(c.embedding, query_embedding) as similarity
  from material_chunks c
  join learning_materials m on m.id = c.material_id
  where m.is_approved
    and c.embedding is not null
    and m.course_id = any(coalesce(p_course_ids, '{}'::uuid[]))
  order by cosine_similarity(c.embedding, query_embedding) desc
  limit greatest(0, least(coalesce(match_count, 5), 20));
$$;
