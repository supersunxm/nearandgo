// แปลง data/events.csv (export จาก Google Sheet) เป็น src/data/events.json
// ใช้: npm run data
import { readFileSync, writeFileSync } from 'node:fs';

function parseCsv(text) {
  const rows = [];
  let row = [], field = '', q = false;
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
  return rows.filter((r) => r.some((v) => v.trim() !== ''));
}

const text = readFileSync(new URL('../data/events.csv', import.meta.url), 'utf8').replace(/^﻿/, '');
const [head, ...body] = parseCsv(text);
const num = (v) => (v === '' ? null : Number(v));
const bool = (v) => (v === 'TRUE' ? true : v === 'FALSE' ? false : null);

const events = body
  .map((r) => Object.fromEntries(head.map((h, i) => [h, (r[i] ?? '').trim()])))
  .filter((e) => e.publish_status === 'แสดง')
  .map((e) => ({
    id: e.id,
    name: e.event_name,
    category: e.category,
    venue: e.venue,
    venueId: e.venue_id,
    zone: e.floor_zone,
    lat: num(e.lat),
    lng: num(e.lng),
    startDate: e.start_date,
    endDate: e.end_date,
    dates: e.specific_dates ? e.specific_dates.split(';').map((d) => d.trim()).filter(Boolean) : [],
    startTime: e.start_time || null,
    endTime: e.end_time || null,
    isFree: bool(e.is_free),
    priceMin: num(e.price_min_thb),
    priceMax: num(e.price_max_thb),
    registration: e.registration,
    sourceUrl: e.source_url,
    ticketUrl: e.ticket_url,
    imageUrl: e.image_url,
    description: e.description_th,
    checkedOn: e.checked_on,
  }));

writeFileSync(new URL('../src/data/events.json', import.meta.url), JSON.stringify(events, null, 1) + '\n');
console.log(`เขียน ${events.length} งาน → src/data/events.json`);
