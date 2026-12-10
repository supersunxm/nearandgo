// หลัง expo export: ตั้ง <html lang="..."> ของหน้าภาษาอื่นให้ตรงกับภาษา (src/app/+html.tsx ใส่ lang="th" ให้ทุกหน้า)
// หน้าที่อยู่ใต้ dist/<ภาษา>/ จะถูกแก้เป็นภาษานั้น  ต้องตรงกับ LOCALES ใน src/i18n/index.tsx
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const DIST = new URL('../dist/', import.meta.url).pathname;
const LANGS = ['en'];

function walk(dir, out = []) {
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (f.endsWith('.html')) out.push(p);
  }
  return out;
}

let n = 0;
for (const lang of LANGS) {
  const dir = join(DIST, lang);
  if (!existsSync(dir)) {
    console.warn(`i18n: ไม่พบ dist/${lang}`);
    continue;
  }
  for (const f of walk(dir)) {
    const s = readFileSync(f, 'utf8');
    const out = s.replace(/<html([^>]*?)\blang="[^"]*"/, `<html$1lang="${lang}"`);
    if (out !== s) {
      writeFileSync(f, out);
      n++;
    }
  }
  // หน้าแรกของภาษา อาจออกมาเป็น dist/en.html
  const top = join(DIST, `${lang}.html`);
  if (existsSync(top)) {
    const s = readFileSync(top, 'utf8');
    const out = s.replace(/<html([^>]*?)\blang="[^"]*"/, `<html$1lang="${lang}"`);
    if (out !== s) { writeFileSync(top, out); n++; }
  }
}
console.log(`i18n: ตั้ง lang ให้ ${n} หน้า`);
