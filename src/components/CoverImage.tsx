import { Image } from 'expo-image';
import { useEffect, useState, type ReactNode } from 'react';
import { Modal, Platform, Pressable, StyleSheet, useWindowDimensions, View, type StyleProp, type ViewStyle } from 'react-native';
import { t } from '../i18n';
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
 * กดแล้วเด้งเป็นป๊อปอัปกลางจอ เห็นภาพเต็มไม่ครอป แตะนอกกรอบ/กดปุ่มปิด/Esc เพื่อปิด
 */
export function CoverImage({ uri, alt, bg, style, children, buttonBottom = 12 }: Props) {
  const [open, setOpen] = useState(false);
  const { height } = useWindowDimensions();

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
      <Image source={uri} contentFit="cover" transition={200} style={StyleSheet.absoluteFill} accessibilityLabel={t('รูปปกงาน {name}', { name: alt })} />
      {children}
      <Pressable
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={t('ขยายภาพปก')}
        hitSlop={8}
        style={{ position: 'absolute', right: 12, bottom: buttonBottom, minHeight: 40, paddingHorizontal: 12, borderRadius: 999, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(24,24,27,0.72)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.25)' }}
      >
        <ExpandIcon size={16} />
        <T w={600} size={13} color="#FFFFFF" style={{ lineHeight: 18 }}>{t('ขยาย')}</T>
      </Pressable>

      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)} statusBarTranslucent>
        {/* ป๊อปอัป: ฉากหลังจาง แตะนอกกรอบเพื่อปิด */}
        <Pressable
          onPress={() => setOpen(false)}
          accessibilityRole="button"
          accessibilityLabel={t('ปิดภาพ')}
          style={{ flex: 1, backgroundColor: 'rgba(24,24,27,0.55)', alignItems: 'center', justifyContent: 'center', padding: 32 }}
        >
          {/* กดที่ตัวภาพไม่ปิด */}
          <Pressable
            onPress={() => {}}
            accessible={false}
            style={{ width: '100%', maxWidth: 400, borderRadius: 20, backgroundColor: '#FFFFFF', padding: 10, boxShadow: '0 24px 60px rgba(0,0,0,0.35)' }}
          >
            <Image source={uri} contentFit="contain" style={{ width: '100%', height: Math.min(360, height * 0.42), borderRadius: 12, backgroundColor: '#F0EDE6' }} accessibilityLabel={`ภาพเต็ม ${alt}`} />
            <Pressable
              onPress={() => setOpen(false)}
              accessibilityRole="button"
              accessibilityLabel={t('ปิด')}
              style={{ marginTop: 10, minHeight: 44, borderRadius: 999, alignItems: 'center', justifyContent: 'center', backgroundColor: '#18181B' }}
            >
              <T w={600} size={15} color="#FFFFFF">{t('ปิด')}</T>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}
