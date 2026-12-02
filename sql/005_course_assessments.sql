-- Apply after sql/004_pilot_security.sql in the standalone PostgreSQL database.
-- Each course has at most one quiz used to determine course completion.
-- Resolve any existing duplicate course quizzes before applying this index.
create unique index if not exists one_course_quiz
  on assessments(course_id)
  where type = 'quiz' and course_id is not null;

-- Replace a draft course quiz and its questions as one transaction.
-- Authorization is checked by the FastAPI course-editor service before this RPC.
create or replace function save_course_quiz(
  p_course_id uuid,
  p_created_by uuid,
  p_title text,
  p_pass_mark numeric,
  p_questions jsonb
) returns uuid
language plpgsql
set search_path = public
as $$
declare
  v_assessment_id uuid;
begin
  select id into v_assessment_id
  from assessments
  where course_id = p_course_id and type = 'quiz'
  for update;

  if v_assessment_id is null then
    insert into assessments(course_id, title, type, pass_mark, created_by)
    values (p_course_id, p_title, 'quiz', p_pass_mark, p_created_by)
    returning id into v_assessment_id;
  else
    update assessments set title = p_title, pass_mark = p_pass_mark
    where id = v_assessment_id;
  end if;

  delete from assessment_questions where assessment_id = v_assessment_id;
  insert into assessment_questions(assessment_id, type, prompt, options, correct_answer, points, position)
  select v_assessment_id,
         (item.question->>'type')::question_type,
         item.question->>'prompt',
         item.question->'options',
         item.question->'correct_answer',
         (item.question->>'points')::numeric,
         item.ordinality::integer
  from jsonb_array_elements(p_questions) with ordinality as item(question, ordinality);

  return v_assessment_id;
end
$$;\n