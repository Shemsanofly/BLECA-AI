-- Faster exact cosine similarity for the tutor's course-material search. Run after 013.
-- Safe to re-run. Same inputs, same results as the 002 version: only positions present in
-- both arrays count, and a zero-length vector scores 0. Walking both arrays in one
-- unnest(a, b) instead of joining two numbered unnests roughly halves the time per chunk
-- (measured on 1,000 and 5,000 random 768-dimension chunks; see docs/competition/
-- BLECA_AI_PERFORMANCE_REPORT.md). Search time still grows with the number of chunks;
-- an approximate index (pgvector HNSW) is the step after this.
create or replace function cosine_similarity(a double precision[], b double precision[])
returns double precision
language sql immutable strict parallel safe as $$
  select coalesce(
    sum(x * y) / nullif(sqrt(sum(x * x) * sum(y * y)), 0),
    0
  )::double precision
  from unnest(a, b) as t(x, y)
  where x is not null and y is not null;
$$;
