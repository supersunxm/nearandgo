// แปลงข้อมูลจากชีตกลาง "NearandGO data" (Google Sheets) เป็นไฟล์ CSV 3 ไฟล์ ให้ตัวตรวจ/นำเข้าใช้ต่อ
//
// ใช้: node scripts/db/sheet-to-csv.mjs <sheet.json> <โฟลเดอร์ปลายทาง>
//   sheet.json = { "venues": [[หัวตาราง...], [แถว...]], "artists": [...], "events": [...] }
//   (ค่าที่อ่านจากแต่ละแท็บด้วย Google Sheets API / connector แบบ values)
// ได้ไฟล์ <โฟลเดอร์>/venues.csv, artists.csv, events.csv
// จากนั้น: npm run db:check -- <โฟลเดอร์>/venues.csv <โฟลเดอร์>/artists.csv <โฟลเดอร์>/events.csv
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { toCsv } from './csv.mjs';

const [src, outDir] = process.argv.slice(2);
if (!src || !outDir) {
  console.error('ใช้: node scripts/db/sheet-to-csv.mjs <sheet.json> <โฟลเดอร์ปลายทาง>');
  process.exit(1);
}
const sheet = JSON.parse(readFileSync(src, 'utf8'));
mkdirSync(outDir, { recursive: true });
for (const tab of ['venues', 'artists', 'events']) {
  const values = sheet[tab];
  if (!values?.length) { console.warn(`ไม่มีข้อมูลแท็บ ${tab}`); continue; }
  const header = values[0].map((h) => String(h ?? '').trim().toLowerCase());
  const rows = values.slice(1)
    .map((r) => Object.fromEntries(header.map((h, i) => [h, String(r[i] ?? '').trim()])))
    // แถวว่าง และแถวหัวตารางที่ติดมาตอนวางซ้ำ ไม่เอา
    .filter((r) => Object.values(r).some((v) => v !== '') && r[header[0]].toLowerCase() !== header[0]);
  writeFileSync(join(outDir, `${tab}.csv`), toCsv(header.filter(Boolean), rows));
  console.log(`${tab}: ${rows.length} แถว`);
}
