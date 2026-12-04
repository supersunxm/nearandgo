import { useEffect, useState } from 'react';
import { EVENTS, type EventItem } from './events';
import { SNAPSHOT, SNAPSHOT_DATE } from './snapshot';

// กุญแจแบบ publishable เปิดเผยได้ (อ่านได้เฉพาะงานที่ "แสดง" ตามกฎในฐานข้อมูล)
// เปลี่ยนได้ด้วยตัวแปร EXPO_PUBLIC_SUPABASE_URL / EXPO_PUBLIC_SUPABASE_KEY
const URL = process.env.EXPO_PUBLIC_SUPABASE_URL || 'https://biizsiuxzkiptyyzxkgb.supabase.co';
const KEY = process.env.EXPO_PUBLIC_SUPABASE_KEY || 'sb_publishable_7NXaKutjYexwR8WVFGXDXQ_vmd3TkUG';

export type Time = { start_date: string; end_date: string; start_time: string | null; end_time: string | null; note?: string | null };
export type Row = {
  id: string; external_id: string | null; title: string; category_id: string; category_label: string;
  description_th: string | null; venue_id: string; venue_name_th: string; floor_zone: string | null;
  lat: number | null; lng: number | null; is_free: boolean | null; price_min_thb: number | null;
  price_max_thb: number | null; registration: string | null; cover_image_url: string; source_url: string;
  ticket_url: string | null; status: string; checked_on: string | null; times: Time[];
  nearest_station?: string | null; price_note?: string | null; artists_text?: string | null;
  organizer?: string | null; artists?: { id: string; name: string }[];
};

export const SUPABASE = { url: URL, key: KEY };

export function toItem(r: Row): EventItem | null {
  const times = [...r.times].sort((a, b) => a.start_date.localeCompare(b.start_date));
  if (!times.length) return null;
  // หลายช่วง = งานที่จัดเฉพาะบางวัน
  const dates = times.length > 1
    ? times.flatMap((t) => (t.start_date === t.end_date ? [t.start_date] : expand(t.start_date, t.end_date)))
    : [];
  return {
    id: r.external_id ?? r.id,
    name: r.title,
    category: r.category_label,
    categoryId: r.category_id,
    venue: r.venue_name_th,
    venueId: r.venue_id,
    zone: r.floor_zone ?? '',
    lat: r.lat,
    lng: r.lng,
    startDate: times[0].start_date,
    endDate: times[times.length - 1].end_date,
    dates,
    startTime: times[0].start_time,
    endTime: times[0].end_time,
    isFree: r.is_free,
    priceMin: r.price_min_thb == null ? null : Number(r.price_min_thb),
    priceMax: r.price_max_thb == null ? null : Number(r.price_max_thb),
    registration: r.registration ?? '',
    sourceUrl: r.source_url,
    ticketUrl: r.ticket_url ?? '',
    imageUrl: r.cover_image_url,
    description: r.description_th ?? '',
    checkedOn: r.checked_on ?? '',
  };
}

function expand(from: string, to: string) {
  const out: string[] = [];
  for (let t = Date.parse(from); t <= Date.parse(to); t += 86400_000) out.push(new Date(t).toISOString().slice(0, 10));
  return out;
}

export async function fetchEvents(today: string): Promise<EventItem[]> {
  const q = `select=*&last_date=gte.${today}&status=neq.cancelled`;
  const res = await fetch(`${URL}/rest/v1/public_events?${q}`, { headers: { apikey: KEY } });
  if (!res.ok) throw new Error(`Supabase ${res.status}`);
  const rows = (await res.json()) as Row[];
  return rows.map(toItem).filter((e): e is EventItem => e != null);
}

/**
 * งานทั้งหมดจาก Supabase
 * ระหว่างโหลด (หรือถ้าโหลดไม่ได้) ใช้ข้อมูลชุดที่ติดมากับแอปไปก่อน หน้าจอจะได้ไม่ว่าง
 */
/** งานจากข้อมูลตอนสร้างเว็บ (snapshot) ถ้าไม่มีใช้ชุดที่ติดมากับแอป */
let initial: EventItem[] | null = null;
export function initialEvents(): EventItem[] {
  if (!initial) {
    // snapshot เก็บงานย้อนหลังไว้ทำหน้างานเก่า แต่รายการแสดงเฉพาะงานที่ยังไม่จบ
    const snap = (SNAPSHOT.events as Row[]).map(toItem).filter((e): e is EventItem => e != null && e.endDate >= SNAPSHOT_DATE);
    initial = snap.length ? snap : EVENTS;
  }
  return initial;
}

export function useEvents(today: string | null) {
  const [events, setEvents] = useState<EventItem[]>(initialEvents);
  const [source, setSource] = useState<'bundled' | 'live'>('bundled');
  useEffect(() => {
    if (!today) return;
    let alive = true;
    fetchEvents(today)
      .then((list) => {
        if (alive && list.length) { setEvents(list); setSource('live'); }
      })
      .catch(() => {});
    return () => { alive = false; };
  }, [today]);
  return { events, source };
}
