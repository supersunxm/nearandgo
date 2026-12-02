-- ฟังก์ชันนำเข้าข้อมูลทีละชุด (สถานที่ ศิลปิน งาน) จาก JSON ที่ scripts/db/import.mjs สร้าง
-- เรียกได้เฉพาะเจ้าของฐานข้อมูล / service role (ผู้ใช้ทั่วไปเรียกไม่ได้)
--
-- กติกา
-- - สถานที่/ศิลปิน: เพิ่มใหม่หรืออัปเดตตาม id
-- - งาน: จับคู่ด้วย import_key ถ้ามีอยู่แล้วจะอัปเดต แต่ไม่ทับสถานะเผยแพร่ที่คนตรวจตั้งไว้
--   เว้นแต่ไฟล์ระบุสถานะมาเอง (publish_explicit)
-- - วันเวลาและศิลปินของงานจะถูกแทนที่ทั้งชุดทุกครั้ง
-- - ทั้งหมดอยู่ในคำสั่งเดียว ถ้าพังกลางทางจะไม่มีอะไรถูกเปลี่ยน

create or replace function import_batch(p jsonb) returns jsonb
language plpgsql security invoker set search_path = public, extensions as $$
declare
  e jsonb;
  eid uuid;
  was_new boolean;
  n_new int := 0;
  n_updated int := 0;
  n_venues int := 0;
  n_artists int := 0;
begin
  insert into venues as v (id, name_th, name_en, aliases, type, address, district, location,
                           nearest_station, opening_hours, website, cover_image_url)
  select x.id, x.name_th, x.name_en, coalesce(x.aliases, '{}'), x.type, x.address, x.district,
         case when x.lat is not null then st_point(x.lng, x.lat, 4326)::geography end,
         x.nearest_station, x.opening_hours, x.website, x.cover_image_url
    from jsonb_to_recordset(coalesce(p -> 'venues', '[]')) as x(
           id text, name_th text, name_en text, aliases text[], type venue_type, address text,
           district text, lat float8, lng float8, nearest_station text, opening_hours text,
           website text, cover_image_url text)
  on conflict (id) do update set
    name_th = excluded.name_th, name_en = excluded.name_en, aliases = excluded.aliases,
    type = excluded.type, location = excluded.location,
    address = coalesce(excluded.address, v.address),
    district = coalesce(excluded.district, v.district),
    nearest_station = coalesce(excluded.nearest_station, v.nearest_station),
    opening_hours = coalesce(excluded.opening_hours, v.opening_hours),
    website = coalesce(excluded.website, v.website),
    cover_image_url = coalesce(excluded.cover_image_url, v.cover_image_url);
  get diagnostics n_venues = row_count;

  insert into artists as a (id, name, aliases, genre, instagram_url, facebook_url, profile_image_url)
  select x.id, x.name, coalesce(x.aliases, '{}'), x.genre, x.instagram_url, x.facebook_url, x.profile_image_url
    from jsonb_to_recordset(coalesce(p -> 'artists', '[]')) as x(
           id text, name text, aliases text[], genre text, instagram_url text,
           facebook_url text, profile_image_url text)
  on conflict (id) do update set
    name = excluded.name, aliases = excluded.aliases,
    genre = coalesce(excluded.genre, a.genre),
    instagram_url = coalesce(excluded.instagram_url, a.instagram_url),
    facebook_url = coalesce(excluded.facebook_url, a.facebook_url),
    profile_image_url = coalesce(excluded.profile_image_url, a.profile_image_url);
  get diagnostics n_artists = row_count;

  for e in select * from jsonb_array_elements(coalesce(p -> 'events', '[]')) loop
    insert into events as ev (
      import_key, external_id, title, category_id, category_original, description_th, venue_id,
      floor_zone, location, is_free, price_min_thb, price_max_thb, price_note, registration,
      artists_text, organizer, cover_image_url, cover_image_source_page, source_url, ticket_url,
      status, publish_status, confidence, check_note, checked_on, fetched_at)
    values (
      e ->> 'import_key', e ->> 'external_id', e ->> 'title', e ->> 'category_id',
      e ->> 'category_original', e ->> 'description_th', e ->> 'venue_id', e ->> 'floor_zone',
      case when e ? 'lat' and e ->> 'lat' is not null
           then st_point((e ->> 'lng')::float8, (e ->> 'lat')::float8, 4326)::geography end,
      (e ->> 'is_free')::boolean, (e ->> 'price_min_thb')::numeric, (e ->> 'price_max_thb')::numeric,
      e ->> 'price_note', e ->> 'registration', e ->> 'artists_text', e ->> 'organizer',
      e ->> 'cover_image_url', e ->> 'cover_image_source_page', e ->> 'source_url', e ->> 'ticket_url',
      coalesce((e ->> 'status')::event_status, 'scheduled'),
      coalesce((e ->> 'publish_status')::publish_status, 'review'),
      e ->> 'confidence', e ->> 'check_note', (e ->> 'checked_on')::date,
      ((e ->> 'fetched_at')::timestamp at time zone 'Asia/Bangkok'))
    on conflict (import_key) do update set
      external_id = excluded.external_id, title = excluded.title, category_id = excluded.category_id,
      category_original = excluded.category_original, description_th = excluded.description_th,
      venue_id = excluded.venue_id, floor_zone = excluded.floor_zone, location = excluded.location,
      is_free = excluded.is_free, price_min_thb = excluded.price_min_thb,
      price_max_thb = excluded.price_max_thb, price_note = excluded.price_note,
      registration = excluded.registration, artists_text = excluded.artists_text,
      organizer = excluded.organizer, cover_image_url = excluded.cover_image_url,
      cover_image_source_page = excluded.cover_image_source_page, source_url = excluded.source_url,
      ticket_url = excluded.ticket_url, status = excluded.status,
      publish_status = case when coalesce((e ->> 'publish_explicit')::boolean, false)
                            then excluded.publish_status else ev.publish_status end,
      confidence = excluded.confidence, check_note = excluded.check_note,
      checked_on = excluded.checked_on, fetched_at = excluded.fetched_at
    returning id, (xmax = 0) into eid, was_new;

    if was_new then n_new := n_new + 1; else n_updated := n_updated + 1; end if;

    delete from event_times where event_id = eid;
    insert into event_times (event_id, start_date, end_date, start_time, end_time)
    select eid, t.start_date, t.end_date, t.start_time, t.end_time
      from jsonb_to_recordset(e -> 'times') as t(start_date date, end_date date, start_time time, end_time time);

    delete from event_artists where event_id = eid;
    insert into event_artists (event_id, artist_id)
    select eid, x from jsonb_array_elements_text(coalesce(e -> 'artist_ids', '[]')) as x;
  end loop;

  return jsonb_build_object('venues', n_venues, 'artists', n_artists,
                            'events_new', n_new, 'events_updated', n_updated);
end $$;

revoke all on function import_batch(jsonb) from public, anon, authenticated;
