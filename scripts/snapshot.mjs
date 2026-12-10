// ดึงข้อมูลล่าสุดจาก Supabase ตอนสร้างเว็บ (build) แล้วเก็บไว้ใน src/data/snapshot.json
// เพื่อให้เนื้อหา (ชื่องาน วันเวลา ราคา ศิลปิน) อยู่ในหน้าเว็บตั้งแต่แรก Google จะอ่านได้
// และสร้าง public/sitemap.xml กับ public/robots.txt ไปพร้อมกัน
// ใช้: npm run snapshot  (vercel build เรียกให้เองก่อน expo export)
// ถ้าติดต่อฐานข้อมูลไม่ได้ จะใช้ snapshot เดิมที่มีอยู่ ไม่ทำให้ build พัง
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const URL = process.env.EXPO_PUBLIC_SUPABASE_URL || 'https://biizsiuxzkiptyyzxkgb.supabase.co';
const KEY = process.env.EXPO_PUBLIC_SUPABASE_KEY || 'sb_publishable_7NXaKutjYexwR8WVFGXDXQ_vmd3TkUG';
const SITE = (process.env.EXPO_PUBLIC_SITE_URL || 'https://nearandgo.vercel.app').replace(/\/$/, '');
const OUT = new globalThis.URL('../src/data/snapshot.json', import.meta.url);

const bkkToday = () => new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);

async function get(path) {
  const res = await fetch(`${URL}/rest/v1/${path}`, { headers: { apikey: KEY } });
  if (!res.ok) throw new Error(`${path} → ${res.status}`);
  return res.json();
}

let snap;
try {
  const today = bkkToday();
  const [events, venues, artists] = await Promise.all([
    // เก็บงานที่จบไปไม่เกิน 30 วันด้วย หน้าเก่าที่ Google จำไว้จะยังเปิดได้
    get(`public_events?select=*&last_date=gte.${shift(today, -30)}&status=neq.cancelled`),
    get('venues?select=id,name_th,name_en,aliases,type,address,district,nearest_station,opening_hours,website,cover_image_url,location&order=name_th'),
    get('artists?select=id,name,aliases,genre,profile_image_url,instagram_url,facebook_url&order=name'),
  ]);
  snap = { generatedAt: new Date().toISOString(), events, venues, artists };
  writeFileSync(OUT, JSON.stringify(snap));
  console.log(`snapshot: ${events.length} งาน, ${venues.length} สถานที่, ${artists.length} ศิลปิน`);
} catch (err) {
  console.warn(`snapshot: ดึงข้อมูลไม่ได้ (${err.message}) ใช้ข้อมูลเดิม`);
  snap = JSON.parse(readFileSync(OUT, 'utf8'));
}

function shift(date, days) {
  return new Date(Date.parse(date) + days * 86400_000).toISOString().slice(0, 10);
}

// แผนผังเว็บสำหรับ Google: ทุกหน้างาน สถานที่ และศิลปิน
// ถ้ายังไม่เคยดึงข้อมูลได้เลย ใช้รายการงานชุดที่ติดมากับแอปแทน
if (!snap.events.length) {
  const bundled = JSON.parse(readFileSync(new globalThis.URL('../src/data/events.json', import.meta.url), 'utf8'));
  snap.events = bundled.map((e) => ({ external_id: e.id, checked_on: e.checkedOn }));
}
const day = (snap.generatedAt || new Date().toISOString()).slice(0, 10);
const urls = [
  { loc: '/', freq: 'daily', pri: '1.0' },
  { loc: '/venues', freq: 'weekly', pri: '0.6' },
  { loc: '/artists', freq: 'weekly', pri: '0.6' },
  { loc: '/map', freq: 'daily', pri: '0.5' },
  ...snap.events.map((e) => ({ loc: `/event/${encodeURIComponent(e.external_id ?? e.id)}`, freq: 'daily', pri: '0.8', mod: e.checked_on })),
  ...snap.venues.map((v) => ({ loc: `/venue/${encodeURIComponent(v.id)}`, freq: 'daily', pri: '0.7' })),
  ...snap.artists.map((a) => ({ loc: `/artist/${encodeURIComponent(a.id)}`, freq: 'daily', pri: '0.7' })),
];
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
// ภาษาของเว็บ: ภาษาแรกคือภาษาหลัก (ไม่มี prefix) ที่เหลืออยู่ใต้ /<ภาษา> ต้องตรงกับ src/i18n/index.tsx
const LANGS = [{ tag: 'th', prefix: '' }, { tag: 'en', prefix: '/en' }];
const loc = (l, path) => (path === '/' ? l.prefix || '/' : l.prefix + path);
// ทุกหน้าลงทุกภาษา พร้อม hreflang ชี้หากัน (Google ต้องการให้ชี้กันทั้งสองทาง + x-default)
const entry = (u, l) => {
  const alt = LANGS.map((x) => `<xhtml:link rel="alternate" hreflang="${x.tag}" href="${esc(SITE + loc(x, u.loc))}"/>`)
    .concat(`<xhtml:link rel="alternate" hreflang="x-default" href="${esc(SITE + loc(LANGS[0], u.loc))}"/>`)
    .join('');
  return `  <url><loc>${esc(SITE + loc(l, u.loc))}</loc><lastmod>${u.mod || day}</lastmod><changefreq>${u.freq}</changefreq><priority>${u.pri}</priority>${alt}</url>`;
};
const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${urls.flatMap((u) => LANGS.map((l) => entry(u, l))).join('\n')}
</urlset>
`;
mkdirSync(new globalThis.URL('../public/', import.meta.url), { recursive: true });
writeFileSync(new globalThis.URL('../public/sitemap.xml', import.meta.url), xml);
writeFileSync(
  new globalThis.URL('../public/robots.txt', import.meta.url),
  `User-agent: *\nAllow: /\nDisallow: /desk-7k4m2q\n\nSitemap: ${SITE}/sitemap.xml\n`,
);
console.log(`sitemap: ${urls.length} หน้า × ${LANGS.length} ภาษา`);
