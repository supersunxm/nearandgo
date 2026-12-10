// ภาษาอังกฤษ: ใช้หน้าเดียวกับภาษาไทย (src/app/venue/[id].tsx) ภาษาที่ใช้รู้จากที่อยู่ /en (ดู src/i18n)
import { venueMetaFn } from '../../../lib/pageMetas';

export { default, generateStaticParams } from '../../venue/[id]';
export const generateMetadata = venueMetaFn('en');
