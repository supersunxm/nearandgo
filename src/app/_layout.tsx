import {
  NotoSansThai_400Regular,
  NotoSansThai_500Medium,
  NotoSansThai_600SemiBold,
  NotoSansThai_700Bold,
  NotoSansThai_800ExtraBold,
  useFonts,
} from '@expo-google-fonts/noto-sans-thai';
import { Slot, usePathname } from 'expo-router';
import Head from 'expo-router/head';
import { StatusBar } from 'expo-status-bar';
import { Platform, View } from 'react-native';
import { TabBar } from '../components/TabBar';
import { C } from '../lib/theme';

export default function RootLayout() {
  // หน้า admin ใช้จอกว้างเต็มที่ ไม่จำกัดขนาดมือถือ
  const wide = usePathname().startsWith('/desk-7k4m2q');
  const [loaded, error] = useFonts({
    NotoSansThai_400Regular,
    NotoSansThai_500Medium,
    NotoSansThai_600SemiBold,
    NotoSansThai_700Bold,
    NotoSansThai_800ExtraBold,
  });
  // บนเว็บแสดงผลทันทีแล้วค่อยสลับฟอนต์ บนมือถือรอฟอนต์ก่อน
  if (!loaded && !error && Platform.OS !== 'web') return null;

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Head>
        <title>Near & GO · งานใกล้ฉันตอนนี้</title>
        <meta name="description" content="ดูว่าตอนนี้มีงานอะไรใกล้คุณ ในห้าง หอศิลป์ และรอบสยาม" />
      </Head>
      <StatusBar style="dark" />
      {/* บนจอกว้าง (เดสก์ท็อป) จัดเป็นคอลัมน์กลางขนาดมือถือ */}
      <View style={{ flex: 1, width: '100%', maxWidth: wide ? 1180 : 520, alignSelf: 'center' }}>
        <Slot />
        <TabBar />
      </View>
    </View>
  );
}
