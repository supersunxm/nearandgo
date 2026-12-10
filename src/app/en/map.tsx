// ภาษาอังกฤษ: ใช้หน้าเดียวกับภาษาไทย (src/app/map.tsx) ภาษาที่ใช้รู้จากที่อยู่ /en (ดู src/i18n)
import { staticMetaFn } from '../../lib/pageMetas';

export { default } from '../map';
export const generateMetadata = staticMetaFn('/map', 'en');
