import { t } from '../i18n';
export type Point = { lat: number; lng: number };

/** BTS สยาม — จุดตั้งต้นจนกว่าผู้ใช้จะกดใช้ตำแหน่งจริง */
export const SIAM: Point = { lat: 13.7456, lng: 100.534 };

export function distanceM(a: Point, b: Point) {
  const R = 6371000;
  const toRad = (x: number) => (x * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return Math.round(2 * R * Math.asin(Math.sqrt(h)));
}

export function distText(m: number) {
  return m >= 1000 ? t('{d} กม.', { d: (m / 1000).toFixed(1) }) : t('{d} ม.', { d: Math.round(m / 10) * 10 });
}

/** เดินราว 75 ม./นาที (ระยะเส้นตรง จึงเป็นค่าประมาณ) */
export function walkText(m: number) {
  return t('เดิน {n} นาที', { n: Math.max(1, Math.round(m / 75)) });
}
