// แปลงชีตตั้งต้น (data/events.csv, 53 งานย่านสยาม) เป็นไฟล์งานแบบเดียวกับที่ Gemini จะส่งมา
// เพื่อใช้ทดสอบและนำเข้าฐานข้อมูลชุดแรก
// ใช้: npm run db:seed-file
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { parseCsv, toCsv } from './csv.mjs';

const src = new URL('../../data/events.csv', import.meta.url);
const outDir = new URL('../../data/import/events/', import.meta.url);
const out = new URL('seed-sheet.csv', outDir);

const [head, ...body] = parseCsv(readFileSync(src, 'utf8').replace(/^﻿/, ''))
  .filter((r) => r.some((v) => v.trim() !== ''));
const rows = body.map((r) => Object.fromEntries(head.map((h, i) => [h.trim(), (r[i] ?? '').trim()])));

const header = [
  // ช่องตามแบบฟอร์ม Gemini
  'title', 'type', 'start_datetime', 'end_datetime', 'venue_name', 'is_free', 'price_from_thb', 'description_th',
  'artist_names', 'cover_image_url', 'cover_image_source_page', 'source_url', 'ticket_url', 'status', 'fetched_at',
  // ช่องเสริมที่ชีตตั้งต้นมี
  'external_id', 'category_original', 'floor_zone', 'specific_dates', 'start_time', 'end_time', 'price_max_thb',
  'price_note', 'registration', 'organizer', 'confidence', 'check_note', 'publish_status', 'checked_on', 'lat', 'lng',
];

const converted = rows.map((e) => ({
  title: e.event_name,
  type: e.category,
  start_datetime: e.start_date,
  end_datetime: e.end_date,
  venue_name: e.venue,
  is_free: e.is_free,
  price_from_thb: e.price_min_thb,
  description_th: e.description_th,
  artist_names: e.artists,
  cover_image_url: e.image_url,
  cover_image_source_page: e.source_url,
  source_url: e.source_url,
  ticket_url: e.ticket_url,
  status: '',
  fetched_at: e.checked_on,
  external_id: e.id,
  category_original: e.category_original,
  floor_zone: e.floor_zone,
  specific_dates: e.specific_dates,
  start_time: e.start_time,
  end_time: e.end_time,
  price_max_thb: e.price_max_thb,
  price_note: e.price_note,
  registration: e.registration,
  organizer: e.organizer,
  confidence: e.confidence,
  check_note: e.check_note,
  publish_status: e.publish_status,
  checked_on: e.checked_on,
  // ชีตตั้งต้นใช้พิกัดของห้าง ไม่ต้องเก็บซ้ำที่งาน
  lat: '',
  lng: '',
}));

mkdirSync(outDir, { recursive: true });
writeFileSync(out, toCsv(header, converted));
console.log(`เขียน ${converted.length} งาน → data/import/events/seed-sheet.csv`);
