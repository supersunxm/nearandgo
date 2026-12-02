// รวมไฟล์สถานที่/ศิลปินชุดใหม่ (เช่นจาก Gemini) เข้ารายชื่อหลัก data/import/venues.csv และ artists.csv
// ชื่อที่ตรงกับของเดิมจะรวมเป็นแถวเดียว (ใช้ id เดิม) ช่องที่ไฟล์ใหม่เว้นว่างจะใช้ค่าเดิม
// ใช้: npm run db:merge-master -- <ไฟล์สถานที่.csv> <ไฟล์ศิลปิน.csv>
import { writeFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readCsvFile, toCsv } from './csv.mjs';
import { validate } from './import.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const VENUES = join(ROOT, 'data', 'import', 'venues.csv');
const ARTISTS = join(ROOT, 'data', 'import', 'artists.csv');

const load = (p) => ({ path: p, ...readCsvFile(p) });
const inputs = process.argv.slice(2).map((p) => load(join(process.cwd(), p)));
const venueFiles = [VENUES, ...[]].filter(existsSync).map(load).concat(inputs.filter((f) => f.header.includes('name_th')));
const artistFiles = [ARTISTS].filter(existsSync).map(load).concat(inputs.filter((f) => f.header.includes('instagram_url')));

const { venues, artists, issues } = validate({ venueFiles, artistFiles, eventFiles: [] });
for (const i of issues) console.log(`${i.level === 'error' ? 'ข้าม' : 'หมายเหตุ'}: ${i.title} — ${i.msg}`);

const TYPE_TH = { mall: 'ห้าง', gallery: 'หอศิลป์', hall: 'ฮอลล์', park: 'สวน', bar: 'ร้านเหล้า', other: 'อื่นๆ' };
writeFileSync(VENUES, toCsv(
  ['id', 'name_th', 'name_en', 'aliases', 'type', 'address', 'district', 'latitude', 'longitude', 'nearest_bts_mrt', 'opening_hours', 'website', 'cover_image_url'],
  venues.map((v) => ({ ...v, aliases: v.aliases.join(';'), type: TYPE_TH[v.type], latitude: v.lat, longitude: v.lng, nearest_bts_mrt: v.nearest_station })),
));
writeFileSync(ARTISTS, toCsv(
  ['id', 'name', 'aliases', 'genre', 'instagram_url', 'facebook_url', 'profile_image_url'],
  artists.map((a) => ({ ...a, aliases: a.aliases.join(';') })),
));
console.log(`รายชื่อหลักตอนนี้: สถานที่ ${venues.length} แห่ง · ศิลปิน ${artists.length} ราย`);
