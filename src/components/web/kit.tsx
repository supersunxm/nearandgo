import { Image } from 'expo-image';
import type { ReactNode } from 'react';
import { Platform, Pressable, ScrollView, TextInput, View, type TextStyle, type ViewStyle } from 'react-native';
import { Link, t } from '../../i18n';
import { groupOf, priceLabel, venueName, type EventItem } from '../../lib/events';
import { monthNames } from '../../lib/time';
import { POSTER } from '../../lib/theme';
import { SearchIcon } from '../Icon';
import { T } from '../T';
import { LanguageSwitch } from './LanguageSwitch';
import { dx } from './MobileOnly';
import { W } from './theme';

/**
 * ชิ้นส่วนหน้าเว็บแบบใหม่ (ตาม mockup แบบแรก) ใช้ร่วมกันทุกหน้า
 * พื้นขาว ตัวอักษรเข้ม สีเน้นสีเดียว เส้นดำหนาเหนือหัวข้อ
 */

/** โครงหน้า: เลื่อนได้ทั้งหน้า เนื้อหากว้างไม่เกิน 1240 และมีส่วนท้าย */
export function Page({ children, bottomBar }: { children: ReactNode; bottomBar?: ReactNode }) {
  return (
    <View style={{ flex: 1, backgroundColor: W.bg }}>
      <ScrollView style={{ flex: 1 }} keyboardShouldPersistTaps="handled">
        <View role="main" {...dx({ nagWrap: '1' })} style={{ width: '100%', maxWidth: W.max, alignSelf: 'center', paddingHorizontal: W.gutter, paddingTop: 20, paddingBottom: bottomBar ? 110 : 24 }}>
          {children}
          <Footer />
        </View>
      </ScrollView>
      {bottomBar}
    </View>
  );
}

function Footer() {
  return (
    <View role="contentinfo" style={{ marginTop: 56, borderTopWidth: 1, borderColor: W.line, paddingTop: 18, gap: 6 }}>
      <T w={800} size={17}>
        Near&GO
      </T>
      <T size={13} color={W.sub} style={{ lineHeight: 20, maxWidth: 640 }}>
        {t('รวมงานในห้าง หอศิลป์ คอนเสิร์ต และงานฟรีในกรุงเทพฯ ข้อมูลรวบรวมจากประกาศของผู้จัดและสถานที่ ควรเช็กกับต้นทางก่อนไป')}
      </T>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 16, marginTop: 4 }}>
        {[
          ['/', t('งานวันนี้')],
          ['/venues', t('ห้าง & สถานที่')],
          ['/artists', t('ศิลปิน')],
          ['/map', t('แผนที่')],
          ['/search', t('ค้นหา')],
        ].map(([href, label]) => (
          <Link key={href} href={href}>
            <T size={13} color={W.sub} style={{ lineHeight: 28 }}>{label}</T>
          </Link>
        ))}
      </View>
      <View style={{ marginTop: 4, alignSelf: 'flex-start' }}>
        <LanguageSwitch />
      </View>
    </View>
  );
}

/** หัวหน้า: ชื่อ (h1) คำอธิบาย และปุ่มด้านขวา */
export function PageTitle({ title, sub, right, crumbs }: { title: string; sub?: string; right?: ReactNode; crumbs?: [string, string][] }) {
  return (
    <View style={{ gap: 6 }}>
      {crumbs && (
        <View role="navigation" aria-label="breadcrumb" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 6 }}>
          {crumbs.map(([href, label], i) => (
            <View key={href} style={{ flexDirection: 'row', gap: 6 }}>
              {i > 0 && <T size={14} color={W.sub}>›</T>}
              <Link href={href}>
                <T size={14} color={W.sub}>{label}</T>
              </Link>
            </View>
          ))}
        </View>
      )}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12 }}>
        <View style={{ flexShrink: 1, minWidth: 0, gap: 4 }}>
          <T w={800} size={34} role="heading" aria-level={1} style={{ lineHeight: 44, letterSpacing: -0.5 }}>{title}</T>
          {!!sub && <T size={16} color={W.sub} style={{ lineHeight: 24 }}>{sub}</T>}
        </View>
        {right}
      </View>
    </View>
  );
}

/** หัวข้อส่วน: เส้นดำหนาด้านบน + h2 + ข้อความด้านขวา */
export function SectionHead({ title, right, note }: { title: string; right?: ReactNode; note?: string }) {
  return (
    <View style={{ marginTop: 36, borderTopWidth: 2, borderColor: W.ink, paddingTop: 12, marginBottom: 14, gap: 2 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 12 }}>
        <T w={700} size={22} role="heading" aria-level={2} style={{ lineHeight: 32, flexShrink: 1 }}>{title}</T>
        {typeof right === 'string' ? <T size={14} color={W.sub}>{right}</T> : right}
      </View>
      {!!note && <T size={14} color={W.sub}>{note}</T>}
    </View>
  );
}

/** ปุ่ม/ชิปตัวเลือก */
export function Chip({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      {...dx({ nagPress: on ? 'solid' : '1' })}
      style={{ minHeight: 38, paddingHorizontal: 14, borderRadius: 8, justifyContent: 'center', borderWidth: 1.5, borderColor: on ? W.solid : W.line, backgroundColor: on ? W.solid : W.card }}
    >
      <T w={600} size={14} color={on ? W.onSolid : W.ink}>{label}</T>
    </Pressable>
  );
}

export function ChipRow({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return <View style={[{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }, style]}>{children}</View>;
}

/** ปุ่มขอบดำ / ปุ่มสีหลัก */
export function Button({ children, onPress, primary, small }: { children: ReactNode; onPress: () => void; primary?: boolean; small?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      {...dx({ nagPress: primary ? 'solid' : '1' })}
      style={(state) => {
        const hovered = (state as { hovered?: boolean }).hovered;
        return {
          minHeight: small ? 40 : 48, paddingHorizontal: small ? 14 : 18, borderRadius: 10, alignItems: 'center', justifyContent: 'center',
          backgroundColor: primary ? W.solid : hovered ? W.wash : W.card, borderWidth: 1.5, borderColor: primary ? W.solid : W.edge,
        };
      }}
    >
      <T w={600} size={small ? 14 : 16} color={primary ? W.onSolid : W.ink} style={{ textAlign: 'center' }}>{children}</T>
    </Pressable>
  );
}

/** ช่องค้นหา */
export function SearchBox({ value, onChange, placeholder, label, onSubmit, inputRef }: {
  value: string; onChange: (s: string) => void; placeholder: string; label: string; onSubmit?: () => void; inputRef?: React.ComponentProps<typeof TextInput>['ref'];
}) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 48, paddingHorizontal: 14, borderRadius: 10, borderWidth: 1.5, borderColor: W.edge, backgroundColor: W.card, maxWidth: 720 }}>
      <SearchIcon size={18} color={W.sub} />
      <TextInput
        ref={inputRef}
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={W.sub}
        accessibilityLabel={label}
        autoCorrect={false}
        autoCapitalize="none"
        returnKeyType="search"
        enterKeyHint="search"
        onSubmitEditing={onSubmit}
        style={{
          flex: 1, minWidth: 0, fontFamily: 'Anuphan_400Regular', fontSize: 16, color: W.ink, paddingVertical: 10,
          ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as unknown as TextStyle) : null),
        }}
      />
      {!!value && (
        <Pressable onPress={() => onChange('')} accessibilityRole="button" accessibilityLabel={t('ล้างคำค้น')} hitSlop={8} style={{ minHeight: 36, justifyContent: 'center' }}>
          <T w={600} size={14} color={W.sub}>{t('ล้าง')}</T>
        </Pressable>
      )}
    </View>
  );
}

/** กริดการ์ด: มือถือ 2 / แท็บเล็ต 3 / จอคอม 4 ใบต่อแถว */
export function CardGrid({ children, clip }: { children: ReactNode; clip?: boolean }) {
  return (
    <View {...dx(clip ? { nagCards: '1', nagClip: '1' } : { nagCards: '1' })} style={{ flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -8 }}>
      {children}
    </View>
  );
}

/** รายการแบบแถว: มือถือ 1 คอลัมน์ จอคอม 2 หรือ 3 คอลัมน์ */
export function RowGrid({ children, cols = 2 }: { children: ReactNode; cols?: 2 | 3 }) {
  return (
    <View {...dx({ nagRows: String(cols) })} style={{ flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -10 }}>
      {children}
    </View>
  );
}

/** การ์ดงาน: รูป 4:3 · วันเวลา · ชื่อ · สถานที่และราคา */
export function EventCard({ e, when, live }: { e: EventItem; when: string; live?: boolean }) {
  const price = priceLabel(e);
  return (
    <View style={{ padding: 8 }}>
      <Link href={`/event/${encodeURIComponent(e.id)}`} {...dx({ nagBlock: '1', nagCard: '1' })} accessibilityLabel={`${e.name} ${when}`}>
        <View style={{ gap: 4 }}>
          <View {...dx({ nagMedia: '1' })} style={{ width: '100%', aspectRatio: 4 / 3, borderRadius: 12, overflow: 'hidden', backgroundColor: POSTER[groupOf(e)], marginBottom: 6 }}>
            <Image source={e.imageUrl || undefined} contentFit="cover" transition={250} style={{ width: '100%', height: '100%' }} accessibilityLabel={t('รูปปกงาน {name}', { name: e.name })} />
            {price.free && (
              <View style={{ position: 'absolute', top: 8, left: 8, backgroundColor: W.lime, borderRadius: 6, paddingHorizontal: 8, paddingVertical: 2 }}>
                <T w={700} size={12} color={W.onLime}>{t('ฟรี')}</T>
              </View>
            )}
          </View>
          <When text={when} live={live} />
          <T w={600} size={16} numberOfLines={2} style={{ lineHeight: 22 }} {...dx({ nagTitle: '1' })}>{e.name}</T>
          <T size={14} color={W.sub} numberOfLines={1}>
            {venueName(e.venueId, e.venue)}{price.free ? '' : ` · ${price.text}`}
          </T>
        </View>
      </Link>
    </View>
  );
}

/** แถวงานแบบตาราง: กล่องวันที่ · ชื่อ · สถานที่ · ราคา (ใช้ในตารางงานศิลปิน/สถานที่) */
export function EventLine({ e, date, when, live, where }: { e: EventItem; date: string | null; when: string; live?: boolean; where?: string }) {
  const price = priceLabel(e);
  const [, m, d] = (date ?? '').split('-').map(Number);
  const MONTH = monthNames();
  return (
    <View style={{ paddingHorizontal: 10 }}>
      <Link href={`/event/${encodeURIComponent(e.id)}`} {...dx({ nagBlock: '1', nagHover: '1' })} accessibilityLabel={`${e.name} ${when}`}>
        <View style={{ flexDirection: 'row', gap: 14, alignItems: 'center', paddingVertical: 14, borderBottomWidth: 1, borderColor: W.line }}>
          <View style={{ width: 56, alignItems: 'center', borderRadius: 10, borderWidth: 1.5, borderColor: live ? W.lime : W.edge, paddingVertical: 4, backgroundColor: live ? W.lime : 'transparent' }}>
            {date ? (
              <>
                <T w={800} size={22} color={live ? W.onLime : W.ink} style={{ lineHeight: 26 }}>{d}</T>
                <T w={600} size={12} color={live ? W.onLime : W.sub} style={{ lineHeight: 16 }}>{MONTH[m - 1]}</T>
              </>
            ) : (
              <T w={700} size={13} color={live ? W.onLime : W.ink} style={{ lineHeight: 42 }}>{t('ตอนนี้')}</T>
            )}
          </View>
          <View style={{ flex: 1, minWidth: 0, gap: 1 }}>
            <When text={when} live={live} />
            <T w={600} size={16} numberOfLines={2} style={{ lineHeight: 22 }} {...dx({ nagTitle: '1' })}>{e.name}</T>
            <T size={14} color={W.sub} numberOfLines={1}>{[where ?? venueName(e.venueId, e.venue), price.text].filter(Boolean).join(' · ')}</T>
          </View>
          <View {...dx({ nagMedia: '1' })} style={{ width: 64, height: 64, borderRadius: 10, overflow: 'hidden', backgroundColor: POSTER[groupOf(e)] }}>
            <Image source={e.imageUrl || undefined} contentFit="cover" transition={200} style={{ width: '100%', height: '100%' }} accessibilityIgnoresInvertColors />
          </View>
        </View>
      </Link>
    </View>
  );
}

/** ข้อความว่าง */
export function Empty({ title, note, action }: { title: string; note?: string; action?: { label: string; onPress: () => void } }) {
  return (
    <View style={{ paddingVertical: 28, paddingHorizontal: 20, borderRadius: 12, backgroundColor: W.card, borderWidth: 1, borderColor: W.line, alignItems: 'center', gap: 6 }}>
      <T w={600} size={16} style={{ textAlign: 'center' }}>{title}</T>
      {!!note && <T size={14} color={W.sub} style={{ textAlign: 'center' }}>{note}</T>}
      {action && (
        <Pressable onPress={action.onPress} accessibilityRole="button" style={{ minHeight: 44, justifyContent: 'center' }}>
          <T w={600} size={15} color={W.accent}>{action.label}</T>
        </Pressable>
      )}
    </View>
  );
}

/** บรรทัดวันเวลา: งานที่กำลังจัดอยู่ใช้ป้ายสีไลม์ (ไลม์อ่านเป็นตัวอักษรบนพื้นสว่างไม่ได้) */
export function When({ text, live }: { text: string; live?: boolean }) {
  if (!live) return <T w={600} size={13} color={W.sub} numberOfLines={1}>{text}</T>;
  return (
    <View style={{ alignSelf: 'flex-start', maxWidth: '100%', flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: W.lime, borderRadius: 6, paddingHorizontal: 8, paddingVertical: 1 }}>
      <View {...dx({ nagPulse: '1' })} style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: W.onLime }} />
      <T w={700} size={13} color={W.onLime} numberOfLines={1} style={{ flexShrink: 1 }}>{text}</T>
    </View>
  );
}

/** แถวรายการที่กดได้ (สถานที่ ศิลปิน): รูปย่อ · ชื่อ · รายละเอียด · ตัวเลขด้านขวา */
export function Tile({ href, thumb, title, lines, right, rightSub, label }: {
  href: string; thumb: ReactNode; title: string; lines: { text: string; accent?: boolean }[]; right?: string; rightSub?: string; label?: string;
}) {
  return (
    <View style={{ paddingHorizontal: 10 }}>
      <Link href={href} {...dx({ nagBlock: '1', nagHover: '1' })} accessibilityLabel={label ?? title}>
        <View style={{ flexDirection: 'row', gap: 14, alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderColor: W.line }}>
          {thumb}
          <View style={{ flex: 1, minWidth: 0, gap: 1 }}>
            <T w={600} size={16} numberOfLines={2} style={{ lineHeight: 22 }} {...dx({ nagTitle: '1' })}>{title}</T>
            {lines.filter((l) => l.text).map((l, i) => (
              <T key={i} size={14} w={l.accent ? 600 : 400} color={l.accent ? W.accent : W.sub} numberOfLines={1}>{l.text}</T>
            ))}
          </View>
          {!!right && (
            <View style={{ alignItems: 'flex-end' }}>
              <T w={700} size={15}>{right}</T>
              {!!rightSub && <T size={13} color={W.sub}>{rightSub}</T>}
            </View>
          )}
        </View>
      </Link>
    </View>
  );
}

/** รูปย่อสี่เหลี่ยม (มีรูปใช้รูป ไม่มีใช้ตัวอักษรแรก) */
export function Thumb({ uri, text, round, size = 64 }: { uri?: string; text: string; round?: boolean; size?: number }) {
  return (
    <View {...dx({ nagMedia: '1' })} style={{ width: size, height: size, borderRadius: round ? size / 2 : 10, overflow: 'hidden', backgroundColor: W.soft, alignItems: 'center', justifyContent: 'center' }}>
      {uri ? (
        <Image source={uri} contentFit="cover" transition={200} style={{ width: size, height: size }} accessibilityIgnoresInvertColors />
      ) : (
        <T w={700} size={size / 3} color={W.sub}>{text.trim().slice(0, 1).toUpperCase()}</T>
      )}
    </View>
  );
}
