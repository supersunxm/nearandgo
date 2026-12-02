import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C } from '../lib/theme';
import { T } from './T';

export function ComingSoon({ title, note }: { title: string; note: string }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, paddingTop: insets.top + 16, paddingHorizontal: 20, gap: 8 }}>
      <T w={800} size={34} style={{ letterSpacing: -0.5 }}>{title}</T>
      <T size={16} color={C.sub}>{note}</T>
    </View>
  );
}
