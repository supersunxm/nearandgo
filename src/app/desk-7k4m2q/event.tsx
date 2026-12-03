import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Btn, Card, Choice, DateField, EVENT_STATUS, Field, FilePick, H, Loading, Note, Picker, Row } from '../../components/admin/ui';
import { T } from '../../components/T';
import { api, rpc, uploadCover } from '../../lib/admin/api';
import { CATEGORIES, useRefs } from '../../lib/admin/data';
import { bangkokToday, buildPayload, eventImportKey, isUrl, parseNumber, type EventPayload } from '../../lib/admin/importer';
import { C } from '../../lib/theme';

type Time = { start_date: string; end_date: string; start_time: string; end_time: string };
type Form = {
  title: string; category_id: string; venue: string[]; floor_zone: string; times: Time[];
  is_free: 'yes' | 'no' | 'unknown'; price_min: string; price_max: string; price_note: string; registration: string;
  artists: string[]; artists_extra: string; cover: string; source_url: string; ticket_url: string; organizer: string;
  description: string; status: string; publish_status: string;
};

const EMPTY: Form = {
  title: '', category_id: 'music', venue: [], floor_zone: '', times: [{ start_date: '', end_date: '', start_time: '', end_time: '' }],
  is_free: 'unknown', price_min: '', price_max: '', price_note: '', registration: '', artists: [], artists_extra: '',
  cover: '', source_url: '', ticket_url: '', organizer: '', description: '', status: 'scheduled', publish_status: 'published',
};

/** ค่าเวลาจากฐานข้อมูล (มีเขตเวลา) → "2026-12-02 10:00" เวลาไทย ตามที่ import_batch รับ */
const bkkStamp = (ts: string | null) => (ts ? new Date(Date.parse(ts) + 7 * 3600_000).toISOString().slice(0, 16).replace('T', ' ') : null);

export default function EventForm() {
  const { id, venue, artist, copy } = useLocalSearchParams<{ id?: string; venue?: string; artist?: string; copy?: string }>();
  const { refs, error: refsErr } = useRefs();
  const [f, setF] = useState<Form | null>(id || copy ? null : { ...EMPTY, venue: venue ? [venue] : [], artists: artist ? [artist] : [] });
  const [orig, setOrig] = useState<any>(null);
  const [errs, setErrs] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [confirmDel, setConfirmDel] = useState(false);

  useEffect(() => {
    const src = id || copy;
    if (!src) return;
    api<any[]>(`/rest/v1/admin_events?id=eq.${src}&select=*`).then(([e]) => {
      if (!e) return setMsg({ kind: 'error', text: 'ไม่พบงานนี้' });
      setOrig(id ? e : null);
      setF({
        title: e.title, category_id: e.category_id, venue: [e.venue_id], floor_zone: e.floor_zone ?? '',
        times: copy ? EMPTY.times : e.times.map((t: any) => ({ start_date: t.start_date, end_date: t.end_date, start_time: t.start_time ?? '', end_time: t.end_time ?? '' })),
        is_free: e.is_free == null ? 'unknown' : e.is_free ? 'yes' : 'no',
        price_min: e.price_min_thb?.toString() ?? '', price_max: e.price_max_thb?.toString() ?? '',
        price_note: e.price_note ?? '', registration: e.registration ?? '', artists: e.artist_ids,
        artists_extra: '', cover: e.cover_image_url, source_url: e.source_url, ticket_url: e.ticket_url ?? '',
        organizer: e.organizer ?? '', description: e.description_th ?? '', status: e.status,
        publish_status: copy ? 'published' : e.publish_status,
      });
    }).catch((e) => setMsg({ kind: 'error', text: e.message }));
  }, [id, copy]);

  // หลังโหลดรายชื่อศิลปิน: แยกชื่อที่ยังไม่มีในระบบออกมาไว้ในช่อง "ศิลปินอื่น"
  useEffect(() => {
    if (!refs || !orig?.artists_text || !f) return;
    const known = new Set(f.artists.flatMap((a) => { const r = refs.artists.find((x) => x.id === a); return r ? [r.name.toLowerCase(), ...r.aliases.map((s) => s.toLowerCase())] : []; }));
    const extra = orig.artists_text.split(/[;|,]/).map((s: string) => s.trim()).filter((s: string) => s && !known.has(s.toLowerCase()));
    if (extra.length && !f.artists_extra) setF({ ...f, artists_extra: extra.join(', ') });
  }, [refs, orig]);

  if (!f || !refs) return refsErr ? <Note kind="error">{refsErr}</Note> : msg ? <Note kind={msg.kind}>{msg.text}</Note> : <Loading />;
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setF({ ...f, [k]: v });
  const setTime = (i: number, k: keyof Time, v: string) => {
    const times = f.times.map((t, j) => (j === i ? { ...t, [k]: v, ...(k === 'start_date' && (!t.end_date || t.end_date < v) ? { end_date: v } : {}) } : t));
    set('times', times);
  };

  function check(): Record<string, string> {
    const e: Record<string, string> = {};
    if (!f!.title.trim()) e.title = 'ใส่ชื่องาน';
    if (!f!.venue.length) e.venue = 'เลือกสถานที่';
    if (!f!.cover) e.cover = 'ต้องมีรูปปก (วางลิงก์รูป หรือกดอัปโหลด)';
    else if (!isUrl(f!.cover)) e.cover = 'ลิงก์รูปไม่ถูกต้อง ต้องขึ้นต้นด้วย https://';
    if (!f!.source_url) e.source_url = 'ต้องมีลิงก์ต้นทาง (หน้าเว็บ/โพสต์ที่ประกาศงาน)';
    else if (!isUrl(f!.source_url)) e.source_url = 'ลิงก์ไม่ถูกต้อง ต้องขึ้นต้นด้วย https://';
    if (f!.ticket_url && !isUrl(f!.ticket_url)) e.ticket_url = 'ลิงก์ไม่ถูกต้อง';
    f!.times.forEach((t, i) => {
      if (!t.start_date) e[`t${i}`] = 'ใส่วันเริ่ม';
      else if (t.end_date && t.end_date < t.start_date) e[`t${i}`] = 'วันจบมาก่อนวันเริ่ม';
      if ((t.start_time && !t.end_time) || (!t.start_time && t.end_time)) e[`t${i}`] = 'ใส่เวลาให้ครบทั้งเริ่มและจบ หรือเว้นว่างทั้งคู่';
    });
    const pmin = parseNumber(f!.price_min), pmax = parseNumber(f!.price_max);
    if (Number.isNaN(pmin)) e.price_min = 'ใส่เป็นตัวเลข';
    if (Number.isNaN(pmax)) e.price_max = 'ใส่เป็นตัวเลข';
    if (pmin != null && pmax != null && pmax < pmin) e.price_max = 'ราคาสูงสุดน้อยกว่าราคาเริ่ม';
    return e;
  }

  async function save(next: 'list' | 'again' | 'stay') {
    const e = check();
    setErrs(e);
    if (Object.keys(e).length) { setMsg({ kind: 'error', text: 'ยังกรอกไม่ครบ ดูช่องที่มีตัวแดง' }); return; }
    setBusy(true); setMsg(null);
    const F = f!;
    const times = F.times.map((t) => ({ start_date: t.start_date, end_date: t.end_date || t.start_date, start_time: t.start_time || null, end_time: t.end_time || null }))
      .sort((a, b) => a.start_date.localeCompare(b.start_date));
    const names = F.artists.map((a) => refs!.artists.find((x) => x.id === a)?.name).filter(Boolean);
    const artistsText = [...names, ...F.artists_extra.split(/[;|,]/).map((s) => s.trim()).filter(Boolean)].join(', ') || null;
    const pmin = parseNumber(F.price_min), pmax = parseNumber(F.price_max);
    const o = orig ?? {};
    const ev: EventPayload = {
      import_key: o.import_key ?? eventImportKey(null, F.title.trim(), F.venue[0], times[0].start_date),
      external_id: o.external_id ?? null, title: F.title.trim(), category_id: F.category_id,
      category_original: o.category_original ?? null, description_th: F.description.trim() || null,
      venue_id: F.venue[0], floor_zone: F.floor_zone.trim() || null, lat: o.lat ?? null, lng: o.lng ?? null,
      is_free: F.is_free === 'unknown' ? (pmin ? false : null) : F.is_free === 'yes',
      price_min_thb: pmin, price_max_thb: pmax, price_note: F.price_note.trim() || null,
      registration: F.registration.trim() || null, artists_text: artistsText, organizer: F.organizer.trim() || null,
      cover_image_url: F.cover, cover_image_source_page: o.cover_image_source_page ?? null, source_url: F.source_url,
      ticket_url: F.ticket_url || null, status: F.status, publish_status: F.publish_status, publish_explicit: true,
      confidence: o.confidence ?? null, check_note: o.check_note ?? null, checked_on: bangkokToday(),
      fetched_at: bkkStamp(o.fetched_at ?? null), times, artist_ids: F.artists,
    };
    try {
      const r = await rpc('admin_import', { p: buildPayload({ venues: [], artists: [], events: [ev] }) });
      const what = r.events_new ? 'เพิ่มงานแล้ว' : 'บันทึกการแก้ไขแล้ว';
      if (next === 'list') router.replace('/desk-7k4m2q');
      else if (next === 'again') {
        setF({ ...EMPTY, venue: F.venue, artists: F.artists, category_id: F.category_id, publish_status: F.publish_status });
        setErrs({});
        setMsg({ kind: 'ok', text: `${what}: ${ev.title} — กรอกงานถัดไปได้เลย (สถานที่และศิลปินคงไว้ให้)` });
      } else setMsg({ kind: 'ok', text: what });
    } catch (err: any) { setMsg({ kind: 'error', text: err.message }); }
    finally { setBusy(false); }
  }

  async function remove() {
    setBusy(true);
    try { await api(`/rest/v1/events?id=eq.${id}`, { method: 'DELETE' }); router.replace('/desk-7k4m2q'); }
    catch (e: any) { setMsg({ kind: 'error', text: e.message }); setBusy(false); }
  }

  async function upload(file: File) {
    setUploading(true);
    try { set('cover', await uploadCover(file)); setErrs({ ...errs, cover: '' }); }
    catch (e: any) { setErrs({ ...errs, cover: `อัปโหลดไม่สำเร็จ: ${e.message}` }); }
    finally { setUploading(false); }
  }

  return (
    <View style={{ gap: 14 }}>
      <H sub={id ? 'แก้แล้วกดบันทึก การเปลี่ยนแปลงขึ้นเว็บทันที' : 'ช่องที่มี * ต้องกรอก'}>{id ? 'แก้ไขงาน' : 'เพิ่มงาน'}</H>

      <Card>
        <T w={700} size={16}>ข้อมูลงาน</T>
        <Field label="ชื่องาน" required value={f.title} onChange={(v) => set('title', v)} error={errs.title} />
        <Choice label="หมวด" value={f.category_id} options={CATEGORIES} onChange={(v) => set('category_id', v)} />
        <Row>
          <Picker label="สถานที่" required items={refs.venues} text={(v) => v.name_th + (v.name_en && v.name_en !== v.name_th ? ` (${v.name_en})` : '')}
            selected={f.venue} onSelect={(v) => set('venue', v)} error={errs.venue} />
          <Field label="จุดในสถานที่" value={f.floor_zone} onChange={(v) => set('floor_zone', v)} placeholder="เช่น ลาน Parc Paragon ชั้น M" />
        </Row>
        <Field label="คำอธิบายสั้นๆ" multiline value={f.description} onChange={(v) => set('description', v)} hint="2–3 บรรทัด" />
      </Card>

      <Card>
        <T w={700} size={16}>วันและเวลา</T>
        <T size={13} color={C.sub}>งานที่จัดต่อเนื่องใส่ช่วงเดียว งานที่จัดเฉพาะบางวัน (เช่น ทุกเสาร์) กด “เพิ่มวัน” ทีละวัน เวลาเว้นว่างได้ถ้าไม่รู้</T>
        {f.times.map((t, i) => (
          <View key={i} style={{ gap: 4 }}>
            <Row style={{ alignItems: 'flex-end' }}>
              <DateField label="วันเริ่ม" required value={t.start_date} onChange={(v) => setTime(i, 'start_date', v)} />
              <DateField label="วันจบ" value={t.end_date} onChange={(v) => setTime(i, 'end_date', v)} />
              <DateField type="time" label="เวลาเปิด" value={t.start_time} onChange={(v) => setTime(i, 'start_time', v)} />
              <DateField type="time" label="เวลาปิด" value={t.end_time} onChange={(v) => setTime(i, 'end_time', v)} />
              {f.times.length > 1 ? <Btn small kind="ghost" label="ลบ" onPress={() => set('times', f.times.filter((_, j) => j !== i))} /> : null}
            </Row>
            {errs[`t${i}`] ? <T size={12} color={C.accent}>{errs[`t${i}`]}</T> : null}
          </View>
        ))}
        <View style={{ flexDirection: 'row' }}>
          <Btn small kind="plain" label="+ เพิ่มวัน/ช่วงเวลา" onPress={() => {
            const last = f.times[f.times.length - 1];
            set('times', [...f.times, { start_date: '', end_date: '', start_time: last.start_time, end_time: last.end_time }]);
          }} />
        </View>
      </Card>

      <Card>
        <T w={700} size={16}>ศิลปิน</T>
        <Picker multi label="ศิลปินในระบบ" items={refs.artists} text={(a) => a.name} selected={f.artists} onSelect={(v) => set('artists', v)} />
        <Field label="ศิลปินอื่นที่ยังไม่มีในระบบ" value={f.artists_extra} onChange={(v) => set('artists_extra', v)} hint="คั่นด้วยจุลภาค จะแสดงเป็นข้อความ แต่ยังไม่ลิงก์ไปหน้าศิลปิน" />
      </Card>

      <Card>
        <T w={700} size={16}>ราคาและการเข้างาน</T>
        <Choice label="เข้าฟรีไหม" value={f.is_free} onChange={(v) => set('is_free', v)} options={[['yes', 'ฟรี'], ['no', 'มีค่าใช้จ่าย'], ['unknown', 'ไม่ระบุ']]} />
        <Row>
          <Field label="ราคาเริ่ม (บาท)" value={f.price_min} onChange={(v) => set('price_min', v)} error={errs.price_min} keyboard="numeric" />
          <Field label="ราคาสูงสุด (บาท)" value={f.price_max} onChange={(v) => set('price_max', v)} error={errs.price_max} keyboard="numeric" />
          <Field label="หมายเหตุราคา" value={f.price_note} onChange={(v) => set('price_note', v)} placeholder="เช่น ซื้อครบ 1,000 รับบัตรฟรี" />
        </Row>
        <Row>
          <Field label="การลงทะเบียน/จอง" value={f.registration} onChange={(v) => set('registration', v)} placeholder="เช่น ลงทะเบียนล่วงหน้าทาง LINE" />
          <Field label="ผู้จัด" value={f.organizer} onChange={(v) => set('organizer', v)} />
        </Row>
      </Card>

      <Card>
        <T w={700} size={16}>รูปและลิงก์</T>
        <Row style={{ alignItems: 'flex-end' }}>
          <Field label="รูปปก" required value={f.cover} onChange={(v) => set('cover', v.trim())} error={errs.cover} placeholder="https://… หรือกดอัปโหลด" />
          <FilePick label="อัปโหลดรูป" accept="image/*" onFile={upload} busy={uploading} />
        </Row>
        {isUrl(f.cover) ? <Image source={{ uri: f.cover }} style={{ width: 160, height: 200, borderRadius: 10, backgroundColor: C.fill }} contentFit="cover" /> : null}
        <Field label="ลิงก์ต้นทาง" required value={f.source_url} onChange={(v) => set('source_url', v.trim())} error={errs.source_url} hint="หน้าเว็บหรือโพสต์ที่ประกาศงาน ใช้ตรวจสอบภายหลัง" />
        <Field label="ลิงก์ซื้อบัตร" value={f.ticket_url} onChange={(v) => set('ticket_url', v.trim())} error={errs.ticket_url} />
      </Card>

      <Card>
        <T w={700} size={16}>สถานะ</T>
        <Row>
          <Choice label="การแสดงผล" value={f.publish_status} onChange={(v) => set('publish_status', v)} options={[['published', 'แสดงบนเว็บ'], ['review', 'รอตรวจ'], ['hidden', 'ซ่อน']]} />
          <Choice label="สถานะงาน" value={f.status} onChange={(v) => set('status', v)} options={EVENT_STATUS} />
        </Row>
      </Card>

      {msg ? <Note kind={msg.kind}>{msg.text}</Note> : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'space-between' }}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          <Btn label="บันทึก" busy={busy} onPress={() => save(id ? 'stay' : 'list')} />
          {!id ? <Btn kind="plain" label="บันทึกแล้วเพิ่มงานต่อ" onPress={() => save('again')} disabled={busy} /> : null}
          {id ? <Btn kind="plain" label="คัดลอกเป็นงานใหม่" onPress={() => router.push(`/desk-7k4m2q/event?copy=${id}`)} /> : null}
          <Btn kind="ghost" label="กลับ" onPress={() => router.replace('/desk-7k4m2q')} />
        </View>
        {id ? (confirmDel
          ? <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
              <T size={13} color={C.sub}>ลบถาวร ย้อนไม่ได้ (ถ้าแค่ไม่อยากให้เห็น ใช้ “ซ่อน”)</T>
              <Btn kind="danger" label="ยืนยันลบ" onPress={remove} busy={busy} />
              <Btn kind="ghost" label="ไม่ลบ" onPress={() => setConfirmDel(false)} />
            </View>
          : <Pressable onPress={() => setConfirmDel(true)}><T size={14} color="#B3261E" w={600}>ลบงานนี้</T></Pressable>) : null}
      </View>
    </View>
  );
}
