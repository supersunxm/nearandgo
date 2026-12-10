// ภาษาอังกฤษ: ใช้หน้าเดียวกับภาษาไทย (src/app/artist/[id].tsx) ภาษาที่ใช้รู้จากที่อยู่ /en (ดู src/i18n)
import { artistMetaFn } from '../../../lib/pageMetas';

export { default, generateStaticParams } from '../../artist/[id]';
export const generateMetadata = artistMetaFn('en');
