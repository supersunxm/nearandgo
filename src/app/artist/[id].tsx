import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import Head from 'expo-router/head';
import type { GenerateMetadataFunction } from 'expo-router/server';
import { useEffect, useMemo, useState } from 'react';
import { Linking, Platform, Pressable, ScrollView, Share, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Glass } from '../../components/Glass';
import { BackIcon, ExternalIcon, ShareIcon } from '../../components/Icon';
import { T } from '../../components/T';
import { loadArtistsForBuild, photoUrl } from '../../lib/artists';
import { SITE_URL } from '../../lib/detail';
import { JsonLd } from '../../components/JsonLd';
import { artistJsonLd, pageMeta } from '../../lib/seo';
import { groupOf, priceLabel, shortCategory } from '../../lib/events';
import { eventsOfArtist, useSearchData, type Artist, type SearchEvent } from '../../lib/search';
import { C, POSTER } from '../../lib/theme';
import { bkkNow, nextDate, runsOn, whenText } from '../../lib/time';
import { ArtistPageWeb } from '../../components/web/PlacePageWeb';
import { SNAPSHOT_TIME } from '../../lib/snapshot';

/** ตอนสร้างเว็บ ทำหน้าของทุกศิลปินไว้ล่วงหน้า */
export async function generateStaticParams(): Promise<{ id: string }[]> {
  return [...(await loadArtistsForBuild()).keys()].map((id) => ({ id }));
}

/** ชื่อ คำอธิบาย และรูป ที่ LINE / Facebook ใช้แสดงตัวอย่างเวลาแชร์ลิงก์ */
export const generateMetadata: GenerateMetadataFunction = async (_req, params) => {
  const id = String(params.id ?? '');
  const a = (await loadArtistsForBuild()).get(id);
  if (!a) {
    return { title: 'ศิลปิน · Near & GO', openGraph: { title: 'ศิลปิน · Near & GO', siteName: 'Near & GO', type: 'website' } };
  }
  const description = `ตารางงานและคอนเสิร์ตของ ${a.name}${a.genre ? ` (${a.genre})` : ''} ในกรุงเทพฯ งานที่จะถึงและวันเวลาล่าสุด`;
  return pageMeta({ path: `/artist/${encodeURIComponent(id)}`, title: `${a.name} ตารางงาน · Near & GO`, description, image: photoUrl(a.profile_image_url, 1200) || undefined, type: 'profile' });
};

function open(url: string) {
  if (!url) return;
  if (Platform.OS === 'web') window.open(url, '_blank', 'noopener');
  else Linking.openURL(url);
}

const handle = (url: string) => {
  try {
    const p = new URL(url).pathname.split('/').filter(Boolean)[0];
    return p && !/\.php$/.test(p) ? `@${p}` : '';
  } catch {
    return '';
  }
};

export default function ArtistPage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();

  const [tick, setTick] = useState<number | null>(null);
  const [copied, setCopied] = useState(false);
  const [photoFailed, setPhotoFailed] = useState(false);
  useEffect(() => {
    setTick(Date.now());
    const t = setInterval(() => setTick(Date.now()), 60_000);
    return () => clearInterval(t);
  }, []);

  // ข้อมูลโหลดสดทุกครั้ง (ข้อมูลตอน build ใช้แค่ทำลิงก์แชร์)
  // ก่อนเปิดในเบราว์เซอร์ใช้เวลาตอนสร้างเว็บ หน้าเว็บที่สร้างล่วงหน้าจึงมีตารางงานครบ
  const now = useMemo(() => bkkNow(new Date(tick ?? SNAPSHOT_TIME ?? 0)), [tick]);
  const data = useSearchData(tick == null ? null : now.date);
  const a: Artist | null = data.artists.find((x) => x.id === id) ?? null;
  const state: 'loading' | 'ok' | 'missing' | 'offline' =
    data.state === 'loading' ? 'loading' : data.state === 'offline' ? 'offline' : a ? 'ok' : 'missing';

  // งานที่ยังไม่จบ: กำลังจัด → วันนี้ → วันถัดไป
  const schedule = useMemo(() => {
    if (!a) return [];
    return eventsOfArtist(data.events, a)
      .map((e) => ({ e, w: whenText(e, now) }))
      .sort((x, y) => x.w.order.localeCompare(y.w.order) || x.e.name.localeCompare(y.e.name, 'th'));
  }, [a, data.events, now]);

  const pageUrl = `${SITE_URL}/artist/${encodeURIComponent(id)}`;
  const webRows = useMemo(
    () => schedule.map((x) => ({ ...x, d: runsOn(x.e, now.date) ? now.date : nextDate(x.e, now.date) })),
    [schedule, now],
  );
  async function share() {
    const title = a ? `${a.name} · ตารางงาน` : 'Near & GO';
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
    else router.replace('/artists');
  }

  const head = (
    <Head>
      <title>{a ? `${a.name} ตารางงาน · Near & GO` : 'ศิลปิน · Near & GO'}</title>
      {a && <link rel="canonical" href={`${SITE_URL}/artist/${encodeURIComponent(a.id)}`} />}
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
        <Pressable onPress={share} accessibilityRole="button" accessibilityLabel="แชร์หน้าศิลปินนี้">
          <Glass style={{ height: 44, minWidth: 44, paddingHorizontal: copied ? 14 : 0, alignItems: 'center', justifyContent: 'center' }}>
            {copied ? <T w={600} size={14}>คัดลอกลิงก์แล้ว</T> : <ShareIcon />}
          </Glass>
        </Pressable>
      )}
    </View>
  );

  if (state !== 'ok' || !a) {
    return (
      <View style={{ flex: 1 }}>
        {head}
        {state === 'loading' ? (
          <View>
            <View style={{ height: 320, backgroundColor: C.hair }} />
            <View style={{ padding: 20, gap: 12 }}>
              <View style={{ height: 30, width: '60%', borderRadius: 8, backgroundColor: C.hair }} />
              <View style={{ height: 18, width: '40%', borderRadius: 8, backgroundColor: C.hair }} />
              <View style={{ height: 160, borderRadius: 22, backgroundColor: C.card }} />
            </View>
          </View>
        ) : (
          <View style={{ flex: 1, padding: 24, paddingTop: insets.top + 90, gap: 10 }}>
            <T w={700} size={22}>{state === 'offline' ? 'โหลดข้อมูลไม่ได้' : 'ไม่พบศิลปินนี้'}</T>
            <T size={15} color={C.sub}>
              {state === 'offline' ? 'ลองเปิดหน้านี้ใหม่อีกครั้ง' : 'ลิงก์อาจไม่ถูกต้อง ลองเลือกจากรายชื่อศิลปินแทน'}
            </T>
            <Pressable
              onPress={() => router.replace('/artists')}
              accessibilityRole="button"
              style={{ alignSelf: 'flex-start', minHeight: 44, paddingHorizontal: 18, borderRadius: 999, backgroundColor: C.ink, justifyContent: 'center', marginTop: 6 }}
            >
              <T w={600} size={15} color="#FFFFFF">ดูศิลปินทั้งหมด</T>
            </Pressable>
          </View>
        )}
        {topBar}
      </View>
    );
  }

  const img = photoFailed ? '' : photoUrl(a.profile_image_url, 900);

  if (Platform.OS === 'web') {
    const aka = a.aliases.filter((x) => x.trim() && x.trim().toLowerCase() !== a.name.trim().toLowerCase());
    const webLinks = [
      a.instagram_url ? { key: 'ig', label: 'Instagram', onPress: () => open(a.instagram_url!) } : null,
      a.facebook_url ? { key: 'fb', label: 'Facebook', onPress: () => open(a.facebook_url!) } : null,
    ].filter((x): x is { key: string; label: string; onPress: () => void } => x != null);
    return (
      <>
        {head}
        <JsonLd data={artistJsonLd({ name: a.name, genre: a.genre, image: photoUrl(a.profile_image_url, 600), instagram: a.instagram_url, facebook: a.facebook_url }, `${SITE_URL}/artist/${encodeURIComponent(a.id)}`)} />
        <ArtistPageWeb name={a.name} genre={a.genre} aka={aka} photo={photoUrl(a.profile_image_url, 300)} schedule={webRows} now={now} links={webLinks} onShare={share} copied={copied} />
      </>
    );
  }
  const links = [
    a.instagram_url ? { key: 'ig', label: 'Instagram', url: a.instagram_url, bg: '#E1306C' } : null,
    a.facebook_url ? { key: 'fb', label: 'Facebook', url: a.facebook_url, bg: '#1877F2' } : null,
  ].filter((x): x is { key: string; label: string; url: string; bg: string } => x != null);
  // ชื่ออื่น: ตัดชื่อที่ซ้ำกับชื่อหลัก
  const aka = a.aliases.filter((x) => x.trim() && x.trim().toLowerCase() !== a.name.trim().toLowerCase());
  const liveNow = schedule.filter((x) => x.w.live).length;

  return (
    <View style={{ flex: 1 }}>
      {head}
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: insets.bottom + 120 }}>
        <View style={{ height: 320, backgroundColor: POSTER.music, alignItems: 'center', justifyContent: 'center' }}>
          {img ? (
            <Image
              source={img}
              contentFit="cover"
              contentPosition="top"
              transition={200}
              onError={() => setPhotoFailed(true)}
              style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}
              accessibilityLabel={`รูปของ ${a.name}`}
            />
          ) : (
            <T w={800} size={72} color="rgba(255,255,255,0.85)">{a.name.trim().slice(0, 1).toUpperCase()}</T>
          )}
        </View>

        <View style={{ marginTop: -36, backgroundColor: C.bg, borderTopLeftRadius: 34, borderTopRightRadius: 34, paddingTop: 22, paddingHorizontal: 16, gap: 16 }}>
          <View style={{ paddingHorizontal: 4, gap: 4 }}>
            {!!a.genre && <T w={600} size={14} color={C.accent}>{a.genre}</T>}
            <T w={800} size={30} accessibilityRole="header" style={{ lineHeight: 38, letterSpacing: -0.4 }}>{a.name}</T>
            {aka.length > 0 && <T size={15} color={C.sub}>{aka.join(' · ')}</T>}
          </View>

          <View style={{ gap: 8 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginHorizontal: 4 }}>
              <T w={700} size={20} accessibilityRole="header">ตารางงาน</T>
              <T size={14} color={liveNow ? C.accent : C.sub} w={liveNow ? 600 : 400}>
                {schedule.length ? (liveNow ? `กำลังจัด ${liveNow} · ทั้งหมด ${schedule.length} งาน` : `${schedule.length} งาน`) : ''}
              </T>
            </View>
            <View style={{ backgroundColor: C.card, borderRadius: 22, overflow: 'hidden' }}>
              {schedule.map(({ e, w }, i) => (
                <EventRow key={e.id} e={e} w={w} last={i === schedule.length - 1} />
              ))}
              {schedule.length === 0 && (
                <View style={{ padding: 20 }}>
                  <T size={15} color={C.sub} style={{ textAlign: 'center' }}>ตอนนี้ยังไม่มีงานที่จะถึงของศิลปินนี้</T>
                </View>
              )}
            </View>
          </View>

          {links.length > 0 && (
            <View style={{ backgroundColor: C.card, borderRadius: 22, overflow: 'hidden' }}>
              {links.map((l, i) => (
                <Pressable
                  key={l.key}
                  onPress={() => open(l.url)}
                  accessibilityRole="link"
                  accessibilityLabel={`${l.label} ของ ${a.name}`}
                  style={({ pressed }) => ({ flexDirection: 'row', gap: 12, alignItems: 'center', paddingLeft: 14, backgroundColor: pressed ? '#F7F7FA' : C.card })}
                >
                  <View style={{ width: 32, height: 32, borderRadius: 9, backgroundColor: l.bg, alignItems: 'center', justifyContent: 'center' }}>
                    <ExternalIcon size={18} color="#FFFFFF" />
                  </View>
                  <View style={{ flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 11, paddingRight: 14, borderBottomWidth: i === links.length - 1 ? 0 : 1, borderColor: C.hair }}>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <T w={500} size={16}>{l.label}</T>
                      {!!handle(l.url) && <T size={13} color={C.sub} numberOfLines={1}>{handle(l.url)}</T>}
                    </View>
                    <ExternalIcon size={16} color="#8E8E93" />
                  </View>
                </Pressable>
              ))}
            </View>
          )}

          <T size={12} color={C.sub} style={{ textAlign: 'center', paddingHorizontal: 12 }}>
            ตารางงานรวบรวมจากประกาศของผู้จัดและสถานที่ · แสดงเฉพาะงานที่ยังไม่จบ · เวลาอาจเปลี่ยน ควรเช็กกับต้นทางก่อนไป
          </T>
        </View>
      </ScrollView>

      {topBar}
    </View>
  );
}

function EventRow({ e, w, last }: { e: SearchEvent; w: { text: string; live: boolean }; last: boolean }) {
  const price = priceLabel(e);
  return (
    <Pressable
      onPress={() => router.push(`/event/${encodeURIComponent(e.id)}`)}
      accessibilityRole="link"
      accessibilityLabel={`${e.name} ${w.text} ${e.venue} ${price.text}`}
      style={({ pressed }) => ({ flexDirection: 'row', gap: 12, alignItems: 'center', paddingLeft: 10, paddingRight: 14, backgroundColor: pressed ? '#F7F7FA' : C.card })}
    >
      <Image
        source={e.imageUrl || undefined}
        contentFit="cover"
        transition={150}
        style={{ width: 60, height: 60, borderRadius: 16, backgroundColor: POSTER[groupOf(e)] }}
        accessibilityIgnoresInvertColors
      />
      <View style={{ flex: 1, minWidth: 0, paddingVertical: 12, borderBottomWidth: last ? 0 : 1, borderColor: C.hair, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <T size={13} color={w.live ? C.accent : C.sub} w={w.live ? 600 : 400} numberOfLines={1}>
            {w.text} · {shortCategory(e)}
          </T>
          <T w={600} size={16} numberOfLines={2} style={{ lineHeight: 22 }}>{e.name}</T>
          {!!e.venue && <T size={13} color={C.sub} numberOfLines={1}>{e.venue}</T>}
        </View>
        <T w={600} size={13} color={price.free ? C.accent : C.sub}>{price.text}</T>
      </View>
    </Pressable>
  );
}
