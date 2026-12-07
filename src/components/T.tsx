import { Text, type TextProps } from 'react-native';
import { C } from '../lib/theme';

const FAMILY = {
  400: 'Anuphan_400Regular',
  500: 'Anuphan_500Medium',
  600: 'Anuphan_600SemiBold',
  700: 'Anuphan_700Bold',
  800: 'Anuphan_700Bold', // Anuphan หนาสุดที่ 700
} as const;

type Props = TextProps & { w?: keyof typeof FAMILY; size?: number; color?: string };

/** ข้อความทั้งแอปใช้ Anuphan ให้หน้าตาเหมือนกันทั้ง iOS, Android และเว็บ */
export function T({ w = 400, size = 15, color = C.ink, style, ...rest }: Props) {
  return (
    <Text
      {...rest}
      style={[{ fontFamily: FAMILY[w], fontSize: size, color, lineHeight: Math.round(size * 1.45) }, style]}
    />
  );
}
