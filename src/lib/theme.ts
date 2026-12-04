import { Platform } from 'react-native';

// เว็บใช้หน้าตาแบบเว็บ (พื้นขาว เส้นบาง) ส่วนแอปใช้แบบกระจก (Liquid Glass) แต่สีตาม CI แบรนด์เดียวกัน
const web = Platform.OS === 'web';

export const C = {
  bg: '#FAF8F5', // Editorial Paper
  card: '#FFFFFF',
  ink: '#18181B', // Obsidian Ink
  sub: web ? '#5F5F66' : '#6B6B72',
  hair: web ? '#E7E3DA' : '#ECE8E0',
  accent: '#18181B', // ตัวอักษรเน้นใช้ ink เสมอ (ไลม์อ่านไม่ออกบนพื้นสว่าง ใช้เป็นพื้นเท่านั้น)
  live: '#FF5A36',
  fill: web ? '#F0EDE6' : 'rgba(24,24,27,0.07)',
  lime: '#D4F34A', // Citrine Lime: พื้นปุ่ม/แถบที่เลือกอยู่ ตัวอักษรบนพื้นนี้ใช้ ink
  wash: '#F3F9D2', // Citrine Wash: พื้นอ่อน เช่น ป้าย "ฟรี"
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
