import { createElement } from 'react';
import { Platform } from 'react-native';

/**
 * ข้อมูลโครงสร้าง (schema.org) ฝังในหน้าเว็บให้ Google อ่าน เช่นการ์ดงานในผลค้นหา
 * บนแอปมือถือไม่แสดงอะไร
 */
export function JsonLd({ data }: { data: object }) {
  if (Platform.OS !== 'web') return null;
  return createElement('script', {
    type: 'application/ld+json',
    dangerouslySetInnerHTML: { __html: JSON.stringify(data).replace(/</g, '\\u003c') },
  });
}
