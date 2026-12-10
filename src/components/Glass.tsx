import { BlurView } from 'expo-blur';
import { C } from '../lib/theme';
import { Platform, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

type Props = { style?: StyleProp<ViewStyle>; children?: React.ReactNode; dark?: boolean; radius?: number };

/** แผ่นกระจกแบบ Liquid Glass: เบลอพื้นหลัง + ขอบสว่างด้านบน + เงานุ่ม */
export function Glass({ style, children, dark, radius = 999 }: Props) {
  const tint = dark ? 'rgba(20,20,35,0.32)' : 'rgba(255,255,255,0.58)';
  const frame: ViewStyle = {
    borderRadius: radius,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: dark ? 'rgba(255,255,255,0.30)' : 'rgba(0,0,0,0.08)',
    boxShadow: dark
      ? 'inset 0 1px 0 rgba(255,255,255,0.35)'
      : 'inset 0 1.5px 0 #FFFFFF, inset 0 0 0 1px rgba(255,255,255,0.55), 0 10px 30px rgba(20,20,40,0.14)',
  };

  if (Platform.OS === 'web') {
    // เบราว์เซอร์ทำเบลอเองได้ด้วย backdrop-filter ชัดและเบากว่า
    const web = {
      backgroundColor: tint,
      backdropFilter: `blur(22px) saturate(${dark ? 160 : 180}%)`,
      WebkitBackdropFilter: `blur(22px) saturate(${dark ? 160 : 180}%)`,
    } as ViewStyle;
    return <View style={[frame, web, style]}>{children}</View>;
  }

  return (
    <View style={[frame, style]}>
      <BlurView intensity={dark ? 30 : 60} tint={dark ? 'dark' : 'light'} style={[StyleSheet.absoluteFill, { backgroundColor: tint }]} />
      {children}
    </View>
  );
}

/**
 * แผ่นพื้นทึบ (ขาวเกือบทึบ) ไม่ใช้เบลอพื้นหลัง
 * ใช้บนหน้าแผนที่ เพราะเบลอทับแผนที่ที่เคลื่อนไหวตลอดทำให้เห็นเส้นถนนเป็นแถบฟุ้งๆ และกระตุกบน iPhone
 */
export function Panel({ style, children, radius = 999 }: { style?: StyleProp<ViewStyle>; children?: React.ReactNode; radius?: number }) {
  return (
    <View
      style={[
        {
          borderRadius: radius,
          overflow: 'hidden',
          backgroundColor: C.panel,
          borderWidth: 1,
          borderColor: C.panelLine,
          boxShadow: '0 6px 18px rgba(20,20,40,0.14)',
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}
