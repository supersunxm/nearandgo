import raw from '../data/events.json';
import { getLocale, num, t } from '../i18n';
import { SNAPSHOT } from './snapshot';

export type EventItem = {
  id: string;
  name: string;
  category: string;
  /** รหัสหมวดจากฐานข้อมูล (music, art, ...) ข้อมูลจากชีตเดิมไม่มี */
  categoryId?: string;
  venue: string;
  venueId: string;
  zone: string;
  lat: number | null;
  lng: number | null;
  startDate: string;
  endDate: string;
  dates: string[];
  startTime: string | null;
  endTime: string | null;
  isFree: boolean | null;
  priceMin: number | null;
  priceMax: number | null;
  registration: string;
  sourceUrl: string;
  ticketUrl: string;
  imageUrl: string;
  description: string;
  checkedOn: string;
};

export const EVENTS = raw as EventItem[];

/** กลุ่มหมวดที่โชว์เป็นชิปบนหน้าแรก (รวมหมวดย่อยจากชีต) */
export const GROUPS = [
  { id: 'music', label: 'ดนตรี', cats: ['ดนตรี/คอนเสิร์ต', 'ปาร์ตี้/ดีเจ'] },
  { id: 'art', label: 'ศิลปะ', cats: ['นิทรรศการ/ศิลปะ'] },
  { id: 'popup', label: 'ป๊อปอัป', cats: ['ป๊อปอัป/แบรนด์', 'มีตแอนด์กรีต'] },
  { id: 'fest', label: 'เทศกาล', cats: ['เทศกาล/ตกแต่งในห้าง'] },
  { id: 'market', label: 'ตลาด', cats: ['ตลาด/ช้อปปิ้ง', 'โปรโมชัน'] },
  { id: 'class', label: 'เวิร์กช็อป', cats: ['เวิร์กช็อป', 'สัมมนา/ประชุม'] },
  { id: 'show', label: 'โชว์/กีฬา', cats: ['กีฬา/การแสดง'] },
] as const;

export type GroupId = (typeof GROUPS)[number]['id'];

const DB_GROUP: Record<string, GroupId> = {
  music: 'music', art: 'art', popup: 'popup', meet: 'popup', fest: 'fest', market: 'market',
  class: 'class', show: 'show', other: 'fest',
};

export function groupOf(e: EventItem): GroupId {
  if (e.categoryId && DB_GROUP[e.categoryId]) return DB_GROUP[e.categoryId];
  return (GROUPS.find((g) => (g.cats as readonly string[]).includes(e.category))?.id ?? 'fest') as GroupId;
}

/** ชื่อหมวดสั้นๆ สำหรับแสดงในแถว (แปลตามภาษา) */
export function shortCategory(e: EventItem) {
  return t(e.category.split('/')[0]);
}

/** ชื่อหมวดเต็ม (แปลตามภาษา) */
export const categoryLabel = (e: EventItem) => t(e.category);

export function priceLabel(e: EventItem): { text: string; free: boolean } {
  if (e.isFree === true) return { text: t('ฟรี'), free: true };
  if (e.priceMin != null) return { text: `฿${num(e.priceMin)}`, free: false };
  if (e.isFree === false) return { text: t('มีค่าเข้า'), free: false };
  return { text: t('ไม่ระบุ'), free: false };
}

/** ชื่อสถานที่แบบที่คนไทยเรียก */
export const VENUE_TH: Record<string, string> = {
  paragon: 'สยามพารากอน',
  siamcenter: 'สยามเซ็นเตอร์',
  siamdiscovery: 'สยามดิสคัฟเวอรี่',
  mbk: 'MBK',
  centralworld: 'เซ็นทรัลเวิลด์',
  centralembassy: 'เซ็นทรัล เอ็มบาสซี',
  bacc: 'หอศิลปกรุงเทพฯ',
};

/** ชื่อสถานที่แบบอังกฤษของสถานที่หลัก (ที่ไม่มีในนี้ใช้ name_en จากฐานข้อมูล) */
export const VENUE_EN: Record<string, string> = {
  paragon: 'Siam Paragon',
  siamcenter: 'Siam Center',
  siamdiscovery: 'Siam Discovery',
  mbk: 'MBK Center',
  centralworld: 'CentralWorld',
  centralembassy: 'Central Embassy',
  bacc: 'Bangkok Art and Culture Centre',
};

/** ชื่อสถานที่ตามภาษาปัจจุบัน: ไทย = ชื่อที่คนไทยเรียก · อังกฤษ = name_en (ถ้ายังไม่มีใช้ชื่อไทยแทน) */
export function venueName(venueId: string, fallback = ''): string {
  if (getLocale() === 'th') return VENUE_TH[venueId] ?? fallback;
  const hit = (SNAPSHOT.venues as { id: string; name_en?: string | null }[]).find((v) => v.id === venueId);
  return VENUE_EN[venueId] ?? hit?.name_en ?? VENUE_TH[venueId] ?? fallback;
}
