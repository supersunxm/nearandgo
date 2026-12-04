import raw from '../data/snapshot.json';
import type { Row } from './supabase';

/**
 * ข้อมูลที่ดึงจากฐานข้อมูลตอนสร้างเว็บ (scripts/snapshot.mjs)
 * ใช้วาดหน้าเว็บรอบแรก ทั้งตอน build และตอนเปิดในเบราว์เซอร์ เนื้อหาจึงอยู่ใน HTML ให้ Google อ่านได้
 * หลังเปิดหน้าแล้ว แต่ละหน้ายังโหลดข้อมูลสดมาแทนที่เหมือนเดิม
 */
type Snapshot = { generatedAt: string | null; events: Row[]; venues: any[]; artists: any[] };
export const SNAPSHOT = raw as unknown as Snapshot;

/** เวลาที่ใช้วาดหน้ารอบแรก (เวลาที่ดึงข้อมูล) ให้ build กับเบราว์เซอร์ได้ผลตรงกัน */
export const SNAPSHOT_TIME = SNAPSHOT.generatedAt ? Date.parse(SNAPSHOT.generatedAt) : null;

/** วันที่ (เวลาไทย) ตอนสร้างเว็บ ใช้ตัดงานที่จบไปแล้วออกจากรายการ */
export const SNAPSHOT_DATE = SNAPSHOT_TIME ? new Date(SNAPSHOT_TIME + 7 * 3600_000).toISOString().slice(0, 10) : '';
