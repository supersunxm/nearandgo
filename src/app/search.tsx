import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import type { GenerateMetadataFunction } from 'expo-router/server';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Platform, Pressable, ScrollView, TextInput, View, type TextStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArtistPhoto } from '../components/ArtistPhoto';
import { MusicIcon, SearchIcon, VenueIcon } from '../components/Icon';
import { dx } from '../components/web/MobileOnly';
import { SearchPageWeb } from '../components/web/SearchPageWeb';
import { SNAPSHOT_TIME } from '../lib/snapshot';
import { T } from '../components/T';
import { SITE_URL } from '../lib/detail';
import { GROUPS, groupOf, priceLabel, shortCategory, VENUE_TH, type GroupId } from '../lib/events';
import { eventsOfArtist, scoreEvent, scoreKey, terms, useSearchData, type Artist, type SearchEvent, type Venue } from '../lib/search';
import { C, POSTER } from '../lib/theme';
import { bkkNow, runsOn, statusToday, whenText, type BkkNow } from '../lib/time';

export const generateMetadata: GenerateMetadataFunction = () => ({
  title: 'ค้นหา · Near & GO',
  description: 'ค้นหางาน ศิลปิน และสถานที่ในกรุงเทพฯ ทั้งชื่อไทยและอังกฤษ',
  openGraph: {
    title: 'ค้นหา · Near & GO',
    description: 'ค้นหางาน ศิลปิน และสถานที่ในกรุงเทพฯ ทั้งชื่อไทยและอังกฤษ',
    url: `${SITE_URL}/search`,
    siteName: 'Near & GO',
    type: 'website',
    locale: 'th_TH',
  },
});

type When = 'all' | 'today' | 'weekend' | 'week';
type Filter = 'all' | 'free' | GroupId;

const WHENS: { v: When; label: string }[] = [
  { v: 'all', label: 'ทุกวัน' },
  { v: 'today', label: 'วันนี้' },
  { v: 'weekend', label: 'เสาร์–อาทิตย์' },
  { v: 'week', label: '7 วันนี้' },
];
const CHIPS = [['all', 'ทุกหมวด'], ['free', 'ฟรี'], ...GROUPS.map((g) => [g.id, g.label])] as [Filter, string][];

const addDays = (iso: string, n: number) => new Date(Date.parse(iso) + n * 86400_000).toISOString().slice(0, 10);
const weekday = (iso: string) => new Date(`${iso}T00:00:00Z`).getUTCDay();

/** วันที่ในช่วงที่เลือก (ทุกวัน = null) */
function windowDates(when: When, today: string): string[] | null {
  if (when === 'all') return null;
  if (when === 'today') return [today];
  if (when === 'week') return Array.from({ length: 7 }, (_, i) => addDays(today, i));
  // เสาร์–อาทิตย์ที่จะถึง (ถ้าวันนี้เป็นเสาร์/อาทิตย์ ก็นับวันนี้)
  const wd = weekday(today);
  if (wd === 0) return [today];
  const sat = addDays(today, 6 - wd);
  return [sat, addDays(sat, 1)];
}

/** งานยังไม่จบ และมีในช่วงที่เลือก (วันนี้นับเฉพาะถ้ายังไม่เลิก) */
function inWindow(e: SearchEvent, dates: string[] | null, now: BkkNow) {
  if (e.endDate < now.date) return false;
  const todayOpen = runsOn(e, now.date) && statusToday(e, now).kind !== 'over';
  const on = (d: string) => (d === now.date ? todayOpen : runsOn(e, d));
  if (dates) return dates.some(on);
  if (todayOpen) return true;
  return e.dates.length ? e.dates.some((d) => d > now.date) : e.endDate > now.date;
}

/** วันของงานแบบสั้นมาก สำหรับชิป */
function shortWhen(e: SearchEvent, now: BkkNow) {
  const w = whenText(e, now);
  if (w.live) return 'กำลังจัดอยู่';
  if (w.order === '0' || w.order === '1') return w.text.startsWith('วันนี้ ') && /\d\d:\d\d$/.test(w.text) ? `วันนี้ ${w.text.slice(-5)}` : 'วันนี้';
  return w.text;
}

const placeName = (e: SearchEvent) => VENUE_TH[e.venueId] ?? e.venue;

function openEvent(e: SearchEvent, q: string) {
  if (q.trim()) remember(q.trim());
  router.push(`/event/${encodeURIComponent(e.id)}`);
}

// คำค้นล่าสุด เก็บในเครื่อง (เฉพาะเว็บ) ใช้ไม่ได้ก็ข้ามไป
const RECENT_KEY = 'nearandgo.recentSearches';
function readRecent(): string[] {
  if (Platform.OS !== 'web') return [];
  try {
    const v = JSON.parse(globalThis.localStorage?.getItem(RECENT_KEY) ?? '[]');
    return Array.isArray(v) ? v.filter((x) => typeof x === 'string').slice(0, 6) : [];
  } catch {
    return [];
  }
}
function remember(q: string) {
  if (Platform.OS !== 'web') return;
  try {
    const list = [q, ...readRecent().filter((x) => x.toLowerCase() !== q.toLowerCase())].slice(0, 6);
    globalThis.localStorage?.setItem(RECENT_KEY, JSON.stringify(list));
  } catch {}
}
function forgetAll() {
  try {
    globalThis.localStorage?.removeItem(RECENT_KEY);
  } catch {}
}

export default function SearchScreen() {
  const insets = useSafeAreaInsets();
  // ?q=คำค้น  ?artist=<id>  ?venue=<id>  ?at=2026-12-05T18:00 (ทดสอบเวลาอื่น)
  const params = useLocalSearchParams<{ q?: string; artist?: string; venue?: string; at?: string }>();
  const fixed = params.at ? new Date(`${params.at}+07:00`) : null;

  const [tick, setTick] = useState<number | null>(null);
  useEffect(() => {
    setTick(Date.now());
    const id = setInterval(() => setTick(Date.now()), 60_000);
    return () => clearInterval(id);
  }, []);
  // เว็บ: ก่อนเปิดในเบราว์เซอร์ใช้เวลาตอนสร้างเว็บ หน้าที่สร้างล่วงหน้าจึงมีรายการงานครบ
  const ready = tick != null || (WEB && SNAPSHOT_TIME != null);
  const now = useMemo(
    () => bkkNow(fixed && !isNaN(+fixed) && (tick != null || !WEB) ? fixed : new Date(tick ?? (WEB ? SNAPSHOT_TIME : null) ?? 0)),
    [tick, params.at],
  );
  const data = useSearchData(tick == null ? null : now.date);

  // เว็บ: หน้าที่สร้างล่วงหน้าไม่มีคำค้น ใส่คำค้นจากลิงก์หลังเปิดหน้าแล้ว (ไม่งั้นหน้าไม่ตรงกับที่สร้างไว้)
  const [q, setQ] = useState(WEB ? '' : params.q ?? '');
  const [when, setWhen] = useState<When>('all');
  const [filter, setFilter] = useState<Filter>('all');
  const [recent, setRecent] = useState<string[]>([]);
  const [more, setMore] = useState({ events: false, artists: false, venues: false });
  const input = useRef<React.ComponentRef<typeof TextInput>>(null);

  useEffect(() => setRecent(readRecent()), []);
  // ลิงก์ที่มี ?q= มา (เช่นกดย้อนกลับ) → ใส่คำค้นให้ตรง
  useEffect(() => {
    if ((params.q ?? '') !== q) setQ(params.q ?? '');
  }, [params.q]);
  // พิมพ์แล้วเก็บคำค้นไว้ในลิงก์ แชร์หรือกดย้อนกลับมาจะได้ผลเดิม
  useEffect(() => {
    const id = setTimeout(() => {
      if ((params.q ?? '') !== q) router.setParams({ q: q || undefined });
    }, 350);
    return () => clearTimeout(id);
  }, [q]);
  useEffect(() => setMore({ events: false, artists: false, venues: false }), [q, when, filter, params.artist, params.venue]);

  const t = useMemo(() => terms(q), [q]);
  const dates = useMemo(() => windowDates(when, now.date), [when, now.date]);

  // งานที่ผ่านตัวกรองช่วงวันและหมวด (ยังไม่ดูคำค้น)
  const pool = useMemo(
    () =>
      !ready
        ? []
        : data.events.filter(
            (e) => inWindow(e, dates, now) && (filter === 'all' || (filter === 'free' ? e.isFree === true : groupOf(e) === filter)),
          ),
    [data.events, dates, now, filter, ready],
  );
  const sortByWhen = (list: SearchEvent[]) =>
    list.map((e) => ({ e, w: whenText(e, now) })).sort((a, b) => a.w.order.localeCompare(b.w.order) || a.e.name.localeCompare(b.e.name));

  // นับงานต่อศิลปิน / สถานที่ (ตามตัวกรอง)
  const artistEvents = (a: Artist) => eventsOfArtist(pool, a);
  const venueEvents = (v: Venue) => pool.filter((e) => e.venueId === v.id);

  const scopeArtist = params.artist ? data.artists.find((a) => a.id === params.artist) : undefined;
  const scopeVenue = params.venue ? data.venues.find((v) => v.id === params.venue) : undefined;
  const scoped = !!(params.artist || params.venue);

  // ผลค้นหา
  const results = useMemo(() => {
    if (!t.length) return null;
    const events = pool
      .map((e) => ({ e, s: scoreEvent(e, t), w: whenText(e, now) }))
      .filter((x) => x.s > 0)
      .sort((a, b) => b.s - a.s || a.w.order.localeCompare(b.w.order));
    const artists = data.artists
      .map((a) => ({ a, s: scoreKey(a.key, a.name, t), n: artistEvents(a).length }))
      .filter((x) => x.s > 0)
      .sort((a, b) => b.s - a.s || b.n - a.n || a.a.name.localeCompare(b.a.name));
    const venues = data.venues
      .map((v) => ({ v, s: scoreKey(v.key, v.name_th, t) || scoreKey(v.key, v.name_en ?? '', t), n: venueEvents(v).length }))
      .filter((x) => x.s > 0)
      .sort((a, b) => b.s - a.s || b.n - a.n);
    // ไม่เจอเพราะตัวกรอง → บอกว่าถ้าเอาตัวกรองออกจะเจอกี่งาน
    const hidden = events.length
      ? 0
      : data.events.filter((e) => e.endDate >= now.date && scoreEvent(e, t) > 0).length;
    return { events, artists, venues, hidden };
  }, [t, pool, data, now]);

  // หน้าเริ่มต้น: กำลังจัด/เร็วๆ นี้, สถานที่ที่มีงานเยอะ, ศิลปินที่มีงาน
  const browse = useMemo(() => {
    if (t.length || scoped) return null;
    const soon = sortByWhen(pool);
    const venues = data.venues
      .map((v) => ({ v, n: venueEvents(v).length }))
      .filter((x) => x.n > 0)
      .sort((a, b) => b.n - a.n)
      .slice(0, 8);
    const artists = data.artists
      .map((a) => ({ a, list: sortByWhen(artistEvents(a)) }))
      .filter((x) => x.list.length > 0)
      .sort((a, b) => a.list[0].w.order.localeCompare(b.list[0].w.order))
      .slice(0, 10);
    return { soon, venues, artists };
  }, [t, scoped, pool, data, now]);

  const scopeList = useMemo(() => {
    if (scopeArtist) return sortByWhen(artistEvents(scopeArtist));
    if (scopeVenue) return sortByWhen(venueEvents(scopeVenue));
    return [];
  }, [scopeArtist, scopeVenue, pool, now]);

  const filtersOn = when !== 'all' || filter !== 'all';
  const clearFilters = () => {
    setWhen('all');
    setFilter('all');
  };
  const enter = (kind: 'artist' | 'venue', id: string) => {
    if (q.trim()) remember(q.trim());
    // ศิลปินและสถานที่มีหน้าของตัวเอง
    router.push(`/${kind}/${encodeURIComponent(id)}`);
  };
  // ลิงก์เก่าแบบ /search?artist=<id> หรือ ?venue=<id> ส่งต่อไปหน้าของตัวเอง
  useEffect(() => {
    if (params.artist) router.replace(`/artist/${encodeURIComponent(params.artist)}`);
    else if (params.venue) router.replace(`/venue/${encodeURIComponent(params.venue)}`);
  }, [params.artist, params.venue]);
  const leaveScope = () => router.setParams({ artist: undefined, venue: undefined });

  const loading = tick == null || data.state === 'loading';

  if (WEB) {
    return (
      <SearchPageWeb
        q={q}
        setQ={setQ}
        inputRef={input}
        onSubmit={() => q.trim() && (remember(q.trim()), setRecent(readRecent()))}
        whens={WHENS}
        when={when}
        setWhen={setWhen}
        chips={CHIPS}
        filter={filter}
        setFilter={setFilter}
        filtersOn={filtersOn}
        clearFilters={clearFilters}
        loading={!ready || data.state === 'loading'}
        results={results}
        browse={browse}
        recent={recent}
        clearRecent={() => { forgetAll(); setRecent([]); }}
        more={more}
        showMore={(k) => setMore((m) => ({ ...m, [k]: true }))}
        shortWhen={(e) => shortWhen(e, now)}
      />
    );
  }

  return (
    <ScrollView
      style={{ flex: 1 }}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      stickyHeaderIndices={[1]}
      contentContainerStyle={{ paddingTop: insets.top + 16, paddingBottom: insets.bottom + 120 }}
    >
      <View style={{ paddingHorizontal: 20, paddingBottom: 10 }}>
        <T w={800} size={34} accessibilityRole="header" style={{ letterSpacing: -0.5, lineHeight: 44 }}>ค้นหา</T>
      </View>

      {/* ช่องค้นหาติดด้านบนตอนเลื่อน ใช้พื้นทึบ (ไม่ใช้กระจกเบลอ) */}
      <View style={{ backgroundColor: C.bg, paddingHorizontal: 16, paddingTop: 6, paddingBottom: 10 }}>
        <View
          {...dx({ nagCap: 'in' })}
          style={{
            flexDirection: 'row', alignItems: 'center', gap: 8, height: 46, paddingLeft: 14, paddingRight: 6,
            borderRadius: 14, backgroundColor: C.card, borderWidth: 1, borderColor: 'rgba(0,0,0,0.06)',
          }}
        >
          <SearchIcon size={19} color={C.sub} />
          <TextInput
            ref={input}
            value={q}
            onChangeText={setQ}
            placeholder="งาน ศิลปิน หรือสถานที่"
            placeholderTextColor={C.sub}
            returnKeyType="search"
            autoCorrect={false}
            autoCapitalize="none"
            enterKeyHint="search"
            onSubmitEditing={() => q.trim() && (remember(q.trim()), setRecent(readRecent()))}
            accessibilityLabel="ค้นหางาน ศิลปิน หรือสถานที่"
            style={{
              flex: 1, minWidth: 0, height: '100%', fontFamily: 'NotoSansThai_400Regular', fontSize: 16, color: C.ink,
              ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as unknown as TextStyle) : null),
            }}
          />
          {!!q && (
            <Pressable
              onPress={() => {
                setQ('');
                input.current?.focus();
              }}
              accessibilityRole="button"
              accessibilityLabel="ล้างคำค้น"
              hitSlop={6}
              style={{ width: 34, height: 34, alignItems: 'center', justifyContent: 'center' }}
            >
              <View style={{ width: 20, height: 20, borderRadius: 10, backgroundColor: '#AEAEB2', alignItems: 'center', justifyContent: 'center' }}>
                <T w={700} size={12} color="#FFFFFF" style={{ lineHeight: 14 }}>✕</T>
              </View>
            </Pressable>
          )}
        </View>
      </View>

      <View style={{ gap: 14 }}>
        {/* ตัวกรอง: ช่วงวัน + หมวด */}
        <View {...dx({ nagCap: '1' })} style={{ paddingHorizontal: 16 }}>
          <View accessibilityRole="radiogroup" accessibilityLabel="ช่วงวัน" style={{ flexDirection: 'row', padding: 3, borderRadius: 12, backgroundColor: C.fill }}>
            {WHENS.map((w) => {
              const on = w.v === when;
              return (
                <Pressable
                  key={w.v}
                  onPress={() => setWhen(w.v)}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: on }}
                  style={{ flex: 1, minHeight: 36, borderRadius: 9, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? '#FFFFFF' : 'transparent', boxShadow: on ? '0 3px 8px rgba(0,0,0,0.12)' : undefined }}
                >
                  <T w={on ? 600 : 500} size={13} numberOfLines={1}>{w.label}</T>
                </Pressable>
              );
            })}
          </View>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={{ paddingHorizontal: 16, gap: 8 }}>
          {CHIPS.map(([id, label]) => {
            const on = id === filter;
            return (
              <Pressable
                key={id}
                onPress={() => setFilter(id)}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                style={{ minHeight: 38, paddingHorizontal: 16, borderRadius: WEB ? 8 : 999, justifyContent: 'center', backgroundColor: on ? C.ink : C.card, borderWidth: WEB ? 1.5 : 0, borderColor: on ? C.ink : C.hair }}
              >
                <T w={on ? 600 : 500} size={14} color={on ? '#FFFFFF' : C.ink}>{label}</T>
              </Pressable>
            );
          })}
        </ScrollView>

        {loading ? (
          <Skeleton />
        ) : scoped ? (
          <ScopeView
            artist={scopeArtist}
            venue={scopeVenue}
            missing={(params.artist && !scopeArtist) || (params.venue && !scopeVenue) ? true : false}
            list={scopeList}
            filtersOn={filtersOn}
            onClearFilters={clearFilters}
            onClose={leaveScope}
            onOpen={(e) => openEvent(e, q)}
          />
        ) : results ? (
          <>
            {results.events.length + results.artists.length + results.venues.length > 0 && <T size={13} color={C.sub} style={{ paddingHorizontal: 20, marginBottom: -6 }}>
              {[
                `${results.events.length} งาน`,
                results.artists.length ? `${results.artists.length} ศิลปิน` : '',
                results.venues.length ? `${results.venues.length} สถานที่` : '',
              ].filter(Boolean).join(' · ')}
              {filtersOn ? ' · ตามตัวกรอง' : ''}
            </T>}

            {results.artists.length > 0 && (
              <Group title="ศิลปิน">
                {(more.artists ? results.artists : results.artists.slice(0, 4)).map((x, i, arr) => (
                  <ArtistRow key={x.a.id} a={x.a} n={x.n} filtersOn={filtersOn} last={i === arr.length - 1 && (more.artists || results.artists.length <= 4)} onPress={() => enter('artist', x.a.id)} />
                ))}
                {!more.artists && results.artists.length > 4 && <MoreRow n={results.artists.length} onPress={() => setMore((m) => ({ ...m, artists: true }))} />}
              </Group>
            )}

            {results.venues.length > 0 && (
              <Group title="สถานที่">
                {(more.venues ? results.venues : results.venues.slice(0, 4)).map((x, i, arr) => (
                  <VenueRow key={x.v.id} v={x.v} n={x.n} filtersOn={filtersOn} last={i === arr.length - 1 && (more.venues || results.venues.length <= 4)} onPress={() => enter('venue', x.v.id)} />
                ))}
                {!more.venues && results.venues.length > 4 && <MoreRow n={results.venues.length} onPress={() => setMore((m) => ({ ...m, venues: true }))} />}
              </Group>
            )}

            {results.events.length > 0 && (
              <Group title="งาน">
                {(more.events ? results.events : results.events.slice(0, 12)).map((x, i, arr) => (
                  <SearchRow key={x.e.id} e={x.e} w={x.w} t={t} last={i === arr.length - 1 && (more.events || results.events.length <= 12)} onPress={() => openEvent(x.e, q)} />
                ))}
                {!more.events && results.events.length > 12 && <MoreRow n={results.events.length} onPress={() => setMore((m) => ({ ...m, events: true }))} />}
              </Group>
            )}

            {results.events.length === 0 && (results.hidden > 0 || (!results.artists.length && !results.venues.length)) && (
              <Empty
                title={results.artists.length || results.venues.length ? 'ยังไม่มีงานที่ตรงกับคำค้น' : `ไม่พบ “${q.trim()}”`}
                note={
                  results.hidden
                    ? `มี ${results.hidden} งานที่ตรง แต่อยู่นอกตัวกรองที่เลือก`
                    : 'ลองพิมพ์สั้นลง หรือใช้ชื่ออังกฤษ/ไทยอีกแบบ เช่น “พารากอน” หรือ “Paragon”'
                }
                action={results.hidden ? { label: 'ดูทุกวันทุกหมวด', onPress: clearFilters } : undefined}
              />
            )}
          </>
        ) : browse ? (
          <>
            {recent.length > 0 && (
              <Section
                title="ค้นหาล่าสุด"
                right={{ label: 'ล้าง', onPress: () => { forgetAll(); setRecent([]); } }}
              >
                <Chips items={recent.map((r) => ({ key: r, label: r, onPress: () => setQ(r) }))} />
              </Section>
            )}

            {browse.artists.length > 0 && (
              <Section title="ศิลปินที่มีงานเร็วๆ นี้">
                <Chips items={browse.artists.map((x) => ({ key: x.a.id, label: x.a.name, sub: shortWhen(x.list[0].e, now), onPress: () => enter('artist', x.a.id) }))} />
              </Section>
            )}

            {browse.venues.length > 0 && (
              <Section title="สถานที่ที่มีงานเยอะ">
                <Chips items={browse.venues.map((x) => ({ key: x.v.id, label: x.v.name_th, sub: `${x.n} งาน`, onPress: () => enter('venue', x.v.id) }))} />
              </Section>
            )}

            <View style={{ paddingHorizontal: 20, paddingTop: 4, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
              <T w={700} size={22} accessibilityRole="header">{when === 'today' ? 'วันนี้' : 'กำลังจัดและเร็วๆ นี้'}</T>
              <T size={14} color={C.sub}>{browse.soon.length} งาน</T>
            </View>
            {browse.soon.length ? (
              <View {...dx({ nagGrid: '2' })} style={{ marginHorizontal: 16, backgroundColor: C.card, borderRadius: 24, overflow: 'hidden', marginTop: -6 }}>
                {(more.events ? browse.soon : browse.soon.slice(0, 10)).map((x, i, arr) => (
                  <SearchRow key={x.e.id} e={x.e} w={x.w} t={[]} last={i === arr.length - 1 && (more.events || browse.soon.length <= 10)} onPress={() => openEvent(x.e, q)} />
                ))}
                {!more.events && browse.soon.length > 10 && <MoreRow n={browse.soon.length} onPress={() => setMore((m) => ({ ...m, events: true }))} />}
              </View>
            ) : (
              <Empty title="ไม่มีงานในช่วงนี้" note="ลองเลือกช่วงวันหรือหมวดอื่น" action={{ label: 'ดูทุกวันทุกหมวด', onPress: clearFilters }} />
            )}
          </>
        ) : null}

        {data.state === 'offline' && (
          <T size={12} color={C.sub} style={{ paddingHorizontal: 24, textAlign: 'center', lineHeight: 18 }}>
            ต่อฐานข้อมูลไม่ได้ ตอนนี้ค้นได้เฉพาะชื่องานจากข้อมูลชุดที่ติดมากับแอป
          </T>
        )}
      </View>
    </ScrollView>
  );
}

/* ---------- ชิ้นส่วนย่อย ---------- */

const WEB = Platform.OS === 'web';

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={{ gap: 6 }}>
      <T w={600} size={13} color={C.sub} style={{ paddingHorizontal: 32 }}>{title}</T>
      <View {...dx({ nagGrid: '2' })} style={{ marginHorizontal: 16, backgroundColor: C.card, borderRadius: 20, overflow: 'hidden' }}>{children}</View>
    </View>
  );
}

function Section({ title, right, children }: { title: string; right?: { label: string; onPress: () => void }; children: React.ReactNode }) {
  return (
    <View style={{ gap: 8 }}>
      <View style={{ paddingHorizontal: 20, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <T w={700} size={17} accessibilityRole="header">{title}</T>
        {right && (
          <Pressable onPress={right.onPress} accessibilityRole="button" hitSlop={8} style={{ minHeight: 32, justifyContent: 'center' }}>
            <T w={600} size={14} color={C.accent}>{right.label}</T>
          </Pressable>
        )}
      </View>
      {children}
    </View>
  );
}

function Chips({ items }: { items: { key: string; label: string; sub?: string; onPress: () => void }[] }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={{ paddingHorizontal: 16, gap: 8 }}>
      {items.map((x) => (
        <Pressable
          key={x.key}
          onPress={x.onPress}
          accessibilityRole="button"
          style={({ pressed }) => ({
            minHeight: 44, paddingHorizontal: 14, paddingVertical: 5, borderRadius: WEB ? 8 : 14, justifyContent: 'center',
            backgroundColor: pressed ? '#F7F7FA' : C.card, maxWidth: 220, borderWidth: WEB ? 1.5 : 0, borderColor: C.hair,
          })}
        >
          <T w={600} size={14} numberOfLines={1} style={{ lineHeight: 19 }}>{x.label}</T>
          {!!x.sub && <T size={12} color={C.sub} numberOfLines={1} style={{ lineHeight: 16 }}>{x.sub}</T>}
        </Pressable>
      ))}
    </ScrollView>
  );
}

function SearchRow({ e, w, t, last, onPress }: { e: SearchEvent; w: { text: string; live: boolean }; t: string[]; last: boolean; onPress: () => void }) {
  const price = priceLabel(e);
  // เจอเพราะชื่อศิลปิน → โชว์ชื่อศิลปินแทนหมวด จะได้รู้ว่าทำไมขึ้นมา
  const viaArtist = t.length > 0 && t.some((x) => !e.hay.name.includes(x) && e.hay.artists.includes(x));
  const third = viaArtist ? e.artistNames.join(', ') : placeName(e);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="link"
      style={({ pressed }) => ({ flexDirection: 'row', gap: 12, alignItems: 'center', paddingLeft: 10, paddingRight: 14, backgroundColor: pressed ? '#F7F7FA' : C.card })}
    >
      <Image
        source={e.imageUrl || undefined}
        contentFit="cover"
        transition={150}
        style={{ width: 56, height: 56, borderRadius: 14, backgroundColor: POSTER[groupOf(e)] }}
        accessibilityIgnoresInvertColors
      />
      <View style={{ flex: 1, minWidth: 0, paddingVertical: 11, borderBottomWidth: last ? 0 : 1, borderColor: C.hair, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <T size={13} color={w.live ? C.accent : C.sub} w={w.live ? 600 : 400} numberOfLines={1}>
            {w.text} · {shortCategory(e)}
          </T>
          <T w={600} size={16} numberOfLines={2} style={{ lineHeight: 22 }}>{e.name}</T>
          <T size={13} color={C.sub} numberOfLines={1}>
            {viaArtist ? `${third} · ${placeName(e)}` : third}
          </T>
        </View>
        <T w={600} size={13} color={price.free ? C.accent : C.sub}>{price.text}</T>
      </View>
    </Pressable>
  );
}

function countText(n: number, filtersOn: boolean) {
  if (n > 0) return `${n} งาน`;
  return filtersOn ? 'ไม่มีงานในช่วงที่เลือก' : 'ยังไม่มีงานที่จะถึง';
}

function ArtistRow({ a, n, filtersOn, last, onPress }: { a: Artist; n: number; filtersOn: boolean; last: boolean; onPress: () => void }) {
  return (
    <ListRow
      tile={<ArtistPhoto a={a} size={36} />}
      tileColor={POSTER.music}
      round
      title={a.name}
      sub={[a.genre, countText(n, filtersOn)].filter(Boolean).join(' · ')}
      dim={n === 0}
      last={last}
      onPress={onPress}
    />
  );
}

function VenueRow({ v, n, filtersOn, last, onPress }: { v: Venue; n: number; filtersOn: boolean; last: boolean; onPress: () => void }) {
  return (
    <ListRow
      tile={<VenueIcon size={18} color="#FFFFFF" />}
      tileColor={POSTER.art}
      title={v.name_th}
      sub={[v.name_en, v.nearest_station, countText(n, filtersOn)].filter(Boolean).join(' · ')}
      dim={n === 0}
      last={last}
      onPress={onPress}
    />
  );
}

function ListRow({ tile, tileColor, round, title, sub, dim, last, onPress }: { tile: React.ReactNode; tileColor: string; round?: boolean; title: string; sub: string; dim: boolean; last: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="link"
      style={({ pressed }) => ({ flexDirection: 'row', gap: 12, alignItems: 'center', paddingLeft: 14, paddingRight: 14, backgroundColor: pressed ? '#F7F7FA' : C.card })}
    >
      <View style={{ width: 36, height: 36, borderRadius: round ? 18 : 10, overflow: 'hidden', backgroundColor: tileColor, alignItems: 'center', justifyContent: 'center', opacity: dim ? 0.5 : 1 }}>{tile}</View>
      <View style={{ flex: 1, minWidth: 0, paddingVertical: 11, borderBottomWidth: last ? 0 : 1, borderColor: C.hair, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <T w={600} size={16} numberOfLines={1} style={{ lineHeight: 22 }}>{title}</T>
          <T size={13} color={C.sub} numberOfLines={1}>{sub}</T>
        </View>
        <T size={18} color="#C7C7CC">›</T>
      </View>
    </Pressable>
  );
}

function MoreRow({ n, onPress }: { n: number; onPress: () => void }) {
  return (
    <Pressable {...dx({ nagFull: '1' })} onPress={onPress} accessibilityRole="button" style={({ pressed }) => ({ minHeight: 46, alignItems: 'center', justifyContent: 'center', borderTopWidth: 1, borderColor: C.hair, backgroundColor: pressed ? '#F7F7FA' : C.card })}>
      <T w={600} size={15} color={C.accent}>ดูทั้งหมด {n}</T>
    </Pressable>
  );
}

function Empty({ title, note, action }: { title: string; note: string; action?: { label: string; onPress: () => void } }) {
  return (
    <View style={{ marginHorizontal: 16, padding: 20, borderRadius: 24, backgroundColor: C.card, gap: 6, alignItems: 'center' }}>
      <T w={700} size={17} style={{ textAlign: 'center' }}>{title}</T>
      <T size={14} color={C.sub} style={{ textAlign: 'center' }}>{note}</T>
      {action && (
        <Pressable onPress={action.onPress} accessibilityRole="button" style={{ marginTop: 6, minHeight: 44, paddingHorizontal: 18, borderRadius: 999, backgroundColor: C.ink, justifyContent: 'center' }}>
          <T w={600} size={15} color="#FFFFFF">{action.label}</T>
        </Pressable>
      )}
    </View>
  );
}

function ScopeView({
  artist, venue, missing, list, filtersOn, onClearFilters, onClose, onOpen,
}: {
  artist?: Artist; venue?: Venue; missing: boolean; list: { e: SearchEvent; w: { text: string; live: boolean } }[];
  filtersOn: boolean; onClearFilters: () => void; onClose: () => void; onOpen: (e: SearchEvent) => void;
}) {
  const title = artist?.name ?? venue?.name_th ?? '';
  const sub = artist
    ? [artist.genre].filter(Boolean).join(' · ')
    : venue
      ? [venue.name_en, venue.nearest_station].filter(Boolean).join(' · ')
      : '';
  return (
    <View style={{ gap: 12 }}>
      <View style={{ marginHorizontal: 16, padding: 16, borderRadius: 20, backgroundColor: C.card, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: artist ? POSTER.music : POSTER.art, alignItems: 'center', justifyContent: 'center' }}>
          {artist ? <MusicIcon size={22} color="#FFFFFF" /> : <VenueIcon size={22} color="#FFFFFF" />}
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <T size={12} color={C.sub}>{artist ? 'ศิลปิน' : 'สถานที่'}</T>
          <T w={700} size={19} numberOfLines={2} style={{ lineHeight: 25 }}>{missing ? 'ไม่พบข้อมูลนี้' : title}</T>
          {!!sub && <T size={13} color={C.sub} numberOfLines={1}>{sub}</T>}
        </View>
        <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="กลับไปผลค้นหา" hitSlop={6} style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: C.fill, alignItems: 'center', justifyContent: 'center' }}>
          <T w={700} size={14} color={C.ink}>✕</T>
        </Pressable>
      </View>

      {list.length > 0 ? (
        <View style={{ gap: 6 }}>
          <T w={600} size={13} color={C.sub} style={{ paddingHorizontal: 32 }}>{list.length} งาน{filtersOn ? ' ตามตัวกรอง' : 'ที่จะถึง'}</T>
          <View style={{ marginHorizontal: 16, backgroundColor: C.card, borderRadius: 20, overflow: 'hidden' }}>
            {list.map((x, i) => (
              <SearchRow key={x.e.id} e={x.e} w={x.w} t={[]} last={i === list.length - 1} onPress={() => onOpen(x.e)} />
            ))}
          </View>
        </View>
      ) : !missing ? (
        <Empty
          title={filtersOn ? 'ไม่มีงานในช่วงที่เลือก' : 'ยังไม่มีงานที่จะถึง'}
          note={filtersOn ? 'ลองดูทุกวันทุกหมวด' : 'ตอนนี้ในข้อมูลของเรายังไม่มีงานที่กำลังจะจัด'}
          action={filtersOn ? { label: 'ดูทุกวันทุกหมวด', onPress: onClearFilters } : undefined}
        />
      ) : null}
    </View>
  );
}

function Skeleton() {
  return (
    <View style={{ marginHorizontal: 16, backgroundColor: C.card, borderRadius: 24, padding: 14, gap: 14 }}>
      {[0, 1, 2, 3].map((i) => (
        <View key={i} style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
          <View style={{ width: 56, height: 56, borderRadius: 14, backgroundColor: C.hair }} />
          <View style={{ flex: 1, gap: 6 }}>
            <View style={{ height: 10, width: '40%', borderRadius: 5, backgroundColor: C.hair }} />
            <View style={{ height: 14, width: '80%', borderRadius: 7, backgroundColor: C.hair }} />
          </View>
        </View>
      ))}
    </View>
  );
}
