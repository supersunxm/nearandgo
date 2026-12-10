import { Image } from 'expo-image';
import * as Location from 'expo-location';
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Platform, Pressable, ScrollView, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Glass } from '../components/Glass';
import { CrosshairIcon, SearchIcon } from '../components/Icon';
import { dx } from '../components/web/MobileOnly';
import { Button, Chip, ChipRow, Empty, Page, PageTitle, RowGrid, SearchBox, SectionHead, Thumb, Tile } from '../components/web/kit';
import { SNAPSHOT_TIME } from '../lib/snapshot';
import { T } from '../components/T';
import { distText, distanceM, type Point } from '../lib/geo';
import { useEvents } from '../lib/supabase';
import { C } from '../lib/theme';
import { bkkNow, runsOn, statusToday } from '../lib/time';
import { useVenues, venueTypeLong, VENUE_TYPES, type Venue, type VenueType } from '../lib/venues';

import type { GenerateMetadataFunction } from 'expo-router/server';
import { pageMeta } from '../lib/seo';

export const generateMetadata: GenerateMetadataFunction = () =>
  pageMeta({ path: '/venues', title: 'ห้างและสถานที่จัดงานในกรุงเทพฯ · Near & GO', description: 'รวมห้างสรรพสินค้า หอศิลป์ ฮอลล์ และสวนที่จัดงานในกรุงเทพฯ ดูงานวันนี้และที่จะถึงของแต่ละที่' });

type Filter = 'all' | 'active' | VenueType;

const norm = (s: string) => s.toLowerCase().replace(/\s+/g, '');

export default function Venues() {
  const insets = useSafeAreaInsets();
  const { venues } = useVenues();

  // เวลาอ่านจากเครื่องหลังเปิดหน้าเท่านั้น (หน้าเว็บสร้างล่วงหน้าตอน build)
  const [tick, setTick] = useState<number | null>(null);
  useEffect(() => {
    setTick(Date.now());
    const id = setInterval(() => setTick(Date.now()), 60_000);
    return () => clearInterval(id);
  }, []);
  // ก่อนเปิดในเบราว์เซอร์ใช้เวลาตอนสร้างเว็บ หน้าเว็บที่สร้างล่วงหน้าจึงมีจำนวนงานครบ
  const now = useMemo(() => bkkNow(new Date(tick ?? SNAPSHOT_TIME ?? 0)), [tick]);
  const ready = tick != null || SNAPSHOT_TIME != null;
  const { events } = useEvents(tick == null ? null : now.date);

  // จำนวนงานที่ยังไม่จบ (ทั้งหมด / เปิดอยู่วันนี้) ของแต่ละสถานที่
  const counts = useMemo(() => {
    const m = new Map<string, { all: number; today: number }>();
    if (!ready) return m;
    for (const e of events) {
      const c = m.get(e.venueId) ?? { all: 0, today: 0 };
      c.all += 1;
      if (runsOn(e, now.date) && statusToday(e, now).kind !== 'over') c.today += 1;
      m.set(e.venueId, c);
    }
    return m;
  }, [events, now, ready]);

  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [me, setMe] = useState<Point | null>(null);
  const [locating, setLocating] = useState(false);
  const [locError, setLocError] = useState('');

  async function locate() {
    if (me) {
      setMe(null);
      return;
    }
    setLocating(true);
    setLocError('');
    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (perm.status !== 'granted') throw new Error('denied');
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      setMe({ lat: pos.coords.latitude, lng: pos.coords.longitude });
    } catch {
      setLocError('เปิดตำแหน่งไม่ได้ ลองอนุญาตตำแหน่งในเบราว์เซอร์แล้วกดอีกครั้ง');
    } finally {
      setLocating(false);
    }
  }

  const dist = (v: Venue) => (me && v.lat != null && v.lng != null ? distanceM(me, { lat: v.lat, lng: v.lng }) : null);

  const list = useMemo(() => {
    const needle = norm(q);
    const rows = venues
      .filter((v) => {
        if (filter === 'active') return (counts.get(v.id)?.all ?? 0) > 0;
        if (filter !== 'all') return v.type === filter;
        return true;
      })
      .filter((v) => !needle || [v.name, v.nameEn, v.district, ...v.aliases].some((s) => norm(s).includes(needle)))
      .map((v) => ({ v, n: counts.get(v.id)?.all ?? 0, today: counts.get(v.id)?.today ?? 0, m: dist(v) }));
    // ค่าเริ่มต้น: สถานที่ที่มีงานมากสุดก่อน ถ้าเปิดตำแหน่งแล้วเรียงจากใกล้ไปไกล (ที่ไม่มีพิกัดไว้ท้าย)
    rows.sort((a, b) =>
      me
        ? (a.m ?? Infinity) - (b.m ?? Infinity) || a.v.name.localeCompare(b.v.name, 'th')
        : b.n - a.n || a.v.name.localeCompare(b.v.name, 'th'),
    );
    return rows;
  }, [venues, counts, q, filter, me]);

  const chips = [['all', 'ทั้งหมด'], ['active', 'มีงาน'], ...VENUE_TYPES.map((t) => [t.id, t.label])] as [Filter, string][];
  const withEvents = [...counts.values()].filter((c) => c.all > 0).length;

  if (Platform.OS === 'web') {
    return (
      <Page>
        <PageTitle
          title="ห้าง & สถานที่จัดงาน"
          sub={`${venues.length} แห่งในกรุงเทพฯ · ตอนนี้มีงานที่ ${withEvents} แห่ง`}
          right={<Button small onPress={locate}>{locating ? 'กำลังหาตำแหน่ง…' : me ? 'เลิกเรียงตามระยะ' : '◎ เรียงจากใกล้ฉัน'}</Button>}
        />
        {!!locError && <T size={14} color={C.sub} style={{ marginTop: 8 }}>{locError}</T>}
        <View style={{ marginTop: 18, gap: 10 }}>
          <SearchBox value={q} onChange={setQ} placeholder="ค้นหาชื่อห้าง สถานที่ หรือเขต" label="ค้นหาสถานที่" />
          <ChipRow>
            {chips.map(([id, label]) => <Chip key={id} label={label} on={filter === id} onPress={() => setFilter(id)} />)}
          </ChipRow>
        </View>
        <SectionHead title={filter === 'all' && !q ? 'ทั้งหมด' : 'ผลลัพธ์'} right={`${list.length} แห่ง`} note={me ? 'เรียงจากใกล้ไปไกล' : 'เรียงตามจำนวนงาน'} />
        {list.length ? (
          <RowGrid cols={3}>
            {list.map(({ v, n, today, m }) => (
              <Tile
                key={v.id}
                href={`/venue/${encodeURIComponent(v.id)}`}
                thumb={<Thumb uri={v.imageUrl} text={v.name} />}
                title={v.name}
                lines={[
                  { text: [venueTypeLong(v.type), v.district].filter(Boolean).join(' · ') },
                  { text: m != null ? `ห่างจากคุณ ${distText(m)}` : v.station },
                  { text: today > 0 ? `วันนี้มี ${today} งาน` : '', accent: true },
                ]}
                right={n > 0 ? `${n} งาน` : undefined}
                label={`${v.name} ${n ? `${n} งาน` : 'ยังไม่มีงาน'}`}
              />
            ))}
          </RowGrid>
        ) : (
          <Empty title="ไม่พบสถานที่ที่ตรงกับที่ค้นหา" action={{ label: 'ล้างตัวกรอง', onPress: () => { setQ(''); setFilter('all'); } }} />
        )}
        <T size={13} color={C.sub} style={{ marginTop: 16 }}>จำนวนงานนับเฉพาะงานที่ยังไม่จบ · สถานที่ที่ยังไม่มีงานยังแสดงไว้ เผื่อมีงานใหม่</T>
      </Page>
    );
  }

  return (
    <ScrollView
      style={{ flex: 1 }}
      contentContainerStyle={{ paddingTop: insets.top + 16, paddingBottom: insets.bottom + 120, gap: 14 }}
      keyboardShouldPersistTaps="handled"
    >
      <View style={{ paddingHorizontal: 20, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <T w={800} size={34} accessibilityRole="header" style={{ letterSpacing: -0.5, lineHeight: 44 }}>สถานที่</T>
          <T w={500} size={14} color={C.sub} numberOfLines={1}>
            {tick == null ? ' ' : `${venues.length} แห่ง · ตอนนี้มีงานที่ ${withEvents} แห่ง`}
          </T>
        </View>
        <Pressable
          onPress={locate}
          disabled={locating}
          accessibilityRole="button"
          accessibilityLabel={me ? 'เลิกเรียงตามระยะ' : 'เรียงตามที่ใกล้ฉัน'}
          accessibilityState={{ selected: !!me }}
        >
          <Glass style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center', ...(me ? { backgroundColor: C.lime } : null) }}>
            <CrosshairIcon color={C.ink} />
          </Glass>
        </Pressable>
      </View>

      {!!locError && <T size={13} color={C.sub} style={{ paddingHorizontal: 20, marginTop: -6 }}>{locError}</T>}

      <View {...dx({ nagCap: '1' })} style={{ paddingHorizontal: 16 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, paddingHorizontal: 14, borderRadius: 14, backgroundColor: C.fill }}>
          <SearchIcon size={18} color={C.sub} />
          <TextInput
            value={q}
            onChangeText={setQ}
            placeholder="ค้นหาชื่อสถานที่หรือเขต"
            placeholderTextColor={C.sub}
            accessibilityLabel="ค้นหาสถานที่"
            autoCorrect={false}
            returnKeyType="search"
            style={{ flex: 1, fontFamily: 'Anuphan_500Medium', fontSize: 16, color: C.ink, paddingVertical: 10, outlineStyle: 'none' } as never}
          />
          {!!q && (
            <Pressable onPress={() => setQ('')} accessibilityRole="button" accessibilityLabel="ล้างคำค้น" hitSlop={8}>
              <T w={600} size={14} color={C.sub}>ล้าง</T>
            </Pressable>
          )}
        </View>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={{ paddingHorizontal: 16, gap: 8 }}>
        {chips.map(([id, label]) => {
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

      <View {...dx({ nagGrid: '3' })} style={{ marginHorizontal: 16, backgroundColor: C.card, borderRadius: 24, overflow: 'hidden' }}>
        {list.map(({ v, n, today, m }, i) => (
          <Pressable
            key={v.id}
            onPress={() => router.push(`/venue/${encodeURIComponent(v.id)}`)}
            accessibilityRole="link"
            accessibilityLabel={`${v.name} ${n ? `${n} งาน` : 'ยังไม่มีงาน'}`}
            style={({ pressed }) => ({ flexDirection: 'row', gap: 12, alignItems: 'center', paddingLeft: 10, paddingRight: 14, backgroundColor: pressed ? '#F7F7FA' : C.card })}
          >
            <View style={{ width: 60, height: 60, borderRadius: 16, overflow: 'hidden', backgroundColor: C.hair, alignItems: 'center', justifyContent: 'center' }}>
              {v.imageUrl ? (
                <Image source={v.imageUrl} contentFit="cover" transition={150} style={{ width: 60, height: 60 }} accessibilityIgnoresInvertColors />
              ) : (
                <T w={700} size={20} color={C.sub}>{v.name.slice(0, 1)}</T>
              )}
            </View>
            <View style={{ flex: 1, minWidth: 0, paddingVertical: 12, borderBottomWidth: i === list.length - 1 ? 0 : 1, borderColor: C.hair, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <T w={600} size={16} numberOfLines={2} style={{ lineHeight: 22 }}>{v.name}</T>
                <T size={13} color={C.sub} numberOfLines={1}>
                  {[venueTypeLong(v.type), v.district].filter(Boolean).join(' · ')}
                </T>
                {m != null && <T size={13} color={C.sub} numberOfLines={1}>ห่างจากคุณ {distText(m)}</T>}
              </View>
              {n > 0 ? (
                <View style={{ alignItems: 'flex-end' }}>
                  <T w={700} size={15} color={C.accent}>{n} งาน</T>
                  {today > 0 && <T size={12} color={C.sub}>วันนี้ {today}</T>}
                </View>
              ) : (
                <T size={13} color={C.sub}>{tick == null ? '' : 'ยังไม่มีงาน'}</T>
              )}
            </View>
          </Pressable>
        ))}
        {list.length === 0 && (
          <View style={{ padding: 22, gap: 6 }}>
            <T size={15} color={C.sub} style={{ textAlign: 'center' }}>ไม่พบสถานที่ที่ตรงกับที่ค้นหา</T>
            {(q || filter !== 'all') && (
              <Pressable
                onPress={() => {
                  setQ('');
                  setFilter('all');
                }}
                accessibilityRole="button"
                style={{ alignSelf: 'center', minHeight: 44, justifyContent: 'center' }}
              >
                <T w={600} size={15} color={C.accent}>ล้างตัวกรอง</T>
              </Pressable>
            )}
          </View>
        )}
      </View>

      <T size={12} color={C.sub} style={{ paddingHorizontal: 24, textAlign: 'center', lineHeight: 18 }}>
        จำนวนงานนับเฉพาะงานที่ยังไม่จบ · ระยะเป็นเส้นตรงจากตำแหน่งคุณ · สถานที่ที่ยังไม่มีงานยังแสดงไว้ เผื่อมีงานใหม่
      </T>
    </ScrollView>
  );
}
