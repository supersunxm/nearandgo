import {
  Anuphan_400Regular,
  Anuphan_500Medium,
  Anuphan_600SemiBold,
  Anuphan_700Bold,
  useFonts,
} from '@expo-google-fonts/anuphan';
import { Slot, usePathname } from 'expo-router';
import Head from 'expo-router/head';
import { StatusBar } from 'expo-status-bar';
import { Platform, View } from 'react-native';
import { localeOfPath, setLocale, stripLocale, t } from '../i18n';
import { TabBar } from '../components/TabBar';
import { dx, ResponsiveStyle } from '../components/web/MobileOnly';
import { SiteHeader } from '../components/web/SiteHeader';
import { C } from '../lib/theme';

export default function RootLayout() {
  // หน้า admin ใช้จอกว้างเต็มที่ ไม่จำกัดขนาดมือถือ
  const rawPath = usePathname();
  // ภาษามาจากที่อยู่หน้า (/en/... = อังกฤษ) ตั้งก่อนลูกๆ วาด เพื่อให้ทุกข้อความแปลตามภาษา
  const locale = localeOfPath(rawPath);
  setLocale(locale);
  const path = stripLocale(rawPath);
  const wide = path.startsWith('/desk-7k4m2q');
  // หน้าที่ใช้หน้าตาเว็บแบบใหม่ เต็มความกว้างจอ พื้นขาว
  const web = Platform.OS === 'web';
  const webFull = web && path.startsWith('/event/');
  const [loaded, error] = useFonts({
    Anuphan_400Regular,
    Anuphan_500Medium,
    Anuphan_600SemiBold,
    Anuphan_700Bold,
  });
  // บนเว็บแสดงผลทันทีแล้วค่อยสลับฟอนต์ บนมือถือรอฟอนต์ก่อน
  if (!loaded && !error && Platform.OS !== 'web') return null;

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }} {...(web && wide ? dx({ nagLight: '1' }) : {})}>
      <Head>
        <title>{t('Near & GO · งานใกล้ฉันตอนนี้')}</title>
        <meta name="description" content={t('ดูว่าตอนนี้มีงานอะไรใกล้คุณ ในห้าง หอศิลป์ และรอบสยาม')} />
      </Head>
      <StatusBar style="dark" />
      {web && <ResponsiveStyle />}
      {/* เว็บ (ทั้งคอมและมือถือ): แถบเมนูเว็บด้านบน ไม่มีแถบล่างแบบแอป */}
      {web && !wide && !webFull && <SiteHeader />}
      <View
        {...(web && !wide && !webFull ? dx({ nagCol: '1' }) : {})}
        style={{ flex: 1, width: '100%', maxWidth: webFull || web ? (wide ? 1180 : undefined) : 520, alignSelf: 'center' }}
      >
        <Slot />
        {!web && <TabBar />}
      </View>
    </View>
  );
}
