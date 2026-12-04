/**
 * สีและขนาดของหน้าเว็บ (สี CI ของแบรนด์) แยกจากดีไซน์ Liquid Glass ของแอป
 * Obsidian Ink #18181B · Citrine Lime #D4F34A · Pure Chalk #FFFFFF · Editorial Paper #FAF8F5 · Citrine Wash #F3F9D2
 * สีไลม์อ่านบนพื้นขาวไม่ชัด ใช้เป็นพื้นป้าย/ปุ่ม/ไฮไลต์เท่านั้น ตัวอักษรใช้สี ink
 */
export const BRAND = {
  /** ไฟล์โลโก้ (ร่าง) เปลี่ยนไฟล์นี้ที่เดียวเพื่อเปลี่ยนโลโก้ทั้งเว็บ ส่วน favicon อยู่ที่ assets/favicon.png */
  logo: '/brand/logo.png',
};

export const W = {
  bg: '#FAF8F5', // Editorial Paper
  card: '#FFFFFF', // Pure Chalk
  ink: '#18181B', // Obsidian Ink
  sub: '#5F5F66',
  line: '#E7E3DA',
  soft: '#F0EDE6',
  warm: '#F3F9D2',
  lime: '#D4F34A', // Citrine Lime
  wash: '#F3F9D2', // Citrine Wash
  /** ตัวอักษรเน้น (ลิงก์ ชื่อศิลปิน) ใช้สี ink เพราะไลม์อ่านบนพื้นสว่างไม่ได้ */
  accent: '#18181B',
  accentSoft: '#F3F9D2',
  accentInk: '#18181B',
  green: '#18181B',
  greenSoft: '#D4F34A',
  max: 1240,
  gutter: 16,
};
