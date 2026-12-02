-- Demo content so you can test the full learner journey immediately.
-- Run after 001 and 002. Safe to edit; replace with BLECA-approved content later.

insert into skills(name, category) values
 ('Python Basics','Programming'), ('HTML & CSS','Web'), ('JavaScript','Web'),
 ('SQL & Databases','Data'), ('Git & GitHub','Tools'), ('Data Analysis','Data')
on conflict (name) do nothing;

insert into courses(title, description, level, status) values
 ('Intro to Python','Start programming with Python.','beginner','published'),
 ('HTML & CSS Foundations','Build and style your first web pages.','beginner','published'),
 ('JavaScript Essentials','Make web pages interactive.','intermediate','published'),
 ('Databases with SQL','Store and query data.','beginner','published'),
 ('Git & GitHub for Teams','Collaborate on code.','beginner','published'),
 ('Data Analysis with Python','Analyse real datasets.','intermediate','published');

insert into course_skills(course_id, skill_id)
select c.id, s.id from (values
 ('Intro to Python','Python Basics'), ('HTML & CSS Foundations','HTML & CSS'),
 ('JavaScript Essentials','JavaScript'), ('Databases with SQL','SQL & Databases'),
 ('Git & GitHub for Teams','Git & GitHub'), ('Data Analysis with Python','Data Analysis'),
 ('Data Analysis with Python','Python Basics')
) v(ct, sn) join courses c on c.title = v.ct join skills s on s.name = v.sn;

insert into course_prerequisites(course_id, prerequisite_course_id)
select c.id, p.id from (values
 ('JavaScript Essentials','HTML & CSS Foundations'),
 ('Data Analysis with Python','Intro to Python')
) v(ct, pt) join courses c on c.title = v.ct join courses p on p.title = v.pt;

insert into assessments(title, type) values ('BLECA Placement Assessment','placement');

insert into assessment_questions(assessment_id, skill_id, type, prompt, options, correct_answer, points, position)
select a.id, s.id, q.type::question_type, q.prompt, q.options::jsonb, q.answer::jsonb, q.points, q.pos
from assessments a, (values
 (1,'Python Basics','mcq','What does print(len([1, 2, 3])) output?',
  '[{"id":"a","text":"1"},{"id":"b","text":"3"},{"id":"c","text":"6"},{"id":"d","text":"An error"}]','"b"',1),
 (2,'Python Basics','mcq','Which of these creates a dictionary?',
  '[{"id":"a","text":"[]"},{"id":"b","text":"()"},{"id":"c","text":"{\"a\": 1}"},{"id":"d","text":"<>"}]','"c"',1),
 (3,'Python Basics','multi','Which are built-in Python data types? (select all)',
  '[{"id":"a","text":"int"},{"id":"b","text":"str"},{"id":"c","text":"list"},{"id":"d","text":"char"}]','["a","b","c"]',1),
 (4,'HTML & CSS','mcq','Which tag creates a hyperlink?',
  '[{"id":"a","text":"<link>"},{"id":"b","text":"<a>"},{"id":"c","text":"<href>"},{"id":"d","text":"<url>"}]','"b"',1),
 (5,'HTML & CSS','mcq','Which CSS property changes text colour?',
  '[{"id":"a","text":"font-color"},{"id":"b","text":"text-style"},{"id":"c","text":"color"},{"id":"d","text":"fg"}]','"c"',1),
 (6,'JavaScript','mcq','Which keyword declares a variable that cannot be reassigned?',
  '[{"id":"a","text":"var"},{"id":"b","text":"let"},{"id":"c","text":"const"},{"id":"d","text":"static"}]','"c"',1),
 (7,'JavaScript','mcq','What does typeof "5" return?',
  '[{"id":"a","text":"number"},{"id":"b","text":"string"},{"id":"c","text":"char"},{"id":"d","text":"undefined"}]','"b"',1),
 (8,'SQL & Databases','mcq','Which SQL statement retrieves rows from a table?',
  '[{"id":"a","text":"GET"},{"id":"b","text":"SELECT"},{"id":"c","text":"FETCH"},{"id":"d","text":"OPEN"}]','"b"',1),
 (9,'Git & GitHub','mcq','Which command saves staged changes to the project history?',
  '[{"id":"a","text":"git push"},{"id":"b","text":"git commit"},{"id":"c","text":"git add"},{"id":"d","text":"git clone"}]','"b"',1),
 (10,'Data Analysis','short','In 1-2 sentences, explain what the mean of a dataset is and give one situation where the median is a better summary.',
  null,'"Mean = sum of values divided by the count. Median is better when data is skewed or has outliers, e.g. household income."',2)
) as q(pos, skill, type, prompt, options, answer, points)
join skills s on s.name = q.skill
where a.title = 'BLECA Placement Assessment';
