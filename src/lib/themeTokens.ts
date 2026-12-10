/**
 * สีโหมดสว่าง/มืดของเว็บ เก็บเป็นตัวแปร CSS (--nag-xxx) เพื่อสลับธีมได้ทันทีโดยไม่ต้องเรนเดอร์ใหม่
 * และหน้าที่สร้างไว้ล่วงหน้า (static) ไม่กะพริบผิดธีมตอนโหลด
 * ใช้ผ่าน C (lib/theme.ts) และ W (components/web/theme.ts) เท่านั้น แก้สีโหมดมืดที่ไฟล์นี้ที่เดียว
 */
export const TOKENS = {
  bg: ['#FAF8F5', '#18181B'], // Editorial Paper / Obsidian Ink
  card: ['#FFFFFF', '#222226'],
  ink: ['#18181B', '#F4F4F5'], // ตัวอักษรหลัก
  sub: ['#5F5F66', '#A1A1AA'],
  line: ['#E7E3DA', '#35353B'],
  soft: ['#F0EDE6', '#2B2B30'],
  wash: ['#F3F9D2', '#2B3312'], // Citrine Wash
  edge: ['#18181B', '#4A4A52'], // ขอบการ์ดเข้ม
  edge2: ['#CFCBC5', '#44444B'],
  faint: ['#B5B2AC', '#5A5A62'],
  solid: ['#18181B', '#D4F34A'], // พื้นปุ่มหลัก/ชิปที่เลือก
  onSolid: ['#D4F34A', '#18181B'],
  onInk: ['#FFFFFF', '#18181B'], // ตัวอักษรบนพื้น ink
  amp: ['#18181B', '#D4F34A'], // "&" ในโลโก้ตัวหนังสือ
  ampBg: ['#D4F34A', 'transparent'],
  panel: ['rgba(255,255,255,0.96)', 'rgba(34,34,38,0.96)'],
  panelLine: ['rgba(0,0,0,0.06)', 'rgba(255,255,255,0.10)'],
  mapBg: ['#EEF0F2', '#0E0E10'],
} as const;

export type TokenName = keyof typeof TOKENS;

/** บนเว็บคืนตัวแปร CSS (มีค่าสำรองเป็นสีสว่าง) บนแอปคืนสีสว่างตรงๆ */
export const tok = (name: TokenName, web: boolean): string => (web ? `var(--nag-${name}, ${TOKENS[name][0]})` : TOKENS[name][0]);

/** ค่าสีจริง (ไม่ใช่ตัวแปร) สำหรับที่ที่ใช้ var() ไม่ได้ เช่น สีบนผืนแผนที่ WebGL */
export const raw = (name: TokenName, dark: boolean): string => TOKENS[name][dark ? 1 : 0];

const decl = (i: 0 | 1) => (Object.keys(TOKENS) as TokenName[]).map((k) => `--nag-${k}:${TOKENS[k][i]}`).join(';');

/** CSS ของธีม: ตามระบบเป็นค่าเริ่มต้น และ data-theme บน <html> (ตั้งโดยสคริปต์ก่อนวาดหน้า) ชนะระบบ */
export const THEME_CSS = [
  `:root{${decl(0)};color-scheme:light}`,
  `@media (prefers-color-scheme:dark){:root:not([data-theme]){${decl(1)};color-scheme:dark}}`,
  `:root[data-theme=dark]{${decl(1)};color-scheme:dark}`,
  `:root[data-theme=light]{${decl(0)};color-scheme:light}`,
  // หน้า admin บังคับโหมดสว่างเสมอ
  `[data-nag-light]{${decl(0)};color-scheme:light}`,
  // ไอคอนปุ่มสลับธีม: แสดงอันที่จะสลับไป (!important เพราะ react-native-web ตั้ง display ด้วยคลาสของตัวเอง)
  `[data-nag-to-dark]{display:flex!important}`,
  `[data-nag-to-light]{display:none!important}`,
  `:root[data-theme=dark] [data-nag-to-dark]{display:none!important}`,
  `:root[data-theme=dark] [data-nag-to-light]{display:flex!important}`,
  `@media (prefers-color-scheme:dark){:root:not([data-theme]) [data-nag-to-dark]{display:none!important}:root:not([data-theme]) [data-nag-to-light]{display:flex!important}}`,
  `body{background-color:var(--nag-bg)}`,
].join('');

/** สคริปต์ที่รันก่อนวาดหน้า: อ่านค่าที่ผู้ใช้เลือกไว้ (localStorage) ไม่มีก็ตามระบบ แล้วตั้ง data-theme บน <html> */
export const THEME_SCRIPT = `(function(){try{var d=document.documentElement,mq=window.matchMedia('(prefers-color-scheme: dark)');function a(){var s=null;try{s=localStorage.getItem('nag-theme')}catch(e){}var t=s==='light'||s==='dark'?s:(mq.matches?'dark':'light');d.setAttribute('data-theme',t);var m=document.querySelector('meta[name=theme-color]');if(m)m.setAttribute('content',t==='dark'?'#18181B':'#18181B')}a();(mq.addEventListener?mq.addEventListener('change',a):mq.addListener(a));window.addEventListener('storage',a);window.addEventListener('nag-theme',a)}catch(e){}})();`;
