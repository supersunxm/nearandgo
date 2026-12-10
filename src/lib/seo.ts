import { DEFAULT_LOCALE, getLocale, LOCALES, localeInfo, pathFor, stripLocale, t, type Locale } from '../i18n';
import { SITE_URL } from './detail';

/** รูปแชร์มาตรฐาน (1200×630) ใช้เมื่อหน้านั้นไม่มีรูปของตัวเอง */
export const OG_DEFAULT = `${SITE_URL}/brand/og.png`;
export const SITE_NAME = 'Near & GO';

/**
 * สร้าง metadata มาตรฐานของหน้า: ชื่อ คำอธิบาย canonical, Open Graph (LINE/Facebook) และ Twitter card
 * path = พาธของหน้า เช่น '/venues'  (ใช้ทำ canonical จาก EXPO_PUBLIC_SITE_URL)
 */
export function pageMeta(o: { path: string; title: string; description: string; image?: string; type?: 'website' | 'profile' | 'article'; locale?: Locale }) {
  const locale = o.locale ?? getLocale();
  const url = absUrl(o.path, locale);
  const image = o.image || OG_DEFAULT;
  return {
    title: o.title,
    description: o.description,
    alternates: { canonical: url, languages: hreflangs(o.path) },
    openGraph: {
      title: o.title,
      description: o.description,
      url,
      siteName: SITE_NAME,
      type: o.type ?? 'website',
      locale: localeInfo(locale).og,
      alternateLocale: LOCALES.filter((l) => l.id !== locale).map((l) => l.og),
      images: [{ url: image, alt: o.title }],
    },
    twitter: { card: 'summary_large_image' as const, title: o.title, description: o.description, images: [image] },
  };
}

/** ที่อยู่เต็มของหน้าในภาษาที่ระบุ (path = ที่อยู่ภาษาไทย/ไม่มี prefix) */
export function absUrl(path: string, locale: Locale): string {
  const p = pathFor(stripLocale(path), locale);
  return `${SITE_URL}${p === '/' ? '' : p}`;
}

/** hreflang: บอก Google ว่าหน้านี้มีอีกภาษาที่ไหน (ต้องชี้หากันทั้งสองทาง + x-default) */
export function hreflangs(path: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const l of LOCALES) out[l.tag] = absUrl(path, l.id);
  out['x-default'] = absUrl(path, DEFAULT_LOCALE);
  return out;
}

/** ข้อมูลโครงสร้างของทั้งเว็บ: ชื่อเว็บ + ช่องค้นหา + องค์กร (ใส่ในหน้าแรก) */
export function siteJsonLd() {
  const locale = getLocale();
  const home = absUrl('/', locale);
  return [
    {
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: SITE_NAME,
      url: home,
      inLanguage: localeInfo(locale).tag,
      potentialAction: { '@type': 'SearchAction', target: `${absUrl('/search', locale)}?q={search_term_string}`, 'query-input': 'required name=search_term_string' },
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
    address: { '@type': 'PostalAddress', streetAddress: v.address || undefined, addressLocality: v.district || t('กรุงเทพมหานคร'), addressRegion: t('กรุงเทพมหานคร'), addressCountry: 'TH' },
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
