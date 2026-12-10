import { Linking, Platform } from 'react-native';
import type { EventDetail } from './detail';
import { getLocale, t } from '../i18n';
import { venueName } from './events';
import { norm } from './search';
import { thaiDate } from './time';

/** ตัวช่วยของหน้ารายละเอียดงาน ใช้ร่วมกันทั้งหน้าแบบแอปและแบบเว็บ */

export const host = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
};

export const daysBetween = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86400_000);

/**
 * รายชื่อศิลปินของงาน: คนที่ผูกกับฐานข้อมูลแล้วกดไปหน้าศิลปินได้
 * ชื่อจากต้นทางที่ยังไม่ผูก (ไม่ตรงกับใครในฐานข้อมูล) แสดงเป็นข้อความเฉยๆ ตามลำดับเดิม
 */
export function mergeArtists(names: string[], linked: { id: string; name: string }[]): { name: string; id?: string }[] {
  const used = new Set<string>();
  const out: { name: string; id?: string }[] = [];
  for (const n of names.flatMap((x) => x.split(/\s*[;,]\s*/)).filter(Boolean)) {
    const k = norm(n);
    const hit = linked.find((a) => !used.has(a.id) && k && (norm(a.name) === k || norm(a.name).includes(k) || k.includes(norm(a.name))));
    if (hit) {
      used.add(hit.id);
      out.push({ name: hit.name, id: hit.id });
    } else out.push({ name: n });
  }
  for (const a of linked) if (!used.has(a.id)) out.push({ name: a.name, id: a.id });
  // กันชื่อซ้ำ
  return out.filter((x, i) => out.findIndex((y) => y.name === x.name) === i);
}

export function timeText(start: string | null, end: string | null) {
  if (start && end) return `${start} – ${end === '00:00' ? '24:00' : end}`;
  if (start) return t('เริ่ม {t}', { t: start });
  if (end) return t('ถึง {d}', { d: end });
  return t('ต้นทางไม่ระบุเวลา');
}

/** ข้อความวันเวลาแบบสั้น ใช้ในคำอธิบายลิงก์แชร์ */
export function whenShort(e: EventDetail) {
  const first = e.times[0];
  const last = e.times[e.times.length - 1];
  if (!first) return '';
  const range = first.start_date === last.end_date ? thaiDate(first.start_date) : `${thaiDate(first.start_date)} – ${thaiDate(last.end_date)}`;
  return first.start_time ? `${range} ${first.start_time}` : range;
}

/**
 * ข้อมูลแบบ Event (schema.org) ที่ Google ใช้แสดงการ์ดงานในผลค้นหา
 * https://developers.google.com/search/docs/appearance/structured-data/event
 */
export function eventJsonLd(e: EventDetail, url: string) {
  const first = e.times[0];
  const last = e.times[e.times.length - 1];
  const at = (d: string, t: string | null) => (t ? `${d}T${t}:00+07:00` : d);
  const place = venueName(e.venueId, e.venue);
  const offerUrl = e.ticketUrl || e.sourceUrl || url;
  return {
    '@context': 'https://schema.org',
    '@type': 'Event',
    name: e.name,
    description: e.description || undefined,
    inLanguage: getLocale(),
    image: e.imageUrl ? [e.imageUrl] : undefined,
    url,
    startDate: at(first.start_date, first.start_time),
    endDate: at(last.end_date, last.end_time === '00:00' ? '23:59' : last.end_time),
    eventStatus: 'https://schema.org/EventScheduled',
    eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
    location: {
      '@type': 'Place',
      name: [e.zone, place].filter(Boolean).join(', '),
      address: { '@type': 'PostalAddress', addressLocality: t('กรุงเทพมหานคร'), addressCountry: 'TH', streetAddress: place },
      geo: e.lat != null && e.lng != null ? { '@type': 'GeoCoordinates', latitude: e.lat, longitude: e.lng } : undefined,
    },
    organizer: e.organizer ? { '@type': 'Organization', name: e.organizer } : undefined,
    performer: e.artists.length ? e.artists.map((name) => ({ '@type': 'PerformingGroup', name })) : undefined,
    isAccessibleForFree: e.isFree === true ? true : undefined,
    offers:
      e.isFree === true
        ? { '@type': 'Offer', price: 0, priceCurrency: 'THB', url: offerUrl, availability: 'https://schema.org/InStock' }
        : e.priceMin != null
          ? { '@type': 'Offer', price: e.priceMin, priceCurrency: 'THB', url: offerUrl, availability: 'https://schema.org/InStock' }
          : undefined,
  };
}

export function mapsUrl(e: EventDetail) {
  const place = venueName(e.venueId, e.venue);
  if (e.lat != null && e.lng != null) {
    return `https://www.google.com/maps/dir/?api=1&destination=${e.lat},${e.lng}`;
  }
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place)}`;
}

export function open(url: string) {
  if (!url) return;
  if (Platform.OS === 'web') window.open(url, '_blank', 'noopener');
  else Linking.openURL(url);
}
