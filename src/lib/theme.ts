import { Platform } from 'react-native';

// เว็บใช้หน้าตาแบบเว็บ (พื้นขาว เส้นบาง) ส่วนแอปใช้แบบเดิม
const web = Platform.OS === 'web';

export const C = {
  bg: web ? '#FAF8F5' : '#F2F2F7',
  card: '#FFFFFF',
  ink: web ? '#18181B' : '#1C1C1E',
  sub: web ? '#5F5F66' : '#6E6E73',
  hair: web ? '#E7E3DA' : '#E5E5EA',
  accent: web ? '#18181B' : '#D9361A', // เว็บ: ตัวอักษรเน้นใช้ ink (สีไลม์ใช้เป็นพื้น) แอปใช้สีเดิมไปก่อน
  live: '#FF5A36',
  fill: web ? '#F0EDE6' : 'rgba(118,118,128,0.12)',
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
