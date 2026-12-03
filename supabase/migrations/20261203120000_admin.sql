-- ระบบหลังบ้าน (admin) บนเว็บ: /admin
--
-- - คนที่เข้าได้ = บัญชีใน Supabase Auth ที่มีชื่ออยู่ในตาราง admins เท่านั้น
--   (สมัครเองไม่ได้ ต้องเพิ่มบัญชีใน Supabase → Authentication → Users แล้วใส่ชื่อในตารางนี้)
-- - admin อ่านได้ทุกงาน (รวม รอตรวจ/ซ่อน) เพิ่ม แก้ ลบ ได้ทุกตาราง
-- - นำเข้าทีละชุดผ่าน admin_import() ซึ่งเรียก import_batch() ตัวเดียวกับสคริปต์นำเข้า
-- - รูปปกอัปโหลดเข้า Storage ถัง covers (ทุกคนดูรูปได้ แต่อัปโหลดได้เฉพาะ admin)

set search_path = public, extensions;

-- ---------------------------------------------------------------------------
-- รายชื่อ admin
-- ---------------------------------------------------------------------------

create table if not exists admins (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  email      text not null,
  created_at timestamptz not null default now()
);

alter table admins enable row level security;

create or replace function is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from admins where user_id = auth.uid());
$$;

revoke all on function is_admin() from public, anon;
grant execute on function is_admin() to authenticated;

drop policy if exists "admin sees own row" on admins;
create policy "admin sees own row" on admins for select to authenticated using (user_id = auth.uid());
grant select on admins to authenticated;

-- ---------------------------------------------------------------------------
-- สิทธิ์ admin ในทุกตาราง (คนทั่วไปยังเห็นเฉพาะงาน "แสดง" เหมือนเดิม)
-- ---------------------------------------------------------------------------

do $$
declare t text;
begin
  foreach t in array array['venues', 'artists', 'events', 'event_times', 'event_artists', 'price_zones', 'submissions'] loop
    execute format('drop policy if exists "admin full access" on %I', t);
    execute format('create policy "admin full access" on %I for all to authenticated using (is_admin()) with check (is_admin())', t);
    execute format('grant select, insert, update, delete on %I to authenticated', t);
  end loop;
end $$;

grant usage on all sequences in schema public to authenticated;

drop policy if exists "admin reads change log" on change_log;
create policy "admin reads change log" on change_log for select to authenticated using (is_admin());
grant select on change_log to authenticated;

-- ประวัติการแก้ไขบันทึกอีเมลคนแก้ (เดิมบันทึกเป็นชื่อบทบาทฐานข้อมูล)
create or replace function log_change() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  ignored text[] := array['updated_at', 'first_date', 'last_date'];
begin
  if tg_op = 'UPDATE' and (to_jsonb(new) - ignored) = (to_jsonb(old) - ignored) then
    return null;
  end if;
  insert into change_log (changed_by, table_name, row_id, action, old_data, new_data)
  values (
    coalesce(auth.jwt() ->> 'email', current_user),
    tg_table_name,
    coalesce(to_jsonb(new) ->> 'id', to_jsonb(old) ->> 'id'),
    lower(tg_op),
    case when tg_op <> 'INSERT' then to_jsonb(old) end,
    case when tg_op <> 'DELETE' then to_jsonb(new) end
  );
  return null;
end $$;
revoke execute on function log_change() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- มุมมองสำหรับหน้า admin (เห็นทุกสถานะ เพราะ RLS ให้ admin เห็นทุกแถว)
-- ---------------------------------------------------------------------------

create or replace view admin_events with (security_invoker = true) as
select
  e.*,
  st_y(e.location::geometry) as lat,
  st_x(e.location::geometry) as lng,
  v.name_th as venue_name_th,
  c.label_th as category_label,
  coalesce((
    select jsonb_agg(jsonb_build_object(
             'start_date', t.start_date, 'end_date', t.end_date,
             'start_time', to_char(t.start_time, 'HH24:MI'),
             'end_time', to_char(t.end_time, 'HH24:MI'), 'note', t.note)
           order by t.start_date)
      from event_times t where t.event_id = e.id), '[]') as times,
  coalesce((select jsonb_agg(ea.artist_id) from event_artists ea where ea.event_id = e.id), '[]') as artist_ids
from events e
join venues v on v.id = e.venue_id
join categories c on c.id = e.category_id;

create or replace view admin_venues with (security_invoker = true) as
select v.*, st_y(v.location::geometry) as lat, st_x(v.location::geometry) as lng,
       (select count(*) from events e where e.venue_id = v.id)::int as event_count
from venues v;

create or replace view admin_artists with (security_invoker = true) as
select a.*, (select count(*) from event_artists ea where ea.artist_id = a.id)::int as event_count
from artists a;

revoke all on admin_events, admin_venues, admin_artists from anon;
grant select on admin_events, admin_venues, admin_artists to authenticated;

-- ---------------------------------------------------------------------------
-- นำเข้า/บันทึกงานจากหน้า admin (ใช้กติกาเดียวกับสคริปต์นำเข้า)
-- ---------------------------------------------------------------------------

create or replace function admin_import(p jsonb) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
begin
  if not is_admin() then
    raise exception 'ต้องเข้าสู่ระบบในฐานะ admin' using errcode = '42501';
  end if;
  return import_batch(p);
end $$;

revoke all on function admin_import(jsonb) from public, anon;
grant execute on function admin_import(jsonb) to authenticated;

-- ---------------------------------------------------------------------------
-- ที่เก็บรูปปก
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('covers', 'covers', true, 5242880, array['image/jpeg', 'image/png', 'image/webp', 'image/gif'])
on conflict (id) do nothing;

drop policy if exists "admin uploads covers" on storage.objects;
create policy "admin uploads covers" on storage.objects for insert to authenticated
  with check (bucket_id = 'covers' and public.is_admin());
drop policy if exists "admin updates covers" on storage.objects;
create policy "admin updates covers" on storage.objects for update to authenticated
  using (bucket_id = 'covers' and public.is_admin());
drop policy if exists "admin deletes covers" on storage.objects;
create policy "admin deletes covers" on storage.objects for delete to authenticated
  using (bucket_id = 'covers' and public.is_admin());

-- ---------------------------------------------------------------------------
-- เพิ่มตัวเองเป็น admin (ทำครั้งเดียว หลังสร้างบัญชีใน Authentication → Users)
--   insert into admins (user_id, email)
--   select id, email from auth.users where email = 'อีเมลของคุณ'
--   on conflict do nothing;
-- ---------------------------------------------------------------------------
