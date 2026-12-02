import { Text, type TextProps } from 'react-native';
import { C } from '../lib/theme';

const FAMILY = {
  400: 'NotoSansThai_400Regular',
  500: 'NotoSansThai_500Medium',
  600: 'NotoSansThai_600SemiBold',
  700: 'NotoSansThai_700Bold',
  800: 'NotoSansThai_800ExtraBold',
} as const;

type Props = TextProps & { w?: keyof typeof FAMILY; size?: number; color?: string };

/** ข้อความทั้งแอปใช้ Noto Sans Thai ให้หน้าตาเหมือนกันทั้ง iOS, Android และเว็บ */
export function T({ w = 400, size = 15, color = C.ink, style, ...rest }: Props) {
  return (
    <Text
      {...rest}
      style={[{ fontFamily: FAMILY[w], fontSize: size, color, lineHeight: Math.round(size * 1.45) }, style]}
    />
  );
}
