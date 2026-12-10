// ภาษาอังกฤษ: ใช้หน้าเดียวกับภาษาไทย (src/app/event/[id].tsx) ภาษาที่ใช้รู้จากที่อยู่ /en (ดู src/i18n)
import { eventMetaFn } from '../../../lib/pageMetas';

export { default, generateStaticParams } from '../../event/[id]';
export const generateMetadata = eventMetaFn('en');
