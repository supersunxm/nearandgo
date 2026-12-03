import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import Head from 'expo-router/head';
import type { GenerateMetadataFunction } from 'expo-router/server';
import { useEffect, useMemo, useState } from 'react';
import { Linking, Platform, Pressable, ScrollView, Share, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Glass } from '../../components/Glass';
import { JsonLd } from '../../components/JsonLd';
import { BackIcon, CalendarIcon, ExternalIcon, MusicIcon, PersonIcon, PriceIcon, ShareIcon, TicketIcon, TrainIcon, VenueIcon } from '../../components/Icon';
import { T } from '../../components/T';
import { groupOf, priceLabel, VENUE_TH } from '../../lib/events';
import { norm } from '../../lib/search';
import { bundledDetail, fetchDetail, loadAllForBuild, SITE_URL, snapshotDetail, type EventDetail } from '../../lib/detail';
import { C, POSTER } from '../../lib/theme';
import { bkkNow, minsText, runsOn, statusToday, thaiDate } from '../../lib/time';

/** ตอนสร้างเว็บ ทำหน้าของทุกงานที่เผยแพร่อยู่ไว้ล่วงหน้า */
export async function generateStaticParams(): Promise<{ id: string }[]> {
  const all = await loadAllForBuild();
  return [...all.keys()].map((id) => ({ id }));
}

/** ชื่อ คำอธิบาย และรูปปก ที่ LINE / Facebook ใช้แสดงตัวอย่างเวลาแชร์ลิงก์ */
export const generateMetadata: GenerateMetadataFunction = async (_req, params) => {
  const id = String(params.id ?? '');
  const url = `${SITE_URL}/event/${encodeURIComponent(id)}`;
  const e = (await loadAllForBuild()).get(id);
  if (!e) {
    return {
      title: 'รายละเอียดงาน · Near & GO',
      openGraph: { title: 'รายละเอียดงาน · Near & GO', siteName: 'Near & GO', type: 'website' },
    };
  }
  const venue = VENUE_TH[e.venueId] ?? e.venue;
  const price = priceLabel(e).text;
  const description = [whenShort(e), [e.zone, venue].filter(Boolean).join(' '), price === 'ไม่ระบุ' ? '' : price].filter(Boolean).join(' · ');
  return {
    title: `${e.name} · Near & GO`,
    description,
    alternates: { canonical: url },
    openGraph: {
      title: e.name,
      description,
      url,
      siteName: 'Near & GO',
      type: 'website',
      locale: 'th_TH',
      images: e.imageUrl ? [{ url: e.imageUrl, alt: e.name }] : undefined,
    },
    twitter: { card: 'summary_large_image', title: e.name, description, images: e.imageUrl ? [e.imageUrl] : undefined },
  };
};

const host = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
};

const daysBetween = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86400_000);

/**
 * รายชื่อศิลปินของงาน: คนที่ผูกกับฐานข้อมูลแล้วกดไปหน้าศิลปินได้
 * ชื่อจากต้นทางที่ยังไม่ผูก (ไม่ตรงกับใครในฐานข้อมูล) แสดงเป็นข้อความเฉยๆ ตามลำดับเดิม
 */
function mergeArtists(names: string[], linked: { id: string; name: string }[]): { name: string; id?: string }[] {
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

function timeText(start: string | null, end: string | null) {
  if (start && end) return `${start} – ${end === '00:00' ? '24:00' : end}`;
  if (start) return `เริ่ม ${start}`;
  if (end) return `ถึง ${end}`;
  return 'ต้นทางไม่ระบุเวลา';
}

/** ข้อความวันเวลาแบบสั้น ใช้ในคำอธิบายลิงก์แชร์ */
function whenShort(e: EventDetail) {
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
function eventJsonLd(e: EventDetail, url: string) {
  const first = e.times[0];
  const last = e.times[e.times.length - 1];
  const at = (d: string, t: string | null) => (t ? `${d}T${t}:00+07:00` : d);
  const place = VENUE_TH[e.venueId] ?? e.venue;
  const offerUrl = e.ticketUrl || e.sourceUrl || url;
  return {
    '@context': 'https://schema.org',
    '@type': 'Event',
    name: e.name,
    description: e.description || undefined,
    image: e.imageUrl ? [e.imageUrl] : undefined,
    url,
    startDate: at(first.start_date, first.start_time),
    endDate: at(last.end_date, last.end_time === '00:00' ? '23:59' : last.end_time),
    eventStatus: 'https://schema.org/EventScheduled',
    eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
    location: {
      '@type': 'Place',
      name: [e.zone, place].filter(Boolean).join(', '),
      address: { '@type': 'PostalAddress', addressLocality: 'กรุงเทพมหานคร', addressCountry: 'TH', streetAddress: place },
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

function mapsUrl(e: EventDetail) {
  const place = VENUE_TH[e.venueId] ?? e.venue;
  if (e.lat != null && e.lng != null) {
    return `https://www.google.com/maps/dir/?api=1&destination=${e.lat},${e.lng}`;
  }
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place)}`;
}

function open(url: string) {
  if (!url) return;
  if (Platform.OS === 'web') window.open(url, '_blank', 'noopener');
  else Linking.openURL(url);
}

export default function EventPage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();

  // วาดรอบแรกจากข้อมูลตอนสร้างเว็บ (Google จึงเห็นเนื้อหาครบ) แล้วโหลดข้อมูลสดมาแทนที่
  const [e, setE] = useState<EventDetail | null>(() => snapshotDetail(id));
  const [state, setState] = useState<'loading' | 'ok' | 'missing'>(() => (snapshotDetail(id) ? 'ok' : 'loading'));
  const [tick, setTick] = useState<number | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setTick(Date.now());
    const t = setInterval(() => setTick(Date.now()), 60_000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    let alive = true;
    const first = snapshotDetail(id);
    setE(first);
    setState(first ? 'ok' : 'loading');
    fetchDetail(id)
      .then((d) => {
        if (!alive) return;
        setE(d);
        setState(d ? 'ok' : 'missing');
      })
      .catch(() => {
        if (!alive) return;
        const d = first ?? bundledDetail(id);
        setE(d);
        setState(d ? 'ok' : 'missing');
      });
    return () => {
      alive = false;
    };
  }, [id]);

  const now = useMemo(() => (tick == null ? null : bkkNow(new Date(tick))), [tick]);
  const pageUrl = `${SITE_URL}/event/${encodeURIComponent(id)}`;

  async function share() {
    const title = e?.name ?? 'Near & GO';
    if (Platform.OS !== 'web') {
      Share.share({ message: `${title}\n${pageUrl}` });
      return;
    }
    try {
      if (navigator.share) await navigator.share({ title, url: pageUrl });
      else {
        await navigator.clipboard.writeText(pageUrl);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }
    } catch {
      // ผู้ใช้กดยกเลิก
    }
  }

  function back() {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  }

  // ชื่อแท็บเบราว์เซอร์ตอนเปลี่ยนหน้าในเว็บ (ข้อมูลแชร์อยู่ใน generateMetadata)
  const head = (
    <Head>
      <title>{e ? `${e.name} · Near & GO` : 'รายละเอียดงาน · Near & GO'}</title>
    </Head>
  );

  const topBar = (
    <View style={{ position: 'absolute', top: insets.top + 12, left: 16, right: 16, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
      <Pressable onPress={back} accessibilityRole="button" accessibilityLabel="ย้อนกลับ">
        <Glass style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
          <BackIcon />
        </Glass>
      </Pressable>
      {state === 'ok' && (
        <Pressable onPress={share} accessibilityRole="button" accessibilityLabel="แชร์งานนี้">
          <Glass style={{ height: 44, minWidth: 44, paddingHorizontal: copied ? 14 : 0, alignItems: 'center', justifyContent: 'center' }}>
            {copied ? <T w={600} size={14}>คัดลอกลิงก์แล้ว</T> : <ShareIcon />}
          </Glass>
        </Pressable>
      )}
    </View>
  );

  if (state !== 'ok' || !e) {
    return (
      <View style={{ flex: 1 }}>
        {head}
        {state === 'loading' ? (
          <View>
            <View style={{ height: 420, backgroundColor: C.hair }} />
            <View style={{ padding: 20, gap: 12 }}>
              <View style={{ height: 30, width: '80%', borderRadius: 8, backgroundColor: C.hair }} />
              <View style={{ height: 18, width: '50%', borderRadius: 8, backgroundColor: C.hair }} />
              <View style={{ height: 160, borderRadius: 22, backgroundColor: C.card }} />
            </View>
          </View>
        ) : (
          <View style={{ flex: 1, padding: 24, paddingTop: insets.top + 90, gap: 10 }}>
            <T w={700} size={22}>ไม่พบงานนี้</T>
            <T size={15} color={C.sub}>งานอาจถูกนำออกหรือลิงก์ไม่ถูกต้อง ลองดูงานอื่นที่อยู่ใกล้คุณแทน</T>
            <Pressable
              onPress={() => router.replace('/')}
              accessibilityRole="button"
              style={{ alignSelf: 'flex-start', minHeight: 44, paddingHorizontal: 18, borderRadius: 999, backgroundColor: C.ink, justifyContent: 'center', marginTop: 6 }}
            >
              <T w={600} size={15} color="#FFFFFF">ไปหน้าใกล้ฉัน</T>
            </Pressable>
          </View>
        )}
        {topBar}
      </View>
    );
  }

  const label = priceLabel(e);
  // มีช่วงราคา แสดงต่ำสุด–สูงสุด
  const price =
    e.priceMin != null && e.priceMax != null && e.priceMax > e.priceMin
      ? { ...label, text: `฿${e.priceMin.toLocaleString('th-TH')} – ฿${e.priceMax.toLocaleString('th-TH')}` }
      : label;
  const venue = VENUE_TH[e.venueId] ?? e.venue;
  const first = e.times[0];
  const last = e.times[e.times.length - 1];
  const today = now?.date ?? null;

  // ป้ายบนรูปปก: สถานะตอนนี้ (คำนวณหลังเปิดหน้าเท่านั้น เพราะหน้าเว็บสร้างไว้ล่วงหน้า)
  let badge = '';
  let live = false;
  if (now && today) {
    if (runsOn(e, today)) {
      const s = statusToday(e, now);
      if (s.kind === 'live') {
        live = true;
        badge = s.minsLeft != null ? `เปิดอยู่ · อีก ${minsText(s.minsLeft)}` : s.text;
      } else if (s.kind === 'later') badge = `วันนี้ · เริ่มในอีก ${minsText(s.minsUntil)}`;
      else if (s.kind === 'allday') badge = 'มีวันนี้';
      else badge = 'วันนี้จบแล้ว';
    } else if (last.end_date < today) badge = 'จบไปแล้ว';
    else {
      const next = e.times.map((t) => (t.start_date > today ? t.start_date : null)).find(Boolean) ?? first.start_date;
      const n = daysBetween(today, next);
      badge = n === 1 ? 'เริ่มพรุ่งนี้' : `${thaiDate(next)} · อีก ${n} วัน`;
    }
  }

  // แถววันเวลา: งานวันเดียว / ช่วงวัน / หลายรอบ
  const single = e.times.length === 1;
  const dateMain = single
    ? first.start_date === first.end_date
      ? thaiDate(first.start_date)
      : `${thaiDate(first.start_date)} – ${thaiDate(first.end_date)}`
    : `${e.times.length} รอบ · ${thaiDate(first.start_date)} – ${thaiDate(last.end_date)}`;
  const sameDay = first.start_date === first.end_date;
  const hasTime = !!(first.start_time || first.end_time);
  const dateSub = !single ? '' : `${!sameDay && hasTime ? 'ทุกวัน ' : ''}${timeText(first.start_time, first.end_time)}`;

  // ราคา: แสดงหมายเหตุจากต้นทางเมื่อมีข้อมูลมากกว่าป้าย (เช่น ช่วงราคา)
  const note = e.priceNote.trim();
  const showNote = !!note && note !== price.text && note !== 'ฟรี' && !/ไม่ระบุ/.test(note);

  const rows: { key: string; Icon: typeof CalendarIcon; bg: string; main: string; sub?: string }[] = [
    { key: 'date', Icon: CalendarIcon, bg: '#FF3B30', main: dateMain, sub: dateSub || undefined },
    { key: 'venue', Icon: VenueIcon, bg: '#34C759', main: venue, sub: e.zone || undefined },
  ];
  if (e.station) rows.push({ key: 'station', Icon: TrainIcon, bg: '#0A84FF', main: e.station });
  if (showNote || e.registration) {
    rows.push({ key: 'price', Icon: PriceIcon, bg: '#FF9500', main: showNote ? note : price.text, sub: e.registration || undefined });
  }
  if (e.organizer) rows.push({ key: 'org', Icon: PersonIcon, bg: '#8E8E93', main: `จัดโดย ${e.organizer}` });

  const artistRows = mergeArtists(e.artists, e.artistLinks);
  const links: { key: string; Icon: typeof TicketIcon; bg: string; main: string; sub: string; url: string }[] = [];
  if (e.ticketUrl) links.push({ key: 'ticket', Icon: TicketIcon, bg: C.accent, main: 'ซื้อบัตร / จอง', sub: host(e.ticketUrl), url: e.ticketUrl });
  if (e.sourceUrl) links.push({ key: 'source', Icon: ExternalIcon, bg: '#5856D6', main: 'ดูที่ต้นทาง', sub: host(e.sourceUrl), url: e.sourceUrl });

  const ended = !!today && last.end_date < today;

  return (
    <View style={{ flex: 1 }}>
      {head}
      <JsonLd data={eventJsonLd(e, pageUrl)} />
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: insets.bottom + 120 }}>
        <View style={{ height: 420, backgroundColor: POSTER[groupOf(e)] }}>
          <Image
            source={e.imageUrl}
            contentFit="cover"
            transition={200}
            style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}
            accessibilityLabel={`รูปปกงาน ${e.name}`}
          />
          {!!badge && (
            <Glass dark style={{ position: 'absolute', left: 20, bottom: 54, paddingHorizontal: 12, paddingVertical: 7 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                {live && <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: C.live }} />}
                <T w={600} size={13} color="#FFFFFF" style={{ lineHeight: 18 }}>{badge}</T>
              </View>
            </Glass>
          )}
        </View>

        <View style={{ marginTop: -36, backgroundColor: C.bg, borderTopLeftRadius: 34, borderTopRightRadius: 34, paddingTop: 22, paddingHorizontal: 16, gap: 16 }}>
          <View style={{ paddingHorizontal: 4, gap: 4 }}>
            {e.artists.length > 0 && (
              <T w={600} size={14} color={C.accent} numberOfLines={2}>
                {e.artists.length > 3 ? `${e.artists.slice(0, 3).join(' · ')} และอีก ${e.artists.length - 3} ศิลปิน` : e.artists.join(' · ')}
              </T>
            )}
            <T w={800} size={28} accessibilityRole="header" style={{ lineHeight: 36, letterSpacing: -0.4 }}>{e.name}</T>
            <T size={15} color={C.sub}>
              {e.category.split('/')[0]} ·{' '}
              <T size={15} w={600} color={price.free ? C.accent : C.sub}>{price.text}</T>
            </T>
          </View>

          <View style={{ backgroundColor: C.card, borderRadius: 22, overflow: 'hidden' }}>
            {rows.map((r, i) => (
              <View key={r.key} style={{ flexDirection: 'row', gap: 12, alignItems: 'center', paddingLeft: 14 }}>
                <View style={{ width: 32, height: 32, borderRadius: 9, backgroundColor: r.bg, alignItems: 'center', justifyContent: 'center' }}>
                  <r.Icon size={18} color="#FFFFFF" />
                </View>
                <View style={{ flex: 1, minWidth: 0, paddingVertical: 11, paddingRight: 14, borderBottomWidth: i === rows.length - 1 ? 0 : 1, borderColor: C.hair }}>
                  <T w={500} size={16}>{r.main}</T>
                  {!!r.sub && <T size={13} color={C.sub}>{r.sub}</T>}
                </View>
              </View>
            ))}
          </View>

          {!single && (
            <View style={{ gap: 8 }}>
              <T w={700} size={20} accessibilityRole="header" style={{ marginHorizontal: 4 }}>รอบทั้งหมด</T>
              <View style={{ backgroundColor: C.card, borderRadius: 22, overflow: 'hidden' }}>
                {e.times.map((t, i) => {
                  const past = !!today && t.end_date < today;
                  const isToday = !!today && t.start_date <= today && today <= t.end_date;
                  return (
                    <View
                      key={`${t.start_date}-${i}`}
                      style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10, paddingVertical: 12, paddingHorizontal: 16, borderBottomWidth: i === e.times.length - 1 ? 0 : 1, borderColor: C.hair, opacity: past ? 0.45 : 1 }}
                    >
                      <T w={isToday ? 700 : 500} size={15} color={isToday ? C.accent : C.ink}>
                        {t.start_date === t.end_date ? thaiDate(t.start_date) : `${thaiDate(t.start_date)} – ${thaiDate(t.end_date)}`}
                        {isToday ? ' · วันนี้' : past ? ' · ผ่านไปแล้ว' : ''}
                      </T>
                      <T size={14} color={C.sub}>{timeText(t.start_time, t.end_time)}</T>
                    </View>
                  );
                })}
              </View>
            </View>
          )}

          {artistRows.length > 0 && (
            <View style={{ gap: 8 }}>
              <T w={700} size={20} accessibilityRole="header" style={{ marginHorizontal: 4 }}>ศิลปิน</T>
              <View style={{ backgroundColor: C.card, borderRadius: 22, overflow: 'hidden' }}>
                {artistRows.map((a, i) => {
                  const row = (
                    <>
                      <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: POSTER[groupOf(e)], alignItems: 'center', justifyContent: 'center' }}>
                        <MusicIcon size={16} color="#FFFFFF" />
                      </View>
                      <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 12, paddingRight: 14, borderBottomWidth: i === artistRows.length - 1 ? 0 : 1, borderColor: C.hair }}>
                        <T w={500} size={16} style={{ flex: 1 }}>{a.name}</T>
                        {a.id && <T size={18} color="#C7C7CC">›</T>}
                      </View>
                    </>
                  );
                  return a.id ? (
                    <Pressable
                      key={a.name}
                      onPress={() => router.push(`/artist/${encodeURIComponent(a.id!)}`)}
                      accessibilityRole="link"
                      accessibilityLabel={`ดูตารางงานของ ${a.name}`}
                      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, paddingLeft: 14, backgroundColor: pressed ? '#F7F7FA' : C.card })}
                    >
                      {row}
                    </Pressable>
                  ) : (
                    <View key={a.name} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingLeft: 14 }}>{row}</View>
                  );
                })}
              </View>
            </View>
          )}

          {!!e.description && (
            <View style={{ gap: 8 }}>
              <T w={700} size={20} accessibilityRole="header" style={{ marginHorizontal: 4 }}>เกี่ยวกับงาน</T>
              <View style={{ backgroundColor: C.card, borderRadius: 22, paddingVertical: 14, paddingHorizontal: 16 }}>
                <T size={16} style={{ lineHeight: 26 }}>{e.description}</T>
              </View>
            </View>
          )}

          {links.length > 0 && (
            <View style={{ backgroundColor: C.card, borderRadius: 22, overflow: 'hidden' }}>
              {links.map((l, i) => (
                <Pressable
                  key={l.key}
                  onPress={() => open(l.url)}
                  accessibilityRole="link"
                  style={({ pressed }) => ({ flexDirection: 'row', gap: 12, alignItems: 'center', paddingLeft: 14, backgroundColor: pressed ? '#F7F7FA' : C.card })}
                >
                  <View style={{ width: 32, height: 32, borderRadius: 9, backgroundColor: l.bg, alignItems: 'center', justifyContent: 'center' }}>
                    <l.Icon size={18} color="#FFFFFF" />
                  </View>
                  <View style={{ flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 11, paddingRight: 14, borderBottomWidth: i === links.length - 1 ? 0 : 1, borderColor: C.hair }}>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <T w={500} size={16}>{l.main}</T>
                      {!!l.sub && <T size={13} color={C.sub} numberOfLines={1}>{l.sub}</T>}
                    </View>
                    <ExternalIcon size={16} color="#8E8E93" />
                  </View>
                </Pressable>
              ))}
            </View>
          )}

          {!!e.ticketUrl && (
            <T size={12} color={C.sub} style={{ textAlign: 'center', paddingHorizontal: 12, marginTop: -6 }}>
              Near & GO ไม่ได้ขายบัตรเอง ปุ่มนี้พาไปหน้าของผู้จัดหรือผู้ขายที่ต้นทางระบุ
            </T>
          )}

          <T size={12} color={C.sub} style={{ textAlign: 'center', paddingHorizontal: 12 }}>
            ข้อมูลจาก {host(e.sourceUrl) || 'ต้นทาง'}
            {e.checkedOn ? ` ตรวจล่าสุด ${thaiDate(e.checkedOn)}` : ''} · ส่วนที่ต้นทางไม่ระบุจะไม่แสดง
          </T>
        </View>
      </ScrollView>

      {topBar}

      <View style={{ position: 'absolute', left: 12, right: 12, bottom: Math.max(insets.bottom, 14) + 8 }}>
        <Glass style={{ padding: 6, flexDirection: 'row', gap: 6 }}>
          {!!e.ticketUrl && !ended && (
            <Pressable
              onPress={() => open(e.ticketUrl)}
              accessibilityRole="link"
              style={{ flex: 1, minHeight: 52, borderRadius: 999, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.85)' }}
            >
              <T w={600} size={15}>ซื้อบัตร</T>
            </Pressable>
          )}
          <Pressable
            onPress={() => open(mapsUrl(e))}
            accessibilityRole="link"
            accessibilityLabel={`นำทางไป ${venue} ด้วย Google Maps`}
            style={{ flex: 1.4, minHeight: 52, borderRadius: 999, alignItems: 'center', justifyContent: 'center', backgroundColor: C.accent }}
          >
            <T w={700} size={16} color="#FFFFFF">นำทาง</T>
          </Pressable>
        </Glass>
      </View>
    </View>
  );
}
