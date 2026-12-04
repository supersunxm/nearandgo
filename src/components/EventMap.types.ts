import type { Point } from '../lib/geo';

/** หมุด 1 อัน = 1 สถานที่ (งานหลายงานในห้างเดียวกันใช้หมุดเดียว) */
export type Pin = { id: string; lat: number; lng: number; count: number; label: string };

export type EventMapProps = {
  pins: Pin[];
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  /** ตำแหน่งผู้ใช้ (จุดสีฟ้า) */
  me: Point | null;
  /** เปลี่ยนค่านี้เมื่ออยากให้แผนที่ซูมให้เห็นหมุดทั้งหมดใหม่ */
  fitKey: string;
  /** เปลี่ยน key เมื่ออยากให้แผนที่บินไปจุดนี้ */
  focus: { p: Point; zoom: number; key: number } | null;
  /** ระยะขอบที่ถูกบัง (px): top = แผงบน, bottom = การ์ดงาน+แถบล่าง, base = แถบล่างอย่างเดียว */
  padding: { top: number; bottom: number; base: number };
};
