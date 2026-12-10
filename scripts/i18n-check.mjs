// ตรวจคำแปล: หาข้อความ t('...') ในโค้ดที่ยังไม่มีคำแปลในไฟล์ภาษา (src/i18n/<ภาษา>.ts)
// ใช้: npm run i18n:check   (ออกด้วยรหัส 1 ถ้ามีข้อความที่ยังไม่แปล)
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = new URL('../src/', import.meta.url).pathname;
const LANGS = readdirSync(join(ROOT, 'i18n')).filter((f) => f.endsWith('.ts') && f !== 'index.ts').map((f) => f.replace('.ts', ''));

function walk(dir, out = []) {
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (/\.tsx?$/.test(f) && !p.includes('/i18n/')) out.push(p);
  }
  return out;
}

const keys = new Set();
for (const f of walk(ROOT)) {
  const s = readFileSync(f, 'utf8');
  for (const m of s.matchAll(/\bt\(\s*'((?:[^'\\]|\\.)*)'/g)) keys.add(m[1].replace(/\\'/g, "'"));
  for (const m of s.matchAll(/\bt\(\s*`([^`$]*)`/g)) keys.add(m[1]);
}

let bad = 0;
for (const lang of LANGS) {
  const src = readFileSync(join(ROOT, 'i18n', `${lang}.ts`), 'utf8');
  const missing = [...keys].filter((k) => /[฀-๿]/.test(k) && !src.includes(`'${k.replace(/'/g, "\\'")}':`) && !src.includes(`"${k}":`));
  if (missing.length) {
    bad += missing.length;
    console.log(`\n[${lang}] ยังไม่มีคำแปล ${missing.length} ข้อความ:\n  ${missing.join('\n  ')}`);
  } else console.log(`[${lang}] ครบ (${keys.size} ข้อความ)`);
}
process.exit(bad ? 1 : 0);
