import { Redirect } from 'expo-router';

/**
 * ปิดหน้ารายการ route อัตโนมัติของ Expo (/_sitemap) ที่เปิดดูได้ และเผยที่อยู่หน้าหลังบ้าน
 * แผนผังเว็บสำหรับ Google อยู่ที่ /sitemap.xml แทน
 */
export default function HiddenSitemap() {
  return <Redirect href="/" />;
}
