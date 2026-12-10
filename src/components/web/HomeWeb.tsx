import * as Location from 'expo-location';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import { t } from '../../i18n';
import { GROUPS, groupOf, type EventItem, type GroupId } from '../../lib/events';
import { distanceM, distText, type Point } from '../../lib/geo';
import { SNAPSHOT_TIME } from '../../lib/snapshot';
import { useEvents } from '../../lib/supabase';
import { bkkNow, dayNames, runsOn, statusToday, thaiDate, whenText } from '../../lib/time';
import { T } from '../T';
import { Button, CardGrid, Chip, ChipRow, Empty, EventCard, Page, PageTitle, SectionHead } from './kit';
import { W } from './theme';

type Filter = 'all' | 'free' | GroupId;
const RADII = [
  { v: 1000, label: '1 กม.' },
  { v: 3000, label: '3 กม.' },
  { v: 10000, label: '10 กม.' },
  { v: Infinity, label: 'ทั้งกรุงเทพฯ' },
];
const iso = (t: number) => new Date(t).toISOString().slice(0, 10);
const addDays = (d: string, n: number) => iso(Date.parse(d) + n * 86400_000);

/** หน้าแรกบนเว็บ: งานวันนี้ · สุดสัปดาห์นี้ · เร็ว ๆ นี้ (ตาม mockup แบบแรก) */
export function HomeWeb() {
  // ?at=2026-12-02T18:40 ใช้ทดสอบเวลาอื่น (เวลาไทย)
  const { at } = useLocalSearchParams<{ at?: string }>();
  const fixed = at ? new Date(`${at}+07:00`) : null;
  // ก่อนเปิดหน้าในเบราว์เซอร์ ใช้เวลาตอนสร้างเว็บ (หน้าที่สร้างล่วงหน้ากับในเบราว์เซอร์จะได้ตรงกัน) แล้วค่อยเปลี่ยนเป็นเวลาจริง
  const [tick, setTick] = useState<number | null>(null);
  useEffect(() => {
    setTick(Date.now());
    const id = setInterval(() => setTick(Date.now()), 60_000);
    return () => clearInterval(id);
  }, []);
  const now = useMemo(
    () => bkkNow(fixed && !isNaN(+fixed) && tick != null ? fixed : new Date(tick ?? SNAPSHOT_TIME ?? 0)),
    [tick, at],
  );
  const { events } = useEvents(tick == null ? null : now.date);

  const [me, setMe] = useState<Point | null>(null);
  const [locating, setLocating] = useState(false);
  const [locError, setLocError] = useState('');
  const [radius, setRadius] = useState(3000);
  const [filter, setFilter] = useState<Filter>('all');
  const [more, setMore] = useState<Record<string, boolean>>({});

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
      setLocError(t('เปิดตำแหน่งไม่ได้ ลองอนุญาตตำแหน่งในเบราว์เซอร์แล้วกดอีกครั้ง'))
    } finally {
      setLocating(false);
    }
  }

  const dist = (e: EventItem) => (me && e.lat != null && e.lng != null ? distanceM(me, { lat: e.lat, lng: e.lng }) : null);
  const match = (e: EventItem) =>
    (filter === 'all' || (filter === 'free' ? e.isFree === true : groupOf(e) === filter)) &&
    (!me || (dist(e) ?? Infinity) <= radius);

  const sections = useMemo(() => {
    const today = now.date;
    // วันเสาร์-อาทิตย์ที่จะถึง (ถ้าวันนี้เป็นเสาร์/อาทิตย์ ใช้สุดสัปดาห์นี้)
    const dow = new Date(today).getUTCDay(); // 0 = อาทิตย์
    const sat = dow === 0 ? addDays(today, -1) : addDays(today, (6 - dow) % 7);
    const sun = addDays(sat, 1);
    const isWeekend = dow === 0 || dow === 6;

    const todayRows = events
      .filter((e) => runsOn(e, today) && statusToday(e, now).kind !== 'over' && match(e))
      .map((e) => ({ e, w: whenText(e, now), m: dist(e) }))
      .sort((a, b) => (me ? (a.m ?? Infinity) - (b.m ?? Infinity) : a.w.order.localeCompare(b.w.order)) || a.e.name.localeCompare(b.e.name, 'th'));

    const weekendRows = isWeekend
      ? []
      : events
          .filter((e) => (runsOn(e, sat) || runsOn(e, sun)) && match(e))
          .map((e) => ({ e, w: { text: runsOn(e, sat) ? `${dayNames()[6]} ${Number(sat.slice(8))}${runsOn(e, sun) ? ` – ${dayNames()[0]}` : ''}${e.startTime ? ` ${e.startTime}` : ''}` : `${dayNames()[0]} ${Number(sun.slice(8))}${e.startTime ? ` ${e.startTime}` : ''}`, live: false, order: '' }, m: dist(e) }))
          // งานฟรีขึ้นก่อน แล้วงานที่เริ่มสุดสัปดาห์นี้ (ไม่ใช่งานยาวที่เปิดมานาน)
          .sort((a, b) => Number(b.e.isFree === true) - Number(a.e.isFree === true) || Number(b.e.startDate >= sat) - Number(a.e.startDate >= sat) || a.e.name.localeCompare(b.e.name, 'th'));

    const soonEnd = addDays(today, 14);
    const shown = new Set([...todayRows, ...weekendRows].map((r) => r.e.id));
    const soonRows = events
      .filter((e) => !shown.has(e.id) && e.startDate > today && e.startDate <= soonEnd && match(e))
      .map((e) => ({ e, w: whenText(e, now), m: dist(e) }))
      .sort((a, b) => a.e.startDate.localeCompare(b.e.startDate) || a.e.name.localeCompare(b.e.name, 'th'));

    return { todayRows, weekendRows, soonRows, sat, sun, isWeekend };
  }, [events, now, filter, me, radius]);

  const { todayRows, weekendRows, soonRows, sat, sun } = sections;
  const liveCount = todayRows.filter((r) => r.w.live).length;
  const freeToday = todayRows.filter((r) => r.e.isFree === true).length;
  const chips = [['all', t('ทั้งหมด')], ['free', t('ฟรี')], ...GROUPS.map((g) => [g.id, t(g.label)])] as [Filter, string][];

  const block = (key: string, rows: { e: EventItem; w: { text: string; live: boolean }; m: number | null }[], limit: number, empty: string) => {
    const open = more[key];
    // ยังไม่กดดูทั้งหมด: ส่งไป 12 ใบ แล้ว CSS ตัดให้แถวสุดท้ายเต็มตามจำนวนคอลัมน์ของจอ (อย่างน้อย 8 ใบ)
    const list = open ? rows : rows.slice(0, 12);
    if (!rows.length) return <Empty title={empty} note={filter !== 'all' || me ? t('ลองเลือกหมวดอื่น หรือขยายระยะ') : undefined} />;
    return (
      <>
        <CardGrid clip={!open}>
          {list.map(({ e, w, m }) => (
            <EventCard key={e.id} e={e} when={m != null ? `${w.text} · ${distText(m)}` : w.text} live={w.live} />
          ))}
        </CardGrid>
        {!open && rows.length > limit && (
          <View style={{ alignItems: 'center', marginTop: 10 }}>
            <Button small onPress={() => setMore((x) => ({ ...x, [key]: true }))}>{t('ดูทั้งหมด {n} งาน', { n: rows.length })}</Button>
          </View>
        )}
      </>
    );
  };

  return (
    <Page>
      <PageTitle
        title={t('งานวันนี้ในกรุงเทพฯ')}
        sub={[thaiDate(now.date), t('{n} งาน', { n: todayRows.length }), liveCount ? t('กำลังจัดอยู่ {n}', { n: liveCount }) : '', freeToday ? t('ฟรี {n}', { n: freeToday }) : ''].filter(Boolean).join(' · ')}
        right={
          <Button small onPress={locate}>
            {locating ? t('กำลังหาตำแหน่ง…') : me ? t('เลิกใช้ตำแหน่ง') : t('◎ งานใกล้ฉัน')}
          </Button>
        }
      />
      {!!locError && <T size={14} color={W.sub} style={{ marginTop: 8 }}>{locError}</T>}

      <View style={{ marginTop: 18, gap: 10 }}>
        {me && (
          <ChipRow>
            {RADII.map((r) => (
              <Chip key={r.label} label={r.v === Infinity ? t(r.label) : t('ในระยะ {d}', { d: t(r.label) })} on={radius === r.v} onPress={() => setRadius(r.v)} />
            ))}
          </ChipRow>
        )}
        <ChipRow>
          {chips.map(([id, label]) => (
            <Chip key={id} label={label} on={filter === id} onPress={() => setFilter(id)} />
          ))}
        </ChipRow>
      </View>

      <SectionHead title={me ? t('วันนี้ใกล้คุณ') : t('วันนี้')} right={t('{n} งาน', { n: todayRows.length })} />
      {block('today', todayRows, 8, t('วันนี้ยังไม่มีงานที่ตรงกับตัวเลือก'))}

      {!sections.isWeekend && (
        <>
          <SectionHead title={t('สุดสัปดาห์นี้')} right={t('{n} งาน', { n: weekendRows.length })} note={`${thaiDate(sat)} – ${thaiDate(sun)} · ${t('งานฟรีขึ้นก่อน')}`} />
          {block('weekend', weekendRows, 8, t('สุดสัปดาห์นี้ยังไม่มีงานที่ตรงกับตัวเลือก'))}
        </>
      )}

      <SectionHead title={t('เร็ว ๆ นี้')} right={t('{n} งาน', { n: soonRows.length })} note={t('งานที่เริ่มภายใน 2 สัปดาห์')} />
      {block('soon', soonRows, 8, t('ยังไม่มีงานใหม่ใน 2 สัปดาห์นี้'))}
    </Page>
  );
}
