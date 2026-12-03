import { Image } from 'expo-image';
import { Link, router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Btn, Card, Choice, Field, H, Loading, Note, range, StatusPill } from '../../components/admin/ui';
import { T } from '../../components/T';
import { api } from '../../lib/admin/api';
import { bangkokToday } from '../../lib/admin/importer';
import { C } from '../../lib/theme';

type Ev = {
  id: string; title: string; venue_name_th: string; category_label: string; first_date: string | null;
  last_date: string | null; publish_status: string; status: string; cover_image_url: string; updated_at: string;
};
type Tab = 'review' | 'published' | 'hidden' | 'all';
type When = 'current' | 'ended' | 'any';

export default function AdminEvents() {
  const [rows, setRows] = useState<Ev[] | null>(null);
  const [err, setErr] = useState('');
  const [tab, setTab] = useState<Tab>('review');
  const [when, setWhen] = useState<When>('current');
  const [q, setQ] = useState('');
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const today = bangkokToday();

  async function load() {
    try {
      setRows(await api<Ev[]>('/rest/v1/admin_events?select=id,title,venue_name_th,category_label,first_date,last_date,publish_status,status,cover_image_url,updated_at&order=first_date.desc.nullslast'));
    } catch (e: any) { setErr(e.message); }
  }
  useEffect(() => { load(); }, []);

  const inWhen = (e: Ev) => when === 'any' || (when === 'ended' ? (e.last_date ?? '') < today : (e.last_date ?? '9999') >= today);
  const counts = useMemo(() => {
    const c: Record<string, number> = { review: 0, published: 0, hidden: 0, all: 0 };
    for (const e of rows ?? []) if (inWhen(e)) { c[e.publish_status]++; c.all++; }
    return c;
  }, [rows, when]);
  const list = useMemo(() => {
    const n = (s: string) => s.toLowerCase().replace(/\s+/g, '');
    return (rows ?? []).filter((e) => inWhen(e) && (tab === 'all' || e.publish_status === tab)
      && (!q || n(`${e.title}${e.venue_name_th}`).includes(n(q))));
  }, [rows, tab, when, q]);

  async function setStatus(ids: string[], s: string) {
    setBusy(true); setErr('');
    try {
      await api(`/rest/v1/events?id=in.(${ids.join(',')})`, { method: 'PATCH', body: JSON.stringify({ publish_status: s }) });
      setRows((r) => r?.map((e) => (ids.includes(e.id) ? { ...e, publish_status: s } : e)) ?? r);
      setPicked(new Set());
    } catch (e: any) { setErr(e.message); }
    finally { setBusy(false); }
  }

  const toggle = (id: string) => setPicked((p) => { const n = new Set(p); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const allPicked = list.length > 0 && list.every((e) => picked.has(e.id));

  return (
    <View style={{ gap: 14 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: 10 }}>
        <H sub="งานที่ “แสดง” เท่านั้นที่คนทั่วไปเห็น">งานทั้งหมด</H>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Btn kind="plain" label="เพิ่มเป็นชุด" onPress={() => router.push('/desk-7k4m2q/bulk')} />
          <Btn label="+ เพิ่มงาน" onPress={() => router.push('/desk-7k4m2q/event')} />
        </View>
      </View>
      <Card>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 16, alignItems: 'flex-end' }}>
          <Choice value={tab} onChange={(v) => { setTab(v); setPicked(new Set()); }} options={[
            ['review', `รอตรวจ ${counts.review}`], ['published', `แสดง ${counts.published}`],
            ['hidden', `ซ่อน ${counts.hidden}`], ['all', `ทั้งหมด ${counts.all}`],
          ]} />
          <Choice value={when} onChange={setWhen} options={[['current', 'ยังไม่จบ'], ['ended', 'จบแล้ว'], ['any', 'ทุกช่วง']]} />
          <Field label="" value={q} onChange={setQ} placeholder="ค้นหาชื่องานหรือสถานที่" style={{ flexBasis: 240 }} />
        </View>
        {picked.size ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center', backgroundColor: C.fill, borderRadius: 12, padding: 8 }}>
            <T w={600} size={14} style={{ marginHorizontal: 6 }}>เลือก {picked.size} งาน</T>
            <Btn small busy={busy} label="ให้แสดง" onPress={() => setStatus([...picked], 'published')} />
            <Btn small kind="plain" label="กลับไปรอตรวจ" onPress={() => setStatus([...picked], 'review')} />
            <Btn small kind="plain" label="ซ่อน" onPress={() => setStatus([...picked], 'hidden')} />
            <Btn small kind="ghost" label="ยกเลิกที่เลือก" onPress={() => setPicked(new Set())} />
          </View>
        ) : null}
        {err ? <Note kind="error">{err}</Note> : null}
        {!rows ? <Loading /> : !list.length ? <T color={C.sub} style={{ padding: 20, textAlign: 'center' }}>ไม่มีงานในกลุ่มนี้</T> : (
          <View>
            <Pressable onPress={() => setPicked(allPicked ? new Set() : new Set(list.map((e) => e.id)))} style={{ paddingVertical: 6 }}>
              <T size={13} color={C.accent} w={600}>{allPicked ? 'ไม่เลือกทั้งหมด' : `เลือกทั้งหมด ${list.length} งาน`}</T>
            </Pressable>
            {list.map((e) => (
              <View key={e.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, borderTopWidth: 1, borderColor: C.hair }}>
                <Pressable onPress={() => toggle(e.id)} accessibilityRole="checkbox" accessibilityState={{ checked: picked.has(e.id) }}
                  style={{ width: 22, height: 22, borderRadius: 6, borderWidth: 2, borderColor: picked.has(e.id) ? C.ink : '#C7C7CC', backgroundColor: picked.has(e.id) ? C.ink : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
                  {picked.has(e.id) ? <T size={12} color="#fff" w={800}>✓</T> : null}
                </Pressable>
                <Image source={{ uri: e.cover_image_url }} style={{ width: 52, height: 52, borderRadius: 8, backgroundColor: C.fill }} contentFit="cover" />
                <Link href={`/desk-7k4m2q/event?id=${e.id}`} asChild>
                  <Pressable style={{ flex: 1, minWidth: 0 }}>
                    <T w={600} size={15} numberOfLines={1}>{e.title}</T>
                    <T size={13} color={C.sub} numberOfLines={1}>
                      {e.venue_name_th} · {range(e.first_date, e.last_date)} · {e.category_label}
                      {e.status !== 'scheduled' ? (e.status === 'cancelled' ? ' · ยกเลิก' : ' · เลื่อน') : ''}
                    </T>
                  </Pressable>
                </Link>
                <StatusPill s={e.publish_status} />
                {e.publish_status !== 'published'
                  ? <Btn small label="แสดง" onPress={() => setStatus([e.id], 'published')} />
                  : <Btn small kind="plain" label="ซ่อน" onPress={() => setStatus([e.id], 'hidden')} />}
              </View>
            ))}
          </View>
        )}
      </Card>
    </View>
  );
}
