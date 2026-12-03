// ชิ้นส่วนหน้าตาที่ใช้ซ้ำในหน้า admin
import { createContext, createElement, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { ActivityIndicator, Platform, Pressable, TextInput, View, type ViewStyle } from 'react-native';
import { C } from '../../lib/theme';
import { T } from '../T';

export const STATUS_LABEL: Record<string, string> = { published: 'แสดง', review: 'รอตรวจ', hidden: 'ซ่อน' };
export const STATUS_COLOR: Record<string, string> = { published: '#1E8E3E', review: '#B26A00', hidden: '#6E6E73' };
export const EVENT_STATUS: [string, string][] = [['scheduled', 'ปกติ'], ['postponed', 'เลื่อน'], ['cancelled', 'ยกเลิก']];

// ช่องที่อยู่ใน <Row> ขยายเต็มแถวและขึ้นบรรทัดใหม่เมื่อจอแคบ (นอก Row ไม่ต้องยืด)
const InRow = createContext(false);
const rowItem = (on: boolean): ViewStyle => (on ? { flexGrow: 1, flexBasis: 220 } : {});

export function Card({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return <View style={[{ backgroundColor: C.card, borderRadius: 14, padding: 16, gap: 12, borderWidth: 1, borderColor: C.hair }, style]}>{children}</View>;
}

export function H({ children, sub }: { children: ReactNode; sub?: ReactNode }) {
  return (
    <View style={{ gap: 2 }}>
      <T w={700} size={22}>{children}</T>
      {sub ? <T size={14} color={C.sub}>{sub}</T> : null}
    </View>
  );
}

export function Field({ label, hint, value, onChange, placeholder, multiline, required, error, keyboard, style, secure, onSubmit }: {
  label: string; hint?: string; value: string; onChange: (v: string) => void; placeholder?: string;
  multiline?: boolean; required?: boolean; error?: string | null; keyboard?: 'numeric' | 'email-address' | 'url';
  style?: ViewStyle; secure?: boolean; onSubmit?: () => void;
}) {
  const inRow = useContext(InRow);
  return (
    <View style={[{ gap: 4 }, rowItem(inRow), style]}>
      {label ? <T w={600} size={13}>{label}{required ? <T size={13} color={C.accent}> *</T> : null}</T> : null}
      <TextInput
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor="#A1A1A6"
        multiline={multiline}
        keyboardType={keyboard}
        secureTextEntry={secure}
        onSubmitEditing={onSubmit}
        autoCapitalize="none"
        style={{
          fontFamily: 'NotoSansThai_400Regular', fontSize: 15, color: C.ink, backgroundColor: '#FAFAFC',
          borderWidth: 1, borderColor: error ? C.accent : C.hair, borderRadius: 10, paddingHorizontal: 12,
          paddingVertical: 9, minHeight: multiline ? 88 : 42, textAlignVertical: multiline ? 'top' : 'center',
          outlineStyle: 'none',
        } as any}
      />
      {error ? <T size={12} color={C.accent}>{error}</T> : hint ? <T size={12} color={C.sub}>{hint}</T> : null}
    </View>
  );
}

export function Row({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return (
    <InRow.Provider value>
      <View style={[{ flexDirection: 'row', flexWrap: 'wrap', gap: 12, alignItems: 'flex-start' }, style]}>{children}</View>
    </InRow.Provider>
  );
}

export function Btn({ label, onPress, kind = 'primary', disabled, busy, small }: {
  label: string; onPress?: () => void; kind?: 'primary' | 'plain' | 'danger' | 'ghost'; disabled?: boolean; busy?: boolean; small?: boolean;
}) {
  const bg = { primary: C.ink, plain: C.fill, danger: '#FDECEA', ghost: 'transparent' }[kind];
  const fg = { primary: '#fff', plain: C.ink, danger: '#B3261E', ghost: C.accent }[kind];
  return (
    <Pressable
      accessibilityRole="button"
      onPress={disabled || busy ? undefined : onPress}
      style={({ pressed }) => ({
        backgroundColor: bg, borderRadius: 999, paddingHorizontal: small ? 12 : 18, height: small ? 32 : 42,
        alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 8,
        opacity: disabled ? 0.4 : pressed ? 0.75 : 1,
      })}
    >
      {busy ? <ActivityIndicator size="small" color={fg} /> : null}
      <T w={600} size={small ? 13 : 15} color={fg}>{label}</T>
    </Pressable>
  );
}

/** ปุ่มเลือก 1 ค่าจากหลายค่า */
export function Choice<V extends string>({ label, value, options, onChange }: {
  label?: string; value: V; options: [V, string][]; onChange: (v: V) => void;
}) {
  return (
    <View style={{ gap: 4 }}>
      {label ? <T w={600} size={13}>{label}</T> : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        {options.map(([v, l]) => {
          const on = v === value;
          return (
            <Pressable key={v} onPress={() => onChange(v)} accessibilityRole="radio" accessibilityState={{ selected: on }}
              style={{ paddingHorizontal: 12, height: 34, borderRadius: 999, justifyContent: 'center', backgroundColor: on ? C.ink : C.fill }}>
              <T w={600} size={13} color={on ? '#fff' : C.ink}>{l}</T>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export function StatusPill({ s }: { s: string }) {
  return (
    <View style={{ paddingHorizontal: 8, height: 22, borderRadius: 999, justifyContent: 'center', backgroundColor: STATUS_COLOR[s] + '1A' }}>
      <T w={700} size={11} color={STATUS_COLOR[s]}>{STATUS_LABEL[s] ?? s}</T>
    </View>
  );
}

export function Note({ kind = 'info', children }: { kind?: 'info' | 'error' | 'ok' | 'warn'; children: ReactNode }) {
  const c = { info: ['#EEF3FF', '#2B4CB3'], error: ['#FDECEA', '#B3261E'], ok: ['#E7F5EA', '#1E6E33'], warn: ['#FFF4E0', '#8A5200'] }[kind];
  return (
    <View style={{ backgroundColor: c[0], borderRadius: 10, padding: 12 }}>
      {typeof children === 'string' ? <T size={14} color={c[1]}>{children}</T> : children}
    </View>
  );
}

/** ปุ่มเลือกไฟล์ (เว็บเท่านั้น) */
export function FilePick({ label, accept, onFile, busy }: { label: string; accept: string; onFile: (f: File) => void; busy?: boolean }) {
  const ref = useRef<HTMLInputElement | null>(null);
  if (Platform.OS !== 'web') return null;
  return (
    <View>
      {createElement('input', {
        ref, type: 'file', accept, style: { display: 'none' },
        onChange: (e: any) => { const f = e.target.files?.[0]; if (f) onFile(f); e.target.value = ''; },
      })}
      <Btn label={label} kind="plain" busy={busy} onPress={() => ref.current?.click()} />
    </View>
  );
}

/** ช่องค้นหาแล้วเลือก (สถานที่ / ศิลปิน) */
export function Picker<I extends { id: string }>({ label, items, text, selected, onSelect, placeholder, required, multi, error }: {
  label: string; items: I[]; text: (i: I) => string; selected: string[]; onSelect: (ids: string[]) => void;
  placeholder?: string; required?: boolean; multi?: boolean; error?: string | null;
}) {
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const n = (s: string) => s.toLowerCase().replace(/\s+/g, '');
  const hits = q ? items.filter((i) => n(text(i)).includes(n(q)) && !selected.includes(i.id)).slice(0, 8) : [];
  const chosen = selected.map((id) => items.find((i) => i.id === id)).filter((i): i is I => !!i);
  useEffect(() => { if (!q) setOpen(false); }, [q]);
  const inRow = useContext(InRow);
  return (
    <InRow.Provider value={false}>
    <View style={[{ gap: 6 }, rowItem(inRow)]}>
      {chosen.length ? (
        <View style={{ gap: 4 }}>
          <T w={600} size={13}>{label}{required ? <T size={13} color={C.accent}> *</T> : null}</T>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {chosen.map((i) => (
              <Pressable key={i.id} onPress={() => onSelect(selected.filter((x) => x !== i.id))}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: C.fill, borderRadius: 999, paddingHorizontal: 12, height: 32 }}>
                <T w={600} size={13}>{text(i)}</T>
                <T size={13} color={C.sub}>✕</T>
              </Pressable>
            ))}
          </View>
        </View>
      ) : null}
      {multi || !chosen.length ? (
        <Field
          label={chosen.length ? 'เพิ่มอีก' : label} required={required && !chosen.length} value={q} error={error}
          onChange={(v) => { setQ(v); setOpen(true); }} placeholder={placeholder ?? 'พิมพ์ชื่อเพื่อค้นหา'}
        />
      ) : null}
      {open && hits.length ? (
        <View style={{ borderWidth: 1, borderColor: C.hair, borderRadius: 10, overflow: 'hidden' }}>
          {hits.map((i) => (
            <Pressable key={i.id} onPress={() => { onSelect(multi ? [...selected, i.id] : [i.id]); setQ(''); }}
              style={({ hovered }: any) => ({ paddingHorizontal: 12, paddingVertical: 9, backgroundColor: hovered ? C.fill : C.card })}>
              <T size={14}>{text(i)}</T>
            </Pressable>
          ))}
        </View>
      ) : open && q && !hits.length ? <T size={12} color={C.sub}>ไม่พบ "{q}" — เพิ่มใหม่ได้ที่เมนูสถานที่/ศิลปิน</T> : null}
    </View>
    </InRow.Provider>
  );
}

export function Loading() {
  return <View style={{ padding: 40, alignItems: 'center' }}><ActivityIndicator color={C.ink} /></View>;
}

export const thaiShort = (d?: string | null) => {
  if (!d) return '';
  const [y, m, day] = d.slice(0, 10).split('-').map(Number);
  const M = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
  return `${day} ${M[m - 1]} ${String((y + 543) % 100).padStart(2, '0')}`;
};
export const range = (a?: string | null, b?: string | null) => (!a ? 'ไม่มีวัน' : a === b || !b ? thaiShort(a) : `${thaiShort(a)} – ${thaiShort(b)}`);

/** ช่องวันที่/เวลาแบบปฏิทินของเบราว์เซอร์ */
export function DateField({ label, value, onChange, type = 'date', required, error }: {
  label: string; value: string; onChange: (v: string) => void; type?: 'date' | 'time'; required?: boolean; error?: string | null;
}) {
  if (Platform.OS !== 'web') return <Field label={label} value={value} onChange={onChange} required={required} error={error} placeholder={type === 'date' ? '2026-12-31' : '18:00'} />;
  return (
    <View style={{ gap: 4, minWidth: type === 'date' ? 150 : 110 }}>
      <T w={600} size={13}>{label}{required ? <T size={13} color={C.accent}> *</T> : null}</T>
      {createElement('input', {
        type, value, onChange: (e: any) => onChange(e.target.value),
        style: {
          fontFamily: 'NotoSansThai_400Regular, system-ui', fontSize: 15, color: C.ink, background: '#FAFAFC',
          border: `1px solid ${error ? C.accent : C.hair}`, borderRadius: 10, padding: '0 10px', height: 42, boxSizing: 'border-box',
        },
      })}
      {error ? <T size={12} color={C.accent}>{error}</T> : null}
    </View>
  );
}
