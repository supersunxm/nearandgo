// ภาษาอังกฤษ: ใช้หน้าเดียวกับภาษาไทย (src/app/index.tsx) ภาษาที่ใช้รู้จากที่อยู่ /en (ดู src/i18n)
import { staticMetaFn } from '../../lib/pageMetas';

export { default } from '../index';
export const generateMetadata = staticMetaFn('/', 'en');
