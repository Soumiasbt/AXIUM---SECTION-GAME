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

notify pgrst, 'reload schema';
