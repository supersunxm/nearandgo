import type { GenerateMetadataFunction } from 'expo-router/server';
import { t, withLocale, type Locale } from '../i18n';
import { photoUrl, loadArtistsForBuild } from './artists';
import { loadAllForBuild } from './detail';
import { absUrl, hreflangs, OG_DEFAULT, pageMeta, SITE_NAME } from './seo';
import { priceLabel, venueName } from './events';
import { whenShort } from './eventView';
import { loadVenuesForBuild, venueTitle, venueTypeLong } from './venues';

/**
 * metadata (ชื่อ คำอธิบาย canonical hreflang รูปแชร์) ของทุกหน้า ทุกภาษา ไว้ที่เดียว
 * หน้าภาษาไทยและ /en/... เรียกฟังก์ชันเดียวกัน ต่างกันแค่ภาษา
 */
const fallback = (title: string, locale: Locale) => ({ title, openGraph: { title, siteName: SITE_NAME, type: 'website' as const, locale: locale === 'en' ? 'en_US' : 'th_TH' } });
const asId = (p: Record<string, unknown>) => String(p.id ?? '');

export const staticMeta = (path: string, locale: Locale) =>
  withLocale(locale, () => {
    switch (path) {
      case '/':
        return pageMeta({ path, title: t('Near & GO · งานและกิจกรรมใกล้ฉันตอนนี้ ในกรุงเทพฯ'), description: t('ดูว่าวันนี้มีงานอะไรใกล้คุณ คอนเสิร์ต อีเวนต์ฟรี งานในห้าง หอศิลป์ และตารางศิลปิน รอบสยามและทั่วกรุงเทพฯ') });
      case '/search':
        return pageMeta({ path, title: t('ค้นหางาน ศิลปิน และสถานที่ · Near & GO'), description: t('ค้นหางาน ศิลปิน และสถานที่ในกรุงเทพฯ ทั้งชื่อไทยและอังกฤษ') });
      case '/map':
        return pageMeta({ path, title: t('แผนที่งานใกล้ฉัน · Near & GO'), description: t('ดูงานและกิจกรรมบนแผนที่ รอบสยามและทั่วกรุงเทพฯ เลือกงานที่อยู่ใกล้คุณที่สุด') });
      case '/venues':
        return pageMeta({ path, title: t('ห้างและสถานที่จัดงานในกรุงเทพฯ · Near & GO'), description: t('รวมห้างสรรพสินค้า หอศิลป์ ฮอลล์ และสวนที่จัดงานในกรุงเทพฯ ดูงานวันนี้และที่จะถึงของแต่ละที่') });
      default:
        return pageMeta({ path, title: t('ศิลปินและตารางงาน · Near & GO'), description: t('ตารางงานของศิลปินและวงดนตรีในกรุงเทพฯ ดูว่าใครแสดงที่ไหน เมื่อไหร่ ในงานที่จะถึง') });
    }
  });

/** generateMetadata ของหน้าที่ไม่มี [id] */
export const staticMetaFn = (path: string, locale: Locale): GenerateMetadataFunction => () => staticMeta(path, locale);

export const eventMetaFn = (locale: Locale): GenerateMetadataFunction => async (_req, params) => {
  const id = asId(params);
  const e = (await loadAllForBuild()).get(id);
  return withLocale(locale, () => {
    if (!e) return fallback(t('รายละเอียดงาน · Near & GO'), locale);
    const url = absUrl(`/event/${encodeURIComponent(id)}`, locale);
    const price = priceLabel(e).text;
    const description = [whenShort(e), [e.zone, venueName(e.venueId, e.venue)].filter(Boolean).join(' '), price === t('ไม่ระบุ') ? '' : price].filter(Boolean).join(' · ');
    const base = pageMeta({ path: `/event/${encodeURIComponent(id)}`, title: `${e.name} · Near & GO`, description, image: e.imageUrl || OG_DEFAULT, locale });
    // ชื่อบนการ์ดแชร์ไม่ต้องมี " · Near & GO" ตามของเดิม
    return { ...base, alternates: { canonical: url, languages: hreflangs(`/event/${encodeURIComponent(id)}`) }, openGraph: { ...base.openGraph, title: e.name }, twitter: { ...base.twitter, title: e.name } };
  });
};

export const venueMetaFn = (locale: Locale): GenerateMetadataFunction => async (_req, params) => {
  const id = asId(params);
  const v = (await loadVenuesForBuild()).get(id);
  return withLocale(locale, () => {
    if (!v) return fallback(t('สถานที่ · Near & GO'), locale);
    const description = t('{name} {info} ดูงานและกิจกรรมวันนี้และที่จะถึง', { name: venueTitle(v), info: [venueTypeLong(v.type), v.district, v.station].filter(Boolean).join(' · ') });
    return pageMeta({ path: `/venue/${encodeURIComponent(id)}`, title: t('งานที่{name} · Near & GO', { name: venueTitle(v) }), description, image: v.imageUrl, locale });
  });
};

export const artistMetaFn = (locale: Locale): GenerateMetadataFunction => async (_req, params) => {
  const id = asId(params);
  const a = (await loadArtistsForBuild()).get(id);
  return withLocale(locale, () => {
    if (!a) return fallback(t('ศิลปิน · Near & GO'), locale);
    const description = t('ตารางงานและคอนเสิร์ตของ {name}{genre} ในกรุงเทพฯ งานที่จะถึงและวันเวลาล่าสุด', { name: a.name, genre: a.genre ? ` (${a.genre})` : '' });
    return pageMeta({ path: `/artist/${encodeURIComponent(id)}`, title: t('{name} ตารางงาน · Near & GO', { name: a.name }), description, image: photoUrl(a.profile_image_url, 1200) || undefined, type: 'profile', locale });
  });
};

