-- VETXUILT marketplace workflow expansion:
-- Atomic bid acceptance, project completion, saved projects, notifications,
-- public non-PII developer portfolio views, delivery/report RLS updates, and storage policies.

-- 1. Saved / bookmarked projects
create table if not exists public.saved_projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique(user_id, project_id)
);
create index if not exists saved_projects_user_idx on public.saved_projects(user_id, created_at desc);

alter table public.saved_projects enable row level security;

drop policy if exists "Users can view own saved projects" on public.saved_projects;
create policy "Users can view own saved projects" on public.saved_projects
  for select to authenticated using (auth.uid() = user_id);

drop policy if exists "Users can save projects" on public.saved_projects;
create policy "Users can save projects" on public.saved_projects
  for insert to authenticated with check (auth.uid() = user_id);

drop policy if exists "Users can remove own saved projects" on public.saved_projects;
create policy "Users can remove own saved projects" on public.saved_projects
  for delete to authenticated using (auth.uid() = user_id);

-- 2. Notifications
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  type text not null default 'info',
  title text not null,
  body text,
  link text,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists notifications_user_created_idx on public.notifications(user_id, created_at desc);

alter table public.notifications enable row level security;

drop policy if exists "Users can view own notifications" on public.notifications;
create policy "Users can view own notifications" on public.notifications
  for select to authenticated using (auth.uid() = user_id);

drop policy if exists "Users can mark own notifications read" on public.notifications;
create policy "Users can mark own notifications read" on public.notifications
  for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- 3. Public non-PII views for marketplace & developer directory
-- Excludes sensitive personal columns (email, phone) from public directory queries.
create or replace view public.public_developer_profiles as
select
  p.id,
  p.full_name,
  p.college_name,
  p.course,
  p.department,
  p.study_year,
  p.bio,
  p.skills,
  p.portfolio_url,
  p.avatar_url,
  p.role,
  p.verification_status,
  p.created_at
from public.profiles p
where p.role <> 'admin';

grant select on public.public_developer_profiles to anon, authenticated;

create or replace view public.public_profile_reviews as
select
  r.id,
  r.project_id,
  r.reviewee_id,
  r.rating,
  r.communication,
  r.quality,
  r.timeliness,
  r.comment,
  r.created_at,
  coalesce(nullif(split_part(p.full_name, ' ', 1), ''), 'Student') as reviewer_first_name
from public.reviews r
left join public.profiles p on p.id = r.reviewer_id;

grant select on public.public_profile_reviews to anon, authenticated;

-- Allow public (unauthenticated) browsing of open projects
drop policy if exists "Public can view open projects" on public.projects;
create policy "Public can view open projects" on public.projects
  for select to anon using (status = 'open');

-- 4. Missing RLS policies for deliveries, reports, projects, and storage
drop policy if exists "Client can review deliveries" on public.deliveries;
create policy "Client can review deliveries" on public.deliveries
  for update to authenticated
  using (exists (select 1 from public.projects p where p.id = project_id and p.client_id = auth.uid()))
  with check (
    exists (select 1 from public.projects p where p.id = project_id and p.client_id = auth.uid())
    and status in ('submitted', 'accepted', 'revision_requested')
  );

drop policy if exists "Admins can update reports" on public.reports;
create policy "Admins can update reports" on public.reports
  for update to authenticated
  using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin'))
  with check (exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin'));

drop policy if exists "Accepted developer can mark project in review" on public.projects;
create policy "Accepted developer can mark project in review" on public.projects
  for update to authenticated
  using (
    status = 'in_progress'
    and exists (
      select 1 from public.bids b
      where b.project_id = id and b.developer_id = auth.uid() and b.status = 'accepted'
    )
  )
  with check (status in ('in_progress', 'in_review'));

drop policy if exists "Admins can moderate project status" on public.projects;
create policy "Admins can moderate project status" on public.projects
  for update to authenticated
  using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin'))
  with check (exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin'));

drop policy if exists "Users can update own profile photos" on storage.objects;
create policy "Users can update own profile photos" on storage.objects
  for update to authenticated
  using (bucket_id = 'profile-photos' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'profile-photos' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "Users can delete own profile photos" on storage.objects;
create policy "Users can delete own profile photos" on storage.objects
  for delete to authenticated
  using (bucket_id = 'profile-photos' and (storage.foldername(name))[1] = auth.uid()::text);

-- 5. Atomic RPC functions
create or replace function public.accept_bid(p_project_id uuid, p_bid_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_project public.projects%rowtype;
  v_bid public.bids%rowtype;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  select * into v_project
  from public.projects
  where id = p_project_id
  for update;

  if not found then
    raise exception 'Project not found';
  end if;

  if v_project.client_id <> v_user_id then
    raise exception 'Only the project owner can accept a bid';
  end if;

  if v_project.status <> 'open' then
    raise exception 'Project is no longer open for bidding';
  end if;

  select * into v_bid
  from public.bids
  where id = p_bid_id and project_id = p_project_id
  for update;

  if not found then
    raise exception 'Bid not found for this project';
  end if;

  if v_bid.status <> 'pending' then
    raise exception 'Only pending bids can be accepted';
  end if;

  update public.bids
  set status = case when id = p_bid_id then 'accepted'::public.bid_status else 'rejected'::public.bid_status end
  where project_id = p_project_id and status = 'pending';

  update public.projects
  set accepted_bid_id = p_bid_id,
      status = 'in_progress'::public.project_status
  where id = p_project_id;

  return jsonb_build_object(
    'project_id', p_project_id,
    'accepted_bid_id', p_bid_id,
    'developer_id', v_bid.developer_id,
    'status', 'in_progress'
  );
end;
$$;

grant execute on function public.accept_bid(uuid, uuid) to authenticated;

create or replace function public.complete_project(p_project_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_project public.projects%rowtype;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  select * into v_project
  from public.projects
  where id = p_project_id
  for update;

  if not found then
    raise exception 'Project not found';
  end if;

  if v_project.client_id <> v_user_id then
    raise exception 'Only the project owner can complete the project';
  end if;

  if v_project.status not in ('in_progress', 'in_review') then
    raise exception 'Project must be in progress or in review before completion';
  end if;

  update public.projects
  set status = 'completed'::public.project_status
  where id = p_project_id;

  return jsonb_build_object('project_id', p_project_id, 'status', 'completed');
end;
$$;

grant execute on function public.complete_project(uuid) to authenticated;

-- 6. Notification triggers
create or replace function public.notify_on_bid_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_project_title text;
  v_client_id uuid;
begin
  select title, client_id into v_project_title, v_client_id
  from public.projects
  where id = new.project_id;

  if tg_op = 'INSERT' then
    insert into public.notifications (user_id, type, title, body, link)
    values (
      v_client_id,
      'bid_received',
      'New proposal received',
      'A verified student submitted a bid on "' || coalesce(v_project_title, 'your project') || '".',
      '/projects/' || new.project_id::text
    );
  elsif tg_op = 'UPDATE' and old.status is distinct from new.status and new.status in ('accepted', 'rejected') then
    insert into public.notifications (user_id, type, title, body, link)
    values (
      new.developer_id,
      case when new.status = 'accepted' then 'bid_accepted' else 'bid_rejected' end,
      case when new.status = 'accepted' then 'Proposal accepted!' else 'Proposal update' end,
      case when new.status = 'accepted'
        then 'Your proposal on "' || coalesce(v_project_title, 'a project') || '" was accepted.'
        else 'Another proposal was selected or your bid on "' || coalesce(v_project_title, 'a project') || '" was declined.'
      end,
      '/projects/' || new.project_id::text
    );
  end if;
  return new;
end;
$$;

drop trigger if exists bids_notification_trigger on public.bids;
create trigger bids_notification_trigger
after insert or update of status on public.bids
for each row execute procedure public.notify_on_bid_change();

create or replace function public.notify_on_delivery_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_project_title text;
  v_client_id uuid;
begin
  select title, client_id into v_project_title, v_client_id
  from public.projects
  where id = new.project_id;

  if tg_op = 'INSERT' then
    insert into public.notifications (user_id, type, title, body, link)
    values (
      v_client_id,
      'delivery_submitted',
      'New delivery submitted',
      'Version ' || new.version || ' was uploaded for "' || coalesce(v_project_title, 'your project') || '".',
      '/projects/' || new.project_id::text
    );
  elsif tg_op = 'UPDATE' and old.status is distinct from new.status then
    insert into public.notifications (user_id, type, title, body, link)
    values (
      new.submitted_by,
      'delivery_reviewed',
      case when new.status = 'accepted' then 'Delivery accepted' else 'Revision requested' end,
      'Delivery v' || new.version || ' for "' || coalesce(v_project_title, 'project') || '" is now ' || replace(new.status, '_', ' ') || '.',
      '/projects/' || new.project_id::text
    );
  end if;
  return new;
end;
$$;

drop trigger if exists deliveries_notification_trigger on public.deliveries;
create trigger deliveries_notification_trigger
after insert or update of status on public.deliveries
for each row execute procedure public.notify_on_delivery_change();

create or replace function public.notify_on_verification_review()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.status is distinct from new.status and new.status in ('verified', 'rejected') then
    insert into public.notifications (user_id, type, title, body, link)
    values (
      new.user_id,
      'verification_reviewed',
      case when new.status = 'verified' then 'Student verification approved' else 'Student verification update' end,
      case when new.status = 'verified'
        then 'Your student account is verified. You can now post projects and submit bids.'
        else coalesce(nullif(new.admin_notes, ''), 'Your student verification needs resubmission.')
      end,
      '/verification'
    );
  end if;
  return new;
end;
$$;

drop trigger if exists verification_notification_trigger on public.student_verifications;
create trigger verification_notification_trigger
after update of status on public.student_verifications
for each row execute procedure public.notify_on_verification_review();

create or replace function public.notify_on_message_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_project record;
  v_recipient uuid;
begin
  select p.title, p.client_id, b.developer_id
  into v_project
  from public.projects p
  left join public.bids b on b.id = p.accepted_bid_id
  where p.id = new.project_id;

  if v_project.client_id is not null and v_project.client_id <> new.sender_id then
    v_recipient := v_project.client_id;
  elsif v_project.developer_id is not null and v_project.developer_id <> new.sender_id then
    v_recipient := v_project.developer_id;
  end if;

  if v_recipient is not null then
    insert into public.notifications (user_id, type, title, body, link)
    values (
      v_recipient,
      'message_received',
      'New project message',
      'New message in "' || coalesce(v_project.title, 'project workspace') || '".',
      '/messages?project=' || new.project_id::text
    );
  end if;
  return new;
end;
$$;

drop trigger if exists messages_notification_trigger on public.messages;
create trigger messages_notification_trigger
after insert on public.messages
for each row execute procedure public.notify_on_message_insert();
