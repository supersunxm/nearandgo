import { Image } from 'expo-image';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { t } from '../../i18n';
import type { EventItem } from '../../lib/events';
import { type BkkNow, thaiDate, whenText } from '../../lib/time';
import { venueAlt, venueTitle, venueTypeLong, type Venue } from '../../lib/venues';
import { T } from '../T';
import { Button, CardGrid, Empty, EventCard, EventLine, Page, PageTitle, SectionHead } from './kit';
import { NarrowOnly, WideOnly } from './MobileOnly';
import { W } from './theme';

export type HereRow = { e: EventItem; live: boolean; today: boolean; d: string | null };

/** หน้าสถานที่บนเว็บ: วันนี้ที่นี่มีอะไร + งานที่จะถึง (สำหรับคนค้น "ชื่อห้าง + งานวันนี้") */
export function VenuePageWeb({ v, rows, now, onShare, copied, onMaps, onWebsite }: {
  v: Venue; rows: HereRow[]; now: BkkNow; onShare: () => void; copied: boolean; onMaps: () => void; onWebsite: () => void;
}) {
  const today = rows.filter((r) => r.today);
  const later = rows.filter((r) => !r.today);
  const facts = (
    <View style={{ gap: 14 }}>
      {!!v.address && <Fact k={t('ที่อยู่')} v={v.address} />}
      {!!v.district && <Fact k={t('เขต')} v={v.district} />}
      {!!v.station && <Fact k={t('เดินทาง')} v={v.station} />}
      {!!v.hours && <Fact k={t('เวลาเปิด')} v={v.hours} />}
    </View>
  );
  const actions = (
    <View style={{ gap: 8 }}>
      <Button primary onPress={onMaps}>{t('นำทางด้วย Google Maps')}</Button>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {!!v.website && <View style={{ flex: 1 }}><Button small onPress={onWebsite}>{t('เว็บไซต์')} ↗</Button></View>}
        <View style={{ flex: 1 }}><Button small onPress={onShare}>{copied ? t('คัดลอกลิงก์แล้ว') : t('แชร์')}</Button></View>
      </View>
    </View>
  );

  return (
    <Page>
      <PageTitle
        crumbs={[['/', t('หน้าแรก')], ['/venues', t('ห้าง & สถานที่')]]}
        title={venueTitle(v)}
        sub={[venueTypeLong(v.type), venueAlt(v), v.district].filter(Boolean).join(' · ')}
      />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 40, rowGap: 0, alignItems: 'flex-start', marginTop: 8 }}>
        <View style={{ flexGrow: 999, flexShrink: 1, flexBasis: 560, minWidth: 0 }}>
          {!!v.imageUrl && (
            <View style={{ width: '100%', aspectRatio: 21 / 9, borderRadius: 16, overflow: 'hidden', backgroundColor: W.soft, marginTop: 12 }}>
              <Image source={v.imageUrl} contentFit="cover" style={{ width: '100%', height: '100%' }} accessibilityLabel={t('รูปของ {name}', { name: venueTitle(v) })} />
            </View>
          )}
          <NarrowOnly style={{ marginTop: 18, borderWidth: 1.5, borderColor: W.edge, borderRadius: 16, padding: 18, gap: 16 }}>
            {facts}
            {actions}
          </NarrowOnly>

          <SectionHead title={t('วันนี้ที่{name}', { name: venueTitle(v) })} right={t('{n} งาน', { n: today.length })} note={thaiDate(now.date)} />
          {today.length ? (
            <CardGrid>
              {today.map(({ e }) => {
                const w = whenText(e, now);
                return <EventCard key={e.id} e={e} when={w.text} live={w.live} />;
              })}
            </CardGrid>
          ) : (
            <Empty title={t('วันนี้ยังไม่มีงานที่{name}', { name: venueTitle(v) })} note={later.length ? t('ดูงานที่จะถึงด้านล่าง') : undefined} />
          )}

          <SectionHead title={t('งานที่จะถึง')} right={t('{n} งาน', { n: later.length })} />
          {later.length ? (
            <View style={{ marginHorizontal: -10 }}>
              {later.map(({ e, d }) => {
                const w = whenText(e, now);
                return <EventLine key={e.id} e={e} date={d} when={w.text} where={e.zone || undefined} />;
              })}
            </View>
          ) : (
            <Empty title={t('ยังไม่มีงานที่ประกาศล่วงหน้า')} />
          )}
        </View>

        <WideOnly style={{ flexGrow: 1, flexShrink: 1, flexBasis: 320, minWidth: 0, marginTop: 12 }}>
          <View style={{ borderWidth: 1.5, borderColor: W.edge, borderRadius: 16, padding: 22, gap: 18 }}>
            {facts}
            {actions}
          </View>
        </WideOnly>
      </View>
      <T size={13} color={W.sub} style={{ marginTop: 18 }}>
        {t('ข้อมูลสถานที่จากเว็บของสถานที่นั้นเอง · เวลาเปิดอาจเปลี่ยนตามช่วงเทศกาล ควรเช็กกับต้นทางก่อนไป')}
      </T>
    </Page>
  );
}

export function Fact({ k, v, children }: { k: string; v?: string; children?: ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', gap: 12 }}>
      <T size={15} color={W.sub} style={{ width: 72, lineHeight: 22 }}>{k}</T>
      <View style={{ flex: 1, minWidth: 0 }}>
        {v ? <T w={600} size={15} style={{ lineHeight: 22 }}>{v}</T> : children}
      </View>
    </View>
  );
}

/** หน้าศิลปินบนเว็บ: ตารางงาน (สำหรับคนค้น "ชื่อศิลปิน + ตารางงาน") */
export function ArtistPageWeb({ name, genre, aka, photo, schedule, now, links, onShare, copied }: {
  name: string; genre: string | null; aka: string[]; photo: string;
  schedule: { e: EventItem; w: { text: string; live: boolean }; d: string | null }[];
  now: BkkNow; links: { key: string; label: string; onPress: () => void }[]; onShare: () => void; copied: boolean;
}) {
  const live = schedule.filter((x) => x.w.live).length;
  return (
    <Page>
      <PageTitle crumbs={[['/', t('หน้าแรก')], ['/artists', t('ศิลปิน')]]} title={t('{name} ตารางงาน', { name })} sub={[genre, ...aka].filter(Boolean).join(' · ')} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 40, alignItems: 'flex-start', marginTop: 8 }}>
        <View style={{ flexGrow: 999, flexShrink: 1, flexBasis: 560, minWidth: 0 }}>
          <SectionHead
            title={t('งานที่จะถึง')}
            right={schedule.length ? (live ? t('กำลังจัด {live} · ทั้งหมด {n} งาน', { live, n: schedule.length }) : t('{n} งาน', { n: schedule.length })) : ''}
            note={t('อัปเดต {d} · แสดงเฉพาะงานที่ยังไม่จบ', { d: thaiDate(now.date) })}
          />
          {schedule.length ? (
            <View style={{ marginHorizontal: -10 }}>
              {schedule.map(({ e, w, d }) => (
                <EventLine key={e.id} e={e} date={d} when={w.text} live={w.live} />
              ))}
            </View>
          ) : (
            <Empty title={t('ตอนนี้ยังไม่มีงานที่จะถึงของ {name}', { name })} note={t('งานใหม่จะขึ้นที่นี่ทันทีที่ผู้จัดประกาศ')} />
          )}
        </View>
        <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 300, minWidth: 0, marginTop: 36 }}>
          <View style={{ borderWidth: 1.5, borderColor: W.edge, borderRadius: 16, padding: 20, gap: 16, alignItems: 'stretch' }}>
            <View style={{ flexDirection: 'row', gap: 14, alignItems: 'center' }}>
              <View style={{ width: 88, height: 88, borderRadius: 44, overflow: 'hidden', backgroundColor: W.soft, alignItems: 'center', justifyContent: 'center' }}>
                {photo ? (
                  <Image source={photo} contentFit="cover" contentPosition="top" style={{ width: 88, height: 88 }} accessibilityLabel={t('รูปของ {name}', { name })} />
                ) : (
                  <T w={800} size={32} color={W.sub}>{name.trim().slice(0, 1).toUpperCase()}</T>
                )}
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <T w={700} size={18}>{name}</T>
                {!!genre && <T size={14} color={W.sub}>{genre}</T>}
              </View>
            </View>
            {links.map((l) => (
              <Button key={l.key} small onPress={l.onPress}>{l.label} ↗</Button>
            ))}
            <Button small onPress={onShare}>{copied ? t('คัดลอกลิงก์แล้ว') : t('แชร์ตารางงานนี้')}</Button>
          </View>
        </View>
      </View>
      <T size={13} color={W.sub} style={{ marginTop: 18 }}>
        {t('ตารางงานรวบรวมจากประกาศของผู้จัดและสถานที่ · เวลาอาจเปลี่ยน ควรเช็กกับต้นทางก่อนไป')}
      </T>
    </Page>
  );
}
