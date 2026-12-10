/**
 * สีและขนาดของหน้าเว็บ (สี CI ของแบรนด์) แยกจากดีไซน์ Liquid Glass ของแอป
 * Obsidian Ink #18181B · Citrine Lime #D4F34A · Pure Chalk #FFFFFF · Editorial Paper #FAF8F5 · Citrine Wash #F3F9D2
 * สีไลม์อ่านบนพื้นขาวไม่ชัด ใช้เป็นพื้นป้าย/ปุ่ม/ไฮไลต์เท่านั้น ตัวอักษรใช้สี ink
 */
import { Platform } from 'react-native';
import { tok } from '../../lib/themeTokens';

const web = Platform.OS === 'web';

export const BRAND = {
  /** ไฟล์โลโก้ (ร่าง) เปลี่ยนไฟล์นี้ที่เดียวเพื่อเปลี่ยนโลโก้ทั้งเว็บ ส่วน favicon อยู่ที่ assets/favicon.png */
  logo: '/brand/logo.png',
};

/** สีเว็บเป็นตัวแปร CSS สลับโหมดสว่าง/มืดได้ (ค่าอยู่ที่ lib/themeTokens.ts) */
export const W = {
  bg: tok('bg', web), // Editorial Paper
  card: tok('card', web), // Pure Chalk
  ink: tok('ink', web), // Obsidian Ink (ตัวอักษรหลัก)
  sub: tok('sub', web),
  line: tok('line', web),
  soft: tok('soft', web),
  warm: tok('wash', web),
  lime: '#D4F34A', // Citrine Lime (พื้นเท่านั้น)
  wash: tok('wash', web), // Citrine Wash
  /** ตัวอักษรบนพื้นไลม์ ต้องเป็น ink เข้มเสมอไม่ว่าโหมดไหน */
  onLime: '#18181B',
  /** ตัวอักษรเน้น (ลิงก์ ชื่อศิลปิน) ใช้สี ink เพราะไลม์อ่านบนพื้นสว่างไม่ได้ */
  accent: tok('ink', web),
  accentSoft: tok('wash', web),
  accentInk: tok('ink', web),
  green: '#18181B',
  greenSoft: '#D4F34A',
  /** ปุ่มหลัก/ชิปที่เลือก: สว่าง = พื้น ink ตัวไลม์, มืด = พื้นไลม์ ตัวอักษร ink */
  solid: tok('solid', web),
  onSolid: tok('onSolid', web),
  edge: tok('edge', web),
  edge2: tok('edge2', web),
  faint: tok('faint', web),
  amp: tok('amp', web),
  ampBg: tok('ampBg', web),
  max: 1240,
  gutter: 16,
};
