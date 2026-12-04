import { View } from 'react-native';
import { C } from '../lib/theme';
import type { EventMapProps } from './EventMap.types';
import { T } from './T';

/**
 * บนแอป (iOS/Android) ยังไม่มีแผนที่ เพราะต้องใช้โมดูล native แยก
 * หน้าแผนที่ยังแสดงรายการงานตามสถานที่ได้ตามปกติ
 */
export function EventMap(_: EventMapProps) {
  return (
    <View style={{ flex: 1, backgroundColor: C.bg, alignItems: 'center', justifyContent: 'center', padding: 32 }}>
      <T size={15} color={C.sub} style={{ textAlign: 'center' }}>แผนที่บนแอปกำลังตามมา ตอนนี้ดูได้บนเว็บ</T>
    </View>
  );
}
