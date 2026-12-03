import { Image } from 'expo-image';
import { useState } from 'react';
import { View } from 'react-native';
import { photoUrl } from '../lib/artists';
import type { Artist } from '../lib/search';
import { POSTER } from '../lib/theme';
import { T } from './T';

/** รูปโปรไฟล์ศิลปินแบบวงกลม ถ้าไม่มีรูปหรือโหลดไม่ขึ้นแสดงตัวอักษรแรกของชื่อ */
export function ArtistPhoto({ a, size }: { a: Pick<Artist, 'name' | 'profile_image_url'>; size: number }) {
  const [failed, setFailed] = useState(false);
  const src = photoUrl(a.profile_image_url, Math.max(120, size * 3));
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, overflow: 'hidden', backgroundColor: POSTER.music, alignItems: 'center', justifyContent: 'center' }}>
      <T w={700} size={Math.round(size * 0.4)} color="#FFFFFF" style={{ lineHeight: Math.round(size * 0.55) }}>
        {a.name.trim().slice(0, 1).toUpperCase()}
      </T>
      {!!src && !failed && (
        <Image
          source={src}
          contentFit="cover"
          contentPosition="top"
          transition={150}
          onError={() => setFailed(true)}
          style={{ position: 'absolute', top: 0, left: 0, width: size, height: size }}
          accessibilityIgnoresInvertColors
        />
      )}
    </View>
  );
}
