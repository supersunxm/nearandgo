import { ScrollViewStyleReset, useServerDocumentContext } from 'expo-router/html';
import type { PropsWithChildren } from 'react';
import { THEME_CSS, THEME_SCRIPT } from '../lib/themeTokens';

/**
 * โครง HTML ของทุกหน้าบนเว็บ (ใช้ตอนสร้างหน้าเว็บล่วงหน้าเท่านั้น)
 * เหมือนค่าเริ่มต้นของ Expo แต่ตั้งภาษาเป็นไทย ให้ Google และโปรแกรมอ่านหน้าจอรู้ว่าเนื้อหาเป็นภาษาไทย
 */
export default function Root({ children }: PropsWithChildren) {
  const { bodyAttributes, bodyNodes, htmlAttributes, headNodes } = useServerDocumentContext();
  return (
    <html {...htmlAttributes} lang="th">
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta name="viewport" content="width=device-width, initial-scale=1, shrink-to-fit=no" />
        <meta name="theme-color" content="#18181B" />
        {/* Some image hosts (e.g. thai2night) block hotlinks that send our site as Referer. Send no Referer to other sites. */}
        <meta name="referrer" content="same-origin" />
        {/* โลโก้ (ร่าง) อยู่ที่ public/brand/ เปลี่ยนไฟล์เพื่อเปลี่ยนไอคอนแท็บและไอคอนหน้าจอโฮม */}
        <link rel="icon" type="image/png" href="/brand/logo.png" />
        <link rel="apple-touch-icon" href="/brand/apple-touch-icon.png" />
        {/* ธีมสว่าง/มืด: ตั้งก่อนวาดหน้าเพื่อไม่ให้กะพริบผิดสี */}
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
        <style dangerouslySetInnerHTML={{ __html: THEME_CSS }} />
        <ScrollViewStyleReset />
        {headNodes}
      </head>
      <body {...bodyAttributes}>
        {children}
        {bodyNodes}
      </body>
    </html>
  );
}
