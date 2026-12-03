import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Btn, Card, Field, FilePick, H, Loading, Note, Row } from '../../components/admin/ui';
import { T } from '../../components/T';
import { api, uploadCover } from '../../lib/admin/api';
import { invalidateRefs, loadRefs, type ArtistRow } from '../../lib/admin/data';
import { isUrl, norm, shortHash, slug } from '../../lib/admin/importer';
import { C } from '../../lib/theme';

const EMPTY = { name: '', aliases: '', genre: '', instagram_url: '', facebook_url: '', profile_image_url: '' };
const URLS = ['instagram_url', 'facebook_url', 'profile_image_url'] as const;

export default function ArtistForm() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const [f, setF] = useState<typeof EMPTY | null>(id ? null : EMPTY);
  const [row, setRow] = useState<ArtistRow | null>(null);
  const [errs, setErrs] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [del, setDel] = useState(false);

  useEffect(() => {
    if (!id) return;
    loadRefs(true).then(({ artists }) => {
      const a = artists.find((x) => x.id === id);
      if (!a) return setMsg({ kind: 'error', text: 'ไม่พบศิลปินนี้' });
      setRow(a);
      setF({ name: a.name, aliases: a.aliases.join(', '), genre: a.genre ?? '', instagram_url: a.instagram_url ?? '', facebook_url: a.facebook_url ?? '', profile_image_url: a.profile_image_url ?? '' });
    }).catch((e) => setMsg({ kind: 'error', text: e.message }));
  }, [id]);

  if (!f) return msg ? <Note kind={msg.kind}>{msg.text}</Note> : <Loading />;
  const set = (k: keyof typeof EMPTY, v: string) => setF({ ...f, [k]: v });

  async function save() {
    const e: Record<string, string> = {};
    if (!f!.name.trim()) e.name = 'ใส่ชื่อ';
    for (const k of URLS) if (f![k] && !isUrl(f![k])) e[k] = 'ลิงก์ไม่ถูกต้อง';
    setErrs(e);
    if (Object.keys(e).length) return;
    setBusy(true); setMsg(null);
    const F = f!;
    const body = {
      name: F.name.trim(),
      aliases: [...new Set([...F.aliases.split(/[,;|]/), row && row.name !== F.name.trim() ? row.name : ''].map((s) => s.trim()).filter(Boolean))],
      genre: F.genre.trim() || null, instagram_url: F.instagram_url || null, facebook_url: F.facebook_url || null,
      profile_image_url: F.profile_image_url || null,
    };
    try {
      if (id) {
        await api(`/rest/v1/artists?id=eq.${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(body) });
        invalidateRefs();
        setMsg({ kind: 'ok', text: 'บันทึกแล้ว' });
      } else {
        const newId = slug(body.name) || `a-${shortHash(norm(body.name))}`;
        await api('/rest/v1/artists', { method: 'POST', body: JSON.stringify({ id: newId, ...body }) });
        invalidateRefs();
        router.replace(`/desk-7k4m2q/artist?id=${encodeURIComponent(newId)}`);
        return;
      }
    } catch (err: any) { setMsg({ kind: 'error', text: err.message.includes('ซ้ำ') ? 'มีศิลปินชื่อนี้อยู่แล้ว ค้นหาในรายการก่อน' : err.message }); }
    finally { setBusy(false); }
  }

  async function remove() {
    setBusy(true);
    try { await api(`/rest/v1/artists?id=eq.${encodeURIComponent(id!)}`, { method: 'DELETE' }); invalidateRefs(); router.replace('/desk-7k4m2q/artists'); }
    catch (e: any) { setMsg({ kind: 'error', text: e.message }); setBusy(false); }
  }

  return (
    <View style={{ gap: 14 }}>
      <H sub={row ? `${row.event_count} งาน · รหัส ${row.id}` : 'ชื่อเรียกอื่นช่วยให้ไฟล์จับคู่ถูก เช่น ชื่อไทย/อังกฤษ'}>{id ? f.name || 'แก้ไขศิลปิน' : 'เพิ่มศิลปิน'}</H>
      <Card>
        <Row>
          <Field label="ชื่อ" required value={f.name} onChange={(v) => set('name', v)} error={errs.name} />
          <Field label="แนวเพลง" value={f.genre} onChange={(v) => set('genre', v)} />
        </Row>
        <Field label="ชื่อเรียกอื่น" value={f.aliases} onChange={(v) => set('aliases', v)} hint="คั่นด้วยจุลภาค" />
        <Row>
          <Field label="Instagram" value={f.instagram_url} onChange={(v) => set('instagram_url', v.trim())} error={errs.instagram_url} placeholder="https://instagram.com/…" />
          <Field label="Facebook" value={f.facebook_url} onChange={(v) => set('facebook_url', v.trim())} error={errs.facebook_url} />
        </Row>
        <Row style={{ alignItems: 'flex-end' }}>
          <Field label="รูปโปรไฟล์" value={f.profile_image_url} onChange={(v) => set('profile_image_url', v.trim())} error={errs.profile_image_url} />
          <FilePick label="อัปโหลดรูป" accept="image/*" onFile={async (file) => {
            try { set('profile_image_url', await uploadCover(file, 'artists')); } catch (e: any) { setErrs({ profile_image_url: e.message }); }
          }} />
        </Row>
        {isUrl(f.profile_image_url) ? <Image source={{ uri: f.profile_image_url }} style={{ width: 96, height: 96, borderRadius: 48 }} contentFit="cover" /> : null}
      </Card>
      {msg ? <Note kind={msg.kind}>{msg.text}</Note> : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'space-between' }}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          <Btn label="บันทึก" onPress={save} busy={busy} />
          {id ? <Btn kind="plain" label="+ เพิ่มงานของศิลปินนี้" onPress={() => router.push(`/desk-7k4m2q/event?artist=${encodeURIComponent(id)}`)} /> : null}
          {id ? <Btn kind="plain" label="เพิ่มตารางทัวร์" onPress={() => router.push('/desk-7k4m2q/bulk?mode=artist')} /> : null}
          <Btn kind="ghost" label="กลับ" onPress={() => router.replace('/desk-7k4m2q/artists')} />
        </View>
        {id ? (del
          ? <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
              <T size={13} color={C.sub}>งานของศิลปินนี้ยังอยู่ แค่ไม่ลิงก์มาที่ศิลปิน</T>
              <Btn kind="danger" label="ยืนยันลบ" onPress={remove} busy={busy} /><Btn kind="ghost" label="ไม่ลบ" onPress={() => setDel(false)} />
            </View>
          : <Pressable onPress={() => setDel(true)}><T size={14} color="#B3261E" w={600}>ลบศิลปินนี้</T></Pressable>) : null}
      </View>
    </View>
  );
}
