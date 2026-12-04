import { Image } from 'expo-image';
import { useEffect, useState, type ReactNode } from 'react';
import { Modal, Platform, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ExpandIcon } from './Icon';
import { T } from './T';

type Props = {
  uri: string;
  alt: string;
  /** สีพื้นระหว่างรอรูป */
  bg: string;
  /** กรอบของปก (ขนาด/มุมโค้ง) ตั้งจากหน้าที่เรียกใช้ */
  style?: StyleProp<ViewStyle>;
  /** วางทับบนปก (เช่นป้ายสถานะ) */
  children?: ReactNode;
  /** ระยะปุ่มขยายจากขอบล่าง (แอปมีแผ่นเนื้อหาทับขอบล่างของปก จึงต้องยกขึ้น) */
  buttonBottom?: number;
};

/**
 * รูปปกงาน (ครอปให้พอดีกรอบ) + ปุ่มขยายมุมขวาล่าง
 * กดแล้วเห็นภาพเต็มไม่ครอป บนพื้นดำ กดที่ไหนก็ได้หรือกดปุ่มปิดเพื่อกลับ
 */
export function CoverImage({ uri, alt, bg, style, children, buttonBottom = 12 }: Props) {
  const [open, setOpen] = useState(false);
  const insets = useSafeAreaInsets();

  // เว็บ: กด Esc เพื่อปิด
  useEffect(() => {
    if (!open || Platform.OS !== 'web') return;
    const onKey = (ev: KeyboardEvent) => ev.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  if (!uri) return <View style={[{ backgroundColor: bg, overflow: 'hidden' }, style]}>{children}</View>;

  return (
    <View style={[{ backgroundColor: bg, overflow: 'hidden' }, style]}>
      <Image source={uri} contentFit="cover" transition={200} style={StyleSheet.absoluteFill} accessibilityLabel={`รูปปกงาน ${alt}`} />
      {children}
      <Pressable
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel="ขยายภาพปก"
        hitSlop={8}
        style={{ position: 'absolute', right: 12, bottom: buttonBottom, minHeight: 40, paddingHorizontal: 12, borderRadius: 999, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(24,24,27,0.72)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.25)' }}
      >
        <ExpandIcon size={16} />
        <T w={600} size={13} color="#FFFFFF" style={{ lineHeight: 18 }}>ขยาย</T>
      </Pressable>

      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)} statusBarTranslucent>
        <Pressable
          onPress={() => setOpen(false)}
          accessibilityRole="button"
          accessibilityLabel="ปิดภาพ"
          style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.94)', justifyContent: 'center', paddingTop: insets.top + 56, paddingBottom: insets.bottom + 16, paddingHorizontal: 8 }}
        >
          <Image source={uri} contentFit="contain" style={{ width: '100%', flex: 1 }} accessibilityLabel={`ภาพเต็ม ${alt}`} />
        </Pressable>
        <Pressable
          onPress={() => setOpen(false)}
          accessibilityRole="button"
          accessibilityLabel="ปิด"
          hitSlop={8}
          style={{ position: 'absolute', top: insets.top + 12, right: 16, width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.18)' }}
        >
          <T w={600} size={22} color="#FFFFFF" style={{ lineHeight: 28 }}>✕</T>
        </Pressable>
      </Modal>
    </View>
  );
}
