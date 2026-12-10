import { Link as ExpoLink } from 'expo-router';
import type { ComponentProps } from 'react';
import { en } from './en';

/**
 * ระบบหลายภาษา (i18n) ของเว็บ
 *
 * - ภาษาไทยเป็นภาษาหลัก ใช้ที่อยู่เดิม เช่น /venues
 * - ภาษาอื่นอยู่ใต้ที่อยู่ของตัวเอง เช่น /en/venues (แยกหน้า เพื่อให้ Google จัดอันดับแต่ละภาษาได้)
 * - ข้อความไทยในโค้ดเป็น "คีย์" ถ้ามีคำแปลในไฟล์ภาษานั้นก็แปลให้ ถ้าไม่มีจะแสดงไทย
 *
 * เพิ่มภาษาใหม่: ดู docs/i18n.md
 */
export type Locale = 'th' | 'en';

export const DEFAULT_LOCALE: Locale = 'th';

/** ภาษาที่เปิดให้ใช้ (th = ภาษาหลักไม่มี prefix) */
export const LOCALES: { id: Locale; label: string; /** ใช้ใน hreflang / lang */ tag: string; /** ใช้ใน og:locale */ og: string; /** ใช้จัดรูปแบบตัวเลข */ intl: string }[] = [
  { id: 'th', label: 'ไทย', tag: 'th', og: 'th_TH', intl: 'th-TH' },
  { id: 'en', label: 'EN', tag: 'en', og: 'en_US', intl: 'en-US' },
];

type Dict = Record<string, string | [string, string]>;
const DICTS: Partial<Record<Locale, Dict>> = { en };

export const localeInfo = (l: Locale) => LOCALES.find((x) => x.id === l) ?? LOCALES[0];

/** ภาษาปัจจุบัน: ตั้งตอนวาดหน้าจาก layout (ดู setLocale) ทำให้ฟังก์ชันทั่วไปเรียก t() ได้โดยไม่ต้องส่งภาษาต่อกัน */
let current: Locale = DEFAULT_LOCALE;
export const getLocale = () => current;
export const setLocale = (l: Locale) => {
  current = l;
};

/** รู้ภาษาจากที่อยู่หน้า: /en/... = en ที่เหลือ = ไทย */
export function localeOfPath(path: string): Locale {
  for (const l of LOCALES) if (l.id !== DEFAULT_LOCALE && (path === `/${l.id}` || path.startsWith(`/${l.id}/`))) return l.id;
  return DEFAULT_LOCALE;
}

/** ตัด prefix ภาษาออก: /en/venues → /venues */
export function stripLocale(path: string): string {
  const l = localeOfPath(path);
  if (l === DEFAULT_LOCALE) return path || '/';
  return path.slice(l.length + 1) || '/';
}

/** ใส่ prefix ภาษา (ภาษาหลักไม่ใส่): pathFor('/venues','en') → /en/venues */
export function pathFor(path: string, locale: Locale = current): string {
  const p = stripLocale(path);
  if (locale === DEFAULT_LOCALE) return p;
  return p === '/' ? `/${locale}` : `/${locale}${p}`;
}

/** ที่อยู่ภายในเว็บในภาษาปัจจุบัน (ลิงก์ภายนอกไม่แตะ) */
export function L(href: string): string {
  return href.startsWith('/') ? pathFor(href) : href;
}

/**
 * แปลข้อความ: t('งานวันนี้') · มีตัวแปรใส่ {n}: t('{n} งาน', { n: 3 })
 * ถ้าในไฟล์ภาษาเป็น [เอกพจน์, พหูพจน์] จะเลือกตามตัวแปร n
 */
export function t(th: string, vars?: Record<string, string | number>, locale: Locale = current): string {
  let s: string | [string, string] = th;
  const hit = DICTS[locale]?.[th];
  if (hit != null) s = hit;
  if (Array.isArray(s)) s = Number(vars?.n) === 1 ? s[0] : s[1];
  if (vars) for (const k of Object.keys(vars)) s = (s as string).split(`{${k}}`).join(String(vars[k]));
  return s as string;
}

/** ลิงก์ภายในเว็บที่ใส่ prefix ภาษาให้เอง */
export function Link({ href, ...rest }: ComponentProps<typeof ExpoLink>) {
  return <ExpoLink {...rest} href={(typeof href === 'string' ? L(href) : href) as never} />;
}

/** ตัวเลข/วันที่ตามภาษา */
export const intlTag = () => localeInfo(current).intl;
export const num = (n: number) => n.toLocaleString(intlTag());

/** ทำงานชั่วคราวในภาษาที่ระบุ (ใช้สร้าง metadata ของแต่ละภาษาตอน build) ต้องเป็นงานที่ไม่รอ (synchronous) */
export function withLocale<T>(locale: Locale, fn: () => T): T {
  const prev = current;
  current = locale;
  try {
    return fn();
  } finally {
    current = prev;
  }
}
