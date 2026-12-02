import { Image } from 'expo-image';
import { Pressable, View } from 'react-native';
import { groupOf, priceLabel, shortCategory, VENUE_TH, type EventItem } from '../lib/events';
import { distText } from '../lib/geo';
import { C, POSTER } from '../lib/theme';
import { T } from './T';

type Props = { e: EventItem; meters: number; when: string; live: boolean; last: boolean; onPress: () => void };

export function EventRow({ e, meters, when, live, last, onPress }: Props) {
  const price = priceLabel(e);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="link"
      style={({ pressed }) => ({ flexDirection: 'row', gap: 12, alignItems: 'center', paddingLeft: 10, paddingRight: 14, backgroundColor: pressed ? '#F7F7FA' : C.card })}
    >
      <Image
        source={e.imageUrl}
        contentFit="cover"
        transition={150}
        style={{ width: 60, height: 60, borderRadius: 16, backgroundColor: POSTER[groupOf(e)] }}
        accessibilityIgnoresInvertColors
      />
      <View style={{ flex: 1, minWidth: 0, paddingVertical: 12, borderBottomWidth: last ? 0 : 1, borderColor: C.hair, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <T size={13} color={live ? C.accent : C.sub} w={live ? 600 : 400} numberOfLines={1}>
            {when} · {shortCategory(e)}
          </T>
          <T w={600} size={16} numberOfLines={2} style={{ lineHeight: 22 }}>{e.name}</T>
          <T size={13} color={C.sub} numberOfLines={1}>
            {VENUE_TH[e.venueId] ?? e.venue} · {distText(meters)}
          </T>
        </View>
        <T w={600} size={13} color={price.free ? C.accent : C.sub}>{price.text}</T>
      </View>
    </Pressable>
  );
}
