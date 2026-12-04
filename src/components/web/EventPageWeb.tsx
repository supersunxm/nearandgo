import { Image } from 'expo-image';
import { Link } from 'expo-router';
import { useMemo, type ReactNode } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { snapshotDetails, type EventDetail } from '../../lib/detail';
import { groupOf, priceLabel, VENUE_TH } from '../../lib/events';
import { daysBetween, host, mapsUrl, mergeArtists, open, timeText } from '../../lib/eventView';
import { SNAPSHOT_TIME } from '../../lib/snapshot';
import { POSTER } from '../../lib/theme';
import { bkkNow, runsOn, statusToday, thaiDate, type BkkNow } from '../../lib/time';
import { T } from '../T';
import { NarrowOnly, ResponsiveStyle, WideOnly } from './MobileOnly';
import { SiteHeader } from './SiteHeader';
import { W } from './theme';

type Props = { e: EventDetail; now: BkkNow | null; pageUrl: string; onShare: () => void; copied: boolean };

const MONTHS = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'];
const iso = (t: number) => new Date(t).toISOString().slice(0, 10);
const addDays = (d: string, n: number) => iso(Date.parse(d) + n * 86400_000);

/** หน้ารายละเอียดงานบนเว็บ: จอคอม 2 คอลัมน์ มือถือเรียงลงมา (ตาม mockup แบบแรก) */
export function EventPageWeb({ e, now, pageUrl, onShare, copied }: Props) {
  const venue = VENUE_TH[e.venueId] ?? e.venue;
  const first = e.times[0];
  const last = e.times[e.times.length - 1];
  const today = now?.date ?? null;
  const ended = !!today && last.end_date < today;
  const label = priceLabel(e);
  const price =
    e.priceMin != null && e.priceMax != null && e.priceMax > e.priceMin
      ? `${e.priceMin.toLocaleString('th-TH')} – ${e.priceMax.toLocaleString('th-TH')} บาท`
      : label.text;
  const sameDay = first.start_date === last.end_date;
  const dateText = sameDay ? thaiDate(first.start_date) : `${thaiDate(first.start_date)} – ${thaiDate(last.end_date)}`;
  const daily = e.times.length === 1 && first.start_date !== first.end_date;
  const time = `${daily && (first.start_time || first.end_time) ? 'ทุกวัน ' : ''}${timeText(first.start_time, first.end_time)}`;
  const artists = mergeArtists(e.artists, e.artistLinks);
  const category = e.category.split('/')[0];
  const buyLabel = e.isFree ? 'จอง / ลงทะเบียนที่หน้าผู้จัด' : 'ซื้อบัตรที่หน้าผู้จัด';

  // ป้ายสถานะ คำนวณหลังเปิดหน้าเท่านั้น (หน้าเว็บสร้างไว้ล่วงหน้า เวลาตอนนั้นไม่ใช่ตอนนี้)
  const status = useMemo(() => {
    if (!now || !today) return null;
    if (runsOn(e, today)) {
      const s = statusToday(e, now);
      if (s.kind === 'live') return { text: s.text, live: true };
      if (s.kind === 'later') return { text: `วันนี้ ${s.text}`, live: false };
      if (s.kind === 'allday') return { text: 'มีวันนี้', live: true };
      return { text: 'วันนี้จบแล้ว', live: false };
    }
    if (last.end_date < today) return { text: 'งานนี้จบไปแล้ว', live: false };
    const next = e.times.map((t) => (t.start_date > today ? t.start_date : null)).find(Boolean) ?? first.start_date;
    const n = daysBetween(today, next);
    return { text: n === 1 ? 'เริ่มพรุ่งนี้' : `เริ่ม${thaiDate(next)} · อีก ${n} วัน`, live: false };
  }, [e, now, today, first.start_date, last.end_date]);
  const daysLeft = today && !ended && first.start_date <= today ? daysBetween(today, last.end_date) : null;

  // ก่อนไปควรรู้: ข้อความจากต้นทางที่ช่วยตัดสินใจ
  const tips: string[] = [];
  if (e.registration) tips.push(e.registration);
  const note = e.priceNote.trim();
  if (note && note !== price && note !== 'ฟรี' && !/ไม่ระบุ/.test(note) && note !== e.registration) tips.push(note);
  if (first.start_time || first.end_time) tips.push(`${daily ? 'เปิดทุกวัน' : 'เวลา'} ${timeText(first.start_time, first.end_time)}${sameDay ? '' : ` ถึง${thaiDate(last.end_date)}`}`);

  // ปฏิทินวันที่จัด (แสดงเมื่อช่วงไม่ยาวเกิน 6 สัปดาห์)
  const span = daysBetween(first.start_date, last.end_date);
  const calendar = useMemo(() => {
    if (span < 1 || span > 41) return null;
    const startDow = (new Date(first.start_date).getUTCDay() + 6) % 7; // จันทร์ = 0
    const begin = addDays(first.start_date, -startDow);
    const total = Math.ceil((startDow + span + 1) / 7) * 7;
    return Array.from({ length: total }, (_, i) => {
      const d = addDays(begin, i);
      return { d, n: Number(d.slice(8)), on: runsOn(e, d), today: d === today };
    });
  }, [e, first.start_date, span, today]);
  const calTitle = (() => {
    const a = Number(first.start_date.slice(5, 7)) - 1;
    const b = Number(last.end_date.slice(5, 7)) - 1;
    const y = Number(last.end_date.slice(0, 4)) + 543;
    return a === b ? `${MONTHS[a]} ${y}` : `${MONTHS[a]} – ${MONTHS[b]} ${y}`;
  })();

  // งานอื่นในสถานที่เดียวกันที่ยังไม่จบ
  const refDate = today ?? (SNAPSHOT_TIME ? bkkNow(new Date(SNAPSHOT_TIME)).date : first.start_date);
  const more = useMemo(
    () =>
      [...snapshotDetails().values()]
        .filter((x) => x.venueId === e.venueId && x.id !== e.id && x.endDate >= refDate)
        .sort((a, b) => a.startDate.localeCompare(b.startDate))
        .slice(0, 4),
    [e.venueId, e.id, refDate],
  );

  const calUrl = googleCalendarUrl(e, venue, pageUrl);
  const lineUrl = `https://social-plugins.line.me/lineit/share?url=${encodeURIComponent(pageUrl)}`;

  const facts = (
    <View style={{ gap: 14 }}>
      <Fact k="วันที่" v={dateText} sub={time} />
      <Fact k="ที่ไหน" v={[e.zone, venue].filter(Boolean).join(', ')} sub={e.station || undefined} link={`/venue/${encodeURIComponent(e.venueId)}`} />
      <Fact k="ราคา" v={price} sub={e.registration && e.registration.length < 40 ? e.registration : undefined} />
      {artists.length > 0 && (
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <T size={15} color={W.sub} style={{ width: 64 }}>ศิลปิน</T>
          <View style={{ flex: 1, flexDirection: 'row', flexWrap: 'wrap', columnGap: 8 }}>
            {artists.slice(0, 6).map((a, i) =>
              a.id ? (
                <Link key={a.name} href={`/artist/${encodeURIComponent(a.id)}`}>
                  <T w={600} size={15} color={W.accent}>{a.name}{i < Math.min(artists.length, 6) - 1 ? ',' : ''}</T>
                </Link>
              ) : (
                <T key={a.name} w={600} size={15}>{a.name}{i < Math.min(artists.length, 6) - 1 ? ',' : ''}</T>
              ),
            )}
            {artists.length > 6 && <T size={15} color={W.sub}>และอีก {artists.length - 6}</T>}
          </View>
        </View>
      )}
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: W.bg }}>
      <ResponsiveStyle />
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 110 }}>
        <SiteHeader />
        <View role="main" style={{ width: '100%', maxWidth: W.max, alignSelf: 'center', paddingHorizontal: W.gutter, paddingTop: 18 }}>
          {/* เส้นทางหน้า */}
          <View role="navigation" aria-label="breadcrumb" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 16 }}>
            <Link href="/"><T size={14} color={W.sub}>หน้าแรก</T></Link>
            <T size={14} color={W.sub}>›</T>
            <Link href={`/venue/${encodeURIComponent(e.venueId)}`}><T size={14} color={W.sub}>{venue}</T></Link>
            <T size={14} color={W.sub}>›</T>
            <T size={14} color={W.sub} numberOfLines={1} style={{ flexShrink: 1 }}>{e.name}</T>
          </View>

          <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 48, rowGap: 24, alignItems: 'flex-start' }}>
            {/* คอลัมน์หลัก */}
            <View style={{ flexGrow: 999, flexShrink: 1, flexBasis: 560, minWidth: 0 }}>
              <View style={{ width: '100%', aspectRatio: 16 / 9, borderRadius: 18, overflow: 'hidden', backgroundColor: POSTER[groupOf(e)] }}>
                <Image source={e.imageUrl} contentFit="cover" transition={200} style={{ width: '100%', height: '100%' }} accessibilityLabel={`รูปปกงาน ${e.name}`} />
              </View>

              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 18 }}>
                {status && <Tag bg={status.live ? W.greenSoft : W.soft} fg={status.live ? W.green : W.ink}>{status.live ? '● ' : ''}{status.text}</Tag>}
                <Tag>{category}</Tag>
                <Tag>{price}</Tag>
                {daysLeft != null && daysLeft >= 1 && daysLeft <= 14 && <Tag bg={W.accentSoft} fg={W.accentInk}>เหลืออีก {daysLeft} วัน</Tag>}
              </View>

              <T w={800} size={34} role="heading" aria-level={1} style={{ marginTop: 10, lineHeight: 44, letterSpacing: -0.5 }}>{e.name}</T>
              <T size={17} color={W.sub} style={{ marginTop: 6, lineHeight: 26 }}>
                {category}ที่ {[e.zone, venue].filter(Boolean).join(' ')} · {dateText}
              </T>

              {/* ข้อมูลหลัก + ปุ่ม บนมือถืออยู่ตรงนี้ บนจอคอมอยู่คอลัมน์ขวา */}
              <NarrowOnly style={{ marginTop: 20, borderWidth: 1.5, borderColor: W.ink, borderRadius: 18, padding: 18, gap: 16 }}>
                {facts}
                <ActionLinks calUrl={calUrl} lineUrl={lineUrl} onShare={onShare} copied={copied} />
              </NarrowOnly>

              {tips.length > 0 && (
                <Section title="ก่อนไปควรรู้">
                  {tips.map((t) => (
                    <View key={t} style={{ flexDirection: 'row', gap: 10 }}>
                      <T size={16} color={W.accent}>•</T>
                      <T size={16} style={{ flex: 1, lineHeight: 27 }}>{t}</T>
                    </View>
                  ))}
                </Section>
              )}

              {calendar ? (
                <Section title={`วันที่จัด · ${calTitle}`}>
                  <View style={{ maxWidth: 560, flexDirection: 'row', flexWrap: 'wrap' }}>
                    {['จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส', 'อา'].map((d) => (
                      <View key={d} style={{ width: `${100 / 7}%`, padding: 3 }}>
                        <T w={600} size={13} color={W.sub} style={{ textAlign: 'center' }}>{d}</T>
                      </View>
                    ))}
                    {calendar.map((c) => (
                      <View key={c.d} style={{ width: `${100 / 7}%`, padding: 3 }}>
                        <View style={{ borderRadius: 8, paddingVertical: 7, backgroundColor: c.today ? W.accent : c.on ? W.soft : 'transparent' }}>
                          <T w={c.today ? 700 : 500} size={14} color={c.today ? '#FFFFFF' : c.on ? W.ink : '#B5B2AC'} style={{ textAlign: 'center' }}>{c.n}</T>
                        </View>
                      </View>
                    ))}
                  </View>
                  <T size={13} color={W.sub}>สีเทา = วันที่งานเปิด{today ? ' · สีส้ม = วันนี้' : ''}</T>
                </Section>
              ) : e.times.length > 1 ? (
                <Section title="รอบทั้งหมด">
                  {e.times.map((t, i) => (
                    <View key={`${t.start_date}-${i}`} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingVertical: 10, borderBottomWidth: 1, borderColor: W.line, opacity: today && t.end_date < today ? 0.45 : 1 }}>
                      <T w={600} size={15}>{t.start_date === t.end_date ? thaiDate(t.start_date) : `${thaiDate(t.start_date)} – ${thaiDate(t.end_date)}`}</T>
                      <T size={15} color={W.sub}>{timeText(t.start_time, t.end_time)}</T>
                    </View>
                  ))}
                </Section>
              ) : null}

              <Section title="การเดินทาง">
                <T size={16} style={{ lineHeight: 27 }}>
                  {[e.zone, venue].filter(Boolean).join(', ')}
                  {e.station ? `\nใกล้ ${e.station}` : ''}
                </T>
                <Pressable onPress={() => open(mapsUrl(e))} accessibilityRole="link" style={{ alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center' }}>
                  <T w={600} size={15} color={W.accent}>เปิดเส้นทางใน Google Maps ↗</T>
                </Pressable>
              </Section>

              {!!e.description && (
                <Section title="เกี่ยวกับงาน">
                  <T size={17} style={{ lineHeight: 30, maxWidth: 720 }}>{e.description}</T>
                </Section>
              )}

              <T size={14} color={W.sub} style={{ marginTop: 18, lineHeight: 22 }}>
                {e.organizer ? `จัดโดย ${e.organizer} · ` : ''}ข้อมูลจาก {host(e.sourceUrl) || 'ต้นทาง'}
                {e.checkedOn ? ` · ตรวจล่าสุด ${thaiDate(e.checkedOn)}` : ''} · ส่วนที่ต้นทางไม่ระบุจะไม่แสดง
              </T>
            </View>

            {/* คอลัมน์ขวา (จอคอม) */}
            <WideOnly style={{ flexGrow: 1, flexShrink: 1, flexBasis: 340, minWidth: 0 }}>
              <View style={{ borderWidth: 1.5, borderColor: W.ink, borderRadius: 18, padding: 24, gap: 18 }}>
                {facts}
                {!!e.ticketUrl && !ended && <BigButton primary onPress={() => open(e.ticketUrl)}>{buyLabel} ↗</BigButton>}
                <BigButton onPress={() => open(mapsUrl(e))}>นำทางด้วย Google Maps</BigButton>
                <ActionLinks calUrl={calUrl} lineUrl={lineUrl} onShare={onShare} copied={copied} />
                <T size={13} color={W.sub}>Near & GO ไม่ได้ขายบัตรเอง ปุ่มนี้พาไปหน้าของผู้จัด</T>
              </View>
            </WideOnly>
          </View>

          {more.length > 0 && (
            <View style={{ marginTop: 48, borderTopWidth: 2, borderColor: W.ink, paddingTop: 14 }}>
              <T w={700} size={22} role="heading" aria-level={2} style={{ marginBottom: 16 }}>งานอื่นใน{venue}ช่วงนี้</T>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -10 }}>
                {more.map((m) => (
                  <View key={m.id} style={{ flexGrow: 1, flexBasis: 240, maxWidth: 400, padding: 10 }}>
                    <Link href={`/event/${encodeURIComponent(m.id)}`}>
                      <View style={{ gap: 6, width: '100%' }}>
                        <View style={{ width: '100%', aspectRatio: 4 / 3, borderRadius: 12, overflow: 'hidden', backgroundColor: POSTER[groupOf(m)] }}>
                          <Image source={m.imageUrl} contentFit="cover" style={{ width: '100%', height: '100%' }} accessibilityLabel={`รูปปกงาน ${m.name}`} />
                        </View>
                        <T w={600} size={13} color={W.accent}>{m.startDate > refDate ? `เริ่ม ${thaiDate(m.startDate)}` : `ถึง ${thaiDate(m.endDate)}`}</T>
                        <T w={600} size={16} numberOfLines={2} style={{ lineHeight: 22 }}>{m.name}</T>
                        <T size={14} color={W.sub} numberOfLines={1}>{[m.zone, priceLabel(m).text].filter(Boolean).join(' · ')}</T>
                      </View>
                    </Link>
                  </View>
                ))}
              </View>
            </View>
          )}
        </View>
      </ScrollView>

      {/* ปุ่มล่างจอ (มือถือ) */}
      <NarrowOnly style={{ position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: W.bg, borderTopWidth: 1, borderColor: W.line, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 18, flexDirection: 'row', gap: 8 }}>
        <View style={{ flex: 1 }}>
          <BigButton onPress={() => open(mapsUrl(e))}>นำทาง</BigButton>
        </View>
        {!!e.ticketUrl && !ended && (
          <View style={{ flex: 1.4 }}>
            <BigButton primary onPress={() => open(e.ticketUrl)}>{e.isFree ? 'จอง / ลงทะเบียน ↗' : 'ซื้อบัตร ↗'}</BigButton>
          </View>
        )}
      </NarrowOnly>
    </View>
  );
}

function Fact({ k, v, sub, link }: { k: string; v: string; sub?: string; link?: string }) {
  const main = <T w={600} size={15} style={{ lineHeight: 22 }}>{v}</T>;
  return (
    <View style={{ flexDirection: 'row', gap: 12 }}>
      <T size={15} color={W.sub} style={{ width: 64, lineHeight: 22 }}>{k}</T>
      <View style={{ flex: 1, minWidth: 0 }}>
        {link ? <Link href={link}>{main}</Link> : main}
        {!!sub && <T size={14} color={W.sub} style={{ lineHeight: 21 }}>{sub}</T>}
      </View>
    </View>
  );
}

function Tag({ children, bg = W.soft, fg = W.ink }: { children: ReactNode; bg?: string; fg?: string }) {
  return (
    <View style={{ backgroundColor: bg, borderRadius: 6, paddingHorizontal: 10, paddingVertical: 3 }}>
      <T w={600} size={14} color={fg}>{children}</T>
    </View>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={{ marginTop: 32, borderTopWidth: 2, borderColor: W.ink, paddingTop: 14, gap: 10 }}>
      <T w={700} size={22} role="heading" aria-level={2}>{title}</T>
      {children}
    </View>
  );
}

function BigButton({ children, onPress, primary }: { children: ReactNode; onPress: () => void; primary?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="link"
      style={(state) => {
        // react-native-web ส่ง hovered มาด้วย
        const hovered = (state as { hovered?: boolean }).hovered;
        return {
        minHeight: 50,
        borderRadius: 12,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: 14,
        backgroundColor: primary ? W.accent : hovered ? W.soft : W.bg,
        borderWidth: primary ? 0 : 1.5,
        borderColor: W.ink,
        opacity: primary && hovered ? 0.9 : 1,
      };
      }}
    >
      <T w={600} size={16} color={primary ? '#FFFFFF' : W.ink} style={{ textAlign: 'center' }}>{children}</T>
    </Pressable>
  );
}

function ActionLinks({ calUrl, lineUrl, onShare, copied }: { calUrl: string; lineUrl: string; onShare: () => void; copied: boolean }) {
  const btn = (label: string, onPress: () => void) => (
    <Pressable
      key={label}
      onPress={onPress}
      accessibilityRole="button"
      style={{ flexGrow: 1, flexBasis: 100, minHeight: 44, borderRadius: 10, borderWidth: 1, borderColor: '#CFCBC5', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 }}
    >
      <T w={600} size={14}>{label}</T>
    </Pressable>
  );
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {btn('เพิ่มลงปฏิทิน', () => open(calUrl))}
      {btn('ส่งใน LINE', () => open(lineUrl))}
      {btn(copied ? 'คัดลอกลิงก์แล้ว' : 'แชร์', onShare)}
    </View>
  );
}

/** ลิงก์เพิ่มลง Google Calendar (ไม่ต้องใช้ระบบหลังบ้าน) */
function googleCalendarUrl(e: EventDetail, venue: string, pageUrl: string) {
  const first = e.times[0];
  const last = e.times[e.times.length - 1];
  const ymd = (d: string) => d.replace(/-/g, '');
  const hm = (t: string) => t.replace(':', '') + '00';
  let dates: string;
  if (first.start_date === last.end_date && first.start_time) {
    const end = first.end_time && first.end_time !== '00:00' ? first.end_time : first.start_time;
    dates = `${ymd(first.start_date)}T${hm(first.start_time)}/${ymd(first.start_date)}T${hm(end)}`;
  } else {
    dates = `${ymd(first.start_date)}/${ymd(addDays(last.end_date, 1))}`;
  }
  const q = new URLSearchParams({
    action: 'TEMPLATE',
    text: e.name,
    dates,
    ctz: 'Asia/Bangkok',
    location: [e.zone, venue].filter(Boolean).join(', '),
    details: `${pageUrl}`,
  });
  return `https://calendar.google.com/calendar/render?${q.toString()}`;
}
