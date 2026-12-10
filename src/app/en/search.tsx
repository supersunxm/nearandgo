// ภาษาอังกฤษ: ใช้หน้าเดียวกับภาษาไทย (src/app/search.tsx) ภาษาที่ใช้รู้จากที่อยู่ /en (ดู src/i18n)
import { staticMetaFn } from '../../lib/pageMetas';

export { default } from '../search';
export const generateMetadata = staticMetaFn('/search', 'en');
