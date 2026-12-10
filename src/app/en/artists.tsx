// ภาษาอังกฤษ: ใช้หน้าเดียวกับภาษาไทย (src/app/artists.tsx) ภาษาที่ใช้รู้จากที่อยู่ /en (ดู src/i18n)
import { staticMetaFn } from '../../lib/pageMetas';

export { default } from '../artists';
export const generateMetadata = staticMetaFn('/artists', 'en');
