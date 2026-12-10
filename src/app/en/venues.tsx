// ภาษาอังกฤษ: ใช้หน้าเดียวกับภาษาไทย (src/app/venues.tsx) ภาษาที่ใช้รู้จากที่อยู่ /en (ดู src/i18n)
import { staticMetaFn } from '../../lib/pageMetas';

export { default } from '../venues';
export const generateMetadata = staticMetaFn('/venues', 'en');
