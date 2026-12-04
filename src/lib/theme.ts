import { Platform } from 'react-native';

// เว็บใช้หน้าตาแบบเว็บ (พื้นขาว เส้นบาง) ส่วนแอปใช้แบบเดิม
const web = Platform.OS === 'web';

export const C = {
  bg: web ? '#FFFFFF' : '#F2F2F7',
  card: '#FFFFFF',
  ink: web ? '#16161A' : '#1C1C1E',
  sub: web ? '#5E5E66' : '#6E6E73',
  hair: web ? '#E6E4E0' : '#E5E5EA',
  accent: '#D9361A', // ส้มแดงของแบรนด์ (ผ่านคอนทราสต์บนพื้นขาว)
  live: '#FF5A36',
  fill: web ? '#F3F1EE' : 'rgba(118,118,128,0.12)',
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
