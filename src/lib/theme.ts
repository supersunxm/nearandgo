import { Platform } from 'react-native';
import { tok } from './themeTokens';

// เว็บใช้หน้าตาแบบเว็บ (พื้นขาว เส้นบาง) ส่วนแอปใช้แบบกระจก (Liquid Glass) แต่สีตาม CI แบรนด์เดียวกัน
const web = Platform.OS === 'web';

export const C = {
  bg: tok('bg', web), // Editorial Paper (โหมดมืด: Obsidian Ink)
  card: tok('card', web),
  ink: tok('ink', web), // Obsidian Ink (โหมดมืด: ขาวอมเทา)
  sub: web ? tok('sub', web) : '#6B6B72',
  hair: web ? tok('line', web) : '#ECE8E0',
  accent: tok('ink', web), // ตัวอักษรเน้นใช้ ink เสมอ (ไลม์อ่านไม่ออกบนพื้นสว่าง ใช้เป็นพื้นเท่านั้น)
  live: '#FF5A36',
  fill: web ? tok('soft', web) : 'rgba(24,24,27,0.07)',
  lime: '#D4F34A', // Citrine Lime: พื้นปุ่ม/แถบที่เลือกอยู่ ตัวอักษรบนพื้นนี้ใช้ ink
  wash: tok('wash', web), // Citrine Wash: พื้นอ่อน เช่น ป้าย "ฟรี"
  /** ตัวอักษรบนพื้น ink / พื้นขาวทึบของแผงลอย */
  onInk: tok('onInk', web),
  panel: tok('panel', web),
  panelLine: tok('panelLine', web),
  mapBg: tok('mapBg', web),
};

/** โปสเตอร์สำรองตามหมวด ใช้ตอนรูปโหลดไม่ขึ้น */
export const POSTER: Record<string, string> = {
  music: '#2B2F94',
  art: '#1E9E8A',
  popup: '#FF8A3D',
  fest: '#FFB84D',
  market: '#C2410C',
  class: '#3D7BFF',
  show: '#14142A',
};
