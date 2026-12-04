import { EVENTS, type EventItem } from './events';
import { SNAPSHOT } from './snapshot';
import { SUPABASE, toItem, type Row, type Time } from './supabase';

/** ข้อมูลเต็มของงานหนึ่งงาน สำหรับหน้ารายละเอียด */
export type EventDetail = EventItem & {
  times: Time[];
  artists: string[];
  /** ศิลปินที่ผูกกับฐานข้อมูลแล้ว (มีหน้าศิลปิน) */
  artistLinks: { id: string; name: string }[];
  station: string;
  priceNote: string;
  organizer: string;
};

/** ที่อยู่เว็บจริง ใช้ทำลิงก์แชร์และรูปตัวอย่างใน LINE / Facebook */
export const SITE_URL = (process.env.EXPO_PUBLIC_SITE_URL || 'https://nearandgo.vercel.app').replace(/\/$/, '');

export function toDetail(r: Row): EventDetail | null {
  const base = toItem(r);
  if (!base) return null;
  // ศิลปินที่ผูกกับฐานข้อมูลแล้วใช้ชื่อนั้น ถ้ายังไม่ผูกใช้ข้อความจากต้นทาง
  const linked = (r.artists ?? []).map((a) => a.name);
  const fromText = (r.artists_text ?? '').split(/\s*[;,]\s*/).map((s) => s.trim()).filter(Boolean);
  return {
    ...base,
    times: [...r.times].sort((a, b) => a.start_date.localeCompare(b.start_date)),
    artists: fromText.length >= linked.length ? fromText : linked,
    artistLinks: r.artists ?? [],
    station: r.nearest_station ?? '',
    priceNote: r.price_note ?? '',
    organizer: r.organizer ?? '',
  };
}

/** ข้อมูลชุดที่ติดมากับแอป ใช้เมื่อโหลดจากฐานข้อมูลไม่ได้ */
export function bundledDetail(id: string): EventDetail | null {
  const e = EVENTS.find((x) => x.id === id);
  if (!e) return null;
  const times: Time[] = e.dates.length
    ? e.dates.map((d) => ({ start_date: d, end_date: d, start_time: e.startTime, end_time: e.endTime }))
    : [{ start_date: e.startDate, end_date: e.endDate, start_time: e.startTime, end_time: e.endTime }];
  return { ...e, times, artists: [], artistLinks: [], station: '', priceNote: '', organizer: '' };
}

async function query(q: string): Promise<Row[]> {
  const res = await fetch(`${SUPABASE.url}/rest/v1/public_events?${q}`, { headers: { apikey: SUPABASE.key } });
  if (!res.ok) throw new Error(`Supabase ${res.status}`);
  return (await res.json()) as Row[];
}

/** งานเดียวตามรหัส (เช่น BKK-2612-013) คืน null ถ้าไม่มีหรือถูกซ่อน */
export async function fetchDetail(id: string): Promise<EventDetail | null> {
  // งานที่ไม่มีรหัสภายนอก (external_id) ใช้รหัสในฐานข้อมูล (uuid) เป็นลิงก์แทน จึงต้องหาได้ทั้งสองแบบ
  const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
  const v = encodeURIComponent(id);
  const rows = await query(`select=*&${uuid ? `or=(external_id.eq.${v},id.eq.${v})` : `external_id=eq.${v}`}&limit=1`);
  return rows[0] ? toDetail(rows[0]) : null;
}

/**
 * ทุกงานจากข้อมูลตอนสร้างเว็บ (snapshot) ใช้ทำหน้าของแต่ละงานล่วงหน้า
 * และวาดเนื้อหารอบแรกของหน้า ถ้า snapshot ว่าง ใช้ชุดที่ติดมากับแอป
 */
let buildCache: Map<string, EventDetail> | null = null;

export function snapshotDetails(): Map<string, EventDetail> {
  if (buildCache) return buildCache;
  const map = new Map<string, EventDetail>();
  for (const r of SNAPSHOT.events) {
    const d = toDetail(r);
    if (d) map.set(d.id, d);
  }
  if (!map.size) {
    for (const e of EVENTS) {
      const d = bundledDetail(e.id);
      if (d) map.set(d.id, d);
    }
  }
  buildCache = map;
  return map;
}

export const snapshotDetail = (id: string) => snapshotDetails().get(id) ?? null;

export async function loadAllForBuild(): Promise<Map<string, EventDetail>> {
  return snapshotDetails();
}
