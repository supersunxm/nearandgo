import { Link, usePathname } from 'expo-router';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C } from '../lib/theme';
import { Glass } from './Glass';
import { dx } from './web/MobileOnly';
import { MapIcon, MusicIcon, NearIcon, SearchIcon, VenueIcon } from './Icon';
import { T } from './T';

const TABS = [
  { href: '/', label: 'ใกล้ฉัน', Icon: NearIcon },
  { href: '/map', label: 'แผนที่', Icon: MapIcon },
  { href: '/artists', label: 'ศิลปิน', Icon: MusicIcon },
  { href: '/venues', label: 'สถานที่', Icon: VenueIcon },
] as const;

export function TabBar() {
  const path = usePathname();
  const insets = useSafeAreaInsets();
  const bottom = Math.max(insets.bottom, 14) + 8;
  // หน้ารายละเอียดงานมีแถบปุ่มของตัวเองแทน
  if (path.startsWith('/event/') || path.startsWith('/venue/') || path.startsWith('/desk-7k4m2q')) return null;
  return (
    // จอคอมซ่อนแถบนี้ (ใช้เมนูด้านบนแทน)
    <View {...dx({ nagNarrow: '1' })} pointerEvents="box-none" style={{ position: 'absolute', left: 16, right: 16, bottom, flexDirection: 'row', gap: 10 }}>
      <Glass style={{ flex: 1, height: 62 }}>
        <View accessibilityRole="tablist" style={{ flex: 1, flexDirection: 'row', padding: 5 }}>
          {TABS.map(({ href, label, Icon }) => {
            const on = path === href;
            const color = C.ink;
            return (
              <Link key={href} href={href} asChild>
                <Pressable
                  accessibilityRole="tab"
                  accessibilityState={{ selected: on }}
                  style={{ flex: 1, alignItems: 'center', justifyContent: 'center', borderRadius: 999, backgroundColor: on ? C.lime : 'transparent' }}
                >
                  <Icon size={22} color={color} />
                  <T w={600} size={10} color={color} style={{ lineHeight: 14 }}>{label}</T>
                </Pressable>
              </Link>
            );
          })}
        </View>
      </Glass>
      <Link href="/search" asChild>
        <Pressable accessibilityRole="link" accessibilityLabel="ค้นหา">
          <Glass style={{ width: 62, height: 62, alignItems: 'center', justifyContent: 'center', ...(path === '/search' ? { backgroundColor: C.lime } : null) }}>
            <SearchIcon color={C.ink} />
          </Glass>
        </Pressable>
      </Link>
    </View>
  );
}
