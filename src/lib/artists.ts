import { SNAPSHOT } from './snapshot';
import { SUPABASE } from './supabase';
import { ARTIST_COLS, type Artist } from './search';

/**
 * ทำที่อยู่รูปให้ใช้ได้: เว้นวรรคในชื่อไฟล์ต้องเข้ารหัส
 * รูปจาก Wikimedia (Special:FilePath) ขอขนาดย่อได้ จะได้ไม่โหลดรูปต้นฉบับหลาย MB
 */
export function photoUrl(url: string | null | undefined, width: number): string {
  if (!url) return '';
  let u = url.trim();
  if (/\s/.test(u)) u = u.replace(/\s/g, '%20');
  if (/commons\.wikimedia\.org\/wiki\/Special:FilePath\//.test(u) && !/[?&]width=/.test(u)) {
    u += `${u.includes('?') ? '&' : '?'}width=${width}`;
  }
  return u;
}

/** กลุ่มแนวเพลงสำหรับชิปกรอง (ข้อมูลแนวเพลงจากต้นทางเป็นข้อความอิสระ เช่น "Pop / R&B / Soul") */
export const GENRE_GROUPS: { id: string; label: string; test: RegExp }[] = [
  { id: 'tpop', label: 'T-Pop', test: /t-pop/i },
  { id: 'pop', label: 'ป็อป', test: /pop/i },
  { id: 'rock', label: 'ร็อก / อินดี้', test: /rock|indie/i },
  { id: 'rnb', label: 'ฮิปฮอป / R&B', test: /hip-hop|rap|r&b|soul|funk/i },
  { id: 'lukthung', label: 'ลูกทุ่ง / เพื่อชีวิต', test: /luk thung|phleng/i },
  { id: 'kj', label: 'K-Pop / J-Pop', test: /k-pop|j-pop/i },
  { id: 'actor', label: 'นักแสดง', test: /actor/i },
];

/** ศิลปินทั้งหมด (ใช้ตอนสร้างเว็บ ทำหน้าล่วงหน้าและลิงก์แชร์) */
let buildCache: Map<string, Artist> | null = null;
export async function loadArtistsForBuild(): Promise<Map<string, Artist>> {
  if (buildCache) return buildCache;
  // ใช้ข้อมูลตอนสร้างเว็บ (snapshot) ก่อน ถ้าว่างค่อยดึงจากฐานข้อมูล
  let list = SNAPSHOT.artists as Omit<Artist, 'key'>[];
  try {
    if (!list.length) {
      const res = await fetch(`${SUPABASE.url}/rest/v1/artists?select=${ARTIST_COLS}&order=name`, { headers: { apikey: SUPABASE.key } });
      if (res.ok) list = await res.json();
    }
  } catch {
    // ฐานข้อมูลติดต่อไม่ได้ตอน build: หน้าศิลปินยังเปิดได้ แค่ลิงก์แชร์ไม่มีชื่อ/รูป
  }
  buildCache = new Map(list.map((a) => [a.id, { ...a, key: '' }]));
  return buildCache;
}
