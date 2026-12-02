// ตรวจไฟล์ CSV จาก Gemini แล้วสร้างคำสั่งนำเข้าฐานข้อมูล
//
// ใช้:
//   npm run db:check -- data/import/events/<ไฟล์>.csv        ตรวจอย่างเดียว + สร้างไฟล์ SQL
//   npm run db:check -- --publish <ไฟล์>.csv                 ให้งานที่ผ่านการตรวจขึ้นสถานะ "แสดง" ทันที
//   DATABASE_URL=... npm run db:import -- <ไฟล์>.csv         ตรวจแล้วนำเข้าฐานข้อมูลจริง
//
// ไฟล์ที่ใส่ได้ (ดูจากหัวตารางอัตโนมัติ): งาน / สถานที่ / ศิลปิน
// ทุกครั้งจะอ่าน data/import/venues.csv และ data/import/artists.csv (รายชื่อหลัก) ด้วยเสมอ
//
// ผลลัพธ์: data/import/out/report.md (รายงานภาษาไทย) และ data/import/out/import.sql

import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readCsvFile } from './csv.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const IMPORT_DIR = join(ROOT, 'data', 'import');
const OUT_DIR = join(IMPORT_DIR, 'out');

// ---------------------------------------------------------------------------
// รูปแบบไฟล์
// ---------------------------------------------------------------------------

const SCHEMAS = {
  events: {
    label: 'งาน',
    required: ['title', 'type', 'start_datetime', 'end_datetime', 'venue_name', 'is_free', 'price_from_thb',
      'description_th', 'artist_names', 'cover_image_url', 'cover_image_source_page', 'source_url', 'ticket_url',
      'status', 'fetched_at'],
    // ช่องเสริม (มีในชีตตั้งต้น) ใส่หรือไม่ใส่ก็ได้
    optional: ['external_id', 'category_original', 'floor_zone', 'specific_dates', 'price_max_thb', 'price_note',
      'registration', 'organizer', 'confidence', 'check_note', 'publish_status', 'checked_on', 'lat', 'lng'],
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

function detectKind(header) {
  if (header.includes('title') && header.includes('venue_name')) return 'events';
  if (header.includes('name_th') && header.includes('latitude')) return 'venues';
  if (header.includes('name') && header.includes('instagram_url')) return 'artists';
  return null;
}

// ---------------------------------------------------------------------------
// ตัวช่วยตรวจค่า
// ---------------------------------------------------------------------------

/** ทำชื่อให้อยู่ในรูปเดียวกันก่อนเทียบ: ตัวเล็ก ตัดช่องว่างและเครื่องหมาย */
export const norm = (s) => (s ?? '').toLowerCase().normalize('NFC').replace(/[\s\-_.,'’"()&·:/|!]+/g, '');

/** ชื่อแบบต่างๆ ที่ใช้จับคู่ เช่น "หอศิลป์ (BACC)" → ทั้งชื่อเต็ม, ชื่อนอกวงเล็บ, ชื่อในวงเล็บ */
function nameKeys(s) {
  if (!s) return [];
  const keys = [norm(s)];
  const outside = s.replace(/\([^)]*\)/g, ' ').trim();
  if (outside && outside !== s) keys.push(norm(outside));
  for (const m of s.matchAll(/\(([^)]+)\)/g)) keys.push(norm(m[1]));
  return keys.filter(Boolean);
}

const slug = (s) => (s ?? '').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const shortHash = (s) => createHash('sha1').update(s).digest('hex').slice(0, 10);

function isUrl(s) {
  if (!/^https?:\/\//i.test(s)) return false;
  try { new URL(s); return true; } catch { return false; }
}

/** อ่านวันที่ "2026-12-10" หรือ "2026-12-10 11:00" (เวลาไทย) ปี พ.ศ. แปลงให้อัตโนมัติ */
function parseDateTime(s) {
  const m = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[ T](\d{1,2})[:.](\d{2})(?::\d{2})?)?$/.exec(s.trim());
  if (!m) return null;
  let [, y, mo, d, h, mi] = m;
  y = Number(y); mo = Number(mo); d = Number(d);
  const buddhist = y > 2400;
  if (buddhist) y -= 543;
  const dt = new Date(Date.UTC(y, mo - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return null;
  if (h != null && (Number(h) > 24 || Number(mi) > 59)) return null;
  const pad = (n) => String(n).padStart(2, '0');
  const time = h != null ? `${pad(Number(h) === 24 ? 23 : h)}:${Number(h) === 24 ? '59' : pad(mi)}` : null;
  return { date: `${y}-${pad(mo)}-${pad(d)}`, time, buddhist };
}

function parseTime(s) {
  const m = /^(\d{1,2})[:.](\d{2})$/.exec(s.trim());
  if (!m || Number(m[1]) > 23 || Number(m[2]) > 59) return null;
  return `${m[1].padStart(2, '0')}:${m[2]}`;
}

function parseNumber(s) {
  const t = s.replace(/[฿,\s]|บาท/g, '');
  if (t === '') return null;
  const n = Number(t);
  return Number.isFinite(n) && n >= 0 ? n : NaN;
}

function parseBool(s) {
  const t = s.trim().toLowerCase();
  if (t === '') return null;
  if (['true', 'yes', 'y', '1', 'ใช่', 'ฟรี', 'free'].includes(t)) return true;
  if (['false', 'no', 'n', '0', 'ไม่', 'ไม่ใช่', 'ไม่ฟรี', 'เสียเงิน', 'paid'].includes(t)) return false;
  return undefined;
}

const daysBetween = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000);

function bangkokToday() {
  return new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10);
}

// หมวด: คำจาก Gemini และจากชีตตั้งต้น → รหัสหมวดในฐานข้อมูล
const CATEGORY_MAP = [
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
const CATEGORY_LOOKUP = new Map(CATEGORY_MAP.flatMap(([id, words]) => words.map((w) => [norm(w), id])));

const VENUE_TYPE_MAP = [
  ['mall', ['ห้าง', 'ห้างสรรพสินค้า', 'ศูนย์การค้า', 'mall', 'shoppingmall', 'community mall', 'คอมมูนิตี้มอลล์']],
  ['gallery', ['หอศิลป์', 'แกลเลอรี', 'แกลเลอรี่', 'พิพิธภัณฑ์', 'gallery', 'museum', 'artcenter']],
  ['hall', ['ฮอลล์', 'ฮอลล์คอนเสิร์ต', 'ฮอลล์/สนาม', 'สนาม', 'อารีนา', 'hall', 'arena', 'stadium', 'ศูนย์ประชุม']],
  ['park', ['สวน', 'สวนสาธารณะ', 'park', 'ลานกลางแจ้ง']],
  ['bar', ['ร้านเหล้า', 'บาร์', 'ผับ', 'bar', 'pub']],
  ['other', ['อื่นๆ', 'other']],
];
const VENUE_TYPE_LOOKUP = new Map(VENUE_TYPE_MAP.flatMap(([id, words]) => words.map((w) => [norm(w), id])));

const STATUS_MAP = { ปกติ: 'scheduled', ยกเลิก: 'cancelled', เลื่อน: 'postponed', scheduled: 'scheduled', cancelled: 'cancelled', postponed: 'postponed' };
const PUBLISH_MAP = { แสดง: 'published', ซ่อน: 'hidden', รอตรวจ: 'review', รอตรวจก่อนแสดง: 'review', published: 'published', hidden: 'hidden', review: 'review' };

// กรุงเทพและปริมณฑลโดยประมาณ ใช้เตือนพิกัดที่น่าจะผิด
const inBangkok = (lat, lng) => lat > 13.4 && lat < 14.3 && lng > 100.2 && lng < 101.0;

// ---------------------------------------------------------------------------
// ตัวตรวจ
// ---------------------------------------------------------------------------

export function validate({ venueFiles, artistFiles, eventFiles, today = bangkokToday(), publish = false }) {
  const issues = []; // { file, line, title, level: 'error'|'warn', msg }
  const add = (level, file, line, title, msg) => issues.push({ level, file, line, title, msg });

  // --- สถานที่ ---
  const venues = new Map(); // id -> venue
  const venueByKey = new Map(); // ชื่อ -> id
  for (const f of venueFiles) {
    for (const { line, data: r } of f.rows) {
      const title = r.name_th || r.name_en;
      if (!title) { add('error', f.path, line, '', 'ไม่มีชื่อสถานที่ (name_th / name_en)'); continue; }
      const lat = parseNumber(r.latitude), lng = parseNumber(r.longitude);
      if (lat == null || lng == null || Number.isNaN(lat) || Number.isNaN(lng)) {
        add('error', f.path, line, title, `พิกัดไม่ถูกต้อง (latitude="${r.latitude}", longitude="${r.longitude}")`);
        continue;
      }
      if (!inBangkok(lat, lng)) add('warn', f.path, line, title, `พิกัด ${lat}, ${lng} อยู่นอกกรุงเทพ ตรวจว่าไม่ได้สลับละติจูด/ลองจิจูด`);
      let type = VENUE_TYPE_LOOKUP.get(norm(r.type));
      if (!type) {
        type = 'other';
        if (r.type) add('warn', f.path, line, title, `ไม่รู้จักประเภทสถานที่ "${r.type}" ใส่เป็น "อื่นๆ"`);
      }
      const id = r.id || slug(r.name_en) || `v-${shortHash(norm(title))}`;
      const urlOrNull = (k) => {
        if (!r[k]) return null;
        if (isUrl(r[k])) return r[k];
        add('warn', f.path, line, title, `ลิงก์ ${k} ไม่ถูกต้อง ไม่นำเข้าช่องนี้`);
        return null;
      };
      const v = {
        id, name_th: r.name_th || r.name_en, name_en: r.name_en || null,
        aliases: (r.aliases || '').split(/[;|]/).map((s) => s.trim()).filter(Boolean),
        type, address: r.address || null, district: r.district || null, lat, lng,
        nearest_station: r.nearest_bts_mrt || null, opening_hours: r.opening_hours || null,
        website: urlOrNull('website'), cover_image_url: urlOrNull('cover_image_url'),
        _file: f.path, _line: line,
      };
      if (venues.has(id)) {
        const old = venues.get(id);
        add('warn', f.path, line, title, `สถานที่นี้ซ้ำกับแถว ${old._line} ของ ${old._file} ใช้ข้อมูลแถวล่าสุดแทน`);
        // ชื่อเรียกอื่นจากแถวเก่ายังใช้จับคู่ได้
        v.aliases = [...new Set([...old.aliases, ...v.aliases])];
      }
      venues.set(id, v);
    }
  }
  for (const v of venues.values()) {
    for (const k of [v.id, ...nameKeys(v.name_th), ...nameKeys(v.name_en), ...v.aliases.flatMap(nameKeys)]) {
      const key = norm(k);
      if (venueByKey.has(key) && venueByKey.get(key) !== v.id) {
        add('warn', v._file, v._line, v.name_th, `ชื่อ "${k}" ซ้ำกับสถานที่ ${venueByKey.get(key)} ตอนจับคู่จะใช้ ${venueByKey.get(key)}`);
        continue;
      }
      venueByKey.set(key, v.id);
    }
  }

  // --- ศิลปิน ---
  const artists = new Map();
  const artistByKey = new Map();
  for (const f of artistFiles) {
    for (const { line, data: r } of f.rows) {
      if (!r.name) { add('error', f.path, line, '', 'ไม่มีชื่อศิลปิน'); continue; }
      const id = r.id || slug(r.name) || `a-${shortHash(norm(r.name))}`;
      const urlOrNull = (k) => {
        if (!r[k]) return null;
        if (isUrl(r[k])) return r[k];
        add('warn', f.path, line, r.name, `ลิงก์ ${k} ไม่ถูกต้อง ไม่นำเข้าช่องนี้`);
        return null;
      };
      if (artists.has(id)) add('warn', f.path, line, r.name, 'ศิลปินซ้ำ ใช้ข้อมูลแถวล่าสุดแทน');
      artists.set(id, {
        id, name: r.name, genre: r.genre || null,
        aliases: (r.aliases || '').split(/[;|]/).map((s) => s.trim()).filter(Boolean),
        instagram_url: urlOrNull('instagram_url'), facebook_url: urlOrNull('facebook_url'),
        profile_image_url: urlOrNull('profile_image_url'),
      });
    }
  }
  for (const a of artists.values()) {
    for (const k of [a.id, ...nameKeys(a.name), ...a.aliases.flatMap(nameKeys)]) {
      if (!artistByKey.has(norm(k))) artistByKey.set(norm(k), a.id);
    }
  }
  const findVenue = (name) => nameKeys(name).map((k) => venueByKey.get(k)).find(Boolean);
  const findArtist = (name) => nameKeys(name).map((k) => artistByKey.get(k)).find(Boolean);

  // --- งาน ---
  const events = [];
  const seen = new Map();
  const unknownArtists = new Map(); // ชื่อ -> จำนวนงาน
  const skipped = [];
  for (const f of eventFiles) {
    for (const { line, data: r } of f.rows) {
      const title = r.title;
      const errs = [];
      const warn = (msg) => add('warn', f.path, line, title, msg);

      if (!title) errs.push('ไม่มีชื่องาน (title)');
      if (!r.source_url) errs.push('ไม่มีลิงก์ต้นทาง (source_url)');
      else if (!isUrl(r.source_url)) errs.push(`ลิงก์ต้นทางไม่ถูกต้อง: ${r.source_url}`);
      if (!r.cover_image_url) errs.push('ไม่มีรูปปก (cover_image_url)');
      else if (!isUrl(r.cover_image_url)) errs.push(`ลิงก์รูปปกไม่ถูกต้อง: ${r.cover_image_url}`);

      const venueId = r.venue_name ? findVenue(r.venue_name) : null;
      if (!r.venue_name) errs.push('ไม่มีชื่อสถานที่ (venue_name)');
      else if (!venueId) errs.push(`ไม่พบสถานที่ "${r.venue_name}" ในตารางสถานที่`);

      const start = r.start_datetime ? parseDateTime(r.start_datetime) : null;
      const end = r.end_datetime ? parseDateTime(r.end_datetime) : null;
      if (!r.start_datetime) errs.push('ไม่มีวันเริ่ม (start_datetime)');
      else if (!start) errs.push(`วันเริ่มผิดรูปแบบ "${r.start_datetime}" (ต้องเป็น 2026-12-10 หรือ 2026-12-10 11:00)`);
      if (r.end_datetime && !end) errs.push(`วันจบผิดรูปแบบ "${r.end_datetime}" (ต้องเป็น 2026-12-25 หรือ 2026-12-25 22:00)`);
      if (start?.buddhist || end?.buddhist) warn('ใช้ปี พ.ศ. แปลงเป็น ค.ศ. ให้แล้ว');

      // วันเฉพาะ (ถ้ามี)
      let specific = [];
      if (r.specific_dates) {
        for (const d of r.specific_dates.split(/[;|]/).map((s) => s.trim()).filter(Boolean)) {
          const p = parseDateTime(d);
          if (!p) errs.push(`วันใน specific_dates ผิดรูปแบบ "${d}"`);
          else specific.push(p.date);
        }
        specific = [...new Set(specific)].sort();
      }

      let startDate = start?.date, endDate = end?.date ?? start?.date;
      let startTime = start?.time ?? null, endTime = end?.time ?? null;
      // ชีตตั้งต้นแยกเวลาไว้ในช่อง start_time / end_time
      if (r.start_time !== undefined || r.end_time !== undefined) {
        if (r.start_time && !startTime) startTime = parseTime(r.start_time) ?? (warn(`เวลาเริ่ม "${r.start_time}" อ่านไม่ได้`), null);
        if (r.end_time && !endTime) endTime = parseTime(r.end_time) ?? (warn(`เวลาจบ "${r.end_time}" อ่านไม่ได้`), null);
      }
      if (start && end && endDate < startDate) errs.push(`วันจบ (${endDate}) มาก่อนวันเริ่ม (${startDate})`);
      if (start && specific.length) {
        if (specific[0] < startDate || specific.at(-1) > endDate) warn('มีวันใน specific_dates อยู่นอกช่วงวันเริ่ม-วันจบ');
      }
      const lastDay = specific.at(-1) ?? endDate;
      if (lastDay && lastDay < today) errs.push(`งานจบไปแล้ว (${lastDay})`);
      if (startDate && startDate > today && daysBetween(today, startDate) > 60) warn(`งานเริ่มอีก ${daysBetween(today, startDate)} วัน (เกิน 60 วันตามกติกา)`);

      // หมวด
      let category = CATEGORY_LOOKUP.get(norm(r.type));
      if (!category) {
        category = 'other';
        warn(r.type ? `ไม่รู้จักประเภทงาน "${r.type}" ใส่เป็น "อื่นๆ"` : 'ไม่มีประเภทงาน ใส่เป็น "อื่นๆ"');
      }

      // ราคา
      let isFree = parseBool(r.is_free ?? '');
      if (isFree === undefined) { warn(`ช่อง is_free "${r.is_free}" อ่านไม่ได้ ถือว่า "ไม่ระบุ"`); isFree = null; }
      let priceMin = parseNumber(r.price_from_thb ?? '');
      if (Number.isNaN(priceMin)) { warn(`ราคา "${r.price_from_thb}" ไม่ใช่ตัวเลข ไม่นำเข้าราคา`); priceMin = null; }
      let priceMax = r.price_max_thb ? parseNumber(r.price_max_thb) : null;
      if (Number.isNaN(priceMax)) { warn(`ราคาสูงสุด "${r.price_max_thb}" ไม่ใช่ตัวเลข`); priceMax = null; }
      if (priceMax != null && priceMin != null && priceMax < priceMin) { warn('ราคาสูงสุดน้อยกว่าราคาเริ่มต้น ไม่นำเข้าราคาสูงสุด'); priceMax = null; }
      if (isFree === true && priceMin > 0) warn('ระบุว่าฟรีแต่มีราคา ตรวจอีกครั้ง');
      if (isFree === null && priceMin > 0) isFree = false;

      // สถานะ
      let status = 'scheduled';
      if (r.status) {
        status = STATUS_MAP[r.status.trim().toLowerCase()] ?? STATUS_MAP[r.status.trim()];
        if (!status) { warn(`ไม่รู้จักสถานะ "${r.status}" ถือว่า "ปกติ"`); status = 'scheduled'; }
      }
      let publishStatus = publish ? 'published' : 'review';
      let publishExplicit = false;
      if (r.publish_status) {
        const p = PUBLISH_MAP[r.publish_status.trim()];
        if (p) { publishStatus = p; publishExplicit = true; }
        else warn(`ไม่รู้จัก publish_status "${r.publish_status}"`);
      }
      if (publish) publishExplicit = true;

      // ลิงก์รอง
      let ticketUrl = r.ticket_url || null;
      if (ticketUrl && !isUrl(ticketUrl)) { warn('ลิงก์ซื้อบัตรไม่ถูกต้อง ไม่นำเข้าช่องนี้'); ticketUrl = null; }
      let coverSource = r.cover_image_source_page || null;
      if (!coverSource) warn('ไม่มี cover_image_source_page (หน้าที่เจอรูป)');
      else if (!isUrl(coverSource)) { warn('cover_image_source_page ไม่ใช่ลิงก์'); coverSource = null; }
      if ((r.description_th || '').length > 400) warn(`คำอธิบายยาว ${r.description_th.length} ตัวอักษร ควรสรุปเหลือ 2-3 บรรทัด`);
      if (!r.description_th) warn('ไม่มีคำอธิบาย (description_th)');

      // fetched_at / checked_on
      let fetchedAt = null;
      if (r.fetched_at) {
        const p = parseDateTime(r.fetched_at);
        if (p) fetchedAt = `${p.date}${p.time ? ' ' + p.time : ''}`;
        else warn(`fetched_at "${r.fetched_at}" อ่านไม่ได้`);
      }
      const checkedOn = r.checked_on ? parseDateTime(r.checked_on)?.date ?? null : null;

      // พิกัดเฉพาะงาน (ถ้ามี)
      let lat = r.lat ? parseNumber(r.lat) : null, lng = r.lng ? parseNumber(r.lng) : null;
      if (Number.isNaN(lat) || Number.isNaN(lng) || (lat == null) !== (lng == null)) { warn('พิกัดงานอ่านไม่ได้ ใช้พิกัดสถานที่แทน'); lat = lng = null; }

      // ศิลปิน
      const artistNames = (r.artist_names || '').includes(';') || (r.artist_names || '').includes('|')
        ? r.artist_names.split(/[;|]/) : (r.artist_names || '').split(',');
      const artistIds = [];
      for (const n of artistNames.map((s) => s.trim()).filter(Boolean)) {
        const id = findArtist(n);
        if (id) artistIds.push(id);
        else unknownArtists.set(n, (unknownArtists.get(n) ?? 0) + 1);
      }

      const importKey = r.external_id
        ? `ext:${r.external_id}`
        : `k:${shortHash(`${norm(title)}|${venueId}|${startDate}`)}`;
      if (!errs.length && seen.has(importKey)) errs.push(`ซ้ำกับแถว ${seen.get(importKey)} (ชื่องาน สถานที่ และวันเริ่มเหมือนกัน)`);

      if (errs.length) {
        for (const e of errs) add('error', f.path, line, title, e);
        skipped.push({ file: f.path, line, title, reasons: errs });
        continue;
      }
      seen.set(importKey, line);

      const times = specific.length
        ? specific.map((d) => ({ start_date: d, end_date: d, start_time: startTime, end_time: endTime }))
        : [{ start_date: startDate, end_date: endDate, start_time: startTime, end_time: endTime }];

      events.push({
        import_key: importKey, external_id: r.external_id || null, title, category_id: category,
        category_original: r.category_original || r.type || null, description_th: r.description_th || null,
        venue_id: venueId, floor_zone: r.floor_zone || null, lat, lng,
        is_free: isFree, price_min_thb: priceMin, price_max_thb: priceMax, price_note: r.price_note || null,
        registration: r.registration || null, artists_text: r.artist_names || null, organizer: r.organizer || null,
        cover_image_url: r.cover_image_url, cover_image_source_page: coverSource, source_url: r.source_url,
        ticket_url: ticketUrl, status, publish_status: publishStatus, publish_explicit: publishExplicit,
        confidence: r.confidence || null, check_note: r.check_note || null, checked_on: checkedOn,
        fetched_at: fetchedAt, times, artist_ids: [...new Set(artistIds)],
      });
    }
  }

  return { venues: [...venues.values()], artists: [...artists.values()], events, skipped, issues, unknownArtists, today };
}

// ---------------------------------------------------------------------------
// สร้าง SQL
// ---------------------------------------------------------------------------

const q = (v) => {
  if (v == null) return 'null';
  if (typeof v === 'number') return String(v);
  if (typeof v === 'boolean') return v ? 'true' : 'false';
  return `'${String(v).replace(/'/g, "''")}'`;
};
const arr = (a) => (a.length ? `array[${a.map(q).join(',')}]::text[]` : `'{}'::text[]`);
const point = (lat, lng) => (lat == null ? 'null' : `st_point(${lng}, ${lat}, 4326)::geography`);

export function buildSql({ venues, artists, events }) {
  const out = [
    '-- สร้างโดย scripts/db/import.mjs — นำเข้าข้อมูล NearandGO',
    'set search_path = public, extensions;',
    'begin;',
    '',
  ];

  for (const v of venues) {
    out.push(`insert into venues (id, name_th, name_en, aliases, type, address, district, location, nearest_station, opening_hours, website, cover_image_url)
values (${q(v.id)}, ${q(v.name_th)}, ${q(v.name_en)}, ${arr(v.aliases)}, ${q(v.type)}, ${q(v.address)}, ${q(v.district)}, ${point(v.lat, v.lng)}, ${q(v.nearest_station)}, ${q(v.opening_hours)}, ${q(v.website)}, ${q(v.cover_image_url)})
on conflict (id) do update set name_th = excluded.name_th, name_en = excluded.name_en, aliases = excluded.aliases, type = excluded.type,
  address = coalesce(excluded.address, venues.address), district = coalesce(excluded.district, venues.district), location = excluded.location,
  nearest_station = coalesce(excluded.nearest_station, venues.nearest_station), opening_hours = coalesce(excluded.opening_hours, venues.opening_hours),
  website = coalesce(excluded.website, venues.website), cover_image_url = coalesce(excluded.cover_image_url, venues.cover_image_url)
where (venues.name_th, venues.name_en, venues.aliases, venues.type, venues.location::text) is distinct from (excluded.name_th, excluded.name_en, excluded.aliases, excluded.type, excluded.location::text)
   or excluded.address is distinct from venues.address or excluded.website is distinct from venues.website;`);
  }
  if (venues.length) out.push('');

  for (const a of artists) {
    out.push(`insert into artists (id, name, aliases, genre, instagram_url, facebook_url, profile_image_url)
values (${q(a.id)}, ${q(a.name)}, ${arr(a.aliases)}, ${q(a.genre)}, ${q(a.instagram_url)}, ${q(a.facebook_url)}, ${q(a.profile_image_url)})
on conflict (id) do update set name = excluded.name, aliases = excluded.aliases, genre = coalesce(excluded.genre, artists.genre),
  instagram_url = coalesce(excluded.instagram_url, artists.instagram_url), facebook_url = coalesce(excluded.facebook_url, artists.facebook_url),
  profile_image_url = coalesce(excluded.profile_image_url, artists.profile_image_url);`);
  }
  if (artists.length) out.push('');

  const cols = ['import_key', 'external_id', 'title', 'category_id', 'category_original', 'description_th', 'venue_id',
    'floor_zone', 'is_free', 'price_min_thb', 'price_max_thb', 'price_note', 'registration', 'artists_text', 'organizer',
    'cover_image_url', 'cover_image_source_page', 'source_url', 'ticket_url', 'status', 'publish_status', 'confidence',
    'check_note', 'checked_on', 'fetched_at'];
  for (const e of events) {
    const k = q(e.import_key);
    // ถ้าคนตรวจเปลี่ยนสถานะเผยแพร่ในฐานข้อมูลไปแล้ว การนำเข้าซ้ำจะไม่ทับ เว้นแต่ไฟล์ระบุมาเอง
    const update = cols.filter((c) => c !== 'import_key' && (c !== 'publish_status' || e.publish_explicit))
      .map((c) => `${c} = excluded.${c}`);
    update.push('location = excluded.location');
    // ไม่แตะแถวที่ข้อมูลเหมือนเดิม (ประวัติการแก้ไขจะได้ไม่รก)
    const changed = cols.filter((c) => c !== 'import_key' && (c !== 'publish_status' || e.publish_explicit));
    out.push(`-- ${e.title.replace(/\n/g, ' ')}`);
    out.push(`insert into events (${cols.join(', ')}, location)
values (${cols.map((c) => (c === 'fetched_at' && e.fetched_at ? `(${q(e.fetched_at)}::timestamp at time zone 'Asia/Bangkok')` : q(e[c]))).join(', ')}, ${point(e.lat, e.lng)})
on conflict (import_key) do update set ${update.join(', ')}
where (${changed.map((c) => `events.${c}`).join(', ')}, events.location::text) is distinct from (${changed.map((c) => `excluded.${c}`).join(', ')}, excluded.location::text);`);
    out.push(`delete from event_times where event_id = (select id from events where import_key = ${k});`);
    out.push(`insert into event_times (event_id, start_date, end_date, start_time, end_time)
select id, d.s::date, d.e::date, d.st::time, d.et::time from events, (values ${e.times
      .map((t) => `(${q(t.start_date)}, ${q(t.end_date)}, ${q(t.start_time)}, ${q(t.end_time)})`).join(', ')}) as d(s, e, st, et)
where import_key = ${k};`);
    out.push(`delete from event_artists where event_id = (select id from events where import_key = ${k});`);
    if (e.artist_ids.length) {
      out.push(`insert into event_artists (event_id, artist_id) select id, unnest(${arr(e.artist_ids)}) from events where import_key = ${k};`);
    }
    out.push('');
  }
  out.push('commit;', '');
  return out.join('\n');
}

// ---------------------------------------------------------------------------
// รายงาน
// ---------------------------------------------------------------------------

export function buildReport(result, files) {
  const { venues, artists, events, skipped, issues, unknownArtists, today } = result;
  const rel = (p) => relative(ROOT, p);
  const isSkipped = (i) => skipped.some((s) => s.file === i.file && s.line === i.line);
  const warns = issues.filter((i) => i.level === 'warn' && !isSkipped(i));
  const venueErrors = issues.filter((i) => i.level === 'error' && !isSkipped(i));
  const L = [];
  L.push(`# รายงานตรวจข้อมูลก่อนนำเข้า`, '');
  L.push(`ตรวจเมื่อ ${today} (เวลาไทย) จากไฟล์: ${files.map((f) => `\`${rel(f.path)}\` (${SCHEMAS[f.kind].label} ${f.rows.length} แถว)`).join(', ')}`, '');
  L.push('## สรุป', '');
  L.push(`- งานที่ผ่าน พร้อมนำเข้า: **${events.length}** งาน (${events.filter((e) => e.publish_status === 'published').length} งานขึ้น "แสดง", ${events.filter((e) => e.publish_status === 'review').length} งาน "รอตรวจ", ${events.filter((e) => e.publish_status === 'hidden').length} งาน "ซ่อน")`);
  L.push(`- งานที่ข้าม: **${skipped.length}** งาน`);
  L.push(`- สถานที่: ${venues.length} แห่ง · ศิลปิน: ${artists.length} ราย`);
  L.push(`- ข้อสังเกต (ไม่ข้าม แต่ควรดู): ${warns.length} ข้อ`, '');

  if (skipped.length) {
    L.push('## งานที่ข้าม (ไม่นำเข้า)', '');
    L.push('| ไฟล์:แถว | ชื่องาน | เหตุผล |', '|---|---|---|');
    for (const s of skipped) L.push(`| ${rel(s.file)}:${s.line} | ${cell(s.title)} | ${cell(s.reasons.join(' · '))} |`);
    L.push('');
    const reasons = new Map();
    for (const s of skipped) for (const r of s.reasons) { const k = r.replace(/".*?"|\(.*?\)|:.*$/g, '…'); reasons.set(k, (reasons.get(k) ?? 0) + 1); }
    const common = [...reasons].filter(([, n]) => n > 1).sort((a, b) => b[1] - a[1]);
    if (common.length) L.push('สาเหตุที่พบบ่อย: ' + common.map(([k, n]) => `${k} (${n} งาน)`).join(', '), '');
  }
  if (venueErrors.length) {
    L.push('## สถานที่/ศิลปินที่นำเข้าไม่ได้', '');
    L.push('| ไฟล์:แถว | ชื่อ | เหตุผล |', '|---|---|---|');
    for (const i of venueErrors) L.push(`| ${rel(i.file)}:${i.line} | ${cell(i.title)} | ${cell(i.msg)} |`);
    L.push('');
  }
  if (unknownArtists.size) {
    L.push('## ศิลปินที่ยังไม่มีในตารางศิลปิน', '');
    L.push('งานยังนำเข้าได้ และเก็บรายชื่อเดิมไว้ แต่จะยังไม่ผูกกับหน้าศิลปิน ถ้าเป็นศิลปินที่อยากให้คนติดตามได้ ให้เพิ่มใน `data/import/artists.csv`', '');
    L.push([...unknownArtists].sort((a, b) => b[1] - a[1]).map(([n, c]) => `${n}${c > 1 ? ` (${c} งาน)` : ''}`).join(' · '), '');
  }
  if (warns.length) {
    L.push('## ข้อสังเกต', '');
    L.push('| ไฟล์:แถว | ชื่อ | เรื่อง |', '|---|---|---|');
    for (const i of warns) L.push(`| ${rel(i.file)}:${i.line} | ${cell(i.title)} | ${cell(i.msg)} |`);
    L.push('');
  }
  return L.join('\n');
}

const cell = (s) => (s ?? '').replace(/\|/g, '\\|').replace(/\n/g, ' ');

// ---------------------------------------------------------------------------
// เรียกจากบรรทัดคำสั่ง
// ---------------------------------------------------------------------------

async function main() {
  const args = process.argv.slice(2);
  const flags = new Set(args.filter((a) => a.startsWith('--') && !a.includes('=')));
  const opts = Object.fromEntries(args.filter((a) => a.startsWith('--') && a.includes('=')).map((a) => a.slice(2).split('=')));
  const paths = args.filter((a) => !a.startsWith('--'));

  const master = [join(IMPORT_DIR, 'venues.csv'), join(IMPORT_DIR, 'artists.csv')].filter(existsSync);
  const files = [];
  for (const p of [...master, ...paths.map((p) => join(process.cwd(), p))]) {
    if (!existsSync(p)) { console.error(`ไม่พบไฟล์ ${p}`); process.exit(1); }
    if (files.some((f) => f.path === p)) continue;
    const { header, rows } = readCsvFile(p);
    const kind = detectKind(header);
    if (!kind) {
      console.error(`ไม่รู้ว่าไฟล์ ${relative(ROOT, p)} เป็นตารางอะไร หัวตารางต้องตรงกับแบบฟอร์มของ Gemini`);
      process.exit(1);
    }
    const missing = SCHEMAS[kind].required.filter((c) => !header.includes(c));
    if (missing.length) {
      console.error(`ไฟล์ ${relative(ROOT, p)} (${SCHEMAS[kind].label}) ขาดคอลัมน์: ${missing.join(', ')}`);
      process.exit(1);
    }
    const extra = header.filter((h) => h && !SCHEMAS[kind].required.includes(h) && !SCHEMAS[kind].optional.includes(h)
      && !['start_time', 'end_time'].includes(h));
    if (extra.length) console.warn(`หมายเหตุ: ${relative(ROOT, p)} มีคอลัมน์ที่ไม่ได้ใช้: ${extra.join(', ')}`);
    files.push({ path: p, kind, rows });
  }
  if (!files.some((f) => f.kind === 'events')) console.warn('ไม่มีไฟล์งาน ตรวจเฉพาะสถานที่/ศิลปิน');

  const result = validate({
    venueFiles: files.filter((f) => f.kind === 'venues'),
    artistFiles: files.filter((f) => f.kind === 'artists'),
    eventFiles: files.filter((f) => f.kind === 'events'),
    today: opts.today || bangkokToday(),
    publish: flags.has('--publish'),
  });

  mkdirSync(OUT_DIR, { recursive: true });
  const report = buildReport(result, files);
  const sql = buildSql(result);
  writeFileSync(join(OUT_DIR, 'report.md'), report);
  writeFileSync(join(OUT_DIR, 'import.sql'), sql);

  console.log(`ผ่าน ${result.events.length} งาน · ข้าม ${result.skipped.length} งาน · สถานที่ ${result.venues.length} · ศิลปิน ${result.artists.length} · ข้อสังเกต ${result.issues.filter((i) => i.level === 'warn' && !result.skipped.some((s) => s.file === i.file && s.line === i.line)).length}`);
  console.log(`รายงาน: ${relative(process.cwd(), join(OUT_DIR, 'report.md'))}`);
  console.log(`คำสั่ง SQL: ${relative(process.cwd(), join(OUT_DIR, 'import.sql'))}`);

  if (flags.has('--apply')) {
    const url = process.env.DATABASE_URL;
    if (!url) { console.error('ต้องตั้ง DATABASE_URL ก่อน (ดู docs/database.md)'); process.exit(1); }
    const { default: pg } = await import('pg');
    const client = new pg.Client({ connectionString: url, ssl: /localhost|127\.0\.0\.1|host=\//.test(url) ? false : { rejectUnauthorized: false } });
    await client.connect();
    try {
      await client.query(sql);
      const { rows } = await client.query("select publish_status, count(*)::int n from events group by 1 order by 1");
      console.log('นำเข้าแล้ว ตอนนี้ในฐานข้อมูลมี: ' + rows.map((r) => `${r.publish_status} ${r.n}`).join(', '));
    } catch (e) {
      console.error('นำเข้าไม่สำเร็จ ไม่มีอะไรถูกเปลี่ยน:', e.message);
      process.exitCode = 1;
    } finally {
      await client.end();
    }
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
