import { Image } from 'expo-image';
import { router, usePathname } from 'expo-router';
import { useState } from 'react';
import { Platform, Pressable, ScrollView, TextInput, View, type TextStyle } from 'react-native';
import { L, Link, stripLocale, t } from '../../i18n';
import { useThemeToggle } from '../../lib/useTheme';
import { MoonIcon, SearchIcon, SunIcon } from '../Icon';
import { T } from '../T';
import { LanguageSwitch } from './LanguageSwitch';
import { dx, NarrowOnly, WideOnly } from './MobileOnly';
import { BRAND, W } from './theme';

const NAV = [
  { href: '/', label: 'งานวันนี้' },
  { href: '/venues', label: 'ห้าง & สถานที่' },
  { href: '/artists', label: 'ศิลปิน' },
  { href: '/map', label: 'แผนที่' },
] as const;

const isOn = (href: string, path: string) =>
  href === '/' ? path === '/' : path === href || path.startsWith(`${href.replace(/s$/, '')}/`) || path.startsWith(`${href}/`);

/** แท็บเมนู 1 อัน: หน้าที่เปิดอยู่มีเส้นใต้สีเข้ม */
function Tab({ href, label, on, tall }: { href: string; label: string; on: boolean; tall?: boolean }) {
  return (
    <Link href={href} {...dx({ nagBlock: '1', nagTab: '1' })} aria-current={on ? 'page' : undefined}>
      <View style={{ height: tall ? 64 : 44, justifyContent: 'center', paddingHorizontal: 2 }}>
        <T w={on ? 700 : 500} size={15} color={on ? W.ink : W.sub} numberOfLines={1} {...dx({ nagLabel: '1' })}>{t(label)}</T>
        {/* เส้นใต้แท็บ: CSS ทำให้ยืดออกตอน hover และเต็มเมื่อเป็นหน้าปัจจุบัน */}
        <View {...dx({ nagBar: on ? 'on' : '1' })} style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 3, backgroundColor: W.ink }} />
      </View>
    </Link>
  );
}

function Logo() {
  return (
    <Link href="/" accessibilityLabel={t('Near & GO หน้าแรก')} {...dx({ nagBlock: '1' })}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Image source={BRAND.logo} contentFit="contain" style={{ width: 36, height: 36 }} accessibilityLabel={t('โลโก้ Near & GO')} />
        {/* ตัวหนังสือแบรนด์ Near&GO: "&" สีดำบนแถบเลมอน (เลมอนล้วนบนพื้นขาวอ่านไม่ชัด) */}
        <View accessible accessibilityLabel="Near and GO" style={{ flexDirection: 'row', alignItems: 'center' }}>
          <T w={600} size={21} style={{ letterSpacing: -0.4 }}>Near</T>
          <View style={{ backgroundColor: W.ampBg, paddingHorizontal: 3, marginHorizontal: 2 }}>
            <T w={700} size={21} color={W.amp} style={{ letterSpacing: -0.4 }}>&</T>
          </View>
          <T w={700} size={21} style={{ letterSpacing: -0.4 }}>GO</T>
        </View>
      </View>
    </Link>
  );
}

/** ปุ่มสลับโหมดสว่าง/มืด: แสดงไอคอนของโหมดที่จะสลับไป (CSS เลือกอันที่แสดงตามธีมปัจจุบัน จึงไม่กะพริบตอนโหลด) */
function ThemeToggle() {
  const toggle = useThemeToggle();
  return (
    <Pressable
      onPress={toggle}
      {...dx({ nagPress: '0' })}
      accessibilityRole="button"
      accessibilityLabel={t('สลับโหมดสว่าง/มืด')}
      style={{ width: 38, height: 38, borderRadius: 10, alignItems: 'center', justifyContent: 'center' }}
    >
      <View {...dx({ nagToDark: '1' })}><MoonIcon size={20} color={W.ink} /></View>
      <View {...dx({ nagToLight: '1' })}><SunIcon size={20} color={W.ink} /></View>
    </Pressable>
  );
}

/**
 * แถบบนสุดของเว็บ ลิงก์เป็น <a> จริง Google ตามไปหน้าอื่นได้
 * จอคอม: โลโก้ · แท็บ · ช่องค้นหา ในแถวเดียว
 * มือถือ: โลโก้ + ปุ่มค้นหา แล้วแท็บเป็นแถวเดียวเลื่อนซ้ายขวาได้
 */
export function SiteHeader() {
  const rawPath = usePathname();
  const path = stripLocale(rawPath);
  const [q, setQ] = useState('');
  const onSearch = path.startsWith('/search');
  const go = () => {
    const s = q.trim();
    router.push(L(s ? `/search?q=${encodeURIComponent(s)}` : '/search') as never);
    setQ('');
  };

  return (
    <View role="banner" style={{ borderBottomWidth: 1, borderColor: W.line, backgroundColor: W.bg }}>
      <View {...dx({ nagWrap: '1' })} style={{ width: '100%', maxWidth: W.max, alignSelf: 'center', paddingHorizontal: W.gutter }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 20, minHeight: 56 }}>
          <Logo />
          <WideOnly style={{ flexDirection: 'row', gap: 26, alignSelf: 'stretch' }}>
            <View role="navigation" aria-label={t('เมนูหลัก')} style={{ flexDirection: 'row', gap: 26 }}>
              {NAV.map((n) => <Tab key={n.href} href={n.href} label={n.label} on={isOn(n.href, path)} tall />)}
            </View>
          </WideOnly>
          <View style={{ flex: 1 }} />

          {/* จอคอม: พิมพ์ค้นหาได้จากทุกหน้า (หน้าค้นหามีช่องของตัวเองแล้ว) */}
          {!onSearch && (
            <WideOnly>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, width: 300, height: 42, paddingHorizontal: 14, borderRadius: 10, backgroundColor: W.soft }}>
                <SearchIcon size={17} color={W.sub} />
                <TextInput
                  value={q}
                  onChangeText={setQ}
                  onSubmitEditing={go}
                  placeholder={t('ค้นหางาน ศิลปิน ห้าง')}
                  placeholderTextColor={W.sub}
                  accessibilityLabel={t('ค้นหางาน ศิลปิน หรือสถานที่')}
                  autoCorrect={false}
                  autoCapitalize="none"
                  returnKeyType="search"
                  enterKeyHint="search"
                  style={{
                    flex: 1, minWidth: 0, height: '100%', fontFamily: 'Anuphan_400Regular', fontSize: 15, color: W.ink,
                    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as unknown as TextStyle) : null),
                  }}
                />
              </View>
            </WideOnly>
          )}
          <WideOnly>
            <LanguageSwitch />
          </WideOnly>

          <ThemeToggle />

          {/* มือถือ: ปุ่มไปหน้าค้นหา */}
          <NarrowOnly>
            <Link href="/search" {...dx({ nagBlock: '1' })} accessibilityLabel={t('ค้นหา')}>
              <View
                style={{
                  flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, height: 38, width: 40, borderRadius: 10,
                  borderWidth: 1.5, borderColor: onSearch ? W.ink : W.line, backgroundColor: onSearch ? W.soft : W.card,
                }}
              >
                <SearchIcon size={16} color={W.ink} />
              </View>
            </Link>
          </NarrowOnly>
          <NarrowOnly>
            <LanguageSwitch />
          </NarrowOnly>
        </View>
      </View>

      <NarrowOnly>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: W.gutter, gap: 22 }}>
          <View role="navigation" aria-label={t('เมนูหลัก')} style={{ flexDirection: 'row', gap: 22 }}>
            {NAV.map((n) => <Tab key={n.href} href={n.href} label={n.label} on={isOn(n.href, path)} />)}
          </View>
        </ScrollView>
      </NarrowOnly>
    </View>
  );
}
