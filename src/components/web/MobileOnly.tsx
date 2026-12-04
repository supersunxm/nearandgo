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
  // คอลัมน์หลักของหน้า: มือถือกว้าง 520 จอคอมกว้างขึ้น
  `[data-nag-col]{max-width:520px}`,
  `${WIDE}{[data-nag-col]{max-width:1240px}[data-nag-col=detail]{max-width:920px}}`,
  // รายการที่จอคอมแสดงเป็นหลายคอลัมน์
  `${WIDE}{[data-nag-grid]{flex-direction:row!important;flex-wrap:wrap!important}[data-nag-grid]>*{width:50%!important}[data-nag-grid="3"]>*{width:33.333%!important}[data-nag-grid]>[data-nag-full]{width:100%!important}}`,
  // จอคอม: แบ่งซ้าย (การ์ดใหญ่ ติดอยู่ตอนเลื่อน) และขวา (รายการ)
  `${WIDE}{[data-nag-split]{flex-direction:row!important;align-items:flex-start!important;gap:8px!important}[data-nag-split-side]{flex:0 0 460px!important;position:sticky!important;top:16px!important}[data-nag-split-main]{flex:1 1 0%!important;min-width:0!important}}`,
  // ช่องค้นหาและตัวเลือกช่วง ไม่ให้ยืดเต็มจอคอม
  `${WIDE}{[data-nag-cap]{max-width:600px!important}[data-nag-cap=in]{max-width:568px!important}}`,
].join('');

export function ResponsiveStyle() {
  return createElement('style', { dangerouslySetInnerHTML: { __html: CSS } });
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

export function WideOnly({ children, style }: P) {
  return (
    <View {...dx({ nagWide: '1' })} style={style}>
      {children}
    </View>
  );
}
