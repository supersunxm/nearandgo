// เชื่อมหน้า admin กับ Supabase: เข้าสู่ระบบ อ่าน/เขียนตาราง อัปโหลดรูป
// ใช้ fetch ตรงๆ (ไม่เพิ่มไลบรารี) สิทธิ์จริงคุมด้วยกฎในฐานข้อมูล (supabase/migrations/…_admin.sql)
import { SUPABASE } from '../supabase';

const KEY = 'nag-admin-session';

export type Session = { access_token: string; refresh_token: string; expires_at: number; email: string };

function load(): Session | null {
  try { return JSON.parse(globalThis.localStorage?.getItem(KEY) ?? 'null'); } catch { return null; }
}
function save(s: Session | null) {
  try {
    if (s) globalThis.localStorage?.setItem(KEY, JSON.stringify(s));
    else globalThis.localStorage?.removeItem(KEY);
  } catch {}
}

async function authCall(grant: 'password' | 'refresh_token', body: object): Promise<Session> {
  const res = await fetch(`${SUPABASE.url}/auth/v1/token?grant_type=${grant}`, {
    method: 'POST',
    headers: { apikey: SUPABASE.key, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const j = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = j.error_description || j.msg || j.message || `เข้าสู่ระบบไม่ได้ (${res.status})`;
    throw new Error(/invalid login credentials/i.test(msg) ? 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง' : msg);
  }
  const s: Session = {
    access_token: j.access_token, refresh_token: j.refresh_token,
    expires_at: j.expires_at ?? Math.floor(Date.now() / 1000) + (j.expires_in ?? 3600),
    email: j.user?.email ?? '',
  };
  save(s);
  return s;
}

/** พิมพ์ชื่อผู้ใช้ (เช่น superadmin) ได้ ระบบเติม @nearandgo.com ให้ หรือพิมพ์อีเมลเต็มก็ได้ */
export const signIn = (login: string, password: string) =>
  authCall('password', { email: login.includes('@') ? login : `${login.toLowerCase()}@nearandgo.com`, password });

export function signOut() {
  const s = load();
  save(null);
  if (s) fetch(`${SUPABASE.url}/auth/v1/logout`, { method: 'POST', headers: { apikey: SUPABASE.key, Authorization: `Bearer ${s.access_token}` } }).catch(() => {});
}

export function currentSession() { return load(); }

let refreshing: Promise<Session> | null = null;
async function token(): Promise<string> {
  const s = load();
  if (!s) throw new AuthError();
  if (s.expires_at - 60 > Date.now() / 1000) return s.access_token;
  refreshing ??= authCall('refresh_token', { refresh_token: s.refresh_token }).finally(() => { refreshing = null; });
  try { return (await refreshing).access_token; } catch { save(null); throw new AuthError(); }
}

export class AuthError extends Error { constructor() { super('กรุณาเข้าสู่ระบบใหม่'); } }

/** เรียก REST ของ Supabase ด้วยสิทธิ์ของ admin ที่เข้าสู่ระบบอยู่ */
export async function api<T = any>(path: string, init: RequestInit & { prefer?: string } = {}): Promise<T> {
  const { prefer, ...rest } = init;
  const res = await fetch(`${SUPABASE.url}${path}`, {
    ...rest,
    headers: {
      apikey: SUPABASE.key,
      Authorization: `Bearer ${await token()}`,
      ...(rest.body && typeof rest.body === 'string' ? { 'Content-Type': 'application/json' } : {}),
      ...(prefer ? { Prefer: prefer } : {}),
      ...(rest.headers as object),
    },
  });
  if (res.status === 401) { save(null); throw new AuthError(); }
  const text = await res.text();
  const body = text ? (() => { try { return JSON.parse(text); } catch { return text; } })() : null;
  if (!res.ok) throw new Error(thaiError(body, res.status));
  return body as T;
}

function thaiError(body: any, status: number): string {
  const msg: string = body?.message || body?.error || String(body ?? '');
  const code: string = body?.code ?? '';
  if (code === '23503' && /venue/.test(msg)) return 'ลบสถานที่นี้ไม่ได้ เพราะยังมีงานที่จัดที่นี่ ย้ายหรือลบงานเหล่านั้นก่อน';
  if (code === '23505') return 'มีข้อมูลนี้อยู่แล้ว (รหัสซ้ำ)';
  if (code === '42501' || status === 403) return 'บัญชีนี้ไม่มีสิทธิ์ admin';
  if (code === '23514') return `ข้อมูลไม่ผ่านกฎของฐานข้อมูล: ${msg}`;
  return msg || `เกิดข้อผิดพลาด (${status})`;
}

export const rpc = <T = any>(fn: string, args: object) =>
  api<T>(`/rest/v1/rpc/${fn}`, { method: 'POST', body: JSON.stringify(args) });

/** บัญชีนี้เป็น admin ไหม (มีชื่อในตาราง admins) */
export async function isAdmin() {
  const rows = await api<{ email: string }[]>('/rest/v1/admins?select=email');
  return rows.length > 0;
}

/** อัปโหลดรูปปกเข้า Storage ได้ลิงก์สาธารณะกลับมา */
export async function uploadCover(file: Blob & { name?: string }, folder: 'events' | 'venues' | 'artists' = 'events') {
  const ext = (file.name?.split('.').pop() || file.type.split('/')[1] || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '');
  const path = `${folder}/${new Date().toISOString().slice(0, 10)}-${Math.random().toString(36).slice(2, 10)}.${ext}`;
  await api(`/storage/v1/object/covers/${path}`, {
    method: 'POST', body: file, headers: { 'Content-Type': file.type || 'image/jpeg', 'x-upsert': 'false' },
  });
  return `${SUPABASE.url}/storage/v1/object/public/covers/${path}`;
}

/** ค่าในช่อง geography: ส่งเป็นข้อความ EWKT ให้ฐานข้อมูลแปลงเอง */
export const point = (lat: number | null, lng: number | null) =>
  lat == null || lng == null ? null : `SRID=4326;POINT(${lng} ${lat})`;
