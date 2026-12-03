import * as Location from 'expo-location';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { EventMap } from '../components/EventMap';
import type { Pin } from '../components/EventMap.types';
import { Glass } from '../components/Glass';
import { CrosshairIcon } from '../components/Icon';
import { T } from '../components/T';
import { GROUPS, groupOf, priceLabel, shortCategory, VENUE_TH, type EventItem, type GroupId } from '../lib/events';
import { distText, distanceM, type Point } from '../lib/geo';
import { useEvents } from '../lib/supabase';
import { C, POSTER } from '../lib/theme';
import { bkkNow, nextDate, runsOn, statusToday, thaiDate, type BkkNow } from '../lib/time';

type When = 'today' | 'week' | 'all';
type Filter = 'all' | 'free' | GroupId;

const WHENS: { v: When; label: string }[] = [
  { v: 'today', label: 'วันนี้' },
  { v: 'week', label: '7 วันนี้' },
  { v: 'all', label: 'ทั้งหมด' },
];

const addDays = (iso: string, n: number) => new Date(Date.parse(iso) + n * 86400_000).toISOString().slice(0, 10);

/** งานนี้มีในช่วงที่เลือกไหม (วันนี้ = ยังไม่จบวันนี้) */
function inWindow(e: EventItem, when: When, now: BkkNow) {
  if (when === 'all') return true;
  if (runsOn(e, now.date) && statusToday(e, now).kind !== 'over') return true;
  if (when === 'today') return false;
  for (let i = 1; i < 7; i++) if (runsOn(e, addDays(now.date, i))) return true;
  return false;
}

/** ข้อความเวลาแบบสั้นของงาน เทียบกับตอนนี้ */
function whenText(e: EventItem, now: BkkNow): { text: string; live: boolean; order: string } {
  if (runsOn(e, now.date)) {
    const s = statusToday(e, now);
    if (s.kind === 'live') return { text: s.text, live: true, order: '0' };
    if (s.kind === 'later') return { text: `วันนี้ ${s.text}`, live: false, order: '1' };
    if (s.kind === 'allday') return { text: s.text, live: false, order: '0' };
  }
  const d = nextDate(e, now.date);
  if (!d) return { text: `ถึง ${thaiDate(e.endDate)}`, live: false, order: '9' };
  return { text: `${thaiDate(d)}${e.startTime ? ` ${e.startTime}` : ''}`, live: false, order: `2${d}` };
}

const placeName = (e: EventItem) => VENUE_TH[e.venueId] ?? e.venue;

export default function MapScreen() {
  const insets = useSafeAreaInsets();
  // ?at=2026-12-02T18:40 ใช้ทดสอบเวลาอื่น (เวลาไทย) เหมือนหน้าใกล้ฉัน
  const { at } = useLocalSearchParams<{ at?: string }>();
  const fixed = at ? new Date(`${at}+07:00`) : null;

  const [tick, setTick] = useState<number | null>(null);
  useEffect(() => {
    setTick(Date.now());
    const id = setInterval(() => setTick(Date.now()), 60_000);
    return () => clearInterval(id);
  }, []);
  const now = useMemo(() => bkkNow(fixed && !isNaN(+fixed) ? fixed : new Date(tick ?? 0)), [tick, at]);
  const { events: EVENTS } = useEvents(tick == null ? null : now.date);

  const [when, setWhen] = useState<When>('today');
  const [filter, setFilter] = useState<Filter>('all');
  const [selected, setSelected] = useState<string | null>(null);
  const [me, setMe] = useState<Point | null>(null);
  const [focus, setFocus] = useState<{ p: Point; zoom: number; key: number } | null>(null);
  const [locating, setLocating] = useState(false);
  const [locError, setLocError] = useState('');
  const [cardH, setCardH] = useState(0);

  async function locate(auto = false) {
    if (me && !auto) {
      setFocus({ p: me, zoom: 14, key: Date.now() });
      return;
    }
    setLocating(true);
    setLocError('');
    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (perm.status !== 'granted') throw new Error('denied');
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const p = { lat: pos.coords.latitude, lng: pos.coords.longitude };
      setMe(p);
      // อยู่นอกพื้นที่ที่มีข้อมูล (ไกลจากทุกหมุดเกิน 50 กม.) ตอนเปิดหน้า = ไม่บินไป เพื่อไม่ให้เจอแผนที่ว่าง
      const far = EVENTS.every((e) => e.lat == null || distanceM(p, { lat: e.lat, lng: e.lng! }) > 50_000);
      if (auto && far) setLocError('คุณอยู่นอกพื้นที่ที่เรามีข้อมูล (ตอนนี้ครอบคลุมกรุงเทพฯ) เลยแสดงภาพรวมไว้ก่อน');
      else setFocus({ p, zoom: 14, key: Date.now() });
    } catch {
      setLocError('เปิดตำแหน่งไม่ได้ ลองอนุญาตตำแหน่งในเบราว์เซอร์แล้วกดอีกครั้ง');
    } finally {
      setLocating(false);
    }
  }

  // เปิดหน้าแผนที่ → ขอตำแหน่งทันที (ถ้าไม่อนุญาต ก็แสดงภาพรวมทุกหมุด)
  useEffect(() => {
    locate(true);
  }, []);

  // งานที่ผ่านตัวกรอง และมีพิกัด (งานไม่มีพิกัดไม่แสดงบนแผนที่)
  const shown = useMemo(
    () =>
      tick == null
        ? []
        : EVENTS.filter(
            (e) =>
              e.lat != null &&
              e.lng != null &&
              inWindow(e, when, now) &&
              (filter === 'all' || (filter === 'free' ? e.isFree === true : groupOf(e) === filter)),
          ),
    [EVENTS, when, filter, now, tick],
  );

  // รวมเป็นหมุดตามสถานที่
  const byVenue = useMemo(() => {
    const m = new Map<string, EventItem[]>();
    for (const e of shown) m.set(e.venueId, [...(m.get(e.venueId) ?? []), e]);
    return m;
  }, [shown]);
  const pins: Pin[] = useMemo(
    () =>
      [...byVenue].map(([id, list]) => ({ id, lat: list[0].lat!, lng: list[0].lng!, count: list.length, label: placeName(list[0]) })),
    [byVenue],
  );

  // ตัวกรองเปลี่ยนจนสถานที่ที่เลือกไม่มีงานแล้ว → ปิดการ์ด
  useEffect(() => {
    if (selected && !byVenue.has(selected)) setSelected(null);
  }, [byVenue, selected]);

  const picked = selected ? byVenue.get(selected) ?? [] : [];
  const pickedSorted = useMemo(
    () => picked.map((e) => ({ e, w: whenText(e, now) })).sort((a, b) => a.w.order.localeCompare(b.w.order)),
    [picked, now],
  );

  const tabBar = Math.max(insets.bottom, 14) + 8 + 62;
  const headerH = insets.top + 168;
  const chips = [['all', 'ทั้งหมด'], ['free', 'ฟรี'], ...GROUPS.map((g) => [g.id, g.label])] as [Filter, string][];

  return (
    <View style={{ flex: 1 }}>
      <EventMap
        pins={pins}
        selectedId={selected}
        onSelect={setSelected}
        me={me}
        fitKey={me ? 'me' : `${when}|${filter}|${pins.length}`}
        focus={focus}
        padding={{ top: headerH, bottom: tabBar + 200, base: tabBar }}
      />

      {/* แผงด้านบน */}
      <View pointerEvents="box-none" style={{ position: 'absolute', top: insets.top + 10, left: 0, right: 0, gap: 10 }}>
        <View pointerEvents="box-none" style={{ flexDirection: 'row', gap: 10, paddingHorizontal: 12, alignItems: 'flex-start' }}>
          <Glass radius={24} style={{ flex: 1 }}>
            <View style={{ paddingHorizontal: 14, paddingTop: 10, paddingBottom: 10, gap: 8 }}>
              <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
                <T w={800} size={24} accessibilityRole="header" style={{ letterSpacing: -0.3, lineHeight: 30 }}>แผนที่</T>
                <T w={500} size={13} color={C.sub} numberOfLines={1} style={{ flex: 1 }}>
                  {tick == null ? ' ' : `${shown.length} งาน · ${pins.length} สถานที่`}
                </T>
              </View>
              <View accessibilityRole="radiogroup" accessibilityLabel="ช่วงเวลา" style={{ flexDirection: 'row', padding: 3, borderRadius: 11, backgroundColor: C.fill }}>
                {WHENS.map((w) => {
                  const on = w.v === when;
                  return (
                    <Pressable
                      key={w.v}
                      onPress={() => setWhen(w.v)}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: on }}
                      style={{ flex: 1, minHeight: 32, borderRadius: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? '#FFFFFF' : 'transparent', boxShadow: on ? '0 2px 6px rgba(0,0,0,0.12)' : undefined }}
                    >
                      <T w={on ? 600 : 500} size={13}>{w.label}</T>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          </Glass>
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={{ paddingHorizontal: 12, gap: 8 }}>
          {chips.map(([id, label]) => {
            const on = id === filter;
            return (
              <Pressable key={id} onPress={() => setFilter(id)} accessibilityRole="button" accessibilityState={{ selected: on }}>
                // ชิปใช้พื้นทึบ ไม่ใช้กระจกเบลอ: เบลอบนแถบที่เลื่อนได้ทำให้เห็นเส้นถนนเป็นแถบฟุ้งๆ ด้านหลัง
                <View style={{ minHeight: 36, paddingHorizontal: 15, justifyContent: 'center', borderRadius: 999, backgroundColor: on ? C.ink : 'rgba(255,255,255,0.96)', boxShadow: '0 4px 14px rgba(20,20,40,0.16)' }}>
                  <T w={on ? 600 : 500} size={14} color={on ? '#FFFFFF' : C.ink}>{label}</T>
                </View>
              </Pressable>
            );
          })}
        </ScrollView>

        {!!locError && (
          <View style={{ paddingHorizontal: 12 }}>
            <Glass radius={14} style={{ paddingHorizontal: 12, paddingVertical: 8 }}>
              <T size={13} color={C.ink}>{locError}</T>
            </Glass>
          </View>
        )}
      </View>

      {/* ไม่มีงานตรงตัวกรอง */}
      {tick != null && shown.length === 0 && (
        <View pointerEvents="box-none" style={{ position: 'absolute', left: 12, right: 12, bottom: tabBar + 12 }}>
          <Glass radius={22} style={{ padding: 16, gap: 6 }}>
            <T w={600} size={15}>ไม่มีงานตรงตัวกรองนี้{when === 'today' ? 'ในวันนี้' : when === 'week' ? 'ใน 7 วันนี้' : ''}</T>
            {when !== 'all' && (
              <Pressable onPress={() => setWhen(when === 'today' ? 'week' : 'all')} accessibilityRole="button" style={{ alignSelf: 'flex-start', minHeight: 32, justifyContent: 'center' }}>
                <T w={600} size={14} color={C.accent}>{when === 'today' ? 'ดู 7 วันนี้' : 'ดูทั้งหมด'}</T>
              </Pressable>
            )}
          </Glass>
        </View>
      )}


      {/* ปุ่มตำแหน่งฉัน: อยู่โซนล่างขวา กดด้วยนิ้วโป้งง่าย */}
          <Pressable
      hitSlop={6}
            style={{ position: 'absolute', right: 12, bottom: tabBar + 12 + (picked.length > 0 ? cardH + 12 : 0) }}
            onPress={() => locate()}
            disabled={locating}
            accessibilityRole="button"
            accessibilityLabel={me ? 'ไปที่ตำแหน่งของฉัน' : 'ใช้ตำแหน่งของฉัน'}
          >
            <Glass style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center', ...(me ? { backgroundColor: C.accent } : null) }}>
              <CrosshairIcon color={me ? '#FFFFFF' : C.accent} />
            </Glass>
          </Pressable>

      {/* การ์ดงานของสถานที่ที่เลือก */}
      {picked.length > 0 && (
        <View pointerEvents="box-none" onLayout={(e) => setCardH(e.nativeEvent.layout.height)} style={{ position: 'absolute', left: 0, right: 0, bottom: tabBar + 12 }}>
          <Glass radius={28} style={{ marginHorizontal: 12 }}>
            <View style={{ paddingTop: 14, paddingBottom: 12, gap: 10 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, gap: 10 }}>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <T w={700} size={17} numberOfLines={1}>{placeName(picked[0])}</T>
                  <T size={13} color={C.sub} numberOfLines={1}>
                    {picked.length} งาน{me ? ` · ห่างจากคุณ ${distText(distanceM(me, { lat: picked[0].lat!, lng: picked[0].lng! }))}` : ''}
                  </T>
                </View>
                <Pressable
                  onPress={() => setSelected(null)}
                  accessibilityRole="button"
                  accessibilityLabel="ปิด"
                  hitSlop={8}
                  style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: C.fill, alignItems: 'center', justifyContent: 'center' }}
                >
                  <T w={600} size={15} color={C.sub} style={{ lineHeight: 18 }}>✕</T>
                </Pressable>
              </View>
              {pickedSorted.length === 1 ? (
                <View style={{ paddingHorizontal: 12 }}>
                  <MiniCard e={pickedSorted[0].e} when={pickedSorted[0].w.text} live={pickedSorted[0].w.live} wide />
                </View>
              ) : (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 12, gap: 10 }}>
                  {pickedSorted.map(({ e, w }) => (
                    <MiniCard key={e.id} e={e} when={w.text} live={w.live} wide={false} />
                  ))}
                </ScrollView>
              )}
            </View>
          </Glass>
        </View>
      )}
    </View>
  );
}

function MiniCard({ e, when, live, wide }: { e: EventItem; when: string; live: boolean; wide: boolean }) {
  const price = priceLabel(e);
  return (
    <Pressable
      onPress={() => router.push(`/event/${encodeURIComponent(e.id)}`)}
      accessibilityRole="link"
      accessibilityLabel={`${e.name} ${when} ${price.text}`}
      style={({ pressed }) => ({
        width: wide ? '100%' : 288,
        flexDirection: 'row',
        gap: 12,
        padding: 8,
        borderRadius: 20,
        backgroundColor: pressed ? '#F2F2F5' : '#FFFFFF',
      })}
    >
      <Image
        source={e.imageUrl}
        contentFit="cover"
        transition={150}
        style={{ width: 72, height: 72, borderRadius: 14, backgroundColor: POSTER[groupOf(e)] }}
        accessibilityIgnoresInvertColors
      />
      <View style={{ flex: 1, minWidth: 0, justifyContent: 'center' }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
          {live && <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: C.live }} />}
          <T size={12} w={live ? 600 : 500} color={live ? C.accent : C.sub} numberOfLines={1} style={{ flexShrink: 1 }}>
            {when}
          </T>
        </View>
        <T w={600} size={15} numberOfLines={2} style={{ lineHeight: 20 }}>{e.name}</T>
        <T size={12} color={C.sub} numberOfLines={1}>
          {shortCategory(e)} · <T size={12} w={600} color={price.free ? C.accent : C.sub}>{price.text}</T>
        </T>
      </View>
    </Pressable>
  );
}
