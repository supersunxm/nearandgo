import { Link, usePathname } from 'expo-router';
import { View } from 'react-native';
import { T } from '../T';
import { W } from './theme';

const NAV = [
  { href: '/', label: 'วันนี้' },
  { href: '/venues', label: 'ห้าง & สถานที่' },
  { href: '/artists', label: 'ศิลปิน' },
  { href: '/map', label: 'แผนที่' },
  { href: '/search', label: 'ค้นหา' },
] as const;

/** แถบบนสุดของเว็บ (จอคอมและมือถือ) ลิงก์เป็น <a> จริง Google ตามไปหน้าอื่นได้ */
export function SiteHeader() {
  const path = usePathname();
  return (
    <View role="banner" style={{ borderBottomWidth: 1, borderColor: W.line, backgroundColor: W.bg }}>
      <View style={{ width: '100%', maxWidth: W.max, alignSelf: 'center', paddingHorizontal: W.gutter, paddingVertical: 12, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 26, rowGap: 6 }}>
        <Link href="/" accessibilityLabel="Near & GO หน้าแรก">
          <T w={800} size={22} style={{ letterSpacing: -0.4 }}>
            Near<T w={800} size={22} color={W.accent}>&</T>GO
          </T>
        </Link>
        <View role="navigation" aria-label="เมนูหลัก" style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 20, rowGap: 4 }}>
          {NAV.map((n) => {
            const on = n.href === '/' ? path === '/' : path.startsWith(n.href);
            return (
              <Link key={n.href} href={n.href}>
                <T w={on ? 700 : 500} size={15} color={on ? W.accent : W.ink} style={{ lineHeight: 32 }}>{n.label}</T>
              </Link>
            );
          })}
        </View>
      </View>
    </View>
  );
}
