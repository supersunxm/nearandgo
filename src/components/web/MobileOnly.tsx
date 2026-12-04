import { createElement, type ReactNode } from 'react';
import { View, type ViewStyle } from 'react-native';

/**
 * แสดงเฉพาะจอแคบ (มือถือ) หรือเฉพาะจอกว้าง ด้วย CSS media query
 * ใช้ CSS แทนการวัดจอใน JavaScript เพราะหน้าเว็บสร้างไว้ล่วงหน้า ต้องได้ผลเหมือนกันทั้งตอน build และในเบราว์เซอร์
 */
export const BREAKPOINT = 900;

export function ResponsiveStyle() {
  return createElement('style', {
    dangerouslySetInnerHTML: {
      __html: `@media (min-width:${BREAKPOINT}px){[data-nag-narrow]{display:none!important}}@media (max-width:${BREAKPOINT - 1}px){[data-nag-wide]{display:none!important}}`,
    },
  });
}

type P = { children: ReactNode; style?: ViewStyle };

export function NarrowOnly({ children, style }: P) {
  return (
    // @ts-expect-error dataSet เป็นของ react-native-web (กลายเป็น data-* ใน HTML)
    <View dataSet={{ nagNarrow: '1' }} style={style}>
      {children}
    </View>
  );
}

export function WideOnly({ children, style }: P) {
  return (
    // @ts-expect-error dataSet เป็นของ react-native-web
    <View dataSet={{ nagWide: '1' }} style={style}>
      {children}
    </View>
  );
}
