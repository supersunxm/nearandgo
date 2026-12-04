import type { EventItem } from './events';

/** เวลาไทย (UTC+7) ไม่ว่าเครื่องจะตั้งโซนเวลาอะไร */
export type BkkNow = { date: string; minutes: number; label: string };

const DAYS = ['อา.', 'จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.'];
const MONTHS = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];

export function bkkNow(at: Date = new Date()): BkkNow {
  const t = new Date(at.getTime() + 7 * 3600_000);
  const y = t.getUTCFullYear();
  const m = t.getUTCMonth();
  const d = t.getUTCDate();
  const hh = t.getUTCHours();
  const mm = t.getUTCMinutes();
  const date = `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  const label = `${DAYS[t.getUTCDay()]} ${d} ${MONTHS[m]} · ${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
  return { date, minutes: hh * 60 + mm, label };
}

export function thaiDate(iso: string) {
  const [y, m, d] = iso.split('-').map(Number);
  const wd = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return `${DAYS[wd]} ${d} ${MONTHS[m - 1]}`;
}

const toMin = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};

export function runsOn(e: EventItem, date: string) {
  if (e.dates.length) return e.dates.includes(date);
  return e.startDate <= date && date <= e.endDate;
}

export type Status =
  | { kind: 'live'; text: string; minsLeft: number | null }
  | { kind: 'later'; text: string; minsUntil: number }
  | { kind: 'allday'; text: string }
  | { kind: 'over' };

/** สถานะของงานในวันนี้ ณ เวลานี้ */
export function statusToday(e: EventItem, now: BkkNow): Status {
  const start = e.startTime ? toMin(e.startTime) : null;
  let end = e.endTime ? toMin(e.endTime) : null;
  if (end === 0) end = 24 * 60; // 00:00 = เที่ยงคืน
  if (start == null && end == null) return { kind: 'allday', text: 'วันนี้ ตามเวลาเปิดห้าง' };
  if (start != null && now.minutes < start) {
    return { kind: 'later', text: `เริ่ม ${e.startTime}`, minsUntil: start - now.minutes };
  }
  if (end != null && now.minutes >= end) return { kind: 'over' };
  if (end != null) return { kind: 'live', text: `เปิดอยู่ · ถึง ${e.endTime === '00:00' ? '24:00' : e.endTime}`, minsLeft: end - now.minutes };
  return { kind: 'live', text: `เริ่มแล้ว ${e.startTime}`, minsLeft: null };
}

/** วันถัดไปที่งานนี้มี (รวมวันนี้ถ้ายังไม่จบ) */
export function nextDate(e: EventItem, today: string): string | null {
  if (e.dates.length) return e.dates.find((d) => d > today) ?? null;
  if (e.startDate > today) return e.startDate;
  return null;
}

export function minsText(m: number) {
  if (m < 60) return `${m} นาที`;
  const h = Math.floor(m / 60);
  const r = m % 60;
  return r ? `${h} ชม. ${r} นาที` : `${h} ชม.`;
}

/** ข้อความเวลาแบบสั้นของงาน เทียบกับตอนนี้ (order ใช้เรียง: กำลังจัด → วันนี้ → วันถัดไป) */
export function whenText(e: EventItem, now: BkkNow): { text: string; live: boolean; order: string } {
  if (runsOn(e, now.date)) {
    const s = statusToday(e, now);
    if (s.kind === 'live') return { text: s.text, live: true, order: '0' };
    if (s.kind === 'later') return { text: `วันนี้ ${s.text}`, live: false, order: '1' };
    if (s.kind === 'allday') return { text: s.text, live: false, order: '0' };
  }
  const d = nextDate(e, now.date);
  if (!d) return { text: `ถึง ${thaiDate(e.endDate)}`, live: false, order: '9' };
  return { text: `${thaiDate(d)}${e.startTime ? ` ${e.startTime}` : ''}`, live: false, order: `2${d}` };
}
