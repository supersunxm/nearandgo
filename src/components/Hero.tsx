import { Image } from 'expo-image';
import { Pressable, View } from 'react-native';
import { groupOf, priceLabel, VENUE_TH, type EventItem } from '../lib/events';
import { distText, walkText } from '../lib/geo';
import { C, POSTER } from '../lib/theme';
import { Glass } from './Glass';
import { T } from './T';

type Props = { e: EventItem; meters: number; radius: number; badge: string; live: boolean; onPress: () => void };

/** การ์ดใหญ่: งานที่ "ควรไปตอนนี้" ที่สุด */
export function Hero({ e, meters, radius, badge, live, onPress }: Props) {
  const price = priceLabel(e);
  const place = [e.zone, VENUE_TH[e.venueId] ?? e.venue].filter(Boolean).join(' · ');
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="link"
      accessibilityLabel={`${e.name} ${badge} ${place} ${distText(meters)}`}
      style={{ marginHorizontal: 16, height: 440, borderRadius: 34, overflow: 'hidden', backgroundColor: POSTER[groupOf(e)], boxShadow: '0 18px 40px rgba(20,20,42,0.30)' }}
    >
      <Image source={e.imageUrl} contentFit="cover" transition={200} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }} />
      <View style={{ position: 'absolute', top: 14, left: 14, right: 14, flexDirection: 'row', justifyContent: 'space-between' }}>
        <Glass dark style={{ paddingHorizontal: 12, paddingVertical: 6 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            {live && <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: C.live }} />}
            <T w={600} size={13} color="#FFFFFF" style={{ lineHeight: 18 }}>{badge}</T>
          </View>
        </Glass>
        <Glass dark style={{ paddingHorizontal: 12, paddingVertical: 6 }}>
          <T w={700} size={13} color="#FFFFFF" style={{ lineHeight: 18 }}>{price.text}</T>
        </Glass>
      </View>
      <Glass radius={26} style={{ position: 'absolute', left: 10, right: 10, bottom: 10 }}>
        <View style={{ paddingHorizontal: 16, paddingVertical: 14, gap: 2 }}>
          <T w={700} size={18} numberOfLines={2} style={{ lineHeight: 25 }}>{e.name}</T>
          <T size={14} color="#3A3A3F" numberOfLines={1}>{place}</T>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 6 }}>
            <View style={{ flex: 1, height: 5, borderRadius: 999, backgroundColor: 'rgba(0,0,0,0.1)', overflow: 'hidden' }}>
              <View style={{ width: `${Math.min(100, Math.max(6, (meters / radius) * 100))}%`, height: 5, backgroundColor: C.ink }} />
            </View>
            <T w={600} size={13}>{distText(meters)} · {walkText(meters)}</T>
          </View>
        </View>
      </Glass>
    </Pressable>
  );
}
