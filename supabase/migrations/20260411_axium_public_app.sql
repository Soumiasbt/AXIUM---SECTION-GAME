create extension if not exists pgcrypto;

do $$
begin
  create type public.axium_section as enum ('arch', 'eco', 'tech', 'inno');
exception
  when duplicate_object then null;
end
$$;

create table if not exists public.site_visitors (
  id uuid primary key,
  first_seen_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  last_known_name text,
  metadata jsonb not null default '{}'::jsonb
);

create table if not exists public.site_sessions (
  id uuid primary key,
  visitor_id uuid not null references public.site_visitors(id) on delete cascade,
  initial_view text not null default 'unknown',
  referrer text,
  user_agent text,
  metadata jsonb not null default '{}'::jsonb,
  started_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now()
);

create table if not exists public.site_events (
  id bigint generated always as identity primary key,
  visitor_id uuid not null references public.site_visitors(id) on delete cascade,
  session_id uuid not null references public.site_sessions(id) on delete cascade,
  event_name text not null check (char_length(event_name) between 1 and 80),
  view_name text not null check (char_length(view_name) between 1 and 80),
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.quiz_attempts (
  id uuid primary key default gen_random_uuid(),
  visitor_id uuid not null references public.site_visitors(id) on delete cascade,
  session_id uuid not null references public.site_sessions(id) on delete cascade,
  result_section public.axium_section not null,
  score_snapshot jsonb not null default '{}'::jsonb,
  completed_at timestamptz not null default now()
);

create table if not exists public.quiz_answers (
  id bigint generated always as identity primary key,
  attempt_id uuid not null references public.quiz_attempts(id) on delete cascade,
  question_index integer not null check (question_index >= 0),
  question_prompt text not null,
  answer_title text not null,
  answer_detail text,
  selected_section public.axium_section not null,
  recorded_at timestamptz not null default now(),
  unique (attempt_id, question_index)
);

create table if not exists public.idea_posts (
  id uuid primary key default gen_random_uuid(),
  visitor_id uuid not null references public.site_visitors(id) on delete cascade,
  session_id uuid not null references public.site_sessions(id) on delete cascade,
  author_name text not null,
  section_key public.axium_section not null,
  idea_text text not null check (char_length(btrim(idea_text)) between 1 and 180),
  applause_count integer not null default 0 check (applause_count >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.idea_applauses (
  post_id uuid not null references public.idea_posts(id) on delete cascade,
  visitor_id uuid not null references public.site_visitors(id) on delete cascade,
  session_id uuid not null references public.site_sessions(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, visitor_id)
);

create index if not exists site_sessions_visitor_started_idx
  on public.site_sessions(visitor_id, started_at desc);

create index if not exists site_events_created_idx
  on public.site_events(created_at desc);

create index if not exists site_events_name_created_idx
  on public.site_events(event_name, created_at desc);

create index if not exists site_events_session_created_idx
  on public.site_events(session_id, created_at desc);

create index if not exists quiz_attempts_visitor_completed_idx
  on public.quiz_attempts(visitor_id, completed_at desc);

create index if not exists quiz_answers_attempt_question_idx
  on public.quiz_answers(attempt_id, question_index);

create index if not exists idea_posts_created_idx
  on public.idea_posts(created_at desc);

create index if not exists idea_posts_section_created_idx
  on public.idea_posts(section_key, created_at desc);

create index if not exists idea_applauses_visitor_created_idx
  on public.idea_applauses(visitor_id, created_at desc);

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists touch_idea_posts_updated_at on public.idea_posts;
create trigger touch_idea_posts_updated_at
before update on public.idea_posts
for each row
execute function public.touch_updated_at();

create or replace function public.ensure_site_actor(
  p_visitor_id uuid,
  p_session_id uuid
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.site_visitors (id)
  values (p_visitor_id)
  on conflict (id) do update
    set last_seen_at = now();

  insert into public.site_sessions (id, visitor_id)
  values (p_session_id, p_visitor_id)
  on conflict (id) do update
    set visitor_id = excluded.visitor_id,
        last_seen_at = now();
end;
$$;

create or replace function public.start_site_session(
  p_visitor_id uuid,
  p_session_id uuid,
  p_initial_view text,
  p_referrer text default null,
  p_user_agent text default null,
  p_metadata jsonb default '{}'::jsonb
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.site_visitors (id, metadata)
  values (p_visitor_id, coalesce(p_metadata, '{}'::jsonb))
  on conflict (id) do update
    set last_seen_at = now(),
        metadata = coalesce(public.site_visitors.metadata, '{}'::jsonb) || coalesce(excluded.metadata, '{}'::jsonb);

  insert into public.site_sessions (
    id,
    visitor_id,
    initial_view,
    referrer,
    user_agent,
    metadata
  )
  values (
    p_session_id,
    p_visitor_id,
    coalesce(nullif(trim(p_initial_view), ''), 'unknown'),
    nullif(trim(coalesce(p_referrer, '')), ''),
    nullif(trim(coalesce(p_user_agent, '')), ''),
    coalesce(p_metadata, '{}'::jsonb)
  )
  on conflict (id) do update
    set visitor_id = excluded.visitor_id,
        initial_view = case
          when public.site_sessions.initial_view = 'unknown' then excluded.initial_view
          else public.site_sessions.initial_view
        end,
        referrer = coalesce(excluded.referrer, public.site_sessions.referrer),
        user_agent = coalesce(excluded.user_agent, public.site_sessions.user_agent),
        metadata = coalesce(public.site_sessions.metadata, '{}'::jsonb) || coalesce(excluded.metadata, '{}'::jsonb),
        last_seen_at = now();
end;
$$;

create or replace function public.log_site_event(
  p_visitor_id uuid,
  p_session_id uuid,
  p_event_name text,
  p_view_name text,
  p_payload jsonb default '{}'::jsonb
)
returns bigint
language plpgsql
security definer
set search_path = public
as $$
declare
  v_event_id bigint;
begin
  perform public.ensure_site_actor(p_visitor_id, p_session_id);

  update public.site_visitors
    set last_seen_at = now()
    where id = p_visitor_id;

  update public.site_sessions
    set last_seen_at = now()
    where id = p_session_id;

  insert into public.site_events (
    visitor_id,
    session_id,
    event_name,
    view_name,
    payload
  )
  values (
    p_visitor_id,
    p_session_id,
    trim(p_event_name),
    trim(p_view_name),
    coalesce(p_payload, '{}'::jsonb)
  )
  returning id into v_event_id;

  return v_event_id;
end;
$$;

create or replace function public.submit_quiz_attempt(
  p_visitor_id uuid,
  p_session_id uuid,
  p_result_section public.axium_section,
  p_scores jsonb,
  p_answers jsonb
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_attempt_id uuid;
begin
  perform public.ensure_site_actor(p_visitor_id, p_session_id);

  if jsonb_typeof(coalesce(p_scores, '{}'::jsonb)) <> 'object' then
    raise exception 'p_scores must be a JSON object';
  end if;

  if jsonb_typeof(coalesce(p_answers, '[]'::jsonb)) <> 'array' then
    raise exception 'p_answers must be a JSON array';
  end if;

  insert into public.quiz_attempts (
    visitor_id,
    session_id,
    result_section,
    score_snapshot
  )
  values (
    p_visitor_id,
    p_session_id,
    p_result_section,
    coalesce(p_scores, '{}'::jsonb)
  )
  returning id into v_attempt_id;

  insert into public.quiz_answers (
    attempt_id,
    question_index,
    question_prompt,
    answer_title,
    answer_detail,
    selected_section
  )
  select
    v_attempt_id,
    coalesce((item ->> 'questionIndex')::integer, ordinality - 1),
    coalesce(item ->> 'questionPrompt', ''),
    coalesce(item ->> 'answerTitle', ''),
    nullif(item ->> 'answerDetail', ''),
    (item ->> 'selectedSection')::public.axium_section
  from jsonb_array_elements(coalesce(p_answers, '[]'::jsonb)) with ordinality as answer(item, ordinality);

  return v_attempt_id;
end;
$$;

create or replace function public.get_idea_feed(
  p_visitor_id uuid default null
)
returns table (
  id uuid,
  author_name text,
  section_key public.axium_section,
  idea_text text,
  applause_count integer,
  created_at timestamptz,
  liked_by_visitor boolean
)
language sql
security definer
set search_path = public
as $$
  select
    post.id,
    post.author_name,
    post.section_key,
    post.idea_text,
    post.applause_count,
    post.created_at,
    exists (
      select 1
      from public.idea_applauses applause
      where applause.post_id = post.id
        and applause.visitor_id = p_visitor_id
    ) as liked_by_visitor
  from public.idea_posts post
  order by post.created_at desc;
$$;

create or replace function public.create_idea_post(
  p_visitor_id uuid,
  p_session_id uuid,
  p_author_name text,
  p_section_key public.axium_section,
  p_idea_text text
)
returns table (
  id uuid,
  author_name text,
  section_key public.axium_section,
  idea_text text,
  applause_count integer,
  created_at timestamptz,
  liked_by_visitor boolean
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_post public.idea_posts%rowtype;
  v_author_name text;
begin
  perform public.ensure_site_actor(p_visitor_id, p_session_id);

  v_author_name := coalesce(nullif(trim(coalesce(p_author_name, '')), ''), 'Membre AXIUM');

  insert into public.idea_posts (
    visitor_id,
    session_id,
    author_name,
    section_key,
    idea_text
  )
  values (
    p_visitor_id,
    p_session_id,
    v_author_name,
    p_section_key,
    trim(p_idea_text)
  )
  returning * into v_post;

  update public.site_visitors as visitor
    set last_known_name = v_author_name,
        last_seen_at = now()
    where visitor.id = p_visitor_id;

  return query
  select
    v_post.id,
    v_post.author_name,
    v_post.section_key,
    v_post.idea_text,
    v_post.applause_count,
    v_post.created_at,
    false;
end;
$$;

create or replace function public.toggle_idea_applause(
  p_visitor_id uuid,
  p_session_id uuid,
  p_post_id uuid,
  p_liked boolean
)
returns table (
  post_id uuid,
  applause_count integer,
  liked_by_visitor boolean
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_changed_rows integer;
begin
  perform public.ensure_site_actor(p_visitor_id, p_session_id);

  if p_liked then
    insert into public.idea_applauses (
      post_id,
      visitor_id,
      session_id
    )
    values (
      p_post_id,
      p_visitor_id,
      p_session_id
    )
    on conflict (post_id, visitor_id) do nothing;

    get diagnostics v_changed_rows = row_count;

    if v_changed_rows > 0 then
      update public.idea_posts as post
        set applause_count = post.applause_count + 1
        where post.id = p_post_id;
    end if;
  else
    delete from public.idea_applauses
      where post_id = p_post_id
        and visitor_id = p_visitor_id;

    get diagnostics v_changed_rows = row_count;

    if v_changed_rows > 0 then
      update public.idea_posts as post
        set applause_count = greatest(post.applause_count - 1, 0)
        where post.id = p_post_id;
    end if;
  end if;

  return query
  select
    post.id,
    post.applause_count,
    exists (
      select 1
      from public.idea_applauses applause
      where applause.post_id = post.id
        and applause.visitor_id = p_visitor_id
    ) as liked_by_visitor
  from public.idea_posts post
  where post.id = p_post_id;
end;
$$;

alter table public.site_visitors enable row level security;
alter table public.site_sessions enable row level security;
alter table public.site_events enable row level security;
alter table public.quiz_attempts enable row level security;
alter table public.quiz_answers enable row level security;
alter table public.idea_posts enable row level security;
alter table public.idea_applauses enable row level security;

drop policy if exists "Blocked direct access to site_visitors" on public.site_visitors;
create policy "Blocked direct access to site_visitors"
  on public.site_visitors
  for all
  to anon, authenticated
  using (false)
  with check (false);

drop policy if exists "Blocked direct access to site_sessions" on public.site_sessions;
create policy "Blocked direct access to site_sessions"
  on public.site_sessions
  for all
  to anon, authenticated
  using (false)
  with check (false);

drop policy if exists "Blocked direct access to site_events" on public.site_events;
create policy "Blocked direct access to site_events"
  on public.site_events
  for all
  to anon, authenticated
  using (false)
  with check (false);

drop policy if exists "Blocked direct access to quiz_attempts" on public.quiz_attempts;
create policy "Blocked direct access to quiz_attempts"
  on public.quiz_attempts
  for all
  to anon, authenticated
  using (false)
  with check (false);

drop policy if exists "Blocked direct access to quiz_answers" on public.quiz_answers;
create policy "Blocked direct access to quiz_answers"
  on public.quiz_answers
  for all
  to anon, authenticated
  using (false)
  with check (false);

drop policy if exists "Blocked direct access to idea_posts" on public.idea_posts;
create policy "Blocked direct access to idea_posts"
  on public.idea_posts
  for all
  to anon, authenticated
  using (false)
  with check (false);

drop policy if exists "Blocked direct access to idea_applauses" on public.idea_applauses;
create policy "Blocked direct access to idea_applauses"
  on public.idea_applauses
  for all
  to anon, authenticated
  using (false)
  with check (false);

grant usage on schema public to anon, authenticated;
grant execute on function public.start_site_session(uuid, uuid, text, text, text, jsonb) to anon, authenticated;
grant execute on function public.log_site_event(uuid, uuid, text, text, jsonb) to anon, authenticated;
grant execute on function public.submit_quiz_attempt(uuid, uuid, public.axium_section, jsonb, jsonb) to anon, authenticated;
grant execute on function public.get_idea_feed(uuid) to anon, authenticated;
grant execute on function public.create_idea_post(uuid, uuid, text, public.axium_section, text) to anon, authenticated;
grant execute on function public.toggle_idea_applause(uuid, uuid, uuid, boolean) to anon, authenticated;
