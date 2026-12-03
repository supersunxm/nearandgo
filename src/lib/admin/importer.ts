// ตัวตรวจข้อมูลก่อนนำเข้า สำหรับหน้า admin (ทำงานในเบราว์เซอร์)
//
// กติกาเหมือน scripts/db/import.mjs ทุกข้อ (ช่อง หมวด การจับคู่ชื่อ งานที่ข้าม ข้อสังเกต)
// และสร้าง import_key แบบเดียวกัน งานที่เคยนำเข้าจากชีตจึงถูกอัปเดต ไม่เกิดงานซ้ำ
// ต่างกันที่: รายชื่อสถานที่/ศิลปินหลักอ่านจากฐานข้อมูล แทนไฟล์ venues.csv / artists.csv
// ถ้าแก้กติกาที่ไหน ให้แก้อีกที่ด้วย

export type Kind = 'events' | 'venues' | 'artists';
export type CsvRow = Record<string, string>;
export type FileRows = { name: string; kind: Kind; rows: { line: number; data: CsvRow }[] };
export type Issue = { level: 'error' | 'warn'; file: string; line: number; title: string; msg: string };

export type DbVenue = {
  id: string; name_th: string; name_en: string | null; aliases: string[]; type: string;
  address: string | null; district: string | null; lat: number | null; lng: number | null;
  nearest_station: string | null; opening_hours: string | null; website: string | null; cover_image_url: string | null;
};
export type DbArtist = {
  id: string; name: string; aliases: string[]; genre: string | null; instagram_url: string | null;
  facebook_url: string | null; profile_image_url: string | null;
};

export type EventTime = { start_date: string; end_date: string; start_time: string | null; end_time: string | null };
export type EventPayload = {
  import_key: string; external_id: string | null; title: string; category_id: string;
  category_original: string | null; description_th: string | null; venue_id: string; floor_zone: string | null;
  lat: number | null; lng: number | null; is_free: boolean | null; price_min_thb: number | null;
  price_max_thb: number | null; price_note: string | null; registration: string | null;
  artists_text: string | null; organizer: string | null; cover_image_url: string;
  cover_image_source_page: string | null; source_url: string; ticket_url: string | null;
  status: string; publish_status: string; publish_explicit: boolean; confidence: string | null;
  check_note: string | null; checked_on: string | null; fetched_at: string | null;
  times: EventTime[]; artist_ids: string[];
};

// ---------------------------------------------------------------------------
// รูปแบบไฟล์
// ---------------------------------------------------------------------------

export const SCHEMAS: Record<Kind, { label: string; required: string[]; optional: string[] }> = {
  events: {
    label: 'งาน',
    required: ['title', 'type', 'start_datetime', 'end_datetime', 'venue_name', 'is_free', 'price_from_thb',
      'description_th', 'artist_names', 'cover_image_url', 'cover_image_source_page', 'source_url', 'ticket_url',
      'status', 'fetched_at'],
    optional: ['external_id', 'category_original', 'floor_zone', 'specific_dates', 'price_max_thb', 'price_note',
      'registration', 'organizer', 'confidence', 'check_note', 'publish_status', 'checked_on', 'lat', 'lng',
      'start_time', 'end_time'],
  },
  venues: {
    label: 'สถานที่',
    required: ['name_th', 'name_en', 'type', 'address', 'district', 'latitude', 'longitude', 'nearest_bts_mrt',
      'opening_hours', 'website', 'cover_image_url'],
    optional: ['id', 'aliases'],
  },
  artists: {
    label: 'ศิลปิน',
    required: ['name', 'genre', 'instagram_url', 'facebook_url', 'profile_image_url'],
    optional: ['id', 'aliases'],
  },
};

export function detectKind(header: string[]): Kind | null {
  if (header.includes('title') && header.includes('venue_name')) return 'events';
  if (header.includes('name_th') && header.includes('latitude')) return 'venues';
  if (header.includes('name') && header.includes('instagram_url')) return 'artists';
  return null;
}

// ---------------------------------------------------------------------------
// CSV
// ---------------------------------------------------------------------------

export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [], field = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') q = false;
      else field += c;
    } else if (c === '"') q = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(field); rows.push(row); row = []; field = '';
    } else field += c;
  }
  if (field || row.length) { row.push(field); rows.push(row); }
  return rows;
}

/** อ่านข้อความ CSV (หรือข้อความที่คัดลอกจาก Google Sheets ซึ่งคั่นด้วยแท็บ) */
export function readCsvText(name: string, text: string): { file?: FileRows; error?: string; extra?: string[] } {
  let clean = text.replace(/^﻿/, '');
  const firstLine = clean.split(/\r?\n/, 1)[0] ?? '';
  // วางจาก Google Sheets มาเป็นแท็บ
  if (firstLine.includes('\t') && !firstLine.includes(',')) {
    clean = clean.split(/\r?\n/).map((l) => l.split('\t').map((v) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v)).join(',')).join('\n');
  }
  const all = parseCsv(clean);
  const header = (all[0] ?? []).map((h) => h.trim().toLowerCase());
  const kind = detectKind(header);
  if (!kind) return { error: `ไม่รู้ว่า "${name}" เป็นตารางอะไร หัวตาราง (แถวแรก) ต้องตรงกับแบบฟอร์ม งาน / สถานที่ / ศิลปิน` };
  const missing = SCHEMAS[kind].required.filter((c) => !header.includes(c));
  if (missing.length) return { error: `"${name}" (${SCHEMAS[kind].label}) ขาดคอลัมน์: ${missing.join(', ')}` };
  const extra = header.filter((h) => h && !SCHEMAS[kind].required.includes(h) && !SCHEMAS[kind].optional.includes(h));
  const rows: FileRows['rows'] = [];
  for (let i = 1; i < all.length; i++) {
    const r = all[i];
    if (!r.some((v) => v.trim() !== '')) continue;
    const data = Object.fromEntries(header.map((h, j) => [h, (r[j] ?? '').trim()]));
    if ((data[header[0]] ?? '').toLowerCase() === header[0]) continue; // หัวตารางซ้ำ
    rows.push({ line: i + 1, data });
  }
  return { file: { name, kind, rows }, extra };
}

// ---------------------------------------------------------------------------
// ตัวช่วยตรวจค่า
// ---------------------------------------------------------------------------

export const norm = (s: string | null | undefined) =>
  (s ?? '').toLowerCase().normalize('NFC').replace(/[\s\-_.,'’"()&·:/|!]+/g, '');

export function nameKeys(s: string | null | undefined): string[] {
  if (!s) return [];
  const keys = [norm(s)];
  const outside = s.replace(/\([^)]*\)/g, ' ').trim();
  if (outside && outside !== s) keys.push(norm(outside));
  for (const m of s.matchAll(/\(([^)]+)\)/g)) keys.push(norm(m[1]));
  return keys.filter(Boolean);
}

export const slug = (s: string | null | undefined) =>
  (s ?? '').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export const shortHash = (s: string) => sha1(s).slice(0, 10);

export function isUrl(s: string) {
  if (!/^https?:\/\//i.test(s)) return false;
  try { new URL(s); return true; } catch { return false; }
}

export function parseDateTime(s: string) {
  const m = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[ T](\d{1,2})[:.](\d{2})(?::\d{2})?)?$/.exec(s.trim());
  if (!m) return null;
  let y = Number(m[1]); const mo = Number(m[2]); const d = Number(m[3]);
  const h = m[4], mi = m[5];
  const buddhist = y > 2400;
  if (buddhist) y -= 543;
  const dt = new Date(Date.UTC(y, mo - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return null;
  if (h != null && (Number(h) > 24 || Number(mi) > 59)) return null;
  const pad = (n: number | string) => String(n).padStart(2, '0');
  const time = h != null ? `${pad(Number(h) === 24 ? 23 : h)}:${Number(h) === 24 ? '59' : pad(mi)}` : null;
  return { date: `${y}-${pad(mo)}-${pad(d)}`, time, buddhist };
}

export function parseTime(s: string) {
  const m = /^(\d{1,2})[:.](\d{2})$/.exec(s.trim());
  if (!m || Number(m[1]) > 23 || Number(m[2]) > 59) return null;
  return `${m[1].padStart(2, '0')}:${m[2]}`;
}

export function parseNumber(s: string) {
  const t = s.replace(/[฿,\s]|บาท/g, '');
  if (t === '') return null;
  const n = Number(t);
  return Number.isFinite(n) && n >= 0 ? n : NaN;
}

function parseBool(s: string): boolean | null | undefined {
  const t = s.trim().toLowerCase();
  if (t === '') return null;
  if (['true', 'yes', 'y', '1', 'ใช่', 'ฟรี', 'free'].includes(t)) return true;
  if (['false', 'no', 'n', '0', 'ไม่', 'ไม่ใช่', 'ไม่ฟรี', 'เสียเงิน', 'paid'].includes(t)) return false;
  return undefined;
}

const daysBetween = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000);

export function bangkokToday() {
  return new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10);
}

/** กุญแจกันงานซ้ำ แบบเดียวกับสคริปต์นำเข้า */
export function eventImportKey(externalId: string | null, title: string, venueId: string, startDate: string) {
  return externalId ? `ext:${externalId}` : `k:${shortHash(`${norm(title)}|${venueId}|${startDate}`)}`;
}

const CATEGORY_MAP: [string, string[]][] = [
  ['music', ['คอนเสิร์ต', 'ดนตรี', 'ดนตรี/คอนเสิร์ต', 'ปาร์ตี้/ดีเจ', 'ปาร์ตี้', 'ดีเจ', 'มินิคอนเสิร์ต', 'concert', 'music']],
  ['art', ['นิทรรศการ', 'นิทรรศการ/ศิลปะ', 'ศิลปะ', 'exhibition', 'art']],
  ['popup', ['ป๊อปอัป', 'ป๊อปอัพ', 'ป๊อปอัป/แบรนด์', 'popup', 'pop-up']],
  ['meet', ['มีตแฟน', 'มีตแอนด์กรีต', 'แฟนมีต', 'meet', 'fanmeet']],
  ['fest', ['เทศกาล', 'เทศกาล/ตกแต่งในห้าง', 'festival']],
  ['market', ['ตลาด', 'ตลาด/ช้อปปิ้ง', 'โปรโมชัน', 'market']],
  ['class', ['เวิร์กชอป', 'เวิร์กช็อป', 'workshop', 'สัมมนา/ประชุม', 'สัมมนา']],
  ['show', ['กีฬา/การแสดง', 'การแสดง', 'กีฬา', 'show']],
  ['other', ['อื่นๆ', 'อื่น ๆ', 'other']],
];
const CATEGORY_LOOKUP = new Map(CATEGORY_MAP.flatMap(([id, words]) => words.map((w) => [norm(w), id] as const)));

export const VENUE_TYPES: [string, string][] = [
  ['mall', 'ห้าง'], ['gallery', 'หอศิลป์/พิพิธภัณฑ์'], ['hall', 'ฮอลล์/สนาม'], ['park', 'สวน/ลานกลางแจ้ง'], ['bar', 'ร้านเหล้า/บาร์'], ['other', 'อื่นๆ'],
];
const VENUE_TYPE_MAP: [string, string[]][] = [
  ['mall', ['ห้าง', 'ห้างสรรพสินค้า', 'ศูนย์การค้า', 'mall', 'shoppingmall', 'community mall', 'คอมมูนิตี้มอลล์']],
  ['gallery', ['หอศิลป์', 'แกลเลอรี', 'แกลเลอรี่', 'พิพิธภัณฑ์', 'gallery', 'museum', 'artcenter']],
  ['hall', ['ฮอลล์', 'ฮอลล์คอนเสิร์ต', 'ฮอลล์/สนาม', 'สนาม', 'อารีนา', 'hall', 'arena', 'stadium', 'ศูนย์ประชุม']],
  ['park', ['สวน', 'สวนสาธารณะ', 'park', 'ลานกลางแจ้ง']],
  ['bar', ['ร้านเหล้า', 'บาร์', 'ผับ', 'bar', 'pub']],
  ['other', ['อื่นๆ', 'other']],
];
const VENUE_TYPE_LOOKUP = new Map(VENUE_TYPE_MAP.flatMap(([id, words]) => words.map((w) => [norm(w), id] as const)));

const STATUS_MAP: Record<string, string> = { ปกติ: 'scheduled', ยกเลิก: 'cancelled', เลื่อน: 'postponed', scheduled: 'scheduled', cancelled: 'cancelled', postponed: 'postponed' };
const PUBLISH_MAP: Record<string, string> = { แสดง: 'published', ซ่อน: 'hidden', รอตรวจ: 'review', รอตรวจก่อนแสดง: 'review', published: 'published', hidden: 'hidden', review: 'review' };

export const inBangkok = (lat: number, lng: number) => lat > 13.4 && lat < 14.3 && lng > 100.2 && lng < 101.0;

// ---------------------------------------------------------------------------
// ตัวตรวจ
// ---------------------------------------------------------------------------

type V = DbVenue & { _file: string; _line: number; _fromFile: boolean };
type A = DbArtist & { _fromFile: boolean };

export type Result = ReturnType<typeof validate>;

export function validate({ dbVenues, dbArtists, files, today = bangkokToday(), publish = false }: {
  dbVenues: DbVenue[]; dbArtists: DbArtist[]; files: FileRows[]; today?: string; publish?: boolean;
}) {
  const issues: Issue[] = [];
  const add = (level: Issue['level'], file: string, line: number, title: string, msg: string) => issues.push({ level, file, line, title, msg });

  // --- สถานที่ ---
  const venues = new Map<string, V>();
  const venueByKey = new Map<string, string>();
  const venueKeys = (v: DbVenue) => [v.id, ...nameKeys(v.name_th), ...nameKeys(v.name_en), ...v.aliases.flatMap(nameKeys)].map(norm);
  const indexVenue = (v: V, warnDupe: boolean) => {
    for (const key of venueKeys(v)) {
      if (venueByKey.has(key) && venueByKey.get(key) !== v.id) {
        if (warnDupe) add('warn', v._file, v._line, v.name_th, `ชื่อนี้ซ้ำกับสถานที่ ${venueByKey.get(key)} ตอนจับคู่จะใช้ ${venueByKey.get(key)}`);
        continue;
      }
      venueByKey.set(key, v.id);
    }
  };
  for (const v of dbVenues) {
    const row: V = { ...v, _file: 'ฐานข้อมูล', _line: 0, _fromFile: false };
    venues.set(v.id, row);
    indexVenue(row, false);
  }
  for (const f of files.filter((f) => f.kind === 'venues')) {
    for (const { line, data: r } of f.rows) {
      const title = r.name_th || r.name_en;
      if (!title) { add('error', f.name, line, '', 'ไม่มีชื่อสถานที่ (name_th / name_en)'); continue; }
      let lat = parseNumber(r.latitude ?? ''), lng = parseNumber(r.longitude ?? '');
      if (Number.isNaN(lat) || Number.isNaN(lng) || (lat == null) !== (lng == null)) {
        add('warn', f.name, line, title, `พิกัดอ่านไม่ได้ (latitude="${r.latitude}", longitude="${r.longitude}")`);
        lat = lng = null;
      }
      if (lat != null && lng != null && !inBangkok(lat, lng)) add('warn', f.name, line, title, `พิกัด ${lat}, ${lng} อยู่นอกกรุงเทพ ตรวจว่าไม่ได้สลับละติจูด/ลองจิจูด`);
      let type = VENUE_TYPE_LOOKUP.get(norm(r.type)) ?? null;
      if (!type && r.type) add('warn', f.name, line, title, `ไม่รู้จักประเภทสถานที่ "${r.type}" ใส่เป็น "อื่นๆ"`);
      const urlOrNull = (k: string) => {
        if (!r[k]) return null;
        if (isUrl(r[k])) return r[k];
        add('warn', f.name, line, title, `ลิงก์ ${k} ไม่ถูกต้อง ไม่นำเข้าช่องนี้`);
        return null;
      };
      const row = {
        name_th: r.name_th || null, name_en: r.name_en || null,
        aliases: (r.aliases || '').split(/[;|]/).map((s) => s.trim()).filter(Boolean),
        type, address: r.address || null, district: r.district || null, lat, lng,
        nearest_station: r.nearest_bts_mrt || null, opening_hours: r.opening_hours || null,
        website: urlOrNull('website'), cover_image_url: urlOrNull('cover_image_url'),
      };
      const existingId = r.id && venues.has(r.id) ? r.id
        : [...nameKeys(row.name_th), ...nameKeys(row.name_en), ...row.aliases.flatMap(nameKeys)]
          .map((k) => venueByKey.get(k)).find(Boolean);
      let v: V;
      if (existingId) {
        const old = venues.get(existingId)!;
        v = { ...old };
        for (const [k, val] of Object.entries(row)) {
          if (k === 'aliases') continue;
          if (val != null) (v as any)[k] = val;
        }
        if (lat == null) { v.lat = old.lat; v.lng = old.lng; }
        const extra = [old.name_th, old.name_en, ...old.aliases, ...row.aliases]
          .filter((n): n is string => !!n && n !== v.name_th && n !== v.name_en);
        v.aliases = [...new Set(extra)];
        v._file = f.name; v._line = line; v._fromFile = true;
      } else {
        const id = r.id || slug(r.name_en) || `v-${shortHash(norm(title))}`;
        v = { id, ...row, name_th: (row.name_th || row.name_en)!, type: type ?? 'other', _file: f.name, _line: line, _fromFile: true };
        if (venues.has(id)) add('warn', f.name, line, title, `id "${id}" ซ้ำกับสถานที่อื่น ใช้ข้อมูลแถวล่าสุดแทน`);
      }
      venues.set(v.id, v);
      indexVenue(v, true);
    }
  }
  for (const v of venues.values()) {
    if (v._fromFile && v.lat == null) add('warn', v._file, v._line, v.name_th, 'ไม่มีพิกัด งานที่สถานที่นี้จะไม่ขึ้นในหน้า "ใกล้ฉัน" และแผนที่ จนกว่าจะเติมพิกัด');
  }

  // --- ศิลปิน ---
  const artists = new Map<string, A>();
  for (const a of dbArtists) artists.set(a.id, { ...a, _fromFile: false });
  for (const f of files.filter((f) => f.kind === 'artists')) {
    for (const { line, data: r } of f.rows) {
      if (!r.name) { add('error', f.name, line, '', 'ไม่มีชื่อศิลปิน'); continue; }
      const id = r.id || slug(r.name) || `a-${shortHash(norm(r.name))}`;
      const urlOrNull = (k: string) => {
        if (!r[k]) return null;
        if (isUrl(r[k])) return r[k];
        add('warn', f.name, line, r.name, `ลิงก์ ${k} ไม่ถูกต้อง ไม่นำเข้าช่องนี้`);
        return null;
      };
      if (artists.get(id)?._fromFile) add('warn', f.name, line, r.name, 'ศิลปินซ้ำ ใช้ข้อมูลแถวล่าสุดแทน');
      artists.set(id, {
        id, name: r.name, genre: r.genre || null,
        aliases: (r.aliases || '').split(/[;|]/).map((s) => s.trim()).filter(Boolean),
        instagram_url: urlOrNull('instagram_url'), facebook_url: urlOrNull('facebook_url'),
        profile_image_url: urlOrNull('profile_image_url'), _fromFile: true,
      });
    }
  }
  const artistByKey = new Map<string, string>();
  for (const a of artists.values()) {
    for (const k of [a.id, ...nameKeys(a.name), ...a.aliases.flatMap(nameKeys)]) {
      if (!artistByKey.has(norm(k))) artistByKey.set(norm(k), a.id);
    }
  }
  const findVenue = (name: string) => nameKeys(name).map((k) => venueByKey.get(k)).find(Boolean);
  const findArtist = (name: string) => nameKeys(name).map((k) => artistByKey.get(k)).find(Boolean);

  // --- งาน ---
  const events: (EventPayload & { _file: string; _line: number })[] = [];
  const seen = new Map<string, number>();
  const seenTitle = new Map<string, string>();
  const unknownArtists = new Map<string, number>();
  const skipped: { file: string; line: number; title: string; reasons: string[] }[] = [];
  for (const f of files.filter((f) => f.kind === 'events')) {
    for (const { line, data: r } of f.rows) {
      const title = r.title;
      const errs: string[] = [];
      const warn = (msg: string) => add('warn', f.name, line, title, msg);

      if (!title) errs.push('ไม่มีชื่องาน (title)');
      if (!r.source_url) errs.push('ไม่มีลิงก์ต้นทาง (source_url)');
      else if (!isUrl(r.source_url)) errs.push(`ลิงก์ต้นทางไม่ถูกต้อง: ${r.source_url}`);
      if (!r.cover_image_url) errs.push('ไม่มีรูปปก (cover_image_url)');
      else if (!isUrl(r.cover_image_url)) errs.push(`ลิงก์รูปปกไม่ถูกต้อง: ${r.cover_image_url}`);

      const venueId = r.venue_name ? findVenue(r.venue_name) : undefined;
      if (!r.venue_name) errs.push('ไม่มีชื่อสถานที่ (venue_name)');
      else if (!venueId) errs.push(`ไม่พบสถานที่ "${r.venue_name}" ในตารางสถานที่`);

      const start = r.start_datetime ? parseDateTime(r.start_datetime) : null;
      const end = r.end_datetime ? parseDateTime(r.end_datetime) : null;
      if (!r.start_datetime) errs.push('ไม่มีวันเริ่ม (start_datetime)');
      else if (!start) errs.push(`วันเริ่มผิดรูปแบบ "${r.start_datetime}" (ต้องเป็น 2026-12-10 หรือ 2026-12-10 11:00)`);
      if (r.end_datetime && !end) errs.push(`วันจบผิดรูปแบบ "${r.end_datetime}" (ต้องเป็น 2026-12-25 หรือ 2026-12-25 22:00)`);
      if (start?.buddhist || end?.buddhist) warn('ใช้ปี พ.ศ. แปลงเป็น ค.ศ. ให้แล้ว');

      let specific: string[] = [];
      if (r.specific_dates) {
        for (const d of r.specific_dates.split(/[;|]/).map((s) => s.trim()).filter(Boolean)) {
          const p = parseDateTime(d);
          if (!p) errs.push(`วันใน specific_dates ผิดรูปแบบ "${d}"`);
          else specific.push(p.date);
        }
        specific = [...new Set(specific)].sort();
      }

      const startDate = start?.date, endDate = end?.date ?? start?.date;
      let startTime = start?.time ?? null, endTime = end?.time ?? null;
      if (r.start_time !== undefined || r.end_time !== undefined) {
        if (r.start_time && !startTime) startTime = parseTime(r.start_time) ?? (warn(`เวลาเริ่ม "${r.start_time}" อ่านไม่ได้`), null);
        if (r.end_time && !endTime) endTime = parseTime(r.end_time) ?? (warn(`เวลาจบ "${r.end_time}" อ่านไม่ได้`), null);
      }
      if (start && end && endDate! < startDate!) errs.push(`วันจบ (${endDate}) มาก่อนวันเริ่ม (${startDate})`);
      if (start && specific.length) {
        if (specific[0] < startDate! || specific[specific.length - 1] > endDate!) warn('มีวันใน specific_dates อยู่นอกช่วงวันเริ่ม-วันจบ');
      }
      const lastDay = specific[specific.length - 1] ?? endDate;
      if (lastDay && lastDay < today) errs.push(`งานจบไปแล้ว (${lastDay})`);
      if (startDate && startDate > today && daysBetween(today, startDate) > 60) warn(`งานเริ่มอีก ${daysBetween(today, startDate)} วัน (เกิน 60 วันตามกติกา)`);

      let category = CATEGORY_LOOKUP.get(norm(r.type));
      if (!category) {
        category = 'other';
        warn(r.type ? `ไม่รู้จักประเภทงาน "${r.type}" ใส่เป็น "อื่นๆ"` : 'ไม่มีประเภทงาน ใส่เป็น "อื่นๆ"');
      }

      let isFree = parseBool(r.is_free ?? '');
      if (isFree === undefined) { warn(`ช่อง is_free "${r.is_free}" อ่านไม่ได้ ถือว่า "ไม่ระบุ"`); isFree = null; }
      let priceMin = parseNumber(r.price_from_thb ?? '');
      if (Number.isNaN(priceMin)) { warn(`ราคา "${r.price_from_thb}" ไม่ใช่ตัวเลข ไม่นำเข้าราคา`); priceMin = null; }
      let priceMax = r.price_max_thb ? parseNumber(r.price_max_thb) : null;
      if (Number.isNaN(priceMax)) { warn(`ราคาสูงสุด "${r.price_max_thb}" ไม่ใช่ตัวเลข`); priceMax = null; }
      if (priceMax != null && priceMin != null && priceMax < priceMin) { warn('ราคาสูงสุดน้อยกว่าราคาเริ่มต้น ไม่นำเข้าราคาสูงสุด'); priceMax = null; }
      if (isFree === true && (priceMin ?? 0) > 0) warn('ระบุว่าฟรีแต่มีราคา ตรวจอีกครั้ง');
      if (isFree === null && (priceMin ?? 0) > 0) isFree = false;

      let status = 'scheduled';
      let publishStatus = publish ? 'published' : 'review';
      let publishExplicit = false;
      const statusAsHide = r.status && !r.publish_status && PUBLISH_MAP[r.status.trim()] === 'hidden';
      if (statusAsHide) { publishStatus = 'hidden'; publishExplicit = true; }
      else if (r.status) {
        const s = STATUS_MAP[r.status.trim().toLowerCase()] ?? STATUS_MAP[r.status.trim()];
        if (!s) warn(`ไม่รู้จักสถานะ "${r.status}" ถือว่า "ปกติ"`);
        status = s ?? 'scheduled';
      }
      if (r.publish_status) {
        const p = PUBLISH_MAP[r.publish_status.trim()];
        if (p) { publishStatus = p; publishExplicit = true; }
        else warn(`ไม่รู้จัก publish_status "${r.publish_status}"`);
      }
      if (publish) publishExplicit = true;

      let ticketUrl: string | null = r.ticket_url || null;
      if (ticketUrl && !isUrl(ticketUrl)) { warn('ลิงก์ซื้อบัตรไม่ถูกต้อง ไม่นำเข้าช่องนี้'); ticketUrl = null; }
      let coverSource: string | null = r.cover_image_source_page || null;
      if (!coverSource) warn('ไม่มี cover_image_source_page (หน้าที่เจอรูป)');
      else if (!isUrl(coverSource)) { warn('cover_image_source_page ไม่ใช่ลิงก์'); coverSource = null; }
      if ((r.description_th || '').length > 400) warn(`คำอธิบายยาว ${r.description_th.length} ตัวอักษร ควรสรุปเหลือ 2-3 บรรทัด`);
      if (!r.description_th) warn('ไม่มีคำอธิบาย (description_th)');

      let fetchedAt: string | null = null;
      if (r.fetched_at) {
        const p = parseDateTime(r.fetched_at);
        if (p) fetchedAt = `${p.date}${p.time ? ' ' + p.time : ''}`;
        else warn(`fetched_at "${r.fetched_at}" อ่านไม่ได้`);
      }
      const checkedOn = r.checked_on ? parseDateTime(r.checked_on)?.date ?? null : null;

      let lat = r.lat ? parseNumber(r.lat) : null, lng = r.lng ? parseNumber(r.lng) : null;
      if (Number.isNaN(lat) || Number.isNaN(lng) || (lat == null) !== (lng == null)) { warn('พิกัดงานอ่านไม่ได้ ใช้พิกัดสถานที่แทน'); lat = lng = null; }

      const artistIds: string[] = [];
      for (const n of (r.artist_names || '').split(/[;|,]/).map((s) => s.trim()).filter(Boolean)) {
        const id = findArtist(n);
        if (id) artistIds.push(id);
        else unknownArtists.set(n, (unknownArtists.get(n) ?? 0) + 1);
      }

      const importKey = r.external_id ? `ext:${r.external_id}` : `k:${shortHash(`${norm(title)}|${venueId}|${startDate}`)}`;
      if (!errs.length && seen.has(importKey)) errs.push(`ซ้ำกับแถว ${seen.get(importKey)} (ชื่องาน สถานที่ และวันเริ่มเหมือนกัน)`);
      const titleKey = `${norm(title)}|${venueId}`;
      if (!errs.length && !seen.has(importKey) && seenTitle.has(titleKey)) {
        errs.push(`ซ้ำกับงานที่มีอยู่แล้ว (${seenTitle.get(titleKey)}) ใช้ข้อมูลเดิม`);
      }

      if (errs.length) {
        for (const e of errs) add('error', f.name, line, title, e);
        skipped.push({ file: f.name, line, title, reasons: errs });
        continue;
      }
      seen.set(importKey, line);
      seenTitle.set(titleKey, `${f.name} แถว ${line}`);

      const times = specific.length
        ? specific.map((d) => ({ start_date: d, end_date: d, start_time: startTime, end_time: endTime }))
        : [{ start_date: startDate!, end_date: endDate!, start_time: startTime, end_time: endTime }];

      events.push({
        import_key: importKey, external_id: r.external_id || null, title, category_id: category,
        category_original: r.category_original || r.type || null, description_th: r.description_th || null,
        venue_id: venueId!, floor_zone: r.floor_zone || null, lat, lng,
        is_free: isFree, price_min_thb: priceMin, price_max_thb: priceMax, price_note: r.price_note || null,
        registration: r.registration || null, artists_text: r.artist_names || null, organizer: r.organizer || null,
        cover_image_url: r.cover_image_url, cover_image_source_page: coverSource, source_url: r.source_url,
        ticket_url: ticketUrl, status, publish_status: publishStatus, publish_explicit: publishExplicit,
        confidence: r.confidence || null, check_note: r.check_note || null, checked_on: checkedOn,
        fetched_at: fetchedAt, times, artist_ids: [...new Set(artistIds)], _file: f.name, _line: line,
      });
    }
  }

  const isSkipped = (i: Issue) => skipped.some((s) => s.file === i.file && s.line === i.line);
  return {
    // ส่งเข้าฐานข้อมูลเฉพาะสถานที่/ศิลปินที่มาจากไฟล์ (ที่มีอยู่แล้วไม่ต้องส่งซ้ำ)
    venues: [...venues.values()].filter((v) => v._fromFile),
    artists: [...artists.values()].filter((a) => a._fromFile),
    events, skipped, unknownArtists, today,
    errors: issues.filter((i) => i.level === 'error' && !isSkipped(i)),
    warnings: issues.filter((i) => i.level === 'warn' && !isSkipped(i)),
    newVenueIds: new Set([...venues.values()].filter((v) => v._fromFile && !dbVenues.some((d) => d.id === v.id)).map((v) => v.id)),
    newArtistIds: new Set([...artists.values()].filter((a) => a._fromFile && !dbArtists.some((d) => d.id === a.id)).map((a) => a.id)),
  };
}

export function buildPayload({ venues, artists, events }: { venues: object[]; artists: object[]; events: (EventPayload | object)[] }) {
  const clean = (o: object) => Object.fromEntries(Object.entries(o)
    .filter(([k, v]) => !k.startsWith('_') && v != null && !(Array.isArray(v) && v.length === 0)));
  return {
    venues: venues.map(clean),
    artists: artists.map(clean),
    events: events.map((e: any) => clean({ ...e, times: e.times.map(clean) })),
  };
}

// ---------------------------------------------------------------------------
// SHA-1 (ให้ import_key ตรงกับสคริปต์นำเข้าที่ใช้ node:crypto)
// ---------------------------------------------------------------------------

export function sha1(str: string): string {
  const bytes = new TextEncoder().encode(str);
  const ml = bytes.length * 8;
  const withPad = new Uint8Array(((bytes.length + 9 + 63) >> 6) << 6);
  withPad.set(bytes);
  withPad[bytes.length] = 0x80;
  const dv = new DataView(withPad.buffer);
  dv.setUint32(withPad.length - 4, ml >>> 0);
  dv.setUint32(withPad.length - 8, Math.floor(ml / 2 ** 32));
  let h0 = 0x67452301, h1 = 0xefcdab89, h2 = 0x98badcfe, h3 = 0x10325476, h4 = 0xc3d2e1f0;
  const w = new Uint32Array(80);
  for (let off = 0; off < withPad.length; off += 64) {
    for (let i = 0; i < 16; i++) w[i] = dv.getUint32(off + i * 4);
    for (let i = 16; i < 80; i++) { const x = w[i - 3] ^ w[i - 8] ^ w[i - 14] ^ w[i - 16]; w[i] = (x << 1) | (x >>> 31); }
    let a = h0, b = h1, c = h2, d = h3, e = h4;
    for (let i = 0; i < 80; i++) {
      const [f, k] = i < 20 ? [(b & c) | (~b & d), 0x5a827999]
        : i < 40 ? [b ^ c ^ d, 0x6ed9eba1]
        : i < 60 ? [(b & c) | (b & d) | (c & d), 0x8f1bbcdc]
        : [b ^ c ^ d, 0xca62c1d6];
      const t = (((a << 5) | (a >>> 27)) + f + e + k + w[i]) >>> 0;
      e = d; d = c; c = (b << 30) | (b >>> 2); b = a; a = t;
    }
    h0 = (h0 + a) >>> 0; h1 = (h1 + b) >>> 0; h2 = (h2 + c) >>> 0; h3 = (h3 + d) >>> 0; h4 = (h4 + e) >>> 0;
  }
  return [h0, h1, h2, h3, h4].map((h) => (h >>> 0).toString(16).padStart(8, '0')).join('');
}
