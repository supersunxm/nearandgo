import { router } from 'expo-router';
import { L, t } from '../i18n';
import { useEffect, useMemo, useState } from 'react';
import { Platform, Pressable, ScrollView, TextInput, View, type TextStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArtistPhoto } from '../components/ArtistPhoto';
import { SearchIcon } from '../components/Icon';
import { dx } from '../components/web/MobileOnly';
import { Chip, ChipRow, Empty, Page, PageTitle, RowGrid, SearchBox, SectionHead, Thumb, Tile } from '../components/web/kit';
import { photoUrl } from '../lib/artists';
import { SNAPSHOT_TIME } from '../lib/snapshot';
import { T } from '../components/T';
import { venueName } from '../lib/events';
import { GENRE_GROUPS } from '../lib/artists';
import { eventsOfArtist, scoreKey, terms, useSearchData, type Artist, type SearchEvent } from '../lib/search';
import { C } from '../lib/theme';
import { bkkNow, whenText } from '../lib/time';

import { staticMetaFn } from '../lib/pageMetas';

export const generateMetadata = staticMetaFn('/artists', 'th');

type Filter = 'all' | 'soon' | string;

/** จำนวนวันที่นับเป็น "เร็วๆ นี้" (รวมวันนี้) */
const SOON_DAYS = 7;

export default function Artists() {
  const insets = useSafeAreaInsets();

  // เวลาอ่านจากเครื่องหลังเปิดหน้าเท่านั้น (หน้าเว็บสร้างล่วงหน้าตอน build)
  const [tick, setTick] = useState<number | null>(null);
  useEffect(() => {
    setTick(Date.now());
    const id = setInterval(() => setTick(Date.now()), 60_000);
    return () => clearInterval(id);
  }, []);
  // ก่อนเปิดในเบราว์เซอร์ใช้เวลาตอนสร้างเว็บ หน้าเว็บที่สร้างล่วงหน้าจึงมีรายชื่อครบ
  const ref = tick ?? SNAPSHOT_TIME ?? 0;
  const now = useMemo(() => bkkNow(new Date(ref)), [ref]);
  const data = useSearchData(tick == null ? null : now.date);
  const soonEnd = useMemo(() => bkkNow(new Date(ref + (SOON_DAYS - 1) * 86400_000)).date, [ref]);

  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<Filter>('all');

  // งานที่จะถึงของแต่ละศิลปิน เรียงจากใกล้สุด
  const rows = useMemo(() => {
    if (data.state !== 'live') return [];
    return data.artists.map((a) => {
      const list = eventsOfArtist(data.events, a)
        .map((e) => ({ e, w: whenText(e, now) }))
        .sort((x, y) => x.w.order.localeCompare(y.w.order));
      return { a, list, next: list[0] as { e: SearchEvent; w: ReturnType<typeof whenText> } | undefined };
    });
  }, [data, now]);

  const isSoon = (r: (typeof rows)[number]) => {
    const o = r.next?.w.order ?? '';
    return o === '0' || o === '1' || (o.startsWith('2') && o.slice(1) <= soonEnd);
  };

  const list = useMemo(() => {
    const t = terms(q);
    const group = GENRE_GROUPS.find((g) => g.id === filter);
    const out = rows
      .filter((r) => (filter === 'soon' ? isSoon(r) : group ? group.test.test(r.a.genre ?? '') : true))
      .map((r) => ({ ...r, s: t.length ? scoreKey(r.a.key, r.a.name, t) : 1 }))
      .filter((r) => r.s > 0);
    // มีงานก่อน เรียงตามวันที่ใกล้สุด ส่วนที่ยังไม่มีงานเรียงตามชื่อ (ถ้าค้นหา ใช้ความตรงก่อน)
    out.sort(
      (x, y) =>
        (t.length ? y.s - x.s : 0) ||
        Number(!x.next) - Number(!y.next) ||
        (x.next && y.next ? x.next.w.order.localeCompare(y.next.w.order) : 0) ||
        x.a.name.localeCompare(y.a.name),
    );
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, q, filter, soonEnd]);

  // ชิปแนวเพลงแสดงเฉพาะกลุ่มที่มีศิลปินจริง
  const chips = useMemo(() => {
    const groups = GENRE_GROUPS.filter((g) => data.artists.some((a) => g.test.test(a.genre ?? '')));
    return [['all', 'ทั้งหมด'], ['soon', 'มีงานใน 7 วัน'], ...groups.map((g) => [g.id, g.label])] as [Filter, string][];
  }, [data.artists]);

  const withEvents = rows.filter((r) => r.next).length;
  const loading = data.state === 'loading';

  if (Platform.OS === 'web') {
    return (
      <Page>
        <PageTitle
          title={t('ศิลปิน & ตารางงาน')}
          sub={data.state === 'live' ? t('{n} ศิลปิน · มีงานที่จะถึง {m} ศิลปิน', { n: data.artists.length, m: withEvents }) : t('ตารางงาน คอนเสิร์ต มีตแอนด์กรีต')}
        />
        <View style={{ marginTop: 18, gap: 10 }}>
          <SearchBox value={q} onChange={setQ} placeholder={t('ค้นหาชื่อศิลปิน ไทยหรืออังกฤษ')} label={t('ค้นหาศิลปิน')} />
          <ChipRow>
            {chips.map(([id, label]) => <Chip key={id} label={t(label)} on={filter === id} onPress={() => setFilter(id)} />)}
          </ChipRow>
        </View>
        <SectionHead title={filter === 'all' && !q ? t('ศิลปินทั้งหมด') : t('ผลลัพธ์')} right={t('{n} ศิลปิน', { n: list.length })} note={t('มีงานเร็วที่สุดขึ้นก่อน')} />
        {loading ? (
          <Empty title={t('กำลังโหลดรายชื่อศิลปิน…')} />
        ) : data.state === 'offline' && !rows.length ? (
          <Empty title={t('โหลดรายชื่อศิลปินไม่ได้')} note={t('ลองเปิดหน้านี้ใหม่อีกครั้ง')} />
        ) : list.length ? (
          <RowGrid cols={3}>
            {list.map(({ a, list: l, next }) => (
              <Tile
                key={a.id}
                href={`/artist/${encodeURIComponent(a.id)}`}
                thumb={<Thumb uri={photoUrl(a.profile_image_url, 160)} text={a.name} round />}
                title={a.name}
                lines={[
                  { text: a.genre ?? '' },
                  next ? { text: `${next.w.text}${next.e.venue ? ` · ${venueName(next.e.venueId, next.e.venue)}` : ''}`, accent: next.w.live } : { text: t('ยังไม่มีงานที่จะถึง') },
                ]}
                right={l.length ? t('{n} งาน', { n: l.length }) : undefined}
                label={`${a.name} ${l.length ? t('{n} งาน', { n: l.length }) : t('ยังไม่มีงาน')}`}
              />
            ))}
          </RowGrid>
        ) : (
          <Empty
            title={filter === 'soon' && !q ? t('ยังไม่มีศิลปินที่มีงานใน 7 วันนี้') : t('ไม่พบศิลปินที่ตรงกับที่ค้นหา')}
            action={{ label: t('ดูศิลปินทั้งหมด'), onPress: () => { setQ(''); setFilter('all'); } }}
          />
        )}
        <T size={13} color={C.sub} style={{ marginTop: 16 }}>{t('จำนวนงานนับเฉพาะงานที่ยังไม่จบ · ศิลปินที่ยังไม่มีงานยังแสดงไว้ เผื่อมีงานใหม่')}</T>
      </Page>
    );
  }

  return (
    <ScrollView
      style={{ flex: 1 }}
      contentContainerStyle={{ paddingTop: insets.top + 16, paddingBottom: insets.bottom + 120, gap: 14 }}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
    >
      <View style={{ paddingHorizontal: 20 }}>
        <T w={800} size={34} accessibilityRole="header" style={{ letterSpacing: -0.5, lineHeight: 44 }}>ศิลปิน</T>
        <T w={500} size={14} color={C.sub} numberOfLines={1}>
          {loading || data.state !== 'live' ? ' ' : `${data.artists.length} ศิลปิน · มีงานที่จะถึง ${withEvents} ศิลปิน`}
        </T>
      </View>

      <View {...dx({ nagCap: '1' })} style={{ paddingHorizontal: 16 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, paddingHorizontal: 14, borderRadius: 14, backgroundColor: C.fill }}>
          <SearchIcon size={18} color={C.sub} />
          <TextInput
            value={q}
            onChangeText={setQ}
            placeholder="ค้นหาชื่อศิลปิน ไทยหรืออังกฤษ"
            placeholderTextColor={C.sub}
            accessibilityLabel="ค้นหาศิลปิน"
            autoCorrect={false}
            autoCapitalize="none"
            returnKeyType="search"
            style={({
              flex: 1, minWidth: 0, fontFamily: 'Anuphan_500Medium', fontSize: 16, color: C.ink, paddingVertical: 10,
              outlineStyle: 'none',
            } as unknown as TextStyle)}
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

      {loading ? (
        <Skeleton />
      ) : data.state === 'offline' ? (
        <View style={{ marginHorizontal: 16, padding: 22, borderRadius: 24, backgroundColor: C.card }}>
          <T size={15} color={C.sub} style={{ textAlign: 'center' }}>โหลดรายชื่อศิลปินไม่ได้ ลองเปิดหน้านี้ใหม่อีกครั้ง</T>
        </View>
      ) : (
        <View {...dx({ nagGrid: '3' })} style={{ marginHorizontal: 16, backgroundColor: C.card, borderRadius: 24, overflow: 'hidden' }}>
          {list.map((r, i) => (
            <Row key={r.a.id} a={r.a} n={r.list.length} next={r.next} last={i === list.length - 1} />
          ))}
          {list.length === 0 && (
            <View style={{ padding: 22, gap: 6 }}>
              <T size={15} color={C.sub} style={{ textAlign: 'center' }}>
                {filter === 'soon' && !q ? 'ยังไม่มีศิลปินที่มีงานใน 7 วันนี้' : 'ไม่พบศิลปินที่ตรงกับที่ค้นหา'}
              </T>
              {(q || filter !== 'all') && (
                <Pressable
                  onPress={() => {
                    setQ('');
                    setFilter('all');
                  }}
                  accessibilityRole="button"
                  style={{ alignSelf: 'center', minHeight: 44, justifyContent: 'center' }}
                >
                  <T w={600} size={15} color={C.accent}>ดูศิลปินทั้งหมด</T>
                </Pressable>
              )}
            </View>
          )}
        </View>
      )}

      {!loading && data.state === 'live' && (
        <T size={12} color={C.sub} style={{ paddingHorizontal: 24, textAlign: 'center', lineHeight: 18 }}>
          จำนวนงานนับเฉพาะงานที่ยังไม่จบ · ศิลปินที่ยังไม่มีงานยังแสดงไว้ เผื่อมีงานใหม่
        </T>
      )}
    </ScrollView>
  );
}

function Row({ a, n, next, last }: { a: Artist; n: number; next?: { e: SearchEvent; w: { text: string; live: boolean } }; last: boolean }) {
  const place = next ? next.e.venue : '';
  return (
    <Pressable
      onPress={() => router.push(L(`/artist/${encodeURIComponent(a.id)}`) as never)}
      accessibilityRole="link"
      accessibilityLabel={`${a.name} ${n ? `${n} งาน` : 'ยังไม่มีงาน'}`}
      style={({ pressed }) => ({ flexDirection: 'row', gap: 12, alignItems: 'center', paddingLeft: 12, paddingRight: 14, backgroundColor: pressed ? '#F7F7FA' : C.card })}
    >
      <ArtistPhoto a={a} size={56} />
      <View style={{ flex: 1, minWidth: 0, paddingVertical: 12, borderBottomWidth: last ? 0 : 1, borderColor: C.hair, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <T w={600} size={16} numberOfLines={1} style={{ lineHeight: 22 }}>{a.name}</T>
          {!!a.genre && <T size={13} color={C.sub} numberOfLines={1}>{a.genre}</T>}
          {next ? (
            <T size={13} color={next.w.live ? C.accent : C.ink} w={next.w.live ? 600 : 500} numberOfLines={1}>
              {next.w.text}{place ? ` · ${place}` : ''}
            </T>
          ) : (
            <T size={13} color={C.sub} numberOfLines={1}>ยังไม่มีงานที่จะถึง</T>
          )}
        </View>
        {n > 0 && <T w={700} size={15} color={C.accent}>{n} งาน</T>}
      </View>
    </Pressable>
  );
}

function Skeleton() {
  return (
    <View style={{ marginHorizontal: 16, backgroundColor: C.card, borderRadius: 24, padding: 14, gap: 14 }}>
      {[0, 1, 2, 3, 4].map((i) => (
        <View key={i} style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
          <View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: C.hair }} />
          <View style={{ flex: 1, gap: 6 }}>
            <View style={{ height: 14, width: '55%', borderRadius: 7, backgroundColor: C.hair }} />
            <View style={{ height: 10, width: '35%', borderRadius: 5, backgroundColor: C.hair }} />
            <View style={{ height: 10, width: '70%', borderRadius: 5, backgroundColor: C.hair }} />
          </View>
        </View>
      ))}
    </View>
  );
}
