import { useCallback } from 'react';
import { Platform } from 'react-native';

/**
 * สลับโหมดสว่าง/มืดของเว็บ ค่าเริ่มต้นตามระบบ (สคริปต์ใน +html.tsx ตั้ง data-theme ก่อนวาดหน้า)
 * พอผู้ใช้กดสลับ จะจำค่าไว้ใน localStorage ('nag-theme') ครั้งต่อไปใช้ค่านั้น
 */
export function useThemeToggle() {
  return useCallback(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    const d = document.documentElement;
    const next = d.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    try {
      localStorage.setItem('nag-theme', next);
    } catch {
      /* โหมดส่วนตัวบางเบราว์เซอร์เขียนไม่ได้ ก็แค่ไม่จำ */
    }
    window.dispatchEvent(new Event('nag-theme'));
  }, []);
}

/** ธีมที่ใช้อยู่ตอนนี้ (อ่านจาก <html>) สำหรับโค้ดที่ต้องรู้ค่าจริง เช่น แผนที่ */
export function currentTheme(): 'light' | 'dark' {
  if (Platform.OS !== 'web' || typeof document === 'undefined') return 'light';
  return document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
}

/** เรียก cb ทุกครั้งที่ธีมเปลี่ยน (คืนฟังก์ชันยกเลิก) */
export function onThemeChange(cb: (t: 'light' | 'dark') => void): () => void {
  if (Platform.OS !== 'web' || typeof document === 'undefined') return () => {};
  const mo = new MutationObserver(() => cb(currentTheme()));
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  return () => mo.disconnect();
}
