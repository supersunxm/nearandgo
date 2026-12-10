import { Link as ExpoLink, usePathname } from 'expo-router';
import { View } from 'react-native';
import { LOCALES, localeOfPath, pathFor, stripLocale } from '../../i18n';
import { T } from '../T';
import { dx } from './MobileOnly';
import { W } from './theme';

/**
 * สลับภาษา: เป็นลิงก์จริงไปหน้าเดียวกันในอีกภาษา (Google ตามได้ และคนกดแล้วอยู่หน้าเดิม)
 * หน้าที่ค้นหา (?q=) ถูกเก็บไว้ผ่านที่อยู่ปัจจุบัน
 */
export function LanguageSwitch({ dark }: { dark?: boolean }) {
  const path = usePathname();
  const now = localeOfPath(path);
  const base = stripLocale(path);
  return (
    <View role="navigation" aria-label="Language" style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
      {LOCALES.map((l, i) => {
        const on = l.id === now;
        return (
          <View key={l.id} style={{ flexDirection: 'row', alignItems: 'center' }}>
            {i > 0 && <T size={13} color={dark ? W.sub : W.line}>|</T>}
            <ExpoLink
              href={pathFor(base, l.id) as never}
              {...dx({ nagBlock: '1' })}
              {...({ hrefLang: l.tag, lang: l.tag } as object)}
              aria-current={on ? 'true' : undefined}
              accessibilityLabel={l.label}
            >
              <View style={{ minWidth: 36, height: 36, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 }}>
                <T w={on ? 700 : 500} size={13} color={on ? W.ink : W.sub}>{l.label}</T>
              </View>
            </ExpoLink>
          </View>
        );
      })}
    </View>
  );
}
