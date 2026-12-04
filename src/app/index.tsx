import * as Location from 'expo-location';
import { router, useLocalSearchParams } from 'expo-router';
import type { GenerateMetadataFunction } from 'expo-router/server';
import { useEffect, useMemo, useState } from 'react';
import { Platform, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { EventRow } from '../components/EventRow';
import { Hero } from '../components/Hero';
import { Glass } from '../components/Glass';
import { CrosshairIcon } from '../components/Icon';
import { T } from '../components/T';
import { HomeWeb } from '../components/web/HomeWeb';
import { dx } from '../components/web/MobileOnly';
import { GROUPS, groupOf, VENUE_TH, type EventItem, type GroupId } from '../lib/events';
import { distanceM, SIAM, type Point } from '../lib/geo';
import { SITE_URL } from '../lib/detail';
import { useEvents } from '../lib/supabase';
import { C } from '../lib/theme';
import { bkkNow, minsText, nextDate, runsOn, statusToday, thaiDate, type Status } from '../lib/time';

/** ชื่อและคำอธิบายหน้าแรก สำหรับผลค้นหาและลิงก์แชร์ */
export const generateMetadata: GenerateMetadataFunction = () => ({
  title: 'Near & GO · งานใกล้ฉันตอนนี้',
  description: 'ดูว่าตอนนี้มีงานอะไรใกล้คุณ ในห้าง หอศิลป์ และรอบสยาม',
  openGraph: {
    title: 'Near & GO · งานใกล้ฉันตอนนี้',
    description: 'ดูว่าตอนนี้มีงานอะไรใกล้คุณ ในห้าง หอศิลป์ และรอบสยาม',
    url: SITE_URL,
    siteName: 'Near & GO',
    type: 'website',
    locale: 'th_TH',
  },
});

const RADII = [
  { v: 500, label: '500 ม.' },
  { v: 1000, label: '1 กม.' },
  { v: 3000, label: '3 กม.' },
];
type Filter = 'all' | 'free' | GroupId;

type Row = { e: EventItem; m: number; s: Exclude<Status, { kind: 'over' }> };

function open(e: EventItem) {
  router.push(`/event/${encodeURIComponent(e.id)}`);
}

/** เว็บใช้หน้าแบบเว็บ แอปใช้หน้าแบบเดิม */
export default function Home() {
  return Platform.OS === 'web' ? <HomeWeb /> : <NearMe />;
}

function NearMe() {
  const insets = useSafeAreaInsets();
  // ?at=2026-12-02T18:40 ใช้ทดสอบเวลาอื่น (เวลาไทย)
  const { at } = useLocalSearchParams<{ at?: string }>();
  const fixed = at ? new Date(`${at}+07:00`) : null;

  // เวลาอ่านจากเครื่องหลังเปิดหน้าเท่านั้น (หน้าเว็บสร้างล่วงหน้าตอน build จึงห้ามใช้เวลาตอน build)
  const [tick, setTick] = useState<number | null>(null);
  useEffect(() => {
    setTick(Date.now());
    const id = setInterval(() => setTick(Date.now()), 60_000);
    return () => clearInterval(id);
  }, []);
  const now = useMemo(() => bkkNow(fixed && !isNaN(+fixed) ? fixed : new Date(tick ?? 0)), [tick, at]);

  // ข้อมูลงานจาก Supabase (ระหว่างโหลดใช้ชุดที่ติดมากับแอป)
  const { events: EVENTS } = useEvents(tick == null ? null : now.date);
  const lastChecked = useMemo(() => EVENTS.reduce((m, e) => (e.checkedOn > m ? e.checkedOn : m), ''), [EVENTS]);

  const [here, setHere] = useState<{ p: Point; label: string }>({ p: SIAM, label: 'สยาม' });
  const [locating, setLocating] = useState(false);
  const [locError, setLocError] = useState('');
  const [radius, setRadius] = useState(1000);
  const [filter, setFilter] = useState<Filter>('all');

  async function useMyLocation() {
    if (here.label !== 'สยาม') {
      setHere({ p: SIAM, label: 'สยาม' });
      return;
    }
    setLocating(true);
    setLocError('');
    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (perm.status !== 'granted') throw new Error('denied');
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      setHere({ p: { lat: pos.coords.latitude, lng: pos.coords.longitude }, label: 'ตำแหน่งฉัน' });
    } catch {
      setLocError('เปิดตำแหน่งไม่ได้ เลยใช้ BTS สยามเป็นจุดตั้งต้นไปก่อน');
    } finally {
      setLocating(false);
    }
  }

  // งานวันนี้ที่ยังไม่จบ พร้อมระยะทาง
  const today: Row[] = useMemo(
    () =>
      EVENTS.filter((e) => e.lat != null && e.lng != null && runsOn(e, now.date))
        .map((e) => ({ e, m: distanceM(here.p, { lat: e.lat!, lng: e.lng! }), s: statusToday(e, now) }))
        .filter((r): r is Row => r.s.kind !== 'over')
        .sort((a, b) => a.m - b.m),
    [now, here, EVENTS],
  );
  const nearest = today[0]?.m ?? Infinity;
  const inRadius = today.filter((r) => r.m <= radius);

  // การ์ดใหญ่: งานที่มีรอบเวลาและกำลังเกิด (หรือเริ่มภายใน 3 ชม.) ใกล้สุด ถ้าไม่มีก็งานที่เปิดอยู่ใกล้สุด
  // "รอบเวลา" = งานที่มีเวลาเริ่ม-จบชัดและยาวไม่เกิน 5 ชม. (ไม่ใช่งานที่เปิดทั้งวันตามห้าง)
  const span = (e: EventItem) => {
    if (!e.startTime || !e.endTime) return Infinity;
    const [a, b] = [e.startTime, e.endTime].map((t) => +t.slice(0, 2) * 60 + +t.slice(3));
    return (b === 0 ? 1440 : b) - a;
  };
  const timed = inRadius.filter(
    (r) => span(r.e) <= 300 && (r.s.kind === 'live' || (r.s.kind === 'later' && r.s.minsUntil <= 180)),
  );
  const hero = timed.find((r) => r.s.kind === 'live') ?? timed[0] ?? inRadius.find((r) => r.s.kind !== 'later');

  const match = (e: EventItem) => filter === 'all' || (filter === 'free' ? e.isFree === true : groupOf(e) === filter);
  const list = inRadius.filter((r) => r !== hero && match(r.e));
  const heroMatches = hero ? match(hero.e) : false;

  // ไม่มีงานในหมวดนี้ตอนนี้ → บอกงานถัดไปของหมวดนี้ในระยะเดียวกัน
  const upcoming = useMemo(() => {
    if (list.length || heroMatches || filter === 'all') return null;
    return EVENTS.filter((e) => e.lat != null && match(e) && distanceM(here.p, { lat: e.lat!, lng: e.lng! }) <= radius)
      .map((e) => ({ e, d: nextDate(e, now.date) }))
      .filter((x): x is { e: EventItem; d: string } => !!x.d)
      .sort((a, b) => a.d.localeCompare(b.d))[0];
  }, [list.length, heroMatches, filter, radius, here, now, EVENTS]);

  const badge = (s: Row['s']) =>
    s.kind === 'live'
      ? s.minsLeft != null
        ? `เปิดอยู่ · อีก ${minsText(s.minsLeft)}`
        : s.text
      : s.kind === 'later'
        ? `เริ่มในอีก ${minsText(s.minsUntil)}`
        : 'เปิดวันนี้';

  return (
    <ScrollView
      style={{ flex: 1 }}
      contentContainerStyle={{ paddingTop: insets.top + 16, paddingBottom: insets.bottom + 120, gap: 18 }}
    >
      <View style={{ paddingHorizontal: 20, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <T w={800} size={34} accessibilityRole="header" style={{ letterSpacing: -0.5, lineHeight: 44 }}>ใกล้ฉัน</T>
          <T w={500} size={14} color={C.sub} numberOfLines={1}>
            {tick == null ? ' ' : `${now.label.replace(' · ', ' ')} · ${locating ? 'กำลังหาตำแหน่ง…' : here.label !== 'สยาม' ? 'รอบตัวคุณ' : 'รอบ BTS สยาม'}`}
          </T>
        </View>
        <Pressable
          onPress={useMyLocation}
          disabled={locating}
          accessibilityRole="button"
          accessibilityLabel={here.label !== 'สยาม' ? 'กลับไปใช้ BTS สยาม' : 'ใช้ตำแหน่งของฉัน'}
          accessibilityState={{ selected: here.label !== 'สยาม' }}
        >
          <Glass style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center', ...(here.label !== 'สยาม' ? { backgroundColor: C.accent } : null) }}>
            <CrosshairIcon color={here.label !== 'สยาม' ? '#FFFFFF' : C.accent} />
          </Glass>
        </Pressable>
      </View>

      {!!locError && (
        <T size={13} color={C.sub} style={{ paddingHorizontal: 20, marginTop: -10 }}>{locError}</T>
      )}

      <View {...dx({ nagCap: '1' })} style={{ paddingHorizontal: 16 }}>
        <View accessibilityRole="radiogroup" accessibilityLabel="ระยะ" style={{ flexDirection: 'row', padding: 3, borderRadius: 12, backgroundColor: C.fill }}>
          {RADII.map((r) => {
            const on = r.v === radius;
            return (
              <Pressable
                key={r.v}
                onPress={() => setRadius(r.v)}
                accessibilityRole="radio"
                accessibilityState={{ checked: on }}
                style={{ flex: 1, minHeight: 36, borderRadius: 9, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? '#FFFFFF' : 'transparent', boxShadow: on ? '0 3px 8px rgba(0,0,0,0.12)' : undefined }}
              >
                <T w={on ? 600 : 500} size={14}>{r.label}</T>
              </Pressable>
            );
          })}
        </View>
      </View>

      {tick == null ? (
        <View style={{ marginHorizontal: 16, height: 440, borderRadius: 34, backgroundColor: C.hair }} />
      ) : nearest > 5000 ? (
        <View style={{ marginHorizontal: 16, padding: 20, borderRadius: 24, backgroundColor: C.card, gap: 10 }}>
          <T w={700} size={18}>แถวนี้ยังไม่มีข้อมูล</T>
          <T size={15} color={C.sub}>ตอนนี้เรามีงานเฉพาะย่านสยาม–ราชประสงค์ก่อน ย่านอื่นกำลังตามมา</T>
          <Pressable
            onPress={() => setHere({ p: SIAM, label: 'สยาม' })}
            accessibilityRole="button"
            style={{ alignSelf: 'flex-start', minHeight: 44, paddingHorizontal: 18, borderRadius: 999, backgroundColor: C.ink, justifyContent: 'center' }}
          >
            <T w={600} size={15} color="#FFFFFF">ดูงานย่านสยาม</T>
          </Pressable>
        </View>
      ) : (
        <View {...dx({ nagSplit: '1' })} style={{ gap: 18 }}>
          {hero && (
            <View {...dx({ nagSplitSide: '1' })}>
              <Hero e={hero.e} meters={hero.m} radius={radius} badge={badge(hero.s)} live={hero.s.kind === 'live'} onPress={() => open(hero.e)} />
            </View>
          )}
          <View {...dx({ nagSplitMain: '1' })} style={{ gap: 18 }}>

          <View style={{ paddingHorizontal: 20, paddingTop: 6, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
            <T w={700} size={22} accessibilityRole="header">วันนี้ใกล้คุณ</T>
            <T size={14} color={C.sub}>{inRadius.length} งาน</T>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={{ marginTop: -6, flexGrow: 0 }}
            contentContainerStyle={{ paddingHorizontal: 16, gap: 8 }}
          >
            {([['all', 'ทั้งหมด'], ['free', 'ฟรี'], ...GROUPS.map((g) => [g.id, g.label])] as [Filter, string][]).map(([id, label]) => {
              const on = id === filter;
              return (
                <Pressable
                  key={id}
                  onPress={() => setFilter(id)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: on }}
                  style={{ minHeight: 38, paddingHorizontal: 16, borderRadius: 999, justifyContent: 'center', backgroundColor: on ? C.ink : C.card }}
                >
                  <T w={on ? 600 : 500} size={14} color={on ? '#FFFFFF' : C.ink}>{label}</T>
                </Pressable>
              );
            })}
          </ScrollView>

          <View {...dx({ nagGrid: '2' })} style={{ marginHorizontal: 16, backgroundColor: C.card, borderRadius: 24, overflow: 'hidden' }}>
            {list.map((r, i) => (
              <EventRow
                key={r.e.id}
                e={r.e}
                meters={r.m}
                when={r.s.kind === 'allday' ? 'ทั้งวัน' : r.s.text}
                live={r.s.kind === 'live'}
                last={i === list.length - 1}
                onPress={() => open(r.e)}
              />
            ))}
            {list.length === 0 && (
              <View style={{ padding: 22, gap: 4 }}>
                <T size={15} color={C.sub} style={{ textAlign: 'center' }}>
                  {heroMatches ? 'มีงานเดียวในหมวดนี้ คือการ์ดด้านบน' : 'ตอนนี้ยังไม่มีงานหมวดนี้ในระยะนี้'}
                </T>
                {upcoming && (
                  <T size={15} color={C.ink} style={{ textAlign: 'center' }}>
                    ถัดไป {thaiDate(upcoming.d)}
                    {upcoming.e.startTime ? ` ${upcoming.e.startTime}` : ''} · {upcoming.e.name} ที่{VENUE_TH[upcoming.e.venueId] ?? upcoming.e.venue}
                  </T>
                )}
                {!upcoming && !heroMatches && radius < 3000 && (
                  <Pressable onPress={() => setRadius(3000)} accessibilityRole="button" style={{ alignSelf: 'center', minHeight: 44, justifyContent: 'center' }}>
                    <T w={600} size={15} color={C.accent}>ขยายเป็น 3 กม.</T>
                  </Pressable>
                )}
              </View>
            )}
          </View>
          </View>
        </View>
      )}

      <T size={12} color={C.sub} style={{ paddingHorizontal: 24, textAlign: 'center', lineHeight: 18 }}>
        ข้อมูลจากเว็บห้างและหอศิลป์ ตรวจล่าสุด {lastChecked ? thaiDate(lastChecked) : '-'} · ระยะเป็นเส้นตรงจาก{here.label === 'สยาม' ? ' BTS สยาม' : 'ตำแหน่งคุณ'} · “ไม่ระบุ” = ต้นทางไม่บอกราคา · แตะงานเพื่อดูรายละเอียด
      </T>
    </ScrollView>
  );
}
