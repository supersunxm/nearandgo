import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Btn, Card, Choice, Field, FilePick, H, Loading, Note, Row } from '../../components/admin/ui';
import { T } from '../../components/T';
import { api, point, uploadCover } from '../../lib/admin/api';
import { invalidateRefs, loadRefs, type VenueRow } from '../../lib/admin/data';
import { inBangkok, isUrl, norm, shortHash, slug, VENUE_TYPES } from '../../lib/admin/importer';
import { C } from '../../lib/theme';

const EMPTY = { name_th: '', name_en: '', aliases: '', type: 'mall', district: '', address: '', coords: '', nearest_station: '', opening_hours: '', website: '', cover_image_url: '' };

/** รับพิกัดแบบที่คัดลอกจาก Google Maps เช่น "13.7466, 100.5347" */
function parseCoords(s: string): { lat: number; lng: number } | null | 'bad' {
  if (!s.trim()) return null;
  const m = /^\s*(-?\d+(?:\.\d+)?)\s*[, ]\s*(-?\d+(?:\.\d+)?)\s*$/.exec(s);
  if (!m) return 'bad';
  return { lat: Number(m[1]), lng: Number(m[2]) };
}

export default function VenueForm() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const [f, setF] = useState<typeof EMPTY | null>(id ? null : EMPTY);
  const [row, setRow] = useState<VenueRow | null>(null);
  const [errs, setErrs] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [del, setDel] = useState(false);

  useEffect(() => {
    if (!id) return;
    loadRefs(true).then(({ venues }) => {
      const v = venues.find((x) => x.id === id);
      if (!v) return setMsg({ kind: 'error', text: 'ไม่พบสถานที่นี้' });
      setRow(v);
      setF({
        name_th: v.name_th, name_en: v.name_en ?? '', aliases: v.aliases.join(', '), type: v.type, district: v.district ?? '',
        address: v.address ?? '', coords: v.lat != null ? `${v.lat}, ${v.lng}` : '', nearest_station: v.nearest_station ?? '',
        opening_hours: v.opening_hours ?? '', website: v.website ?? '', cover_image_url: v.cover_image_url ?? '',
      });
    }).catch((e) => setMsg({ kind: 'error', text: e.message }));
  }, [id]);

  if (!f) return msg ? <Note kind={msg.kind}>{msg.text}</Note> : <Loading />;
  const set = (k: keyof typeof EMPTY, v: string) => setF({ ...f, [k]: v });
  const c = parseCoords(f.coords);

  async function save() {
    const e: Record<string, string> = {};
    if (!f!.name_th.trim()) e.name_th = 'ใส่ชื่อ';
    if (c === 'bad') e.coords = 'รูปแบบไม่ถูกต้อง ใช้แบบ 13.7466, 100.5347';
    if (f!.website && !isUrl(f!.website)) e.website = 'ลิงก์ไม่ถูกต้อง';
    if (f!.cover_image_url && !isUrl(f!.cover_image_url)) e.cover_image_url = 'ลิงก์ไม่ถูกต้อง';
    setErrs(e);
    if (Object.keys(e).length) return;
    setBusy(true); setMsg(null);
    const F = f!;
    const coords = c && c !== 'bad' ? c : null;
    const body = {
      name_th: F.name_th.trim(), name_en: F.name_en.trim() || null,
      // เปลี่ยนชื่อแล้วเก็บชื่อเดิมไว้เป็นชื่อเรียกอื่น ไฟล์เก่าจะยังจับคู่ได้
      aliases: [...new Set([...F.aliases.split(/[,;|]/), row?.name_th, row?.name_en]
        .map((s) => (s ?? '').trim()).filter((s) => s && s !== F.name_th.trim() && s !== F.name_en.trim()))], type: F.type,
      district: F.district.trim() || null, address: F.address.trim() || null,
      location: point(coords?.lat ?? null, coords?.lng ?? null), nearest_station: F.nearest_station.trim() || null,
      opening_hours: F.opening_hours.trim() || null, website: F.website || null, cover_image_url: F.cover_image_url || null,
    };
    try {
      if (id) {
        await api(`/rest/v1/venues?id=eq.${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(body) });
        setMsg({ kind: 'ok', text: 'บันทึกแล้ว' });
      } else {
        const newId = slug(body.name_en) || `v-${shortHash(norm(body.name_th))}`;
        await api('/rest/v1/venues', { method: 'POST', body: JSON.stringify({ id: newId, ...body }) });
        invalidateRefs();
        router.replace(`/desk-7k4m2q/venue?id=${encodeURIComponent(newId)}`);
        return;
      }
      invalidateRefs();
    } catch (err: any) { setMsg({ kind: 'error', text: err.message.includes('ซ้ำ') ? 'มีสถานที่ชื่ออังกฤษนี้อยู่แล้ว ค้นหาในรายการก่อน' : err.message }); }
    finally { setBusy(false); }
  }

  async function remove() {
    setBusy(true);
    try { await api(`/rest/v1/venues?id=eq.${encodeURIComponent(id!)}`, { method: 'DELETE' }); invalidateRefs(); router.replace('/desk-7k4m2q/venues'); }
    catch (e: any) { setMsg({ kind: 'error', text: e.message }); setBusy(false); }
  }

  return (
    <View style={{ gap: 14 }}>
      <H sub={row ? `${row.event_count} งานที่นี่ · รหัส ${row.id}` : 'ชื่อเรียกอื่นช่วยให้ไฟล์จาก Gemini จับคู่ถูก เช่น MBK, เอ็มบีเค'}>{id ? f.name_th || 'แก้ไขสถานที่' : 'เพิ่มสถานที่'}</H>
      <Card>
        <Row>
          <Field label="ชื่อไทย" required value={f.name_th} onChange={(v) => set('name_th', v)} error={errs.name_th} />
          <Field label="ชื่ออังกฤษ" value={f.name_en} onChange={(v) => set('name_en', v)} hint={id ? undefined : 'ใช้สร้างรหัสสถานที่'} />
        </Row>
        <Field label="ชื่อเรียกอื่น" value={f.aliases} onChange={(v) => set('aliases', v)} hint="คั่นด้วยจุลภาค" />
        <Choice label="ประเภท" value={f.type} onChange={(v) => set('type', v)} options={VENUE_TYPES} />
        <Row>
          <Field label="ย่าน" value={f.district} onChange={(v) => set('district', v)} placeholder="เช่น สยาม" />
          <Field label="สถานีใกล้สุด" value={f.nearest_station} onChange={(v) => set('nearest_station', v)} placeholder="เช่น BTS สยาม" />
          <Field label="เวลาเปิด" value={f.opening_hours} onChange={(v) => set('opening_hours', v)} placeholder="10:00–22:00" />
        </Row>
        <Field label="ที่อยู่" value={f.address} onChange={(v) => set('address', v)} />
        <Field label="พิกัด" value={f.coords} onChange={(v) => set('coords', v)} error={errs.coords}
          hint={c && c !== 'bad' && !inBangkok(c.lat, c.lng) ? '⚠️ พิกัดอยู่นอกกรุงเทพ ตรวจว่าไม่สลับกัน' : 'Google Maps: คลิกขวาที่จุด → คลิกตัวเลขพิกัดเพื่อคัดลอก แล้ววางที่นี่'} />
        <Field label="เว็บไซต์" value={f.website} onChange={(v) => set('website', v.trim())} error={errs.website} />
        <Row style={{ alignItems: 'flex-end' }}>
          <Field label="รูป" value={f.cover_image_url} onChange={(v) => set('cover_image_url', v.trim())} error={errs.cover_image_url} />
          <FilePick label="อัปโหลดรูป" accept="image/*" onFile={async (file) => {
            try { set('cover_image_url', await uploadCover(file, 'venues')); } catch (e: any) { setErrs({ cover_image_url: e.message }); }
          }} />
        </Row>
        {isUrl(f.cover_image_url) ? <Image source={{ uri: f.cover_image_url }} style={{ width: 200, height: 120, borderRadius: 10 }} contentFit="cover" /> : null}
      </Card>
      {msg ? <Note kind={msg.kind}>{msg.text}</Note> : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'space-between' }}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          <Btn label="บันทึก" onPress={save} busy={busy} />
          {id ? <Btn kind="plain" label="+ เพิ่มงานที่นี่" onPress={() => router.push(`/desk-7k4m2q/event?venue=${encodeURIComponent(id)}`)} /> : null}
          {id ? <Btn kind="plain" label="เพิ่มตารางงานที่นี่" onPress={() => router.push('/desk-7k4m2q/bulk?mode=venue')} /> : null}
          <Btn kind="ghost" label="กลับ" onPress={() => router.replace('/desk-7k4m2q/venues')} />
        </View>
        {id && row ? (row.event_count ? <T size={13} color={C.sub}>ลบไม่ได้ เพราะมี {row.event_count} งานอยู่ที่นี่</T> : del
          ? <View style={{ flexDirection: 'row', gap: 8 }}><Btn kind="danger" label="ยืนยันลบ" onPress={remove} busy={busy} /><Btn kind="ghost" label="ไม่ลบ" onPress={() => setDel(false)} /></View>
          : <Pressable onPress={() => setDel(true)}><T size={14} color="#B3261E" w={600}>ลบสถานที่นี้</T></Pressable>) : null}
      </View>
    </View>
  );
}
