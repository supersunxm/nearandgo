// อ่าน/เขียน CSV แบบง่าย (รองรับช่องที่มีเครื่องหมายคำพูด, คอมมา และขึ้นบรรทัดใหม่ในช่อง)
import { readFileSync } from 'node:fs';

export function parseCsv(text) {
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
  return rows;
}

/** อ่านไฟล์ CSV เป็น { header, rows: [{ line, data }] } โดย line = เลขแถวในไฟล์ (หัวตาราง = 1) */
export function readCsvFile(path) {
  const text = readFileSync(path, 'utf8').replace(/^﻿/, '');
  const all = parseCsv(text);
  const header = (all[0] ?? []).map((h) => h.trim().toLowerCase());
  const rows = [];
  for (let i = 1; i < all.length; i++) {
    const r = all[i];
    if (!r.some((v) => v.trim() !== '')) continue;
    rows.push({ line: i + 1, data: Object.fromEntries(header.map((h, j) => [h, (r[j] ?? '').trim()])) });
  }
  return { header, rows };
}

export function toCsv(header, rows) {
  const esc = (v) => {
    const s = v == null ? '' : String(v);
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [header.join(','), ...rows.map((r) => header.map((h) => esc(r[h])).join(','))].join('\n') + '\n';
}
