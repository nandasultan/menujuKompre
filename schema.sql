-- ============================================================================
-- MENUJU KOMPRE — LULUS KEDOKTERAN (SRS V1.0)
-- PostgreSQL Schema + Row Level Security (RLS) untuk Supabase
-- ============================================================================

create extension if not exists "pgcrypto";

-- Helper trigger updated_at
create or replace function public.handle_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

-- ============================================================================
-- 5.1 TABEL PENGGUNA
-- ============================================================================
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  full_name text not null,
  avatar_url text,
  role text not null default 'student' check (role in ('student', 'owner', 'admin')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_profiles_updated before update on public.profiles
for each row execute function public.handle_updated_at();

-- Helper cek apakah user adalah pengelola konten (owner/admin)
create or replace function public.is_content_owner()
returns boolean as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role in ('owner', 'admin')
  );
$$ language sql security definer stable;

-- Auto-create profile saat user register via Supabase Auth
create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, email, full_name, avatar_url)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)),
    new.raw_user_meta_data->>'avatar_url'
  )
  on conflict (id) do nothing;
  return new;
end;
$$ language plpgsql security definer;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

create table public.user_exam_dates (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  exam_name text not null check (exam_name in ('UKNPDPD', 'AKTAPRO', 'KOMPRE UMY')),
  exam_date date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, exam_name)
);

create table public.user_preferences (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references public.profiles(id) on delete cascade,
  timezone text not null default 'Asia/Makassar',
  daily_target_materials integer not null default 3,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ============================================================================
-- 5.2 TABEL KONTEN (SHARED CONTENT)
-- ============================================================================
create table public.fields (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  slug text not null unique,
  icon text not null default 'book-open',
  sort_order integer not null default 0,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.topics (
  id uuid primary key default gen_random_uuid(),
  field_id uuid not null references public.fields(id) on delete cascade,
  name text not null,
  sort_order integer not null default 0,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (field_id, name)
);

create table public.materials (
  id uuid primary key default gen_random_uuid(),
  field_id uuid not null references public.fields(id) on delete cascade,
  topic_id uuid not null references public.topics(id) on delete cascade,
  title text not null,
  skdi_2012 text not null default 'Tidak Ada' check (skdi_2012 in ('4A', '3B', '3A', '2', '1', 'Tidak Ada')),
  skd_2026 text not null default 'Tidak Ada' check (skd_2026 in ('Tuntas', 'Campuran', 'Tx Awal & Rujuk', 'Tidak Ada')),
  priority text not null default 'Sedang' check (priority in ('Tinggi', 'Sedang', 'Rendah')),
  gdrive_url text,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.material_files (
  id uuid primary key default gen_random_uuid(),
  material_id uuid not null references public.materials(id) on delete cascade,
  file_name text not null,
  storage_path text not null,
  mime_type text,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.material_references (
  id uuid primary key default gen_random_uuid(),
  material_id uuid not null references public.materials(id) on delete cascade,
  title text not null,
  url text not null,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

-- ============================================================================
-- 5.3 TABEL PROGRES & CATATAN PRIBADI (PERSONAL DATA)
-- ============================================================================
create table public.user_material_progress (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  material_id uuid not null references public.materials(id) on delete cascade,
  status text not null default 'Not Started' check (status in ('Not Started', 'In Progress', 'Done', 'Deadline Review')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, material_id)
);

create table public.user_material_notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  material_id uuid not null references public.materials(id) on delete cascade,
  title text not null,
  content text not null,
  attachment_path text,
  attachment_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.user_material_references (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  material_id uuid not null references public.materials(id) on delete cascade,
  title text not null,
  url text not null,
  created_at timestamptz not null default now()
);

-- ============================================================================
-- 5.4 TABEL JADWAL & GOOGLE CALENDAR
-- ============================================================================
create table public.schedules (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  schedule_date date not null,
  title text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.schedule_materials (
  id uuid primary key default gen_random_uuid(),
  schedule_id uuid not null references public.schedules(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  material_id uuid not null references public.materials(id) on delete cascade,
  is_done boolean not null default false,
  created_at timestamptz not null default now(),
  unique (schedule_id, material_id)
);

create table public.google_calendar_connections (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references public.profiles(id) on delete cascade,
  calendar_id text not null,
  calendar_name text,
  access_token_encrypted text,
  refresh_token_encrypted text,
  sync_enabled boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.google_calendar_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  schedule_id uuid not null unique references public.schedules(id) on delete cascade,
  google_event_id text not null,
  last_synced_at timestamptz not null default now()
);

-- ============================================================================
-- 5.5 TABEL LATIHAN SOAL
-- ============================================================================
create table public.question_banks (
  id uuid primary key default gen_random_uuid(),
  field_id uuid references public.fields(id) on delete set null,
  topic_id uuid references public.topics(id) on delete set null,
  title text not null,
  description text,
  status text not null default 'Draft' check (status in ('Draft', 'Published', 'Archived')),
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.questions (
  id uuid primary key default gen_random_uuid(),
  question_bank_id uuid references public.question_banks(id) on delete set null,
  field_id uuid references public.fields(id) on delete set null,
  topic_id uuid references public.topics(id) on delete set null,
  material_id uuid references public.materials(id) on delete set null,
  stem text not null,
  correct_option_key text not null,
  keywords text,
  status text not null default 'Needs Review' check (status in ('Processing', 'Needs Review', 'Verified', 'Published', 'Rejected')),
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.question_options (
  id uuid primary key default gen_random_uuid(),
  question_id uuid not null references public.questions(id) on delete cascade,
  option_key text not null,
  option_text text not null,
  unique (question_id, option_key)
);

create table public.question_explanations (
  id uuid primary key default gen_random_uuid(),
  question_id uuid not null unique references public.questions(id) on delete cascade,
  correct_explanation text not null,
  other_options_explanation text
);

create table public.question_references (
  id uuid primary key default gen_random_uuid(),
  question_id uuid not null references public.questions(id) on delete cascade,
  title text not null,
  url text
);

create table public.practice_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  question_bank_id uuid references public.question_banks(id) on delete set null,
  total_questions integer not null default 0,
  correct_count integer not null default 0,
  score numeric(5,2) not null default 0,
  duration_seconds integer not null default 0,
  created_at timestamptz not null default now()
);

create table public.practice_answers (
  id uuid primary key default gen_random_uuid(),
  attempt_id uuid not null references public.practice_attempts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  question_id uuid not null references public.questions(id) on delete cascade,
  selected_option_key text,
  is_correct boolean not null default false,
  created_at timestamptz not null default now()
);

-- ============================================================================
-- 5.6 TABEL TRY OUT
-- ============================================================================
create table public.tryouts (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text,
  duration_minutes integer not null default 60,
  status text not null default 'Draft' check (status in ('Draft', 'Published', 'Archived')),
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.tryout_questions (
  id uuid primary key default gen_random_uuid(),
  tryout_id uuid not null references public.tryouts(id) on delete cascade,
  question_id uuid not null references public.questions(id) on delete cascade,
  sort_order integer not null default 0,
  unique (tryout_id, question_id)
);

create table public.tryout_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  tryout_id uuid not null references public.tryouts(id) on delete cascade,
  started_at timestamptz not null default now(),
  deadline_at timestamptz not null,
  finished_at timestamptz,
  duration_seconds integer not null,
  status text not null default 'in_progress' check (status in ('in_progress', 'completed', 'expired')),
  correct_count integer not null default 0,
  wrong_count integer not null default 0,
  unanswered_count integer not null default 0,
  score numeric(5,2) not null default 0,
  created_at timestamptz not null default now()
);

create table public.tryout_answers (
  id uuid primary key default gen_random_uuid(),
  attempt_id uuid not null references public.tryout_attempts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  question_id uuid not null references public.questions(id) on delete cascade,
  selected_option_key text,
  is_doubt boolean not null default false,
  is_correct boolean,
  updated_at timestamptz not null default now(),
  unique (attempt_id, question_id)
);

-- ============================================================================
-- 5.7 TABEL PEMROSESAN AI
-- ============================================================================
create table public.content_imports (
  id uuid primary key default gen_random_uuid(),
  uploaded_by uuid not null references public.profiles(id) on delete cascade,
  import_type text not null check (import_type in ('practice', 'tryout')),
  question_pdf_path text not null,
  answer_key_pdf_path text,
  explanation_pdf_path text,
  created_at timestamptz not null default now()
);

create table public.ai_processing_jobs (
  id uuid primary key default gen_random_uuid(),
  import_id uuid not null references public.content_imports(id) on delete cascade,
  status text not null default 'Processing' check (status in ('Processing', 'Needs Review', 'Verified', 'Published', 'Rejected', 'Failed')),
  error_message text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.ai_extracted_questions (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.ai_processing_jobs(id) on delete cascade,
  question_number integer,
  stem text not null,
  options_json jsonb not null default '[]'::jsonb,
  source_answer_key text,
  draft_explanation text,
  confidence_note text,
  status text not null default 'Needs Review' check (status in ('Processing', 'Needs Review', 'Verified', 'Published', 'Rejected')),
  created_at timestamptz not null default now()
);

create table public.content_review_logs (
  id uuid primary key default gen_random_uuid(),
  reviewer_id uuid not null references public.profiles(id) on delete cascade,
  extracted_question_id uuid references public.ai_extracted_questions(id) on delete cascade,
  action text not null,
  notes text,
  created_at timestamptz not null default now()
);

-- Indexes untuk performa pencarian & relasi
create index idx_materials_field on public.materials(field_id);
create index idx_materials_topic on public.materials(topic_id);
create index idx_topics_field on public.topics(field_id);
create index idx_progress_user on public.user_material_progress(user_id);
create index idx_notes_user_mat on public.user_material_notes(user_id, material_id);
create index idx_schedules_user_date on public.schedules(user_id, schedule_date);
create index idx_questions_field on public.questions(field_id);
create index idx_tryout_attempts_user on public.tryout_attempts(user_id, tryout_id);

-- ============================================================================
-- ROW LEVEL SECURITY (RLS)
-- ============================================================================
alter table public.profiles enable row level security;
alter table public.user_exam_dates enable row level security;
alter table public.user_preferences enable row level security;
alter table public.fields enable row level security;
alter table public.topics enable row level security;
alter table public.materials enable row level security;
alter table public.material_files enable row level security;
alter table public.material_references enable row level security;
alter table public.user_material_progress enable row level security;
alter table public.user_material_notes enable row level security;
alter table public.user_material_references enable row level security;
alter table public.schedules enable row level security;
alter table public.schedule_materials enable row level security;
alter table public.google_calendar_connections enable row level security;
alter table public.google_calendar_events enable row level security;
alter table public.question_banks enable row level security;
alter table public.questions enable row level security;
alter table public.question_options enable row level security;
alter table public.question_explanations enable row level security;
alter table public.question_references enable row level security;
alter table public.practice_attempts enable row level security;
alter table public.practice_answers enable row level security;
alter table public.tryouts enable row level security;
alter table public.tryout_questions enable row level security;
alter table public.tryout_attempts enable row level security;
alter table public.tryout_answers enable row level security;
alter table public.content_imports enable row level security;
alter table public.ai_processing_jobs enable row level security;
alter table public.ai_extracted_questions enable row level security;
alter table public.content_review_logs enable row level security;

-- Personal user policies (hanya pemilik akun)
create policy "profiles_self_select" on public.profiles for select using (auth.uid() = id);
create policy "profiles_self_update" on public.profiles for update using (auth.uid() = id);

create policy "exam_dates_self_all" on public.user_exam_dates for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "prefs_self_all" on public.user_preferences for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "progress_self_all" on public.user_material_progress for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "notes_self_all" on public.user_material_notes for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "user_refs_self_all" on public.user_material_references for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "schedules_self_all" on public.schedules for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "sched_mats_self_all" on public.schedule_materials for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "gcal_conn_self_all" on public.google_calendar_connections for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "gcal_evt_self_all" on public.google_calendar_events for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "practice_attempts_self_all" on public.practice_attempts for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "practice_answers_self_all" on public.practice_answers for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "tryout_attempts_self_select" on public.tryout_attempts for select using (auth.uid() = user_id);
create policy "tryout_attempts_self_insert" on public.tryout_attempts for insert with check (auth.uid() = user_id);
create policy "tryout_attempts_self_update" on public.tryout_attempts for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "tryout_answers_self_all" on public.tryout_answers for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Shared content policies: semua user login bisa BACA, hanya owner/admin bisa UBAH
create policy "fields_read" on public.fields for select using (auth.role() = 'authenticated');
create policy "fields_write_owner" on public.fields for all using (public.is_content_owner()) with check (public.is_content_owner());

create policy "topics_read" on public.topics for select using (auth.role() = 'authenticated');
create policy "topics_write_owner" on public.topics for all using (public.is_content_owner()) with check (public.is_content_owner());

create policy "materials_read" on public.materials for select using (auth.role() = 'authenticated');
create policy "materials_write_owner" on public.materials for all using (public.is_content_owner()) with check (public.is_content_owner());

create policy "mat_files_read" on public.material_files for select using (auth.role() = 'authenticated');
create policy "mat_files_write_owner" on public.material_files for all using (public.is_content_owner()) with check (public.is_content_owner());

create policy "mat_refs_read" on public.material_references for select using (auth.role() = 'authenticated');
create policy "mat_refs_write_owner" on public.material_references for all using (public.is_content_owner()) with check (public.is_content_owner());

create policy "qb_read" on public.question_banks for select using (status = 'Published' or public.is_content_owner());
create policy "qb_write_owner" on public.question_banks for all using (public.is_content_owner()) with check (public.is_content_owner());

create policy "q_read" on public.questions for select using (status = 'Published' or public.is_content_owner());
create policy "q_write_owner" on public.questions for all using (public.is_content_owner()) with check (public.is_content_owner());

create policy "q_opt_read" on public.question_options for select using (auth.role() = 'authenticated');
create policy "q_opt_write_owner" on public.question_options for all using (public.is_content_owner()) with check (public.is_content_owner());

create policy "q_exp_read" on public.question_explanations for select using (auth.role() = 'authenticated');
create policy "q_exp_write_owner" on public.question_explanations for all using (public.is_content_owner()) with check (public.is_content_owner());

create policy "q_ref_read" on public.question_references for select using (auth.role() = 'authenticated');
create policy "q_ref_write_owner" on public.question_references for all using (public.is_content_owner()) with check (public.is_content_owner());

create policy "tryouts_read" on public.tryouts for select using (status = 'Published' or public.is_content_owner());
create policy "tryouts_write_owner" on public.tryouts for all using (public.is_content_owner()) with check (public.is_content_owner());

create policy "to_q_read" on public.tryout_questions for select using (auth.role() = 'authenticated');
create policy "to_q_write_owner" on public.tryout_questions for all using (public.is_content_owner()) with check (public.is_content_owner());

-- AI & Content import tables: khusus owner/admin
create policy "imports_owner_all" on public.content_imports for all using (public.is_content_owner()) with check (public.is_content_owner());
create policy "ai_jobs_owner_all" on public.ai_processing_jobs for all using (public.is_content_owner()) with check (public.is_content_owner());
create policy "ai_drafts_owner_all" on public.ai_extracted_questions for all using (public.is_content_owner()) with check (public.is_content_owner());
create policy "review_logs_owner_all" on public.content_review_logs for all using (public.is_content_owner()) with check (public.is_content_owner());
