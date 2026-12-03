import { useLocalSearchParams } from 'expo-router';
import { createElement, useMemo, useState } from 'react';
import { Platform, ScrollView, TextInput, View } from 'react-native';
import { Btn, Card, Choice, FilePick, H, Loading, Note, Picker, Row } from '../../components/admin/ui';
import { T } from '../../components/T';
import { rpc } from '../../lib/admin/api';
import { CATEGORIES, invalidateRefs, useRefs, type Refs } from '../../lib/admin/data';
import { buildPayload, readCsvText, SCHEMAS, validate, type CsvRow, type FileRows, type Kind } from '../../lib/admin/importer';
import { C } from '../../lib/theme';

type Mode = 'file' | 'artist' | 'venue';

export default function Bulk() {
  const params = useLocalSearchParams<{ mode?: Mode }>();
  const [mode, setMode] = useState<Mode>(params.mode ?? 'file');
  const { refs, error } = useRefs();
  if (error) return <Note kind="error">{error}</Note>;
  if (!refs) return <Loading />;
  return (
    <View style={{ gap: 14 }}>
      <H sub="ทุกแบบจะตรวจข้อมูลให้ดูก่อน กดนำเข้าแล้วจึงเข้าฐานข้อมูลจริง งานเดิมที่ซ้ำจะถูกอัปเดต ไม่เกิดงานซ้ำ">เพิ่มเป็นชุด</H>
      <Choice value={mode} onChange={setMode} options={[['file', 'จากไฟล์ / ชีต'], ['artist', 'ตารางงานของศิลปิน'], ['venue', 'ตารางงานของสถานที่/ห้าง']]} />
      {mode === 'file' ? <FileMode refs={refs} /> : <GridMode key={mode} mode={mode} refs={refs} />}
    </View>
  );
}

// ---------------------------------------------------------------------------
// จากไฟล์ CSV หรือวางจาก Google Sheets
// ---------------------------------------------------------------------------

function FileMode({ refs }: { refs: Refs }) {
  const [files, setFiles] = useState<FileRows[]>([]);
  const [notes, setNotes] = useState<string[]>([]);
  const [paste, setPaste] = useState('');

  function addText(name: string, text: string) {
    const r = readCsvText(name, text);
    if (r.error) { setNotes((n) => [...n, r.error!]); return; }
    setFiles((fs) => [...fs.filter((f) => f.name !== name), r.file!]);
    if (r.extra?.length) setNotes((n) => [...n, `"${name}" มีคอลัมน์ที่ไม่ได้ใช้: ${r.extra!.join(', ')}`]);
  }

  return (
    <View style={{ gap: 14 }}>
      <Card>
        <T w={700} size={16}>1. เลือกไฟล์</T>
        <T size={14} color={C.sub}>
          ใช้ไฟล์ CSV แบบเดียวกับที่ Gemini ส่งมา (งาน / สถานที่ / ศิลปิน) ใส่ได้หลายไฟล์พร้อมกัน ระบบดูจากหัวตารางเองว่าเป็นไฟล์อะไร
          ถ้าใส่ไฟล์สถานที่หรือศิลปินด้วย งานในไฟล์จะจับคู่กับรายชื่อใหม่ได้ทันที
        </T>
        <Row style={{ alignItems: 'center' }}>
          <FilePick label="เลือกไฟล์ CSV" accept=".csv,text/csv" onFile={async (f) => addText(f.name, await f.text())} />
          <T size={13} color={C.sub}>แบบฟอร์มเปล่า:</T>
          {(['events', 'venues', 'artists'] as Kind[]).map((k) => <Template key={k} kind={k} />)}
        </Row>
        <T w={600} size={13}>หรือคัดลอกจาก Google Sheets (เลือกรวมแถวหัวตาราง) แล้ววางที่นี่</T>
        <TextInput
          value={paste} onChangeText={setPaste} multiline placeholder="วางข้อมูลที่นี่"
          style={{ fontFamily: 'monospace', fontSize: 12, minHeight: 90, borderWidth: 1, borderColor: C.hair, borderRadius: 10, padding: 10, backgroundColor: '#FAFAFC' } as any}
        />
        <View style={{ flexDirection: 'row' }}>
          <Btn small kind="plain" label="ใช้ข้อมูลที่วาง" disabled={!paste.trim()} onPress={() => { addText(`วาง ${files.length + 1}`, paste); setPaste(''); }} />
        </View>
        {files.map((f) => (
          <View key={f.name} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <T w={600} size={14}>📄 {f.name}</T>
            <T size={13} color={C.sub}>{SCHEMAS[f.kind].label} {f.rows.length} แถว</T>
            <Btn small kind="ghost" label="เอาออก" onPress={() => setFiles(files.filter((x) => x !== f))} />
          </View>
        ))}
        {notes.map((n, i) => <Note key={i} kind="warn">{n}</Note>)}
      </Card>
      {files.length ? <Preview refs={refs} files={files} defaultPublish={false} onDone={() => setFiles([])} /> : null}
    </View>
  );
}

function Template({ kind }: { kind: Kind }) {
  if (Platform.OS !== 'web') return null;
  const s = SCHEMAS[kind];
  const header = kind === 'events' ? [...s.required, 'floor_zone', 'specific_dates', 'price_max_thb', 'price_note', 'registration', 'organizer', 'publish_status'] : [...s.required, 'aliases'];
  const href = `data:text/csv;charset=utf-8,${encodeURIComponent('﻿' + header.join(',') + '\n')}`;
  return createElement('a', { href, download: `nearandgo-${kind}.csv`, style: { color: C.accent, fontWeight: 600, fontSize: 13, fontFamily: 'NotoSansThai_600SemiBold' } }, s.label);
}

// ---------------------------------------------------------------------------
// ตารางงานของศิลปิน / ของสถานที่ (กรอกเป็นแถว)
// ---------------------------------------------------------------------------

type Col = { key: string; label: string; width: number; placeholder?: string; type?: 'date' | 'time' };

const ARTIST_COLS: Col[] = [
  { key: 'date', label: 'วันที่ *', width: 150, type: 'date' },
  { key: 'start_time', label: 'เริ่ม', width: 110, type: 'time' },
  { key: 'end_time', label: 'จบ', width: 110, type: 'time' },
  { key: 'venue_name', label: 'สถานที่ *', width: 200, placeholder: 'ชื่อตามระบบ' },
  { key: 'title', label: 'ชื่องาน', width: 240, placeholder: 'ว่าง = ชื่อศิลปิน @ สถานที่' },
  { key: 'cover_image_url', label: 'รูปปก', width: 200, placeholder: 'ว่าง = ใช้รูปด้านบน' },
  { key: 'source_url', label: 'ลิงก์ต้นทาง', width: 200, placeholder: 'ว่าง = ใช้ลิงก์ด้านบน' },
  { key: 'ticket_url', label: 'ลิงก์บัตร', width: 180 },
  { key: 'price_from_thb', label: 'ราคา', width: 90 },
];
const VENUE_COLS: Col[] = [
  { key: 'title', label: 'ชื่องาน *', width: 240 },
  { key: 'type', label: 'หมวด', width: 120, placeholder: 'เช่น ป๊อปอัป' },
  { key: 'date', label: 'วันเริ่ม *', width: 150, type: 'date' },
  { key: 'end_date', label: 'วันจบ', width: 150, type: 'date' },
  { key: 'start_time', label: 'เปิด', width: 110, type: 'time' },
  { key: 'end_time', label: 'ปิด', width: 110, type: 'time' },
  { key: 'floor_zone', label: 'จุดในสถานที่', width: 160 },
  { key: 'artist_names', label: 'ศิลปิน', width: 160 },
  { key: 'is_free', label: 'ฟรี?', width: 80, placeholder: 'ฟรี/ไม่' },
  { key: 'cover_image_url', label: 'รูปปก', width: 200, placeholder: 'ว่าง = ใช้รูปด้านบน' },
  { key: 'source_url', label: 'ลิงก์ต้นทาง', width: 200, placeholder: 'ว่าง = ใช้ลิงก์ด้านบน' },
];

const blank = (cols: Col[]) => Object.fromEntries(cols.map((c) => [c.key, '']));

function GridMode({ mode, refs }: { mode: 'artist' | 'venue'; refs: Refs }) {
  const cols = mode === 'artist' ? ARTIST_COLS : VENUE_COLS;
  const [owner, setOwner] = useState<string[]>([]);
  const [shared, setShared] = useState({ cover: '', source: '', category: mode === 'artist' ? 'music' : 'popup' });
  const [rows, setRows] = useState<Record<string, string>[]>([blank(cols), blank(cols), blank(cols)]);
  const [checked, setChecked] = useState<FileRows | null>(null);

  const ownerName = mode === 'artist' ? refs.artists.find((a) => a.id === owner[0])?.name : refs.venues.find((v) => v.id === owner[0])?.name_th;
  const catLabel = CATEGORIES.find(([id]) => id === shared.category)?.[1] ?? '';

  function toFile(): FileRows {
    const filled = rows.map((r, i) => ({ r, line: i + 1 })).filter(({ r }) => Object.values(r).some((v) => v.trim()));
    return {
      name: 'ตาราง', kind: 'events',
      rows: filled.map(({ r, line }) => {
        const venue = mode === 'venue' ? ownerName! : r.venue_name;
        const d: CsvRow = {
          title: r.title || (mode === 'artist' ? `${ownerName}${venue ? ` @ ${venue}` : ''}` : ''),
          type: r.type || catLabel,
          start_datetime: r.date, end_datetime: r.end_date || r.date, start_time: r.start_time ?? '', end_time: r.end_time ?? '',
          venue_name: venue ?? '', floor_zone: r.floor_zone ?? '',
          is_free: r.is_free ?? '', price_from_thb: r.price_from_thb ?? '', description_th: '',
          artist_names: mode === 'artist' ? ownerName! : r.artist_names ?? '',
          cover_image_url: r.cover_image_url || shared.cover, cover_image_source_page: r.source_url || shared.source,
          source_url: r.source_url || shared.source, ticket_url: r.ticket_url ?? '', status: '', fetched_at: '',
        };
        return { line, data: d };
      }),
    };
  }

  return (
    <View style={{ gap: 14 }}>
      <Card>
        <T w={700} size={16}>1. {mode === 'artist' ? 'ศิลปิน' : 'สถานที่'}และค่าที่ใช้ร่วมกัน</T>
        <Row>
          {mode === 'artist'
            ? <Picker label="ศิลปิน" required items={refs.artists} text={(a) => a.name} selected={owner} onSelect={setOwner} />
            : <Picker label="สถานที่" required items={refs.venues} text={(v) => v.name_th} selected={owner} onSelect={setOwner} />}
        </Row>
        <Choice label="หมวด (ใช้กับทุกแถวที่ไม่ได้ระบุ)" value={shared.category} options={CATEGORIES} onChange={(v) => setShared({ ...shared, category: v })} />
        <Row>
          <Box label="รูปปกร่วม (เช่น โปสเตอร์ทัวร์)" value={shared.cover} onChange={(v) => setShared({ ...shared, cover: v.trim() })} />
          <Box label="ลิงก์ต้นทางร่วม (โพสต์ประกาศตาราง)" value={shared.source} onChange={(v) => setShared({ ...shared, source: v.trim() })} />
        </Row>
      </Card>
      <Card>
        <T w={700} size={16}>2. กรอกตาราง</T>
        <T size={13} color={C.sub}>1 แถว = 1 งาน แถวว่างจะไม่นับ{mode === 'artist' ? ' ชื่อสถานที่พิมพ์ตามชื่อในระบบ (ไทยหรืออังกฤษก็ได้)' : ''}</T>
        <ScrollView horizontal>
          <View>
            <View style={{ flexDirection: 'row', gap: 6, paddingBottom: 4 }}>
              <View style={{ width: 28 }} />
              {cols.map((c) => <T key={c.key} w={600} size={12} style={{ width: c.width }}>{c.label}</T>)}
            </View>
            {rows.map((r, i) => (
              <View key={i} style={{ flexDirection: 'row', gap: 6, marginBottom: 6, alignItems: 'center' }}>
                <T size={12} color={C.sub} style={{ width: 28, textAlign: 'right' }}>{i + 1}</T>
                {cols.map((c) => (
                  <Cell key={c.key} col={c} value={r[c.key]} list={c.key === 'venue_name' ? 'nag-venues' : undefined}
                    onChange={(v) => setRows(rows.map((x, j) => (j === i ? { ...x, [c.key]: v } : x)))} />
                ))}
                <Btn small kind="ghost" label="✕" onPress={() => setRows(rows.filter((_, j) => j !== i))} />
              </View>
            ))}
          </View>
        </ScrollView>
        {Platform.OS === 'web' && mode === 'artist'
          ? createElement('datalist', { id: 'nag-venues' }, refs.venues.map((v) => createElement('option', { key: v.id, value: v.name_th })))
          : null}
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Btn small kind="plain" label="+ เพิ่ม 1 แถว" onPress={() => setRows([...rows, blank(cols)])} />
          <Btn small kind="plain" label="+ เพิ่ม 5 แถว" onPress={() => setRows([...rows, ...Array.from({ length: 5 }, () => blank(cols))])} />
          <Btn small kind="plain" label="คัดลอกแถวสุดท้าย" onPress={() => setRows([...rows, { ...rows[rows.length - 1] }])} disabled={!rows.length} />
        </View>
        <View style={{ flexDirection: 'row' }}>
          <Btn label="ตรวจข้อมูล" disabled={!owner.length} onPress={() => setChecked(toFile())} />
        </View>
        {!owner.length ? <T size={13} color={C.sub}>เลือก{mode === 'artist' ? 'ศิลปิน' : 'สถานที่'}ก่อน</T> : null}
      </Card>
      {checked ? <Preview key={JSON.stringify(checked)} refs={refs} files={[checked]} defaultPublish onDone={() => { setRows([blank(cols), blank(cols), blank(cols)]); setChecked(null); }} /> : null}
    </View>
  );
}

function Box({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <View style={{ gap: 4, flexGrow: 1, flexBasis: 260 }}>
      <T w={600} size={13}>{label}</T>
      <TextInput value={value} onChangeText={onChange} placeholder="https://…" placeholderTextColor="#A1A1A6" autoCapitalize="none"
        style={{ fontFamily: 'NotoSansThai_400Regular', fontSize: 14, borderWidth: 1, borderColor: C.hair, borderRadius: 10, paddingHorizontal: 10, height: 40, backgroundColor: '#FAFAFC' }} />
    </View>
  );
}

function Cell({ col, value, onChange, list }: { col: Col; value: string; onChange: (v: string) => void; list?: string }) {
  const style = { fontFamily: 'NotoSansThai_400Regular, system-ui', fontSize: 13, width: col.width, height: 36, border: `1px solid ${C.hair}`, borderRadius: 8, padding: '0 8px', boxSizing: 'border-box', background: '#FAFAFC', color: C.ink };
  if (Platform.OS === 'web') {
    return createElement('input', { type: col.type ?? 'text', value, list, placeholder: col.placeholder, onChange: (e: any) => onChange(e.target.value), style });
  }
  return <TextInput value={value} onChangeText={onChange} placeholder={col.placeholder} style={{ width: col.width, height: 36, borderWidth: 1, borderColor: C.hair, borderRadius: 8, paddingHorizontal: 8 }} />;
}

// ---------------------------------------------------------------------------
// ผลตรวจ + นำเข้า
// ---------------------------------------------------------------------------

function Preview({ refs, files, defaultPublish, onDone }: { refs: Refs; files: FileRows[]; defaultPublish: boolean; onDone: () => void }) {
  const [publish, setPublish] = useState(defaultPublish);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const [err, setErr] = useState('');
  const r = useMemo(() => validate({ dbVenues: refs.venues, dbArtists: refs.artists, files, publish }), [refs, files, publish]);
  const shown = r.events.filter((e) => e.publish_status === 'published').length;
  const nothing = !r.events.length && !r.venues.length && !r.artists.length;

  async function go() {
    setBusy(true); setErr('');
    try {
      const res = await rpc('admin_import', { p: buildPayload(r) });
      invalidateRefs();
      setResult(`นำเข้าแล้ว: งานใหม่ ${res.events_new} · อัปเดตงานเดิม ${res.events_updated} · สถานที่ ${res.venues} · ศิลปิน ${res.artists}`);
      onDone();
    } catch (e: any) { setErr(`นำเข้าไม่สำเร็จ ไม่มีอะไรถูกเปลี่ยน: ${e.message}`); }
    finally { setBusy(false); }
  }

  if (result) return <Note kind="ok">{result}</Note>;
  return (
    <Card>
      <T w={700} size={16}>ผลตรวจ</T>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        <Stat n={r.events.length} label="งานพร้อมนำเข้า" color="#1E8E3E" />
        <Stat n={r.skipped.length} label="งานที่จะข้าม" color={r.skipped.length ? '#B3261E' : C.sub} />
        <Stat n={r.newVenueIds.size} label="สถานที่ใหม่" />
        <Stat n={r.venues.length - r.newVenueIds.size} label="สถานที่อัปเดต" />
        <Stat n={r.newArtistIds.size} label="ศิลปินใหม่" />
        <Stat n={r.warnings.length} label="ข้อสังเกต" color={r.warnings.length ? '#8A5200' : C.sub} />
      </View>
      {r.events.length ? (
        <Choice label="งานที่ผ่านให้" value={publish ? 'p' : 'r'} onChange={(v) => setPublish(v === 'p')}
          options={[['p', 'แสดงบนเว็บทันที'], ['r', 'เข้า “รอตรวจ” ก่อน']]} />
      ) : null}
      {r.events.length ? <T size={13} color={C.sub}>{shown} งานจะขึ้นเว็บ · แถวที่ไฟล์ระบุสถานะไว้เองจะใช้สถานะนั้น · งานที่มีอยู่แล้วจะถูกอัปเดตแทนการเพิ่มซ้ำ</T> : null}

      {r.skipped.length ? (
        <Section title={`งานที่จะข้าม (${r.skipped.length})`} color="#B3261E">
          {r.skipped.map((s) => <Line key={`${s.file}${s.line}`} where={`${s.file} แถว ${s.line}`} title={s.title} msg={s.reasons.join(' · ')} />)}
        </Section>
      ) : null}
      {r.errors.length ? (
        <Section title="สถานที่/ศิลปินที่นำเข้าไม่ได้" color="#B3261E">
          {r.errors.map((i, k) => <Line key={k} where={`${i.file} แถว ${i.line}`} title={i.title} msg={i.msg} />)}
        </Section>
      ) : null}
      {r.unknownArtists.size ? (
        <Section title="ศิลปินที่ยังไม่มีในระบบ" color="#8A5200">
          <T size={13} color={C.sub}>งานยังนำเข้าได้ แต่ชื่อนี้จะยังไม่ลิงก์ไปหน้าศิลปิน เพิ่มศิลปินก่อนแล้วตรวจใหม่ได้</T>
          <T size={13}>{[...r.unknownArtists].map(([n, c]) => (c > 1 ? `${n} (${c})` : n)).join(' · ')}</T>
        </Section>
      ) : null}
      {r.warnings.length ? (
        <Section title={`ข้อสังเกต (${r.warnings.length})`} color="#8A5200">
          {r.warnings.slice(0, 200).map((i, k) => <Line key={k} where={i.line ? `${i.file} แถว ${i.line}` : i.file} title={i.title} msg={i.msg} />)}
        </Section>
      ) : null}
      {r.events.length ? (
        <Section title={`งานที่จะนำเข้า (${r.events.length})`} color="#1E8E3E">
          {r.events.map((e) => (
            <Line key={e.import_key} where={`${e._file} แถว ${e._line}`} title={e.title}
              msg={`${refs.venues.find((v) => v.id === e.venue_id)?.name_th ?? e.venue_id} · ${e.times[0].start_date}${e.times.length > 1 ? ` (+${e.times.length - 1} วัน)` : e.times[0].end_date !== e.times[0].start_date ? ` – ${e.times[0].end_date}` : ''}`} />
          ))}
        </Section>
      ) : null}
      {err ? <Note kind="error">{err}</Note> : null}
      <View style={{ flexDirection: 'row' }}>
        <Btn label={nothing ? 'ไม่มีอะไรให้นำเข้า' : `นำเข้า ${[r.events.length && `${r.events.length} งาน`, r.venues.length && `${r.venues.length} สถานที่`, r.artists.length && `${r.artists.length} ศิลปิน`].filter(Boolean).join(' · ')}`}
          onPress={go} busy={busy} disabled={nothing} />
      </View>
    </Card>
  );
}

function Stat({ n, label, color = C.ink }: { n: number; label: string; color?: string }) {
  return (
    <View style={{ backgroundColor: C.bg, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 8, minWidth: 110 }}>
      <T w={800} size={22} color={color}>{n}</T>
      <T size={12} color={C.sub}>{label}</T>
    </View>
  );
}

function Section({ title, color, children }: { title: string; color: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(true);
  return (
    <View style={{ gap: 4 }}>
      <T w={700} size={14} color={color} onPress={() => setOpen(!open)}>{open ? '▾' : '▸'} {title}</T>
      {open ? <View style={{ gap: 2, maxHeight: 360, overflow: 'scroll' as any }}>{children}</View> : null}
    </View>
  );
}

function Line({ where, title, msg }: { where: string; title: string; msg: string }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingVertical: 4, borderTopWidth: 1, borderColor: C.hair }}>
      <T size={12} color={C.sub} style={{ width: 120 }}>{where}</T>
      <T w={600} size={13} style={{ flexBasis: 220, flexGrow: 1 }} numberOfLines={1}>{title || '—'}</T>
      <T size={13} style={{ flexBasis: 300, flexGrow: 2 }}>{msg}</T>
    </View>
  );
}
