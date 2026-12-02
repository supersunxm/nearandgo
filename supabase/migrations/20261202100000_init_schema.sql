-- NearandGO: โครงฐานข้อมูลชุดแรก (Supabase / Postgres + PostGIS)
--
-- ตารางหลัก
--   categories     หมวดงาน (ดนตรี ศิลปะ ป๊อปอัป ...)
--   venues         สถานที่ (ห้าง หอศิลป์ ฮอลล์ ...) พร้อมพิกัด
--   artists        ศิลปิน / วง
--   events         งานแต่ละงาน
--   event_times    วันและเวลาที่งานจัดจริง (1 งานมีได้หลายช่วง)
--   event_artists  ศิลปินคนไหนอยู่งานไหน
--   price_zones    ราคาแต่ละโซนบัตร (ยังไม่บังคับกรอก)
-- ตารางหลังบ้าน
--   submissions    งานที่ผู้จัดส่งเข้ามาผ่านฟอร์ม (รอตรวจ)
--   change_log     ประวัติการแก้ไข
--
-- เวลาทั้งหมดเป็นเวลาไทย (Asia/Bangkok)
-- ผู้ใช้ทั่วไปอ่านได้เฉพาะงานที่ publish_status = 'published' (แสดง)
-- การเขียนข้อมูลทำผ่านสคริปต์นำเข้าด้วยกุญแจ service role เท่านั้น

create schema if not exists extensions;
create extension if not exists postgis with schema extensions;
create extension if not exists pgcrypto with schema extensions;

set search_path = public, extensions;

-- ---------------------------------------------------------------------------
-- ค่าที่เลือกได้
-- ---------------------------------------------------------------------------

-- สถานะเผยแพร่: แสดง / รอตรวจ / ซ่อน
create type publish_status as enum ('published', 'review', 'hidden');
-- สถานะของงานเอง: ปกติ / ยกเลิก / เลื่อน
create type event_status as enum ('scheduled', 'cancelled', 'postponed');
-- ประเภทสถานที่
create type venue_type as enum ('mall', 'gallery', 'hall', 'park', 'bar', 'other');
-- สถานะบัตรในโซน
create type ticket_status as enum ('available', 'low', 'sold_out');

-- ---------------------------------------------------------------------------
-- ฟังก์ชันช่วย
-- ---------------------------------------------------------------------------

create or replace function set_updated_at() returns trigger
language plpgsql set search_path = public as $$
begin
  new.updated_at = now();
  return new;
end $$;

-- ---------------------------------------------------------------------------
-- หมวดงาน
-- ---------------------------------------------------------------------------

create table categories (
  id         text primary key,                 -- music, art, ...
  label_th   text not null,
  sort_order int  not null default 0
);

insert into categories (id, label_th, sort_order) values
  ('music',  'ดนตรี',       1),
  ('art',    'ศิลปะ',       2),
  ('popup',  'ป๊อปอัป',     3),
  ('meet',   'มีตแฟน',      4),
  ('fest',   'เทศกาล',      5),
  ('market', 'ตลาด',        6),
  ('class',  'เวิร์กช็อป',  7),
  ('show',   'โชว์/กีฬา',   8),
  ('other',  'อื่นๆ',       9);

-- ---------------------------------------------------------------------------
-- สถานที่
-- ---------------------------------------------------------------------------

create table venues (
  id              text primary key,             -- เช่น paragon, centralworld
  name_th         text not null,
  name_en         text,
  aliases         text[] not null default '{}', -- ชื่ออื่นที่ใช้จับคู่ตอนนำเข้า
  type            venue_type not null default 'other',
  address         text,
  district        text,                         -- ย่าน เช่น สยาม
  location        geography(Point, 4326),       -- พิกัด
  nearest_station text,                         -- เช่น BTS สยาม
  opening_hours   text,                         -- เช่น 10:00–22:00
  website         text,
  cover_image_url text,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create index venues_location_idx on venues using gist (location);
create trigger venues_updated_at before update on venues
  for each row execute function set_updated_at();

-- ---------------------------------------------------------------------------
-- ศิลปิน
-- ---------------------------------------------------------------------------

create table artists (
  id                text primary key,           -- slug เช่น scrubb
  name              text not null,
  aliases           text[] not null default '{}',
  genre             text,
  instagram_url     text,
  facebook_url      text,
  profile_image_url text,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

create trigger artists_updated_at before update on artists
  for each row execute function set_updated_at();

-- ---------------------------------------------------------------------------
-- งาน
-- ---------------------------------------------------------------------------

create table events (
  id                      uuid primary key default gen_random_uuid(),
  import_key              text not null unique, -- กุญแจกันนำเข้าซ้ำ
  external_id             text unique,          -- รหัสจากชีต เช่น BKK-2612-001
  title                   text not null,
  category_id             text not null references categories (id),
  category_original       text,                 -- คำหมวดเดิมจากต้นทาง
  description_th          text,
  venue_id                text not null references venues (id),
  floor_zone              text,                 -- จุดในสถานที่ เช่น ลาน Parc Paragon ชั้น M
  location                geography(Point, 4326), -- ถ้าไม่ใส่ ใช้พิกัดของสถานที่
  is_free                 boolean,              -- true เฉพาะเมื่อต้นทางบอกว่าฟรี / null = ไม่ระบุ
  price_min_thb           numeric(10, 2),
  price_max_thb           numeric(10, 2),
  price_note              text,
  registration            text,                 -- ต้องลงทะเบียน/จองรอบไหม
  artists_text            text,                 -- รายชื่อศิลปินตามต้นทาง (ข้อความดิบ)
  organizer               text,
  cover_image_url         text not null,        -- รูปปก (ต้องมี)
  cover_image_source_page text,                 -- หน้าที่เจอรูป
  source_url              text not null,        -- ลิงก์ต้นทาง (ต้องมี)
  ticket_url              text,
  status                  event_status   not null default 'scheduled',
  publish_status          publish_status not null default 'review',
  confidence              text,                 -- ความมั่นใจของข้อมูล
  check_note              text,
  checked_on              date,                 -- วันที่คนตรวจล่าสุด
  fetched_at              timestamptz,          -- วันที่ Gemini ดึงมา
  first_date              date,                 -- คำนวณอัตโนมัติจาก event_times
  last_date               date,                 -- คำนวณอัตโนมัติจาก event_times
  created_at              timestamptz not null default now(),
  updated_at              timestamptz not null default now(),
  constraint price_order check (price_max_thb is null or price_min_thb is null or price_max_thb >= price_min_thb),
  constraint price_positive check (coalesce(price_min_thb, 0) >= 0)
);

create index events_venue_idx    on events (venue_id);
create index events_category_idx on events (category_id);
create index events_dates_idx    on events (publish_status, last_date, first_date);
create index events_location_idx on events using gist (location);
create trigger events_updated_at before update on events
  for each row execute function set_updated_at();

-- วันและเวลาที่จัด
-- 1 แถว = ช่วงวันที่ start_date ถึง end_date เปิดทุกวันตามเวลา start_time–end_time
-- งานที่จัดเฉพาะบางวัน (specific_dates) = หลายแถว แถวละ 1 วัน
create table event_times (
  id         bigint generated always as identity primary key,
  event_id   uuid not null references events (id) on delete cascade,
  start_date date not null,
  end_date   date not null,
  start_time time,           -- null = ไม่ระบุเวลา
  end_time   time,
  note       text,           -- เช่น รอบโชว์แสงสี
  constraint date_order check (end_date >= start_date)
);

create index event_times_event_idx on event_times (event_id);
create index event_times_dates_idx on event_times (start_date, end_date);

-- เก็บวันแรก/วันสุดท้ายไว้ที่ตาราง events ให้ค้นหาเร็ว
create or replace function refresh_event_dates() returns trigger
language plpgsql set search_path = public as $$
declare
  eid uuid := coalesce(new.event_id, old.event_id);
begin
  update events e
     set first_date = t.first_date, last_date = t.last_date
    from (select min(start_date) first_date, max(end_date) last_date
            from event_times where event_id = eid) t
   where e.id = eid
     and (e.first_date, e.last_date) is distinct from (t.first_date, t.last_date);
  return null;
end $$;

create trigger event_times_refresh after insert or update or delete on event_times
  for each row execute function refresh_event_dates();

create table event_artists (
  event_id  uuid not null references events (id) on delete cascade,
  artist_id text not null references artists (id) on delete cascade,
  primary key (event_id, artist_id)
);

create index event_artists_artist_idx on event_artists (artist_id);

create table price_zones (
  id        bigint generated always as identity primary key,
  event_id  uuid not null references events (id) on delete cascade,
  zone_name text not null,
  price_thb numeric(10, 2) not null check (price_thb >= 0),
  status    ticket_status,
  seat_map_url text,
  sort_order int not null default 0
);

create index price_zones_event_idx on price_zones (event_id);

-- ---------------------------------------------------------------------------
-- หลังบ้าน
-- ---------------------------------------------------------------------------

create table submissions (
  id             uuid primary key default gen_random_uuid(),
  created_at     timestamptz not null default now(),
  submitter_name text,
  contact        text,
  payload        jsonb not null,               -- ข้อมูลงานตามที่กรอกในฟอร์ม
  consent_data   boolean not null default false, -- ยินยอมให้ใช้ข้อมูล
  consent_image  boolean not null default false, -- ยินยอมให้ใช้รูป
  status         text not null default 'new' check (status in ('new', 'approved', 'rejected')),
  event_id       uuid references events (id) on delete set null,
  reviewer_note  text
);

create table change_log (
  id         bigint generated always as identity primary key,
  changed_at timestamptz not null default now(),
  changed_by text not null default current_user,
  table_name text not null,
  row_id     text not null,
  action     text not null,
  old_data   jsonb,
  new_data   jsonb
);

create index change_log_row_idx on change_log (table_name, row_id);

create or replace function log_change() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  -- ช่องที่ระบบคำนวณเอง ไม่นับเป็นการแก้ไข
  ignored text[] := array['updated_at', 'first_date', 'last_date'];
begin
  if tg_op = 'UPDATE' and (to_jsonb(new) - ignored) = (to_jsonb(old) - ignored) then
    return null;
  end if;
  insert into change_log (table_name, row_id, action, old_data, new_data)
  values (
    tg_table_name,
    coalesce(to_jsonb(new) ->> 'id', to_jsonb(old) ->> 'id'),
    lower(tg_op),
    case when tg_op <> 'INSERT' then to_jsonb(old) end,
    case when tg_op <> 'DELETE' then to_jsonb(new) end
  );
  return null;
end $$;

-- บันทึกเฉพาะการแก้และลบ (การเพิ่มแถวใหม่ดูจาก created_at ได้อยู่แล้ว)
create trigger events_log  after update or delete on events  for each row execute function log_change();
create trigger venues_log  after update or delete on venues  for each row execute function log_change();
create trigger artists_log after update or delete on artists for each row execute function log_change();

-- ---------------------------------------------------------------------------
-- สิ่งที่แอปและเว็บเรียกใช้
-- ---------------------------------------------------------------------------

-- งานที่แสดงได้ พร้อมข้อมูลสถานที่และพิกัด
create or replace view public_events with (security_invoker = true) as
select
  e.id, e.external_id, e.title, e.category_id, c.label_th as category_label,
  e.description_th, e.venue_id, v.name_th as venue_name_th, v.name_en as venue_name_en,
  v.district, v.nearest_station, e.floor_zone,
  st_y(coalesce(e.location, v.location)::geometry) as lat,
  st_x(coalesce(e.location, v.location)::geometry) as lng,
  e.is_free, e.price_min_thb, e.price_max_thb, e.price_note, e.registration,
  e.artists_text, e.organizer, e.cover_image_url, e.source_url, e.ticket_url,
  e.status, e.first_date, e.last_date, e.checked_on,
  coalesce((
    select jsonb_agg(jsonb_build_object(
             'start_date', t.start_date, 'end_date', t.end_date,
             'start_time', to_char(t.start_time, 'HH24:MI'),
             'end_time', to_char(t.end_time, 'HH24:MI'), 'note', t.note)
           order by t.start_date)
      from event_times t where t.event_id = e.id), '[]') as times,
  coalesce((
    select jsonb_agg(jsonb_build_object('id', a.id, 'name', a.name) order by a.name)
      from event_artists ea join artists a on a.id = ea.artist_id
     where ea.event_id = e.id), '[]') as artists
from events e
join venues v on v.id = e.venue_id
join categories c on c.id = e.category_id
where e.publish_status = 'published';

-- งานใกล้ฉัน: งานที่จัดในวันที่กำหนด ภายในรัศมี (เมตร) เรียงจากใกล้ไปไกล
-- ตำแหน่งผู้ใช้ใช้คำนวณอย่างเดียว ไม่ถูกบันทึกไว้
create or replace function events_near(
  p_lat double precision,
  p_lng double precision,
  p_radius_m integer default 1000,
  p_on date default (now() at time zone 'Asia/Bangkok')::date
)
returns table (event_id uuid, distance_m integer)
language sql stable security invoker set search_path = public, extensions as $$
  select e.id,
         round(st_distance(coalesce(e.location, v.location),
                           st_point(p_lng, p_lat, 4326)::geography))::int
    from events e
    join venues v on v.id = e.venue_id
   where e.publish_status = 'published'
     and e.status <> 'cancelled'
     and e.first_date <= p_on and e.last_date >= p_on
     and exists (select 1 from event_times t
                  where t.event_id = e.id and p_on between t.start_date and t.end_date)
     and st_dwithin(coalesce(e.location, v.location),
                    st_point(p_lng, p_lat, 4326)::geography, p_radius_m)
   order by 2;
$$;

-- ---------------------------------------------------------------------------
-- สิทธิ์การเข้าถึง (Row Level Security)
-- ---------------------------------------------------------------------------

alter table categories    enable row level security;
alter table venues        enable row level security;
alter table artists       enable row level security;
alter table events        enable row level security;
alter table event_times   enable row level security;
alter table event_artists enable row level security;
alter table price_zones   enable row level security;
alter table submissions   enable row level security;
alter table change_log    enable row level security;

-- ทุกคนอ่านหมวด สถานที่ ศิลปินได้
create policy "public read categories" on categories for select to anon, authenticated using (true);
create policy "public read venues" on venues     for select to anon, authenticated using (true);
create policy "public read artists" on artists    for select to anon, authenticated using (true);

-- อ่านได้เฉพาะงานที่ "แสดง"
create policy "public read published events" on events for select to anon, authenticated
  using (publish_status = 'published');
create policy "public read event times" on event_times for select to anon, authenticated
  using (exists (select 1 from events e where e.id = event_id and e.publish_status = 'published'));
create policy "public read event artists" on event_artists for select to anon, authenticated
  using (exists (select 1 from events e where e.id = event_id and e.publish_status = 'published'));
create policy "public read price zones" on price_zones for select to anon, authenticated
  using (exists (select 1 from events e where e.id = event_id and e.publish_status = 'published'));

-- ฟอร์ม "แจ้งงานของคุณ": ส่งได้ แต่อ่านของคนอื่นไม่ได้
create policy "anyone can submit an event" on submissions for insert to anon, authenticated
  with check (status = 'new' and event_id is null and reviewer_note is null);

-- change_log ไม่มี policy = ผู้ใช้ทั่วไปอ่าน/เขียนไม่ได้ (service role เท่านั้น)

-- สิทธิ์ระดับตาราง (RLS ด้านบนกรองแถวอีกชั้น)
grant usage on schema public to anon, authenticated;
grant select on categories, venues, artists, events, event_times, event_artists, price_zones to anon, authenticated;
grant insert on submissions to anon, authenticated;
grant usage on schema extensions to anon, authenticated; -- ให้ใช้ฟังก์ชันแผนที่ (PostGIS) ได้
grant select on public_events to anon, authenticated;
grant execute on function events_near(double precision, double precision, integer, date) to anon, authenticated;
