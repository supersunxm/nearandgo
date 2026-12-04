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
import { dx, ResponsiveStyle, WideOnly } from '../components/web/MobileOnly';
import { SiteHeader } from '../components/web/SiteHeader';
import { C } from '../lib/theme';

export default function RootLayout() {
  // หน้า admin ใช้จอกว้างเต็มที่ ไม่จำกัดขนาดมือถือ
  const path = usePathname();
  const wide = path.startsWith('/desk-7k4m2q');
  // หน้าที่ใช้หน้าตาเว็บแบบใหม่ เต็มความกว้างจอ พื้นขาว
  const web = Platform.OS === 'web';
  const webFull = web && path.startsWith('/event/');
  // หน้ารายละเอียดสถานที่/ศิลปิน: จอคอมกว้างพอดีอ่าน ไม่ยืดเต็มจอ
  const detail = path.startsWith('/venue/') || path.startsWith('/artist/');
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
    <View style={{ flex: 1, backgroundColor: webFull ? '#FFFFFF' : C.bg }}>
      <Head>
        <title>Near & GO · งานใกล้ฉันตอนนี้</title>
        <meta name="description" content="ดูว่าตอนนี้มีงานอะไรใกล้คุณ ในห้าง หอศิลป์ และรอบสยาม" />
      </Head>
      <StatusBar style="dark" />
      {web && <ResponsiveStyle />}
      {/* จอคอม: แถบเมนูด้านบนแบบเว็บ แทนแถบล่างแบบแอป */}
      {web && !wide && !webFull && (
        <WideOnly>
          <SiteHeader />
        </WideOnly>
      )}
      {/* มือถือเป็นคอลัมน์กว้าง 520 จอคอมกว้างขึ้นตาม CSS ใน ResponsiveStyle */}
      <View
        {...(web && !wide && !webFull ? dx({ nagCol: detail ? 'detail' : 'list' }) : {})}
        style={{ flex: 1, width: '100%', maxWidth: webFull ? undefined : wide ? 1180 : web ? undefined : 520, alignSelf: 'center' }}
      >
        <Slot />
        <TabBar />
      </View>
    </View>
  );
}
