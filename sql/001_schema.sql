-- BLECA AI MVP schema for standalone PostgreSQL.
-- Auth is external (Supabase Auth); the API owns authorization for app data.

create extension if not exists "pgcrypto";

-- ENUMS -------------------------------------------------------------------
create type user_role        as enum ('admin','learner','mentor','instructor');
create type course_status    as enum ('draft','published','archived');
create type enroll_status    as enum ('active','completed','dropped');
create type assess_type      as enum ('placement','quiz','assignment');
create type question_type    as enum ('mcq','multi','short','code');
create type roadmap_status   as enum ('draft','active','superseded','completed');
create type item_status      as enum ('pending','in_progress','done','skipped');
create type match_status     as enum ('proposed','approved','active','ended','rejected');
create type proposer         as enum ('ai','admin');
create type project_status   as enum ('planned','in_progress','submitted','reviewed');
create type opp_type         as enum ('job','internship','scholarship','fellowship');
create type app_status       as enum ('saved','drafting','ready','submitted','closed');
create type cert_status      as enum ('pending','approved','issued','revoked');
create type run_status       as enum ('success','error','blocked');

-- HELPERS -----------------------------------------------------------------
create or replace function set_updated_at() returns trigger as $$
begin new.updated_at = now(); return new; end; $$ language plpgsql;

-- USERS & ROLES -----------------------------------------------------------
create table profiles (
  id                 uuid primary key,
  full_name          text not null,
  phone              text,
  country            text,
  preferred_language text not null default 'en' check (preferred_language in ('en','sw')),
  avatar_url         text,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);

create table user_roles (
  user_id uuid references profiles(id) on delete cascade,
  role    user_role not null,
  primary key (user_id, role)
);

create table learner_profiles (
  user_id         uuid primary key references profiles(id) on delete cascade,
  date_of_birth   date,
  education_level text,
  interests       text[] not null default '{}',
  goals           text,
  current_level   text check (current_level in ('beginner','intermediate','advanced')),
  consent_at      timestamptz,            -- data-protection consent
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create table mentor_profiles (
  user_id    uuid primary key references profiles(id) on delete cascade,
  bio        text,
  expertise  text[] not null default '{}',
  capacity   int not null default 5 check (capacity >= 0),  -- max active mentees
  is_active  boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table mentor_availability (
  id         uuid primary key default gen_random_uuid(),
  mentor_id  uuid not null references mentor_profiles(user_id) on delete cascade,
  weekday    smallint not null check (weekday between 0 and 6),
  start_time time not null,
  end_time   time not null check (end_time > start_time)
);

-- SKILLS FRAMEWORK --------------------------------------------------------
create table skills (
  id          uuid primary key default gen_random_uuid(),
  name        text not null unique,
  category    text,
  description text
);

create table skill_prerequisites (
  skill_id        uuid references skills(id) on delete cascade,
  prerequisite_id uuid references skills(id) on delete cascade,
  primary key (skill_id, prerequisite_id),
  check (skill_id <> prerequisite_id)
);

-- COURSES -----------------------------------------------------------------
create table courses (
  id          uuid primary key default gen_random_uuid(),
  title       text not null,
  description text,
  level       text check (level in ('beginner','intermediate','advanced')),
  language    text not null default 'en' check (language in ('en','sw')),
  status      course_status not null default 'draft',
  created_by  uuid references profiles(id),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table course_skills (
  course_id uuid references courses(id) on delete cascade,
  skill_id  uuid references skills(id) on delete cascade,
  primary key (course_id, skill_id)
);

create table course_prerequisites (
  course_id              uuid references courses(id) on delete cascade,
  prerequisite_course_id uuid references courses(id) on delete cascade,
  primary key (course_id, prerequisite_course_id),
  check (course_id <> prerequisite_course_id)
);

create table course_instructors (
  course_id     uuid references courses(id) on delete cascade,
  instructor_id uuid references profiles(id) on delete cascade,
  primary key (course_id, instructor_id)
);

create table modules (
  id        uuid primary key default gen_random_uuid(),
  course_id uuid not null references courses(id) on delete cascade,
  title     text not null,
  position  int not null,
  unique (course_id, position)
);

create table lessons (
  id        uuid primary key default gen_random_uuid(),
  module_id uuid not null references modules(id) on delete cascade,
  title     text not null,
  content   text,
  position  int not null,
  unique (module_id, position)
);

-- Learning materials = the Tutor's approved knowledge source
create table learning_materials (
  id          uuid primary key default gen_random_uuid(),
  course_id   uuid not null references courses(id) on delete cascade,
  lesson_id   uuid references lessons(id) on delete set null,
  title       text not null,
  storage_path text not null,             -- Supabase Storage path
  mime_type   text,
  is_approved boolean not null default false,   -- only approved feed the AI Tutor
  approved_by uuid references profiles(id),
  uploaded_by uuid references profiles(id),
  created_at  timestamptz not null default now()
);

create table material_chunks (
  id          uuid primary key default gen_random_uuid(),
  material_id uuid not null references learning_materials(id) on delete cascade,
  chunk_index int not null,
  content     text not null,
  embedding   double precision[],         -- 768-value Gemini embedding; exact cosine search
  unique (material_id, chunk_index)
);

-- ENROLMENT & PROGRESS ----------------------------------------------------
create table enrollments (
  id           uuid primary key default gen_random_uuid(),
  learner_id   uuid not null references profiles(id) on delete cascade,
  course_id    uuid not null references courses(id) on delete cascade,
  status       enroll_status not null default 'active',
  enrolled_at  timestamptz not null default now(),
  completed_at timestamptz,
  unique (learner_id, course_id)
);

create table lesson_progress (
  learner_id   uuid references profiles(id) on delete cascade,
  lesson_id    uuid references lessons(id) on delete cascade,
  completed_at timestamptz not null default now(),
  primary key (learner_id, lesson_id)
);

-- ASSESSMENTS -------------------------------------------------------------
create table assessments (
  id            uuid primary key default gen_random_uuid(),
  course_id     uuid references courses(id) on delete cascade,  -- null = placement
  title         text not null,
  type          assess_type not null,
  pass_mark     numeric(5,2),
  created_by    uuid references profiles(id),
  created_at    timestamptz not null default now()
);

create table assessment_questions (
  id            uuid primary key default gen_random_uuid(),
  assessment_id uuid not null references assessments(id) on delete cascade,
  skill_id      uuid references skills(id),
  type          question_type not null,
  prompt        text not null,
  options       jsonb,
  correct_answer jsonb,                   -- never expose to client
  points        numeric(5,2) not null default 1,
  position      int not null
);

create table assessment_attempts (
  id            uuid primary key default gen_random_uuid(),
  assessment_id uuid not null references assessments(id) on delete cascade,
  learner_id    uuid not null references profiles(id) on delete cascade,
  answers       jsonb not null default '{}',
  score         numeric(5,2),
  started_at    timestamptz not null default now(),
  submitted_at  timestamptz
);

-- Demonstrated competencies (written by backend, never by the AI directly)
create table learner_skills (
  learner_id uuid references profiles(id) on delete cascade,
  skill_id   uuid references skills(id) on delete cascade,
  level      smallint not null check (level between 0 and 5),
  source     text not null,               -- 'assessment' | 'project' | 'mentor'
  updated_at timestamptz not null default now(),
  primary key (learner_id, skill_id)
);

-- ROADMAPS ----------------------------------------------------------------
create table roadmaps (
  id           uuid primary key default gen_random_uuid(),
  learner_id   uuid not null references profiles(id) on delete cascade,
  version      int not null default 1,
  status       roadmap_status not null default 'draft',
  rationale    text,
  agent_run_id uuid,                      -- FK added below
  created_at   timestamptz not null default now()
);

create table roadmap_items (
  id         uuid primary key default gen_random_uuid(),
  roadmap_id uuid not null references roadmaps(id) on delete cascade,
  course_id  uuid not null references courses(id),   -- approved courses only
  skill_id   uuid references skills(id),
  position   int not null,
  status     item_status not null default 'pending',
  unique (roadmap_id, position)
);

-- PROJECTS ----------------------------------------------------------------
create table projects (
  id          uuid primary key default gen_random_uuid(),
  learner_id  uuid not null references profiles(id) on delete cascade,
  course_id   uuid references courses(id),
  title       text not null,
  description text,
  repo_url    text,
  status      project_status not null default 'planned',
  feedback    text,
  reviewed_by uuid references profiles(id),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- MENTORSHIP --------------------------------------------------------------
create table approval_settings (           -- admin-configured approval rules
  key        text primary key,            -- e.g. 'mentor_assignment', 'certificate_issue'
  auto_approve boolean not null default false,
  updated_by uuid references profiles(id),
  updated_at timestamptz not null default now()
);

create table mentor_assignments (
  id              uuid primary key default gen_random_uuid(),
  learner_id      uuid not null references profiles(id) on delete cascade,
  mentor_id       uuid not null references mentor_profiles(user_id),
  status          match_status not null default 'proposed',
  proposed_by     proposer not null default 'ai',
  match_score     numeric(5,2),
  match_rationale text,
  approved_by     uuid references profiles(id),
  started_at      timestamptz,
  ended_at        timestamptz,
  created_at      timestamptz not null default now()
);
create unique index one_active_mentor_per_learner
  on mentor_assignments(learner_id) where status in ('approved','active');

create table mentor_sessions (
  id            uuid primary key default gen_random_uuid(),
  assignment_id uuid not null references mentor_assignments(id) on delete cascade,
  scheduled_at  timestamptz not null,
  notes         text,
  created_at    timestamptz not null default now()
);

-- OPPORTUNITIES -----------------------------------------------------------
create table opportunities (
  id          uuid primary key default gen_random_uuid(),
  type        opp_type not null,
  title       text not null,
  organisation text,
  url         text not null,
  location    text,
  deadline    date,
  eligibility jsonb not null default '{}',
  required_skill_ids uuid[] not null default '{}',
  is_verified boolean not null default false,   -- verified link only
  verified_by uuid references profiles(id),
  created_at  timestamptz not null default now()
);

create table opportunity_matches (
  learner_id     uuid references profiles(id) on delete cascade,
  opportunity_id uuid references opportunities(id) on delete cascade,
  score          numeric(5,2),
  rationale      text,
  created_at     timestamptz not null default now(),
  primary key (learner_id, opportunity_id)
);

create table applications (
  id             uuid primary key default gen_random_uuid(),
  learner_id     uuid not null references profiles(id) on delete cascade,
  opportunity_id uuid not null references opportunities(id),
  status         app_status not null default 'saved',
  cv_path        text,
  cover_letter   text,
  learner_approved_at timestamptz,        -- learner must approve any assistance output
  created_at     timestamptz not null default now(),
  unique (learner_id, opportunity_id)
);

-- CERTIFICATES ------------------------------------------------------------
create table certificate_rules (
  course_id        uuid primary key references courses(id) on delete cascade,
  min_score        numeric(5,2) not null default 70,
  requires_project boolean not null default true,
  requires_all_lessons boolean not null default true
);

create table certificates (
  id         uuid primary key default gen_random_uuid(),
  learner_id uuid not null references profiles(id),
  course_id  uuid not null references courses(id),
  code       text not null unique,        -- public ID, encoded in QR
  status     cert_status not null default 'pending',
  approved_by uuid references profiles(id),
  issued_at  timestamptz,
  pdf_path   text,
  unique (learner_id, course_id)
);

-- AI LAYER: LOGGING & TUTOR -----------------------------------------------
create table ai_agent_runs (
  id          uuid primary key default gen_random_uuid(),
  agent       text not null,              -- 'profiling','roadmap','tutor','mentor_match','opportunity'
  user_id     uuid references profiles(id),
  input       jsonb,
  output      jsonb,
  status      run_status not null,
  error       text,
  model       text,
  tokens_in   int,
  tokens_out  int,
  latency_ms  int,
  created_at  timestamptz not null default now()
);
alter table roadmaps add foreign key (agent_run_id) references ai_agent_runs(id);

create table tutor_conversations (
  id         uuid primary key default gen_random_uuid(),
  learner_id uuid not null references profiles(id) on delete cascade,
  course_id  uuid references courses(id),
  created_at timestamptz not null default now()
);

create table tutor_messages (
  id              uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references tutor_conversations(id) on delete cascade,
  role            text not null check (role in ('user','assistant')),
  content         text not null,
  source_chunk_ids uuid[] not null default '{}',   -- citations to approved materials
  created_at      timestamptz not null default now()
);

create table audit_log (
  id         bigserial primary key,
  actor_id   uuid references profiles(id),
  action     text not null,
  entity     text not null,
  entity_id  uuid,
  details    jsonb,
  created_at timestamptz not null default now()
);

-- INDEXES -----------------------------------------------------------------
create index on enrollments(learner_id);
create index on assessment_attempts(learner_id);
create index on mentor_assignments(mentor_id, status);
create index on ai_agent_runs(user_id, created_at desc);
create index on tutor_messages(conversation_id, created_at);

-- updated_at triggers
do $$ declare t text; begin
  foreach t in array array['profiles','learner_profiles','mentor_profiles','courses','projects'] loop
    execute format('create trigger trg_%1$s_updated before update on %1$s
                    for each row execute function set_updated_at()', t);
  end loop; end $$;

-- Keep this database private to the backend. FastAPI verifies JWTs and
-- enforces roles and per-record access before querying these application tables.
