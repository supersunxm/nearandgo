import { Image } from 'expo-image';
import { Link, router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Btn, Card, Field, H, Loading, Note } from '../../components/admin/ui';
import { T } from '../../components/T';
import { useRefs } from '../../lib/admin/data';
import { C } from '../../lib/theme';

export default function AdminArtists() {
  const { refs, error } = useRefs();
  const [q, setQ] = useState('');
  const list = useMemo(() => {
    const n = (s: string | null) => (s ?? '').toLowerCase().replace(/\s+/g, '');
    return (refs?.artists ?? []).filter((a) => !q || n(`${a.name}${a.aliases.join('')}${a.genre}`).includes(n(q)));
  }, [refs, q]);
  if (error) return <Note kind="error">{error}</Note>;
  if (!refs) return <Loading />;
  return (
    <View style={{ gap: 14 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: 10 }}>
        <H sub={`${refs.artists.length} ราย`}>ศิลปิน</H>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Btn kind="plain" label="เพิ่มตารางงานศิลปิน" onPress={() => router.push('/desk-7k4m2q/bulk?mode=artist')} />
          <Btn label="+ เพิ่มศิลปิน" onPress={() => router.push('/desk-7k4m2q/artist')} />
        </View>
      </View>
      <Card>
        <Field label="" value={q} onChange={setQ} placeholder="ค้นหาชื่อหรือแนวเพลง" />
        {list.map((a) => (
          <Link key={a.id} href={`/desk-7k4m2q/artist?id=${encodeURIComponent(a.id)}`} asChild>
            <Pressable style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8, borderTopWidth: 1, borderColor: C.hair }}>
              <Image source={a.profile_image_url ? { uri: a.profile_image_url } : null} style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: C.fill }} />
              <View style={{ flex: 1, minWidth: 0 }}>
                <T w={600} size={15} numberOfLines={1}>{a.name}</T>
                <T size={13} color={C.sub} numberOfLines={1}>{a.genre ? `${a.genre} · ` : ''}{a.event_count} งาน</T>
              </View>
            </Pressable>
          </Link>
        ))}
      </Card>
    </View>
  );
}
