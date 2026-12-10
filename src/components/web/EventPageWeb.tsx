import { Image } from 'expo-image';
import { useMemo, type ReactNode } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { getLocale, Link, num, t } from '../../i18n';
import { snapshotDetails, type EventDetail } from '../../lib/detail';
import { groupOf, priceLabel, venueName } from '../../lib/events';
import { daysBetween, host, mapsUrl, mergeArtists, open, timeText } from '../../lib/eventView';
import { SNAPSHOT_TIME } from '../../lib/snapshot';
import { POSTER } from '../../lib/theme';
import { bkkNow, runsOn, statusToday, thaiDate, type BkkNow } from '../../lib/time';
import { CoverImage } from '../CoverImage';
import { T } from '../T';
import { dx, NarrowOnly, ResponsiveStyle, WideOnly } from './MobileOnly';
import { SiteHeader } from './SiteHeader';
import { W } from './theme';

type Props = { e: EventDetail; now: BkkNow | null; pageUrl: string; onShare: () => void; copied: boolean };

const MONTHS_TH = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'];
const MONTHS_EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const iso = (ms: number) => new Date(ms).toISOString().slice(0, 10);
const addDays = (d: string, n: number) => iso(Date.parse(d) + n * 86400_000);

/** หน้ารายละเอียดงานบนเว็บ: จอคอม 2 คอลัมน์ มือถือเรียงลงมา (ตาม mockup แบบแรก) */
export function EventPageWeb({ e, now, pageUrl, onShare, copied }: Props) {
  const venue = venueName(e.venueId, e.venue);
  const first = e.times[0];
  const last = e.times[e.times.length - 1];
  const today = now?.date ?? null;
  const ended = !!today && last.end_date < today;
  const label = priceLabel(e);
  const price =
    e.priceMin != null && e.priceMax != null && e.priceMax > e.priceMin
      ? t('{a} – {b} บาท', { a: num(e.priceMin), b: num(e.priceMax) })
      : label.text;
  const sameDay = first.start_date === last.end_date;
  const dateText = sameDay ? thaiDate(first.start_date) : `${thaiDate(first.start_date)} – ${thaiDate(last.end_date)}`;
  const daily = e.times.length === 1 && first.start_date !== first.end_date;
  const time = daily && (first.start_time || first.end_time) ? t('ทุกวัน {time}', { time: timeText(first.start_time, first.end_time) }) : timeText(first.start_time, first.end_time);
  const artists = mergeArtists(e.artists, e.artistLinks);
  const category = t(e.category.split('/')[0]);
  const buyLabel = e.isFree ? t('จอง / ลงทะเบียนที่หน้าผู้จัด') : t('ซื้อบัตรที่หน้าผู้จัด');

  // ป้ายสถานะ คำนวณหลังเปิดหน้าเท่านั้น (หน้าเว็บสร้างไว้ล่วงหน้า เวลาตอนนั้นไม่ใช่ตอนนี้)
  const status = useMemo(() => {
    if (!now || !today) return null;
    if (runsOn(e, today)) {
      const s = statusToday(e, now);
      if (s.kind === 'live') return { text: s.text, live: true };
      if (s.kind === 'later') return { text: t('วันนี้ {s}', { s: s.text }), live: false };
      if (s.kind === 'allday') return { text: t('มีวันนี้'), live: true };
      return { text: t('วันนี้จบแล้ว'), live: false };
    }
    if (last.end_date < today) return { text: t('งานนี้จบไปแล้ว'), live: false };
    const next = e.times.map((x) => (x.start_date > today ? x.start_date : null)).find(Boolean) ?? first.start_date;
    const n = daysBetween(today, next);
    return { text: n === 1 ? t('เริ่มพรุ่งนี้') : t('เริ่ม {d} · อีก {n} วัน', { d: thaiDate(next), n }), live: false };
  }, [e, now, today, first.start_date, last.end_date]);
  const daysLeft = today && !ended && first.start_date <= today ? daysBetween(today, last.end_date) : null;

  // ก่อนไปควรรู้: ข้อความจากต้นทางที่ช่วยตัดสินใจ
  const tips: string[] = [];
  if (e.registration) tips.push(e.registration);
  const note = e.priceNote.trim();
  if (note && note !== price && note !== 'ฟรี' && !/ไม่ระบุ/.test(note) && note !== e.registration) tips.push(note);
  if (first.start_time || first.end_time) tips.push(`${daily ? t('เปิดทุกวัน') : t('เวลา')} ${timeText(first.start_time, first.end_time)}${sameDay ? '' : ` ${t('ถึง {d}', { d: thaiDate(last.end_date) })}`}`);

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
    const th = getLocale() === 'th';
    const MONTHS = th ? MONTHS_TH : MONTHS_EN;
    const y = Number(last.end_date.slice(0, 4)) + (th ? 543 : 0);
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
      <Fact k={t('วันที่')} v={dateText} sub={time} />
      <Fact k={t('ที่ไหน')} v={[e.zone, venue].filter(Boolean).join(', ')} sub={e.station || undefined} link={`/venue/${encodeURIComponent(e.venueId)}`} />
      <Fact k={t('ราคา')} v={price} sub={e.registration && e.registration.length < 40 ? e.registration : undefined} />
      {artists.length > 0 && (
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <T size={15} color={W.sub} style={{ width: 64 }}>{t('ศิลปิน')}</T>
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
            {artists.length > 6 && <T size={15} color={W.sub}>{t('และอีก {n}', { n: artists.length - 6 })}</T>}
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
        <View role="main" {...dx({ nagWrap: '1' })} style={{ width: '100%', maxWidth: W.max, alignSelf: 'center', paddingHorizontal: W.gutter, paddingTop: 18 }}>
          {/* เส้นทางหน้า */}
          <View role="navigation" aria-label="breadcrumb" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 16 }}>
            <Link href="/"><T size={14} color={W.sub}>{t('หน้าแรก')}</T></Link>
            <T size={14} color={W.sub}>›</T>
            <Link href={`/venue/${encodeURIComponent(e.venueId)}`}><T size={14} color={W.sub}>{venue}</T></Link>
            <T size={14} color={W.sub}>›</T>
            <T size={14} color={W.sub} numberOfLines={1} style={{ flexShrink: 1 }}>{e.name}</T>
          </View>

          <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 48, rowGap: 24, alignItems: 'flex-start' }}>
            {/* คอลัมน์หลัก */}
            <View style={{ flexGrow: 999, flexShrink: 1, flexBasis: 560, minWidth: 0 }}>
              <View {...dx({ nagCover: '1' })}>
                <CoverImage uri={e.imageUrl} alt={e.name} bg={POSTER[groupOf(e)]} style={{ width: '100%', aspectRatio: 16 / 9, borderRadius: 18 }} />
              </View>

              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 18 }}>
                {status && <Tag bg={status.live ? W.greenSoft : W.soft} fg={status.live ? W.green : W.ink}>{status.live ? '● ' : ''}{status.text}</Tag>}
                <Tag>{category}</Tag>
                <Tag>{price}</Tag>
                {daysLeft != null && daysLeft >= 1 && daysLeft <= 14 && <Tag bg={W.accentSoft} fg={W.accentInk}>{t('เหลืออีก {n} วัน', { n: daysLeft })}</Tag>}
              </View>

              <T w={800} size={34} role="heading" aria-level={1} style={{ marginTop: 10, lineHeight: 44, letterSpacing: -0.5 }}>{e.name}</T>
              <T size={17} color={W.sub} style={{ marginTop: 6, lineHeight: 26 }}>
                {t('{cat}ที่ {place}', { cat: category, place: [e.zone, venue].filter(Boolean).join(' ') })} · {dateText}
              </T>

              {/* ข้อมูลหลัก + ปุ่ม บนมือถืออยู่ตรงนี้ บนจอคอมอยู่คอลัมน์ขวา */}
              <NarrowOnly style={{ marginTop: 20, borderWidth: 1.5, borderColor: W.edge, borderRadius: 18, padding: 18, gap: 16 }}>
                {facts}
                <ActionLinks calUrl={calUrl} lineUrl={lineUrl} onShare={onShare} copied={copied} />
              </NarrowOnly>

              {tips.length > 0 && (
                <Section title={t('ก่อนไปควรรู้')}>
                  {tips.map((tip) => (
                    <View key={tip} style={{ flexDirection: 'row', gap: 10 }}>
                      <T size={16} color={W.accent}>•</T>
                      <T size={16} style={{ flex: 1, lineHeight: 27 }}>{tip}</T>
                    </View>
                  ))}
                </Section>
              )}

              {calendar ? (
                <Section title={`${t('วันที่จัด')} · ${calTitle}`}>
                  <View style={{ maxWidth: 560, flexDirection: 'row', flexWrap: 'wrap' }}>
                    {(getLocale() === 'th' ? ['จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส', 'อา'] : ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su']).map((d) => (
                      <View key={d} style={{ width: `${100 / 7}%`, padding: 3 }}>
                        <T w={600} size={13} color={W.sub} style={{ textAlign: 'center' }}>{d}</T>
                      </View>
                    ))}
                    {calendar.map((c) => (
                      <View key={c.d} style={{ width: `${100 / 7}%`, padding: 3 }}>
                        <View style={{ borderRadius: 8, paddingVertical: 7, backgroundColor: c.today ? W.lime : c.on ? W.soft : 'transparent' }}>
                          <T w={c.today ? 700 : 500} size={14} color={c.today ? W.onLime : c.on ? W.ink : W.faint} style={{ textAlign: 'center' }}>{c.n}</T>
                        </View>
                      </View>
                    ))}
                  </View>
                  <T size={13} color={W.sub}>{t('สีเทา = วันที่งานเปิด')}{today ? ` · ${t('สีไลม์ = วันนี้')}` : ''}</T>
                </Section>
              ) : e.times.length > 1 ? (
                <Section title={t('รอบทั้งหมด')}>
                  {e.times.map((x, i) => (
                    <View key={`${x.start_date}-${i}`} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingVertical: 10, borderBottomWidth: 1, borderColor: W.line, opacity: today && x.end_date < today ? 0.45 : 1 }}>
                      <T w={600} size={15}>{x.start_date === x.end_date ? thaiDate(x.start_date) : `${thaiDate(x.start_date)} – ${thaiDate(x.end_date)}`}</T>
                      <T size={15} color={W.sub}>{timeText(x.start_time, x.end_time)}</T>
                    </View>
                  ))}
                </Section>
              ) : null}

              <Section title={t('การเดินทาง')}>
                <T size={16} style={{ lineHeight: 27 }}>
                  {[e.zone, venue].filter(Boolean).join(', ')}
                  {e.station ? `\n${t('ใกล้ {s}', { s: e.station })}` : ''}
                </T>
                <Pressable onPress={() => open(mapsUrl(e))} accessibilityRole="link" style={{ alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center' }}>
                  <T w={600} size={15} color={W.accent}>{t('เปิดเส้นทางใน Google Maps')} ↗</T>
                </Pressable>
              </Section>

              {!!e.description && (
                <Section title={t('เกี่ยวกับงาน')}>
                  <T size={17} style={{ lineHeight: 30, maxWidth: 720 }}>{e.description}</T>
                </Section>
              )}

              <T size={14} color={W.sub} style={{ marginTop: 18, lineHeight: 22 }}>
                {e.organizer ? `${t('จัดโดย {o}', { o: e.organizer })} · ` : ''}{t('ข้อมูลจาก {h}', { h: host(e.sourceUrl) || t('ต้นทาง') })}
                {e.checkedOn ? ` · ${t('ตรวจล่าสุด {d}', { d: thaiDate(e.checkedOn) })}` : ''} · {t('ส่วนที่ต้นทางไม่ระบุจะไม่แสดง')}
              </T>
            </View>

            {/* คอลัมน์ขวา (จอคอม) */}
            <WideOnly data={{ nagEvSide: '1' }} style={{ flexGrow: 1, flexShrink: 1, flexBasis: 340, minWidth: 0, alignSelf: 'stretch' }}>
              <View {...dx({ nagSticky: '1' })} style={{ borderWidth: 1.5, borderColor: W.edge, borderRadius: 18, padding: 24, gap: 18 }}>
                {facts}
                {!!e.ticketUrl && !ended && <BigButton primary onPress={() => open(e.ticketUrl)}>{buyLabel} ↗</BigButton>}
                <BigButton onPress={() => open(mapsUrl(e))}>{t('นำทางด้วย Google Maps')}</BigButton>
                <ActionLinks calUrl={calUrl} lineUrl={lineUrl} onShare={onShare} copied={copied} />
                <T size={13} color={W.sub}>{t('Near & GO ไม่ได้ขายบัตรเอง ปุ่มนี้พาไปหน้าของผู้จัด')}</T>
              </View>
            </WideOnly>
          </View>

          {more.length > 0 && (
            <View style={{ marginTop: 48, borderTopWidth: 2, borderColor: W.ink, paddingTop: 14 }}>
              <T w={700} size={22} role="heading" aria-level={2} style={{ marginBottom: 16 }}>{t('งานอื่นใน{venue}ช่วงนี้', { venue })}</T>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -10 }}>
                {more.map((m) => (
                  <View key={m.id} style={{ flexGrow: 1, flexBasis: 240, maxWidth: 400, padding: 10 }}>
                    <Link href={`/event/${encodeURIComponent(m.id)}`} {...dx({ nagBlock: '1', nagCard: '1' })}>
                      <View style={{ gap: 6, width: '100%' }}>
                        <View {...dx({ nagMedia: '1' })} style={{ width: '100%', aspectRatio: 4 / 3, borderRadius: 12, overflow: 'hidden', backgroundColor: POSTER[groupOf(m)] }}>
                          <Image source={m.imageUrl} contentFit="cover" style={{ width: '100%', height: '100%' }} accessibilityLabel={t('รูปปกงาน {name}', { name: m.name })} />
                        </View>
                        <T w={600} size={13} color={W.accent}>{m.startDate > refDate ? t('เริ่ม {t}', { t: thaiDate(m.startDate) }) : t('ถึง {d}', { d: thaiDate(m.endDate) })}</T>
                        <T w={600} size={16} numberOfLines={2} style={{ lineHeight: 22 }} {...dx({ nagTitle: '1' })}>{m.name}</T>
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
          <BigButton onPress={() => open(mapsUrl(e))}>{t('นำทาง')}</BigButton>
        </View>
        {!!e.ticketUrl && !ended && (
          <View style={{ flex: 1.4 }}>
            <BigButton primary onPress={() => open(e.ticketUrl)}>{e.isFree ? t('จอง / ลงทะเบียน') : t('ซื้อบัตร')} ↗</BigButton>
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
        backgroundColor: primary ? W.solid : hovered ? W.wash : W.card,
        borderWidth: 1.5,
        borderColor: primary ? W.solid : W.edge,
        opacity: primary && hovered ? 0.9 : 1,
      };
      }}
    >
      <T w={600} size={16} color={primary ? W.onSolid : W.ink} style={{ textAlign: 'center' }}>{children}</T>
    </Pressable>
  );
}

function ActionLinks({ calUrl, lineUrl, onShare, copied }: { calUrl: string; lineUrl: string; onShare: () => void; copied: boolean }) {
  const btn = (label: string, onPress: () => void) => (
    <Pressable
      key={label}
      onPress={onPress}
      accessibilityRole="button"
      style={{ flexGrow: 1, flexBasis: 100, minHeight: 44, borderRadius: 10, borderWidth: 1, borderColor: W.edge2, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 }}
    >
      <T w={600} size={14}>{label}</T>
    </Pressable>
  );
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {btn(t('เพิ่มลงปฏิทิน'), () => open(calUrl))}
      {btn(t('ส่งใน LINE'), () => open(lineUrl))}
      {btn(copied ? t('คัดลอกลิงก์แล้ว') : t('แชร์'), onShare)}
    </View>
  );
}

/** ลิงก์เพิ่มลง Google Calendar (ไม่ต้องใช้ระบบหลังบ้าน) */
function googleCalendarUrl(e: EventDetail, venue: string, pageUrl: string) {
  const first = e.times[0];
  const last = e.times[e.times.length - 1];
  const ymd = (d: string) => d.replace(/-/g, '');
  const hm = (s: string) => s.replace(':', '') + '00';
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
