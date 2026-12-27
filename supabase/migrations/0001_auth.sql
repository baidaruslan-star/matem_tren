-- Акаунти, групи вчителів і результати тестів.
-- Клієнт лише читає таблиці (що саме, вирішує RLS) і створює та змінює групи.
-- Усе інше змінюють функції нижче: вони беруть користувача із сесії, а не із запиту.

create schema private;

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  role text not null check (role in ('student', 'teacher')),
  is_owner boolean not null default false,
  first_name text not null check (first_name = btrim(first_name) and char_length(first_name) between 1 and 60),
  last_name text not null check (last_name = btrim(last_name) and char_length(last_name) between 1 and 60),
  email text, -- лише для вчителів: щоб власник бачив, хто зареєструвався
  group_id uuid, -- лише для учнів
  blocked boolean not null default false,
  created_at timestamptz not null default now(),
  check (role = 'teacher' or not is_owner),
  check (role = 'student' or group_id is null)
);

create table public.groups (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null default auth.uid() references public.profiles (id) on delete restrict,
  school text not null check (char_length(btrim(school)) between 1 and 120),
  class_name text not null check (char_length(btrim(class_name)) between 1 and 40),
  join_code text not null unique default left(replace(gen_random_uuid()::text, '-', ''), 12),
  join_open boolean not null default true,
  archived boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.profiles
  add constraint profiles_group_id_fkey foreign key (group_id) references public.groups (id);

create table public.attempts (
  id uuid primary key, -- створює браузер: повторне надсилання не робить дубль
  student_id uuid not null references public.profiles (id) on delete cascade,
  group_id uuid not null references public.groups (id), -- група на момент здачі
  test_id text not null,
  topic text not null,
  grade smallint not null,
  points smallint[] not null,
  score smallint not null,
  duration_s integer not null,
  finished_at timestamptz not null,
  created_at timestamptz not null default now()
);

create index on public.profiles (group_id);
create index on public.groups (teacher_id);
create index on public.attempts (group_id, finished_at);
create index on public.attempts (student_id, created_at);

-- Хто що може -------------------------------------------------------------

create function private.is_owner() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select from public.profiles where id = auth.uid() and is_owner and not blocked);
$$;

create function private.is_teacher() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select from public.profiles where id = auth.uid() and role = 'teacher' and not blocked);
$$;

-- Група належить мені як вчителю, або я власник сайту.
create function private.manages(p_group uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_owner() or (
    private.is_teacher() and exists (select from public.groups where id = p_group and teacher_id = auth.uid())
  );
$$;

-- Учень зараз у моїй групі або здавав у ній тести.
create function private.sees_student(p_student uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_teacher() and exists (
    select from public.groups g
    where g.teacher_id = auth.uid() and (
      exists (select from public.profiles p where p.id = p_student and p.group_id = g.id)
      or exists (select from public.attempts a where a.student_id = p_student and a.group_id = g.id)
    )
  );
$$;

alter table public.profiles enable row level security;
alter table public.groups enable row level security;
alter table public.attempts enable row level security;

create policy "свій профіль, свої учні, власник бачить усіх" on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select private.is_owner()) or private.sees_student(id));

create policy "свої групи, власник бачить усі" on public.groups for select to authenticated
  using ((select private.is_owner()) or (teacher_id = (select auth.uid()) and (select private.is_teacher())));
create policy "вчитель створює групи собі" on public.groups for insert to authenticated
  with check (teacher_id = (select auth.uid()) and (select private.is_teacher()));
create policy "вчитель змінює свої групи" on public.groups for update to authenticated
  using ((select private.is_owner()) or (teacher_id = (select auth.uid()) and (select private.is_teacher())))
  with check ((select private.is_owner()) or (teacher_id = (select auth.uid()) and (select private.is_teacher())));

create policy "свої спроби, спроби своїх груп, власник бачить усі" on public.attempts for select to authenticated
  using (student_id = (select auth.uid()) or (select private.is_owner()) or private.manages(group_id));

-- Функції для сайту -------------------------------------------------------

-- Профіль разом із назвою групи й ім'ям вчителя: самих таблиць груп учень не читає.
create function public.my_profile() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'id', p.id, 'role', p.role, 'is_owner', p.is_owner, 'blocked', p.blocked,
    'first_name', p.first_name, 'last_name', p.last_name,
    'group', case when g.id is not null then jsonb_build_object(
      'id', g.id, 'school', g.school, 'class_name', g.class_name, 'teacher', t.last_name || ' ' || t.first_name
    ) end
  )
  from public.profiles p
  left join public.groups g on g.id = p.group_id
  left join public.profiles t on t.id = g.teacher_id
  where p.id = auth.uid();
$$;

-- Реєструє вчителя або змінює його ім'я.
create function public.register_teacher(p_first_name text, p_last_name text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  insert into public.profiles as p (id, role, first_name, last_name, email)
  values (auth.uid(), 'teacher', btrim(p_first_name), btrim(p_last_name),
          (select u.email from auth.users u where u.id = auth.uid()))
  on conflict (id) do update set first_name = excluded.first_name, last_name = excluded.last_name
    where p.role = 'teacher';
  if not found then raise exception 'is_student'; end if;
end $$;

-- Доступна без входу: учень бачить, куди його запросили.
create function public.group_preview(p_code text)
returns table (id uuid, school text, class_name text, teacher text)
language sql stable security definer set search_path = '' as $$
  select g.id, g.school, g.class_name, t.last_name || ' ' || t.first_name
  from public.groups g join public.profiles t on t.id = g.teacher_id
  where g.join_code = lower(btrim(p_code)) and g.join_open and not g.archived and not t.blocked;
$$;

create function public.join_group(p_code text, p_first_name text, p_last_name text, p_move boolean default false)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  target uuid;
  me public.profiles;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  select id into target from public.group_preview(p_code);
  if target is null then raise exception 'bad_code'; end if;

  select * into me from public.profiles where id = auth.uid() for update;
  if me.role = 'teacher' then
    -- Учень міг помилково зареєструватися вчителем. Справжнього вчителя (з групами) не чіпаємо.
    if me.is_owner or me.blocked or exists (select from public.groups where teacher_id = me.id) then
      raise exception 'is_teacher';
    end if;
  elsif me.group_id <> target and not p_move then
    raise exception 'other_group';
  end if;

  insert into public.profiles (id, role, first_name, last_name, group_id)
  values (auth.uid(), 'student', btrim(p_first_name), btrim(p_last_name), target)
  on conflict (id) do update set role = 'student', email = null, group_id = excluded.group_id,
    first_name = excluded.first_name, last_name = excluded.last_name;
end $$;

create function public.submit_attempt(
  p_id uuid, p_test_id text, p_topic text, p_grade integer,
  p_points integer[], p_duration_s integer, p_finished_at timestamptz
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  my_group uuid;
begin
  select group_id into my_group from public.profiles where id = auth.uid() and role = 'student';
  if my_group is null then raise exception 'no_group'; end if;

  if (p_id is not null and p_test_id ~ '^[0-9]{1,2}/[a-z0-9-]{1,80}$'
      and char_length(p_topic) between 1 and 200 and p_grade between 5 and 11
      and array_ndims(p_points) = 1 and cardinality(p_points) between 1 and 50
      and array_position(p_points, null) is null and p_points <@ array[0, 1]
      and p_duration_s between 0 and 86400 and p_finished_at is not null) is not true
  then raise exception 'bad_attempt'; end if;

  -- Захист від скрипта, який заповнює базу.
  if (select count(*) from public.attempts
      where student_id = auth.uid() and created_at > now() - interval '1 day') >= 200
  then raise exception 'too_many'; end if;

  insert into public.attempts (id, student_id, group_id, test_id, topic, grade, points, score, duration_s, finished_at)
  values (p_id, auth.uid(), my_group, p_test_id, p_topic, p_grade, p_points,
          (select sum(x) from unnest(p_points) x), p_duration_s,
          -- годинник учня може поспішати, а спроба без інтернету надходить пізніше
          greatest(least(p_finished_at, now()), now() - interval '30 days'))
  on conflict (id) do nothing;
end $$;

-- Учень може видалити себе з усіма результатами; вчитель лише поки не має груп.
create function public.delete_my_account() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  if exists (select from public.groups where teacher_id = auth.uid()) then raise exception 'has_groups'; end if;
  if exists (select from public.profiles where id = auth.uid() and blocked) then raise exception 'forbidden'; end if;
  delete from auth.users where id = auth.uid();
end $$;

-- Кабінет вчителя ---------------------------------------------------------

-- Групи з кількістю учнів і спроб. Виконується з правами того, хто викликав, тож RLS діє.
create function public.group_list(p_teacher uuid)
returns table (id uuid, school text, class_name text, join_code text, join_open boolean, archived boolean,
               students bigint, attempts bigint, last_attempt timestamptz)
language sql stable set search_path = '' as $$
  select g.id, g.school, g.class_name, g.join_code, g.join_open, g.archived,
    (select count(*) from public.profiles p where p.group_id = g.id),
    (select count(*) from public.attempts a where a.group_id = g.id),
    (select max(a.finished_at) from public.attempts a where a.group_id = g.id)
  from public.groups g
  where g.teacher_id = p_teacher
  order by g.school, g.class_name;
$$;

create function public.rotate_join_code(p_group uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.manages(p_group) then raise exception 'forbidden'; end if;
  update public.groups set join_code = default where id = p_group;
end $$;

create function public.rename_student(p_student uuid, p_first_name text, p_last_name text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.profiles set first_name = btrim(p_first_name), last_name = btrim(p_last_name)
  where id = p_student and role = 'student' and private.manages(group_id);
  if not found then raise exception 'forbidden'; end if;
end $$;

-- Вилучає учня з групи; його результати лишаються.
create function public.remove_student(p_student uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.profiles set group_id = null
  where id = p_student and role = 'student' and private.manages(group_id);
  if not found then raise exception 'forbidden'; end if;
end $$;

-- Супердешборд ------------------------------------------------------------

create function public.owner_teachers()
returns table (id uuid, first_name text, last_name text, email text, is_owner boolean, blocked boolean,
               created_at timestamptz, groups bigint, students bigint, attempts bigint, last_attempt timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_owner() then raise exception 'forbidden'; end if;
  return query
    select t.id, t.first_name, t.last_name, t.email, t.is_owner, t.blocked, t.created_at,
      (select count(*) from public.groups g where g.teacher_id = t.id),
      (select count(*) from public.profiles s join public.groups g on g.id = s.group_id where g.teacher_id = t.id),
      (select count(*) from public.attempts a join public.groups g on g.id = a.group_id where g.teacher_id = t.id),
      (select max(a.finished_at) from public.attempts a join public.groups g on g.id = a.group_id where g.teacher_id = t.id)
    from public.profiles t
    where t.role = 'teacher'
    order by t.created_at desc;
end $$;

create function public.set_blocked(p_teacher uuid, p_blocked boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_owner() then raise exception 'forbidden'; end if;
  update public.profiles set blocked = p_blocked where id = p_teacher and role = 'teacher' and not is_owner;
  if not found then raise exception 'forbidden'; end if;
end $$;

-- Права. Supabase типово відкриває нові таблиці й функції всім, тому спершу забираємо все. ----

revoke all on public.profiles, public.groups, public.attempts from public, anon, authenticated;
grant select on public.profiles, public.groups, public.attempts to authenticated;
grant insert (school, class_name) on public.groups to authenticated;
grant update (school, class_name, join_open, archived) on public.groups to authenticated;

revoke all on function
  public.my_profile(), public.register_teacher(text, text), public.group_preview(text),
  public.join_group(text, text, text, boolean),
  public.submit_attempt(uuid, text, text, integer, integer[], integer, timestamptz),
  public.delete_my_account(), public.group_list(uuid), public.rotate_join_code(uuid),
  public.rename_student(uuid, text, text), public.remove_student(uuid),
  public.owner_teachers(), public.set_blocked(uuid, boolean)
from public, anon, authenticated;
grant execute on function
  public.my_profile(), public.register_teacher(text, text), public.group_preview(text),
  public.join_group(text, text, text, boolean),
  public.submit_attempt(uuid, text, text, integer, integer[], integer, timestamptz),
  public.delete_my_account(), public.group_list(uuid), public.rotate_join_code(uuid),
  public.rename_student(uuid, text, text), public.remove_student(uuid),
  public.owner_teachers(), public.set_blocked(uuid, boolean)
to authenticated;
grant execute on function public.group_preview(text) to anon;

-- Політики RLS викликають ці функції від імені користувача. Через API схема private недоступна.
revoke all on all functions in schema private from public;
grant usage on schema private to authenticated;
grant execute on all functions in schema private to authenticated;
