import { useEffect, useState } from 'react';
import { EVENTS, type EventItem } from './events';
import { SUPABASE, toItem, type Row } from './supabase';
import { SNAPSHOT, SNAPSHOT_DATE } from './snapshot';

/** งานพร้อมข้อมูลที่ใช้ค้น (ศิลปิน ชื่อสถานที่ภาษาอังกฤษ ผู้จัด) */
export type SearchEvent = EventItem & {
  artistIds: string[];
  artistNames: string[];
  venueEn: string;
  organizer: string;
  /** ข้อความรวมที่ใช้ค้น ทำให้เป็นรูปแบบเดียวกันแล้ว */
  hay: { name: string; artists: string; venue: string; other: string };
};
export type Artist = {
  id: string; name: string; aliases: string[]; genre: string | null;
  profile_image_url: string | null; instagram_url: string | null; facebook_url: string | null;
  key: string;
};
export type Venue = {
  id: string; name_th: string; name_en: string | null; aliases: string[];
  district: string | null; nearest_station: string | null; type: string; key: string;
};

/**
 * ทำข้อความให้เทียบกันได้: ตัวเล็ก ตัดช่องว่างและเครื่องหมาย ตัดวรรณยุกต์ละติน (é → e)
 * ภาษาไทยเก็บไว้ทั้งหมด เพราะคนพิมพ์ชื่อไทยแบบเว้นวรรคไม่ตรงกันบ่อย ("เซ็นทรัล เวิลด์" = "เซ็นทรัลเวิลด์")
 */
export function norm(s: string) {
  return s
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}฀-๿]+/gu, '');
}

/** แยกคำค้นเป็นคำ ทุกคำต้องเจอ (เช่น "scrubb พารากอน") */
export function terms(q: string) {
  return q.split(/\s+/).map(norm).filter(Boolean);
}

/** คะแนนความตรง: 0 = ไม่ตรง, ยิ่งมากยิ่งตรง (ชื่อขึ้นต้นด้วยคำค้น > ชื่อมีคำค้น > ช่องอื่นมีคำค้น) */
export function scoreEvent(e: SearchEvent, t: string[]) {
  let score = 0;
  for (const w of t) {
    if (e.hay.name.startsWith(w)) score += 6;
    else if (e.hay.name.includes(w)) score += 4;
    else if (e.hay.artists.includes(w)) score += 3;
    else if (e.hay.venue.includes(w)) score += 2;
    else if (e.hay.other.includes(w)) score += 1;
    else return 0;
  }
  return score;
}

export function scoreKey(key: string, name: string, t: string[]) {
  let score = 0;
  const n = norm(name);
  for (const w of t) {
    if (n.startsWith(w)) score += 3;
    else if (key.includes(w)) score += 1;
    else return 0;
  }
  return score;
}

type FullRow = Row & { venue_name_en?: string | null; district?: string | null };

function toSearch(r: FullRow): SearchEvent | null {
  const base = toItem(r);
  if (!base) return null;
  const linked = r.artists ?? [];
  const names = [...new Set([...linked.map((a) => a.name), ...(r.artists_text ?? '').split(/\s*[;,]\s*/).filter(Boolean)])];
  return withHay({
    ...base,
    artistIds: linked.map((a) => a.id),
    artistNames: names,
    venueEn: r.venue_name_en ?? '',
    organizer: r.organizer ?? '',
    hay: { name: '', artists: '', venue: '', other: '' },
  }, [r.district, r.nearest_station]);
}

function withHay(e: SearchEvent, extra: (string | null | undefined)[] = []): SearchEvent {
  e.hay = {
    name: norm(e.name),
    artists: norm(e.artistNames.join(' ')),
    venue: norm([e.venue, e.venueEn, e.zone].join(' ')),
    other: norm([e.category, e.organizer, ...extra].filter(Boolean).join(' ')),
  };
  return e;
}

async function get<T>(path: string): Promise<T> {
  const res = await fetch(`${SUPABASE.url}/rest/v1/${path}`, { headers: { apikey: SUPABASE.key } });
  if (!res.ok) throw new Error(`Supabase ${res.status}`);
  return (await res.json()) as T;
}

const EVENT_COLS = [
  'id', 'external_id', 'title', 'category_id', 'category_label', 'venue_id', 'venue_name_th', 'venue_name_en',
  'district', 'nearest_station', 'floor_zone', 'lat', 'lng', 'is_free', 'price_min_thb', 'price_max_thb',
  'registration', 'cover_image_url', 'source_url', 'ticket_url', 'status', 'checked_on', 'times', 'artists',
  'artists_text', 'organizer',
].join(',');

export const ARTIST_COLS = 'id,name,aliases,genre,profile_image_url,instagram_url,facebook_url';

/** งานของศิลปินคนหนึ่ง: ผูกกับศิลปินในฐานข้อมูลแล้ว หรือชื่อตรงกับรายชื่อศิลปินที่ต้นทางเขียนไว้ */
export function eventsOfArtist<E extends SearchEvent>(events: E[], a: Pick<Artist, 'id' | 'name'>): E[] {
  const n = norm(a.name);
  return events.filter((e) => e.artistIds.includes(a.id) || (n.length > 2 && e.hay.artists.includes(n)));
}

export type SearchData = {
  events: SearchEvent[];
  artists: Artist[];
  venues: Venue[];
  state: 'loading' | 'live' | 'offline';
};

const bundled = (): SearchEvent[] =>
  EVENTS.map((e) => withHay({ ...e, artistIds: [], artistNames: [], venueEn: '', organizer: '', hay: { name: '', artists: '', venue: '', other: '' } }));

/** ข้อมูลตอนสร้างเว็บ (snapshot) หน้าเว็บที่สร้างล่วงหน้าจึงมีเนื้อหาครบตั้งแต่แรก ถ้าไม่มีใช้ชุดที่ติดมากับแอป */
let snapCache: SearchData | null = null;
function fromSnapshot(): SearchData {
  if (snapCache) return snapCache;
  const events = (SNAPSHOT.events as FullRow[]).map(toSearch).filter((e): e is SearchEvent => e != null && e.endDate >= SNAPSHOT_DATE);
  if (!events.length) return { events: bundled(), artists: [], venues: [], state: 'loading' };
  const artists = SNAPSHOT.artists as Omit<Artist, 'key'>[];
  const venues = SNAPSHOT.venues as Omit<Venue, 'key'>[];
  snapCache = {
    events,
    artists: artists.map((a) => ({ ...a, aliases: a.aliases ?? [], key: norm([a.name, ...(a.aliases ?? [])].join(' ')) })),
    venues: venues.map((v) => ({ ...v, aliases: v.aliases ?? [], key: norm([v.name_th, v.name_en ?? '', ...(v.aliases ?? []), v.id].join(' ')) })),
    state: 'live',
  };
  return snapCache;
}

/** ข้อมูลทั้งหมดที่ใช้ค้น: งานที่ยังไม่จบ ศิลปิน และสถานที่ (โหลดครั้งเดียวตอนเปิดหน้า) */
export function useSearchData(today: string | null): SearchData {
  const [data, setData] = useState<SearchData>(fromSnapshot);
  useEffect(() => {
    if (!today) return;
    let alive = true;
    Promise.all([
      get<FullRow[]>(`public_events?select=${EVENT_COLS}&last_date=gte.${today}&status=neq.cancelled`),
      get<Omit<Artist, 'key'>[]>(`artists?select=${ARTIST_COLS}&order=name`),
      get<Omit<Venue, 'key'>[]>('venues?select=id,name_th,name_en,aliases,district,nearest_station,type&order=name_th'),
    ])
      .then(([rows, artists, venues]) => {
        if (!alive) return;
        setData({
          events: rows.map(toSearch).filter((e): e is SearchEvent => e != null),
          artists: artists.map((a) => ({ ...a, key: norm([a.name, ...a.aliases].join(' ')) })),
          venues: venues.map((v) => ({ ...v, key: norm([v.name_th, v.name_en ?? '', ...v.aliases, v.id].join(' ')) })),
          state: 'live',
        });
      })
      .catch(() => alive && setData((d) => ({ ...d, state: 'offline' })));
    return () => { alive = false; };
  }, [today]);
  return data;
}
