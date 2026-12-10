import { createElement, type ReactNode } from 'react';
import { Platform, View, type ViewStyle } from 'react-native';

/**
 * แสดงเฉพาะจอแคบ (มือถือ) หรือเฉพาะจอกว้าง ด้วย CSS media query
 * ใช้ CSS แทนการวัดจอใน JavaScript เพราะหน้าเว็บสร้างไว้ล่วงหน้า ต้องได้ผลเหมือนกันทั้งตอน build และในเบราว์เซอร์
 */
export const BREAKPOINT = 900;

const WIDE = `@media (min-width:${BREAKPOINT}px)`;
const CSS = [
  `${WIDE}{[data-nag-narrow]{display:none!important}}`,
  `@media (max-width:${BREAKPOINT - 1}px){[data-nag-wide]{display:none!important}}`,
  // คอลัมน์หลักของหน้า (หน้าที่ยังไม่ได้ทำแบบเว็บเต็ม): จอคอมกว้างไม่เกิน 1240
  `${WIDE}{[data-nag-col]{max-width:1240px}}`,
  // ความกว้างเนื้อหา: จอคอมทั่วไป 1240 · จอใหญ่ (≥1440) ใช้ 92% ของจอ สูงสุด 1760 และเว้นขอบมากขึ้น
  `@media (min-width:1100px){[data-nag-wrap]{padding-left:32px!important;padding-right:32px!important}}`,
  `@media (min-width:1440px){[data-nag-wrap],[data-nag-col]{max-width:min(92vw,1760px)!important}[data-nag-wrap]{padding-left:40px!important;padding-right:40px!important}}`,
  // การ์ดงาน: มือถือ 2 · แท็บเล็ต 3 · จอคอม 4 · จอใหญ่ 5 · จอใหญ่มาก 6 ใบต่อแถว
  `[data-nag-cards]>*{width:50%}`,
  `@media (min-width:640px){[data-nag-cards]>*{width:33.333%}}`,
  `@media (min-width:1080px){[data-nag-cards]>*{width:25%}}`,
  `@media (min-width:1360px){[data-nag-cards]>*{width:20%}}`,
  `@media (min-width:1900px){[data-nag-cards]>*{width:16.666%}}`,
  // ตัดการ์ดที่เกินให้แถวสุดท้ายเต็มพอดี (2 คอลัมน์ 8 · 3 คอลัมน์ 9 · 4 คอลัมน์ 8 · 5 คอลัมน์ 10 · 6 คอลัมน์ 12)
  `[data-nag-clip]>:nth-child(n+9){display:none!important}`,
  `@media (min-width:640px){[data-nag-clip]>:nth-child(9){display:flex!important}[data-nag-clip]>:nth-child(n+10){display:none!important}}`,
  `@media (min-width:1080px){[data-nag-clip]>:nth-child(9){display:none!important}}`,
  `@media (min-width:1360px){[data-nag-clip]>:nth-child(-n+10){display:flex!important}}`,
  `@media (min-width:1900px){[data-nag-clip]>:nth-child(-n+12){display:flex!important}}`,
  // รายการแบบแถว: มือถือ 1 คอลัมน์ จอคอม 2–3 คอลัมน์ จอใหญ่ 3–4 คอลัมน์
  `[data-nag-rows]>*{width:100%}`,
  `@media (min-width:700px){[data-nag-rows]>*{width:50%}}`,
  `@media (min-width:1080px){[data-nag-rows="3"]>*{width:33.333%}}`,
  `@media (min-width:1440px){[data-nag-rows="2"]>*{width:33.333%}}`,
  `@media (min-width:1560px){[data-nag-rows="3"]>*{width:25%}}`,
  // ลิงก์ของ expo-router เป็น inline: ให้การ์ดเต็มกล่อง
  `[data-nag-block]{display:flex!important;flex-direction:column}`,
  `[data-nag-hover]:hover{background-color:var(--nag-wash,#F3F9D2)}`,
  // รายการที่จอคอมแสดงเป็นหลายคอลัมน์
  `${WIDE}{[data-nag-grid]{flex-direction:row!important;flex-wrap:wrap!important}[data-nag-grid]>*{width:50%!important}[data-nag-grid="3"]>*{width:33.333%!important}[data-nag-grid]>[data-nag-full]{width:100%!important}}`,
  // จอคอม: แบ่งซ้าย (การ์ดใหญ่ ติดอยู่ตอนเลื่อน) และขวา (รายการ)
  `${WIDE}{[data-nag-split]{flex-direction:row!important;align-items:flex-start!important;gap:8px!important}[data-nag-split-side]{flex:0 0 460px!important;position:sticky!important;top:16px!important}[data-nag-split-main]{flex:1 1 0%!important;min-width:0!important}}`,
  `@media (min-width:1440px){[data-nag-split-side]{flex-basis:560px!important}}`,
  // หน้างาน จอใหญ่: คอลัมน์ขวากว้างขึ้น และรูปปกไม่สูงเกินจอ
  `@media (min-width:1440px){[data-nag-ev-side]{flex-basis:420px!important}[data-nag-cover]>*{max-height:min(64vh,620px)}}`,
  // หน้างาน: กล่องข้อมูลด้านขวาติดอยู่ตอนเลื่อน
  `${WIDE}{[data-nag-sticky]{position:sticky!important;top:16px!important}}`,
  // ช่องค้นหาและตัวเลือกช่วง ไม่ให้ยืดเต็มจอคอม
  `${WIDE}{[data-nag-cap]{max-width:600px!important}[data-nag-cap=in]{max-width:568px!important}}`,
].join('');

/**
 * การเคลื่อนไหว (micro-interactions) เป็น CSS ล้วน ไม่มีไลบรารีเพิ่ม
 * - hover/กด: ทุกคนเห็น (สั้นมาก ไม่ขยับตำแหน่ง)
 * - การเข้าหน้า/การ์ดค่อยๆ ขึ้น/จุดกะพริบ: เฉพาะคนที่ไม่ได้ตั้ง "ลดการเคลื่อนไหว" ในเครื่อง
 */
const EASE = 'cubic-bezier(.2,.7,.2,1)';
const stagger = Array.from({ length: 12 }, (_, i) => `[data-nag-cards]>:nth-child(${i + 1}),[data-nag-rows]>:nth-child(${i + 1}){animation-delay:${i * 35}ms}`).join('');
const MOTION = [
  `@keyframes nag-rise{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}`,
  `@keyframes nag-page{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}`,
  `@keyframes nag-pulse{0%{box-shadow:0 0 0 0 rgba(24,24,27,.55)}70%{box-shadow:0 0 0 7px rgba(24,24,27,0)}100%{box-shadow:0 0 0 0 rgba(24,24,27,0)}}`,
  `@keyframes nag-spin{from{opacity:0;transform:rotate(-70deg) scale(.6)}to{opacity:1;transform:none}}`,
  // การ์ดงาน: hover แล้วรูปขยายช้าๆ ในกรอบ และชื่อมีเส้นใต้
  `[data-nag-media]>*{transition:transform .6s ${EASE}}`,
  `[data-nag-card]:hover [data-nag-media]>*{transform:scale(1.045)}`,
  `[data-nag-title]{text-decoration-line:underline;text-decoration-color:transparent;text-decoration-thickness:1.5px;text-underline-offset:4px;transition:text-decoration-color .2s}`,
  `[data-nag-card]:hover [data-nag-title],[data-nag-hover]:hover [data-nag-title]{text-decoration-color:currentColor}`,
  // แถวรายการ: พื้นค่อยๆ เปลี่ยนสี รูปย่อขยายเล็กน้อย
  `[data-nag-hover]{transition:background-color .2s ease}`,
  `[data-nag-hover]:hover [data-nag-media]>*{transform:scale(1.06)}`,
  // ปุ่ม/ชิป: เปลี่ยนสีนุ่มๆ hover ขอบเข้ม กดแล้วยุบนิดเดียว
  `[data-nag-press]{transition:background-color .18s ease,border-color .18s ease,transform .12s ease}`,
  `[data-nag-press="1"]:hover{border-color:var(--nag-ink,#18181B)!important}`,
  `[data-nag-press]:active{transform:scale(.96)}`,
  // แท็บเมนู: เส้นใต้ยืดออกจากกลาง hover แล้วเห็นจางๆ
  `[data-nag-bar]{transform:scaleX(0);transition:transform .28s ${EASE},opacity .2s;opacity:1}`,
  `[data-nag-tab]:hover [data-nag-bar]{transform:scaleX(1);opacity:.25}`,
  `[data-nag-bar=on],[data-nag-tab]:hover [data-nag-bar=on]{transform:scaleX(1);opacity:1}`,
  `[data-nag-tab] [data-nag-label]{transition:color .2s}`,
  `[data-nag-tab]:hover [data-nag-label]{color:var(--nag-ink,#18181B)!important}`,
  // คีย์บอร์ด: เห็นกรอบชัดเจนเวลากด Tab
  `[data-nag-block]:focus-visible,[data-nag-press]:focus-visible{outline:2px solid var(--nag-ink,#18181B);outline-offset:3px;border-radius:12px}`,
  `@media (prefers-reduced-motion:no-preference){`,
  `[role=main]{animation:nag-page .45s ${EASE} both}`,
  `[data-nag-cards]>*,[data-nag-rows]>*{animation:nag-rise .55s ${EASE} both;animation-delay:420ms}`,
  stagger,
  `[data-nag-pulse]{animation:nag-pulse 1.8s ease-out infinite}`,
  `[data-nag-to-dark]>*,[data-nag-to-light]>*{animation:nag-spin .45s ${EASE} both}`,
  `}`,
  `@media (prefers-reduced-motion:reduce){[data-nag-media]>*,[data-nag-bar]{transition:none!important}}`,
].join('');

export function ResponsiveStyle() {
  return createElement('style', { dangerouslySetInnerHTML: { __html: CSS + MOTION } });
}

/** ใส่ data-* ให้ View บนเว็บ (บนแอปไม่มีผล) ใช้คู่กับ CSS ด้านบน */
export const dx = (d: Record<string, string>): object => (Platform.OS === 'web' ? { dataSet: d } : {});

type P = { children: ReactNode; style?: ViewStyle };

export function NarrowOnly({ children, style }: P) {
  return (
    <View {...dx({ nagNarrow: '1' })} style={style}>
      {children}
    </View>
  );
}

export function WideOnly({ children, style, data }: P & { data?: Record<string, string> }) {
  return (
    <View {...dx({ nagWide: '1', ...data })} style={style}>
      {children}
    </View>
  );
}
