import { SITE_URL } from './detail';

/** รูปแชร์มาตรฐาน (1200×630) ใช้เมื่อหน้านั้นไม่มีรูปของตัวเอง */
export const OG_DEFAULT = `${SITE_URL}/brand/og.png`;
export const SITE_NAME = 'Near & GO';

/**
 * สร้าง metadata มาตรฐานของหน้า: ชื่อ คำอธิบาย canonical, Open Graph (LINE/Facebook) และ Twitter card
 * path = พาธของหน้า เช่น '/venues'  (ใช้ทำ canonical จาก EXPO_PUBLIC_SITE_URL)
 */
export function pageMeta(o: { path: string; title: string; description: string; image?: string; type?: 'website' | 'profile' | 'article' }) {
  const url = `${SITE_URL}${o.path === '/' ? '' : o.path}`;
  const image = o.image || OG_DEFAULT;
  return {
    title: o.title,
    description: o.description,
    alternates: { canonical: url },
    openGraph: {
      title: o.title,
      description: o.description,
      url,
      siteName: SITE_NAME,
      type: o.type ?? 'website',
      locale: 'th_TH',
      images: [{ url: image, alt: o.title }],
    },
    twitter: { card: 'summary_large_image' as const, title: o.title, description: o.description, images: [image] },
  };
}

/** ข้อมูลโครงสร้างของทั้งเว็บ: ชื่อเว็บ + ช่องค้นหา + องค์กร (ใส่ในหน้าแรก) */
export function siteJsonLd() {
  return [
    {
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: SITE_NAME,
      url: SITE_URL,
      inLanguage: 'th',
      potentialAction: { '@type': 'SearchAction', target: `${SITE_URL}/search?q={search_term_string}`, 'query-input': 'required name=search_term_string' },
    },
    { '@context': 'https://schema.org', '@type': 'Organization', name: SITE_NAME, url: SITE_URL, logo: `${SITE_URL}/brand/logo.png` },
  ];
}

const VENUE_SCHEMA: Record<string, string> = {
  mall: 'ShoppingCenter',
  gallery: 'ArtGallery',
  hall: 'PerformingArtsTheater',
  park: 'Park',
};

/** ข้อมูลโครงสร้างของสถานที่ (schema.org Place) */
export function venueJsonLd(v: { name: string; nameEn: string; type: string; address: string; district: string; website: string; imageUrl: string; lat: number | null; lng: number | null }, url: string) {
  return {
    '@context': 'https://schema.org',
    '@type': VENUE_SCHEMA[v.type] ?? 'Place',
    name: v.name,
    alternateName: v.nameEn || undefined,
    url,
    image: v.imageUrl || undefined,
    sameAs: v.website || undefined,
    address: { '@type': 'PostalAddress', streetAddress: v.address || undefined, addressLocality: v.district || 'กรุงเทพมหานคร', addressRegion: 'กรุงเทพมหานคร', addressCountry: 'TH' },
    geo: v.lat != null && v.lng != null ? { '@type': 'GeoCoordinates', latitude: v.lat, longitude: v.lng } : undefined,
  };
}

/** ข้อมูลโครงสร้างของศิลปิน */
export function artistJsonLd(a: { name: string; genre?: string | null; image?: string; instagram?: string | null; facebook?: string | null }, url: string) {
  const sameAs = [a.instagram, a.facebook].filter(Boolean);
  return {
    '@context': 'https://schema.org',
    '@type': 'PerformingGroup',
    name: a.name,
    genre: a.genre || undefined,
    url,
    image: a.image || undefined,
    sameAs: sameAs.length ? sameAs : undefined,
  };
}
