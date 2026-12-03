// โหลดรายชื่อสถานที่/ศิลปินสำหรับช่องเลือกและตัวตรวจไฟล์ (เก็บไว้ในหน่วยความจำ โหลดใหม่เมื่อมีการแก้)
import { useCallback, useEffect, useState } from 'react';
import { api } from './api';
import type { DbArtist, DbVenue } from './importer';

export type VenueRow = DbVenue & { event_count: number };
export type ArtistRow = DbArtist & { event_count: number };
export type Refs = { venues: VenueRow[]; artists: ArtistRow[] };

let cache: Promise<Refs> | null = null;

export function loadRefs(force = false): Promise<Refs> {
  if (force || !cache) {
    cache = Promise.all([
      api<VenueRow[]>('/rest/v1/admin_venues?select=id,name_th,name_en,aliases,type,address,district,lat,lng,nearest_station,opening_hours,website,cover_image_url,event_count&order=name_th'),
      api<ArtistRow[]>('/rest/v1/admin_artists?select=id,name,aliases,genre,instagram_url,facebook_url,profile_image_url,event_count&order=name'),
    ]).then(([venues, artists]) => ({ venues, artists }));
    cache.catch(() => { cache = null; });
  }
  return cache;
}

export function invalidateRefs() { cache = null; }

export function useRefs() {
  const [refs, setRefs] = useState<Refs | null>(null);
  const [error, setError] = useState('');
  const reload = useCallback((force = false) => {
    loadRefs(force).then(setRefs).catch((e) => setError(e.message));
  }, []);
  useEffect(() => { reload(); }, [reload]);
  return { refs, error, reload };
}

export const CATEGORIES: [string, string][] = [
  ['music', 'ดนตรี'], ['art', 'ศิลปะ'], ['popup', 'ป๊อปอัป'], ['meet', 'มีตแฟน'], ['fest', 'เทศกาล'],
  ['market', 'ตลาด'], ['class', 'เวิร์กช็อป'], ['show', 'โชว์/กีฬา'], ['other', 'อื่นๆ'],
];
