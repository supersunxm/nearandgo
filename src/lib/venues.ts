import { useEffect, useState } from 'react';
import { getLocale, t } from '../i18n';
import { EVENTS } from './events';
import { SNAPSHOT } from './snapshot';
import { SUPABASE } from './supabase';

export type VenueType = 'mall' | 'gallery' | 'hall' | 'park' | 'other';

export type Venue = {
  id: string;
  name: string;
  nameEn: string;
  aliases: string[];
  type: VenueType;
  address: string;
  district: string;
  station: string;
  hours: string;
  website: string;
  imageUrl: string;
  lat: number | null;
  lng: number | null;
};

type VenueRow = {
  id: string;
  name_th: string;
  name_en: string | null;
  aliases: string[] | null;
  type: string;
  address: string | null;
  district: string | null;
  nearest_station: string | null;
  opening_hours: string | null;
  website: string | null;
  cover_image_url: string | null;
  location: string | null;
};

/** ชื่อประเภทสถานที่: label สั้นใช้บนชิป, long ใช้บนรายการ */
export const VENUE_TYPES: { id: VenueType; label: string; long: string }[] = [
  { id: 'mall', label: 'ห้าง', long: 'ห้างสรรพสินค้า' },
  { id: 'gallery', label: 'หอศิลป์', long: 'หอศิลป์ / พิพิธภัณฑ์' },
  { id: 'hall', label: 'ฮอลล์', long: 'ฮอลล์ / โรงละคร' },
  { id: 'park', label: 'สวน', long: 'สวน' },
  { id: 'other', label: 'อื่นๆ', long: 'ตลาด / ย่าน / อื่นๆ' },
];

export const venueTypeLong = (type: VenueType) => t(VENUE_TYPES.find((x) => x.id === type)?.long ?? '');
export const venueTypeLabel = (type: VenueType) => t(VENUE_TYPES.find((x) => x.id === type)?.label ?? '');

/** ชื่อสถานที่ตามภาษา: อังกฤษใช้ name_en (ถ้ามี) · ชื่ออีกภาษาเป็นชื่อรอง */
export const venueTitle = (v: { name: string; nameEn: string }) => (getLocale() !== 'th' && v.nameEn ? v.nameEn : v.name);
export const venueAlt = (v: { name: string; nameEn: string }) => (getLocale() !== 'th' ? (v.nameEn ? v.name : '') : v.nameEn);

/**
 * ฐานข้อมูลส่งพิกัด (PostGIS) มาเป็นรหัส EWKB ฐานสิบหก เช่น 0101000020E6100000…
 * ถอดค่า lng, lat (ทศนิยม 64 บิต little-endian) จากหลัง header 9 ไบต์
 */
export function parsePoint(hex: string | null): { lat: number; lng: number } | null {
  if (!hex || hex.length < 50 || !/^[0-9a-fA-F]+$/.test(hex)) return null;
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < bytes.length; i++) bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  if (bytes[0] !== 1) return null; // รองรับเฉพาะ little-endian
  const view = new DataView(bytes.buffer);
  const hasSrid = (view.getUint32(1, true) & 0x20000000) !== 0;
  const off = hasSrid ? 9 : 5;
  const lng = view.getFloat64(off, true);
  const lat = view.getFloat64(off + 8, true);
  if (!isFinite(lat) || !isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
  return { lat, lng };
}

const asType = (s: string): VenueType => (VENUE_TYPES.some((x) => x.id === s) ? (s as VenueType) : 'other');

export function toVenue(r: VenueRow): Venue {
  const p = parsePoint(r.location);
  return {
    id: r.id,
    name: r.name_th,
    nameEn: r.name_en ?? '',
    aliases: r.aliases ?? [],
    type: asType(r.type),
    address: r.address ?? '',
    district: r.district ?? '',
    station: r.nearest_station ?? '',
    hours: r.opening_hours ?? '',
    website: r.website ?? '',
    imageUrl: r.cover_image_url ?? '',
    lat: p?.lat ?? null,
    lng: p?.lng ?? null,
  };
}

const SELECT = 'id,name_th,name_en,aliases,type,address,district,nearest_station,opening_hours,website,cover_image_url,location';

export async function fetchVenues(): Promise<Venue[]> {
  const res = await fetch(`${SUPABASE.url}/rest/v1/venues?select=${SELECT}&order=name_th`, { headers: { apikey: SUPABASE.key } });
  if (!res.ok) throw new Error(`Supabase ${res.status}`);
  return ((await res.json()) as VenueRow[]).map(toVenue);
}

/**
 * ชุดที่ติดมากับแอป ใช้เมื่อโหลดจากฐานข้อมูลไม่ได้: มีเฉพาะสถานที่ที่มีงานในชุดนั้น
 * และมีแค่ข้อมูลที่ชุดนั้นมีจริง (ชื่อ พิกัด รูป) ส่วนที่ไม่มีเว้นว่าง ไม่เดา
 */
export function bundledVenues(): Venue[] {
  const seen = new Map<string, Venue>();
  for (const e of EVENTS) {
    if (seen.has(e.venueId)) continue;
    seen.set(e.venueId, {
      id: e.venueId,
      name: e.venue,
      nameEn: '',
      aliases: [],
      type: 'other',
      address: '',
      district: '',
      station: '',
      hours: '',
      website: '',
      imageUrl: '',
      lat: e.lat,
      lng: e.lng,
    });
  }
  return [...seen.values()];
}

/** ตอนสร้างเว็บ ดึงสถานที่ทั้งหมดไว้ทำหน้าล่วงหน้าและลิงก์แชร์ */
let buildCache: Map<string, Venue> | null = null;
/** สถานที่จากข้อมูลตอนสร้างเว็บ (snapshot) */
export function snapshotVenues(): Venue[] {
  return (SNAPSHOT.venues as VenueRow[]).map(toVenue);
}

export async function loadVenuesForBuild(): Promise<Map<string, Venue>> {
  if (buildCache) return buildCache;
  let list: Venue[] = snapshotVenues();
  try {
    if (!list.length) list = await fetchVenues();
  } catch {
    // ฐานข้อมูลติดต่อไม่ได้ตอน build
  }
  if (!list.length) list = bundledVenues();
  buildCache = new Map(list.map((v) => [v.id, v]));
  return buildCache;
}

/** สถานที่ทั้งหมดจากฐานข้อมูล ระหว่างโหลด (หรือโหลดไม่ได้) ใช้ชุดที่ติดมากับแอป */
export function useVenues() {
  // เริ่มจากข้อมูลตอนสร้างเว็บ หน้าเว็บที่สร้างล่วงหน้าจึงมีรายชื่อครบตั้งแต่แรก
  const [venues, setVenues] = useState<Venue[]>(() => {
    const snap = snapshotVenues();
    return snap.length ? snap : bundledVenues();
  });
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    let alive = true;
    fetchVenues()
      .then((v) => {
        if (alive && v.length) {
          setVenues(v);
          setLoaded(true);
        }
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);
  return { venues, loaded };
}
