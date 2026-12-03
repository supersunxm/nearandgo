import { Link, Slot, usePathname } from 'expo-router';
import Head from 'expo-router/head';
import { useEffect, useState } from 'react';
import { Platform, Pressable, ScrollView, View } from 'react-native';
import { Btn, Card, Field, Loading, Note } from '../../components/admin/ui';
import { T } from '../../components/T';
import { AuthError, currentSession, isAdmin, signIn, signOut } from '../../lib/admin/api';
import { C } from '../../lib/theme';

const NAV = [
  { href: '/desk-7k4m2q', label: 'งานทั้งหมด' },
  { href: '/desk-7k4m2q/event', label: '+ เพิ่มงาน' },
  { href: '/desk-7k4m2q/bulk', label: 'เพิ่มเป็นชุด' },
  { href: '/desk-7k4m2q/venues', label: 'สถานที่' },
  { href: '/desk-7k4m2q/artists', label: 'ศิลปิน' },
] as const;

type State = 'loading' | 'signedOut' | 'notAdmin' | 'ok';

export default function AdminLayout() {
  const path = usePathname();
  const [state, setState] = useState<State>('loading');
  const [email, setEmail] = useState('');

  async function check() {
    const s = currentSession();
    if (!s) return setState('signedOut');
    setEmail(s.email);
    try { setState((await isAdmin()) ? 'ok' : 'notAdmin'); }
    catch (e) { setState(e instanceof AuthError ? 'signedOut' : 'notAdmin'); }
  }
  useEffect(() => { check(); }, []);

  if (Platform.OS !== 'web') {
    return <View style={{ padding: 24, paddingTop: 80 }}><Note>หน้านี้ใช้บนเว็บเท่านั้น</Note></View>;
  }

  return (
    <View style={{ flex: 1 }}>
      <Head>
        <title>Near & GO</title>
        <meta name="robots" content="noindex, nofollow" />
      </Head>
      {state === 'loading' ? <Loading /> : state === 'signedOut' ? <Login onDone={check} /> : (
        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 80, gap: 16 }}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, justifyContent: 'space-between' }}>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, alignItems: 'center', flexShrink: 1 }}>
              <T w={800} size={17} style={{ marginRight: 8 }}>Near & GO <T w={500} size={13} color={C.sub}>ทีมงาน</T></T>
              {state === 'ok' && NAV.map((n) => {
                const on = n.href === '/desk-7k4m2q' ? path === '/desk-7k4m2q' : path === n.href || path.startsWith(n.href + '/');
                return (
                  <Link key={n.href} href={n.href} asChild>
                    <Pressable style={{ paddingHorizontal: 12, height: 34, borderRadius: 999, justifyContent: 'center', backgroundColor: on ? C.ink : 'transparent' }}>
                      <T w={600} size={14} color={on ? '#fff' : C.ink}>{n.label}</T>
                    </Pressable>
                  </Link>
                );
              })}
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <T size={13} color={C.sub}>{email.replace('@nearandgo.com', '')}</T>
              <Btn small kind="plain" label="ออกจากระบบ" onPress={() => { signOut(); setState('signedOut'); }} />
            </View>
          </View>
          {state === 'ok' ? <Slot /> : (
            <Card>
              <T w={700} size={17}>บัญชีนี้ยังไม่มีสิทธิ์ admin</T>
              <T size={14} color={C.sub}>
                ถ้าเป็นบัญชีของคุณเอง ให้เพิ่มชื่อเข้ารายชื่อ admin ใน Supabase → SQL Editor (ดูขั้นตอนใน docs/admin.md) แล้วกดตรวจอีกครั้ง
              </T>
              <View style={{ flexDirection: 'row' }}><Btn label="ตรวจอีกครั้ง" onPress={check} /></View>
            </Card>
          )}
        </ScrollView>
      )}
    </View>
  );
}

function Login({ onDone }: { onDone: () => void }) {
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  async function go() {
    if (!email || !pw) return setErr('กรอกชื่อผู้ใช้และรหัสผ่าน');
    setBusy(true); setErr('');
    try { await signIn(email.trim(), pw); onDone(); }
    catch (e: any) { setErr(e.message); }
    finally { setBusy(false); }
  }
  return (
    <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', padding: 16 }}>
      <Card style={{ width: '100%', maxWidth: 380 }}>
        <View>
          <T w={800} size={22}>เข้าสู่ระบบ</T>
          <T size={14} color={C.sub}>สำหรับทีม Near & GO เท่านั้น</T>
        </View>
        <Field label="ชื่อผู้ใช้หรืออีเมล" value={email} onChange={setEmail} keyboard="email-address" />
        <Field label="รหัสผ่าน" value={pw} onChange={setPw} secure onSubmit={go} />
        {err ? <Note kind="error">{err}</Note> : null}
        <Btn label="เข้าสู่ระบบ" onPress={go} busy={busy} />
      </Card>
    </View>
  );
}
