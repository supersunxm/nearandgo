import { Image } from 'expo-image';
import { Link, router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Btn, Card, Choice, Field, H, Loading, Note } from '../../components/admin/ui';
import { T } from '../../components/T';
import { useRefs } from '../../lib/admin/data';
import { VENUE_TYPES } from '../../lib/admin/importer';
import { C } from '../../lib/theme';

export default function AdminVenues() {
  const { refs, error } = useRefs();
  const [q, setQ] = useState('');
  const [only, setOnly] = useState<'all' | 'nocoord'>('all');
  const list = useMemo(() => {
    const n = (s: string | null) => (s ?? '').toLowerCase().replace(/\s+/g, '');
    return (refs?.venues ?? []).filter((v) => (only === 'all' || v.lat == null)
      && (!q || n(`${v.name_th}${v.name_en}${v.aliases.join('')}${v.district}`).includes(n(q))));
  }, [refs, q, only]);
  if (error) return <Note kind="error">{error}</Note>;
  if (!refs) return <Loading />;
  const noCoord = refs.venues.filter((v) => v.lat == null).length;
  const typeLabel = Object.fromEntries(VENUE_TYPES);
  return (
    <View style={{ gap: 14 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: 10 }}>
        <H sub={`${refs.venues.length} แห่ง · ไม่มีพิกัด ${noCoord} แห่ง (งานที่นั่นจะไม่ขึ้นแผนที่/ใกล้ฉัน)`}>สถานที่</H>
        <Btn label="+ เพิ่มสถานที่" onPress={() => router.push('/desk-7k4m2q/venue')} />
      </View>
      <Card>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 16, alignItems: 'flex-end' }}>
          <Choice value={only} onChange={setOnly} options={[['all', 'ทั้งหมด'], ['nocoord', `ยังไม่มีพิกัด ${noCoord}`]]} />
          <Field label="" value={q} onChange={setQ} placeholder="ค้นหาชื่อหรือย่าน" style={{ flexBasis: 240 }} />
        </View>
        {list.map((v) => (
          <Link key={v.id} href={`/desk-7k4m2q/venue?id=${encodeURIComponent(v.id)}`} asChild>
            <Pressable style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8, borderTopWidth: 1, borderColor: C.hair }}>
              <Image source={v.cover_image_url ? { uri: v.cover_image_url } : null} style={{ width: 44, height: 44, borderRadius: 8, backgroundColor: C.fill }} />
              <View style={{ flex: 1, minWidth: 0 }}>
                <T w={600} size={15} numberOfLines={1}>{v.name_th}{v.name_en && v.name_en !== v.name_th ? <T size={13} color={C.sub}>  {v.name_en}</T> : null}</T>
                <T size={13} color={C.sub} numberOfLines={1}>{typeLabel[v.type] ?? v.type}{v.district ? ` · ${v.district}` : ''} · {v.event_count} งาน</T>
              </View>
              {v.lat == null ? <T size={12} w={700} color="#8A5200">ไม่มีพิกัด</T> : null}
            </Pressable>
          </Link>
        ))}
      </Card>
    </View>
  );
}
