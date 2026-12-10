import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import Head from 'expo-router/head';
import type { GenerateMetadataFunction } from 'expo-router/server';
import { useEffect, useMemo, useState } from 'react';
import { Linking, Platform, Pressable, ScrollView, Share, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Glass } from '../../components/Glass';
import { BackIcon, CalendarIcon, ExternalIcon, ShareIcon, TrainIcon, VenueIcon } from '../../components/Icon';
import { T } from '../../components/T';
import { groupOf, priceLabel, shortCategory, type EventItem } from '../../lib/events';
import { useEvents } from '../../lib/supabase';
import { C, POSTER } from '../../lib/theme';
import { bkkNow, nextDate, runsOn, statusToday, thaiDate } from '../../lib/time';
import { bundledVenues, fetchVenues, loadVenuesForBuild, snapshotVenues, venueTypeLong, type Venue } from '../../lib/venues';
import { VenuePageWeb } from '../../components/web/PlacePageWeb';
import { SNAPSHOT_TIME } from '../../lib/snapshot';
import { SITE_URL } from '../../lib/detail';
import { JsonLd } from '../../components/JsonLd';
import { pageMeta, venueJsonLd } from '../../lib/seo';

/** ตอนสร้างเว็บ ทำหน้าของทุกสถานที่ไว้ล่วงหน้า */
export async function generateStaticParams(): Promise<{ id: string }[]> {
  return [...(await loadVenuesForBuild()).keys()].map((id) => ({ id }));
}

/** ชื่อ คำอธิบาย และรูปปก ที่ LINE / Facebook ใช้แสดงตัวอย่างเวลาแชร์ลิงก์ */
export const generateMetadata: GenerateMetadataFunction = async (_req, params) => {
  const id = String(params.id ?? '');
  const v = (await loadVenuesForBuild()).get(id);
  if (!v) {
    return { title: 'สถานที่ · Near & GO', openGraph: { title: 'สถานที่ · Near & GO', siteName: 'Near & GO', type: 'website' } };
  }
  const description = `${v.name} ${[venueTypeLong(v.type), v.district, v.station].filter(Boolean).join(' · ')} ดูงานและกิจกรรมวันนี้และที่จะถึง`;
  return pageMeta({ path: `/venue/${encodeURIComponent(id)}`, title: `งานที่${v.name} · Near & GO`, description, image: v.imageUrl });
};

const host = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
};

function open(url: string) {
  if (!url) return;
  if (Platform.OS === 'web') window.open(url, '_blank', 'noopener');
  else Linking.openURL(url);
}

const mapsUrl = (v: Venue) =>
  v.lat != null && v.lng != null
    ? `https://www.google.com/maps/dir/?api=1&destination=${v.lat},${v.lng}`
    : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(v.name)}`;

const v0 = (id: string) => snapshotVenues().find((x) => x.id === id) ?? null;

export default function VenuePage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();

  // เริ่มจากข้อมูลตอนสร้างเว็บ หน้าเว็บที่สร้างล่วงหน้าจึงมีเนื้อหาครบ แล้วค่อยแทนด้วยข้อมูลสด
  const [v, setV] = useState<Venue | null>(() => snapshotVenues().find((x) => x.id === id) ?? null);
  const [state, setState] = useState<'loading' | 'ok' | 'missing'>(() => (v0(id) ? 'ok' : 'loading'));
  const [tick, setTick] = useState<number | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setTick(Date.now());
    const t = setInterval(() => setTick(Date.now()), 60_000);
    return () => clearInterval(t);
  }, []);

  // เนื้อหาโหลดสดจากฐานข้อมูลทุกครั้ง (ข้อมูลตอน build ใช้แค่ทำลิงก์แชร์)
  useEffect(() => {
    let alive = true;
    fetchVenues()
      .catch(() => bundledVenues())
      .then((list) => {
        if (!alive) return;
        const found = list.find((x) => x.id === id) ?? v0(id);
        setV(found);
        setState(found ? 'ok' : 'missing');
      });
    return () => {
      alive = false;
    };
  }, [id]);

  const now = useMemo(() => bkkNow(new Date(tick ?? SNAPSHOT_TIME ?? 0)), [tick]);
  const ready = tick != null || SNAPSHOT_TIME != null;
  const { events } = useEvents(tick == null ? null : now.date);

  // งานของสถานที่นี้ที่ยังไม่จบ: กำลังมีวันนี้ก่อน แล้วเรียงตามวันที่เริ่ม
  const here = useMemo(() => {
    if (!ready) return [];
    const rows = events
      .filter((e) => e.venueId === id && e.endDate >= now.date)
      .map((e) => {
        const todayOn = runsOn(e, now.date);
        const s = todayOn ? statusToday(e, now) : null;
        const live = !!s && s.kind !== 'over';
        const d = nextDate(e, now.date);
        return { e, live, s, d, today: live, over: todayOn && s?.kind === 'over' && !d };
      })
      .filter((r) => !r.over);
    rows.sort((a, b) => Number(b.live) - Number(a.live) || (a.d ?? '').localeCompare(b.d ?? '') || a.e.name.localeCompare(b.e.name, 'th'));
    return rows;
  }, [events, id, now, ready]);

  const pageUrl = `${SITE_URL}/venue/${encodeURIComponent(id)}`;
  async function share() {
    const title = v?.name ?? 'Near & GO';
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
    else router.replace('/venues');
  }

  const head = (
    <Head>
      <title>{v ? `งานที่${v.name} · Near & GO` : 'สถานที่ · Near & GO'}</title>
      {v && <link rel="canonical" href={`${SITE_URL}/venue/${encodeURIComponent(v.id)}`} />}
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
        <Pressable onPress={share} accessibilityRole="button" accessibilityLabel="แชร์สถานที่นี้">
          <Glass style={{ height: 44, minWidth: 44, paddingHorizontal: copied ? 14 : 0, alignItems: 'center', justifyContent: 'center' }}>
            {copied ? <T w={600} size={14}>คัดลอกลิงก์แล้ว</T> : <ShareIcon />}
          </Glass>
        </Pressable>
      )}
    </View>
  );

  if (Platform.OS === 'web' && state === 'ok' && v) {
    return (
      <>
        {head}
        <JsonLd data={venueJsonLd(v, `${SITE_URL}/venue/${encodeURIComponent(v.id)}`)} />
        <VenuePageWeb v={v} rows={here} now={now} onShare={share} copied={copied} onMaps={() => open(mapsUrl(v))} onWebsite={() => open(v.website)} />
      </>
    );
  }

  if (state !== 'ok' || !v) {
    return (
      <View style={{ flex: 1 }}>
        {head}
        {state === 'loading' ? (
          <View>
            <View style={{ height: 300, backgroundColor: C.hair }} />
            <View style={{ padding: 20, gap: 12 }}>
              <View style={{ height: 30, width: '70%', borderRadius: 8, backgroundColor: C.hair }} />
              <View style={{ height: 18, width: '45%', borderRadius: 8, backgroundColor: C.hair }} />
              <View style={{ height: 140, borderRadius: 22, backgroundColor: C.card }} />
            </View>
          </View>
        ) : (
          <View style={{ flex: 1, padding: 24, paddingTop: insets.top + 90, gap: 10 }}>
            <T w={700} size={22}>ไม่พบสถานที่นี้</T>
            <T size={15} color={C.sub}>ลิงก์อาจไม่ถูกต้อง ลองเลือกจากรายการสถานที่แทน</T>
            <Pressable
              onPress={() => router.replace('/venues')}
              accessibilityRole="button"
              style={{ alignSelf: 'flex-start', minHeight: 44, paddingHorizontal: 18, borderRadius: 999, backgroundColor: C.ink, justifyContent: 'center', marginTop: 6 }}
            >
              <T w={600} size={15} color="#FFFFFF">ดูสถานที่ทั้งหมด</T>
            </Pressable>
          </View>
        )}
        {topBar}
      </View>
    );
  }

  const rows: { key: string; Icon: typeof CalendarIcon; bg: string; main: string; sub?: string }[] = [];
  if (v.address) rows.push({ key: 'addr', Icon: VenueIcon, bg: '#34C759', main: v.address, sub: v.district || undefined });
  else if (v.district) rows.push({ key: 'dist', Icon: VenueIcon, bg: '#34C759', main: v.district });
  if (v.station) rows.push({ key: 'station', Icon: TrainIcon, bg: '#0A84FF', main: v.station });
  if (v.hours) rows.push({ key: 'hours', Icon: CalendarIcon, bg: '#FF9500', main: v.hours, sub: 'เวลาเปิดทำการตามที่ต้นทางระบุ' });

  return (
    <View style={{ flex: 1 }}>
      {head}
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: insets.bottom + 120 }}>
        <View style={{ height: 300, backgroundColor: C.hair, alignItems: 'center', justifyContent: 'center' }}>
          {v.imageUrl ? (
            <Image
              source={v.imageUrl}
              contentFit="cover"
              transition={200}
              style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}
              accessibilityLabel={`รูปของ ${v.name}`}
            />
          ) : (
            <T w={800} size={64} color={C.sub}>{v.name.slice(0, 1)}</T>
          )}
        </View>

        <View style={{ marginTop: -36, backgroundColor: C.bg, borderTopLeftRadius: 34, borderTopRightRadius: 34, paddingTop: 22, paddingHorizontal: 16, gap: 16 }}>
          <View style={{ paddingHorizontal: 4, gap: 4 }}>
            <T w={600} size={14} color={C.accent}>{venueTypeLong(v.type)}</T>
            <T w={800} size={28} accessibilityRole="header" style={{ lineHeight: 36, letterSpacing: -0.4 }}>{v.name}</T>
            {!!v.nameEn && <T size={15} color={C.sub}>{v.nameEn}</T>}
          </View>

          {rows.length > 0 && (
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
          )}

          <View style={{ gap: 8 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginHorizontal: 4 }}>
              <T w={700} size={20} accessibilityRole="header">งานที่นี่</T>
              <T size={14} color={C.sub}>{tick == null ? '' : `${here.length} งาน`}</T>
            </View>
            <View style={{ backgroundColor: C.card, borderRadius: 22, overflow: 'hidden' }}>
              {here.map(({ e, live, s, d }, i) => (
                <HereRow key={e.id} e={e} live={live} text={whenText(e, live, s, d)} last={i === here.length - 1} />
              ))}
              {here.length === 0 && (
                <View style={{ padding: 20 }}>
                  <T size={15} color={C.sub} style={{ textAlign: 'center' }}>
                    {tick == null ? ' ' : 'ตอนนี้ยังไม่มีงานที่ลงไว้ที่นี่'}
                  </T>
                </View>
              )}
            </View>
          </View>

          {!!v.website && (
            <View style={{ backgroundColor: C.card, borderRadius: 22, overflow: 'hidden' }}>
              <Pressable
                onPress={() => open(v.website)}
                accessibilityRole="link"
                style={({ pressed }) => ({ flexDirection: 'row', gap: 12, alignItems: 'center', paddingLeft: 14, backgroundColor: pressed ? '#F7F7FA' : C.card })}
              >
                <View style={{ width: 32, height: 32, borderRadius: 9, backgroundColor: '#5856D6', alignItems: 'center', justifyContent: 'center' }}>
                  <ExternalIcon size={18} color="#FFFFFF" />
                </View>
                <View style={{ flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 11, paddingRight: 14 }}>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <T w={500} size={16}>เว็บไซต์ของสถานที่</T>
                    <T size={13} color={C.sub} numberOfLines={1}>{host(v.website)}</T>
                  </View>
                  <ExternalIcon size={16} color="#8E8E93" />
                </View>
              </Pressable>
            </View>
          )}

          <T size={12} color={C.sub} style={{ textAlign: 'center', paddingHorizontal: 12 }}>
            ข้อมูลสถานที่จากเว็บของสถานที่นั้นเอง · ส่วนที่ต้นทางไม่ระบุจะไม่แสดง · เวลาเปิดอาจเปลี่ยนตามช่วงเทศกาล ควรเช็กกับต้นทางก่อนไป
          </T>
        </View>
      </ScrollView>

      {topBar}

      <View style={{ position: 'absolute', left: 12, right: 12, bottom: Math.max(insets.bottom, 14) + 8 }}>
        <Glass style={{ padding: 6, flexDirection: 'row', gap: 6 }}>
          <Pressable
            onPress={() => open(mapsUrl(v))}
            accessibilityRole="link"
            accessibilityLabel={`นำทางไป ${v.name} ด้วย Google Maps`}
            style={{ flex: 1, minHeight: 52, borderRadius: 999, alignItems: 'center', justifyContent: 'center', backgroundColor: C.lime }}
          >
            <T w={700} size={16} color={C.ink}>นำทาง</T>
          </Pressable>
        </Glass>
      </View>
    </View>
  );
}

function whenText(e: EventItem, live: boolean, s: ReturnType<typeof statusToday> | null, d: string | null) {
  if (live && s && s.kind !== 'over') return s.text.startsWith('วันนี้') ? s.text : `วันนี้ ${s.text}`;
  if (d) return `${thaiDate(d)}${e.startTime ? ` ${e.startTime}` : ''}`;
  return `ถึง ${thaiDate(e.endDate)}`;
}

function HereRow({ e, live, text, last }: { e: EventItem; live: boolean; text: string; last: boolean }) {
  const price = priceLabel(e);
  return (
    <Pressable
      onPress={() => router.push(`/event/${encodeURIComponent(e.id)}`)}
      accessibilityRole="link"
      accessibilityLabel={`${e.name} ${text} ${price.text}`}
      style={({ pressed }) => ({ flexDirection: 'row', gap: 12, alignItems: 'center', paddingLeft: 10, paddingRight: 14, backgroundColor: pressed ? '#F7F7FA' : C.card })}
    >
      <Image
        source={e.imageUrl}
        contentFit="cover"
        transition={150}
        style={{ width: 60, height: 60, borderRadius: 16, backgroundColor: POSTER[groupOf(e)] }}
        accessibilityIgnoresInvertColors
      />
      <View style={{ flex: 1, minWidth: 0, paddingVertical: 12, borderBottomWidth: last ? 0 : 1, borderColor: C.hair, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <T size={13} color={live ? C.accent : C.sub} w={live ? 600 : 400} numberOfLines={1}>
            {text} · {shortCategory(e)}
          </T>
          <T w={600} size={16} numberOfLines={2} style={{ lineHeight: 22 }}>{e.name}</T>
        </View>
        <T w={600} size={13} color={price.free ? C.accent : C.sub}>{price.text}</T>
      </View>
    </Pressable>
  );
}
