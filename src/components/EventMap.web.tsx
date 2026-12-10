import 'maplibre-gl/dist/maplibre-gl.css';
import type { GeoJSONSource, Map as MLMap, MapMouseEvent } from 'maplibre-gl';
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { SIAM } from '../lib/geo';
import { C } from '../lib/theme';
import { currentTheme, onThemeChange } from '../lib/useTheme';
import type { EventMapProps, Pin } from './EventMap.types';

// แผนที่ฟรี ไม่ต้องใช้คีย์: OpenFreeMap (ข้อมูล OpenStreetMap)
// แผนที่สว่าง (positron) กับมืด (dark) ของ OpenFreeMap สลับตามธีมของเว็บ
const STYLES = { light: 'https://tiles.openfreemap.org/styles/positron', dark: 'https://tiles.openfreemap.org/styles/dark' } as const;

/** สีหมุดตามธีม (ค่าจริง ใช้ var() บนผืนแผนที่ไม่ได้) */
const PALETTE = {
  light: { groupFill: '#FFFFFF', groupLine: '#18181B', groupText: '#18181B', pin: '#18181B', pinLine: '#FFFFFF', pinText: '#FFFFFF', sel: '#18181B', selLine: '#FFFFFF', selText: '#FFFFFF', name: '#18181B', halo: '#FFFFFF' },
  dark: { groupFill: '#18181B', groupLine: '#D4F34A', groupText: '#F4F4F5', pin: '#D4F34A', pinLine: '#18181B', pinText: '#18181B', sel: '#FFFFFF', selLine: '#D4F34A', selText: '#18181B', name: '#F4F4F5', halo: '#18181B' },
} as const;
// ฟอนต์เดียวกับที่สไตล์แผนที่ใช้ (มีตัวอักษรไทย)
const FONT = ['Noto Sans Bold'];

const CSS = `
.maplibregl-ctrl-bottom-right{bottom:96px}
.maplibregl-ctrl-attrib.maplibregl-compact{background:rgba(255,255,255,.75)}
`;

const empty = { type: 'FeatureCollection', features: [] } as const;

const toFC = (pins: Pin[]) => ({
  type: 'FeatureCollection' as const,
  features: pins.map((p) => ({
    type: 'Feature' as const,
    geometry: { type: 'Point' as const, coordinates: [p.lng, p.lat] },
    properties: { id: p.id, label: p.label, count: p.count },
  })),
});

// หมุดทั้งหมดวาดบนผืนแผนที่ (WebGL) เองเลย ไม่ใช่ปุ่ม HTML ลอยทับ
// จึงขยับพร้อมแผนที่ทุกเฟรม ไม่เหลื่อมหรือลอยตามนิ้วบนมือถือ
const HIT = ['group', 'pin', 'sel'];

export function EventMap({ pins, selectedId, onSelect, me, fitKey, focus, padding }: EventMapProps) {
  const box = useRef<HTMLElement | null>(null);
  const map = useRef<MLMap | null>(null);
  const lib = useRef<typeof import('maplibre-gl') | null>(null);
  const themeOff = useRef<(() => void) | null>(null);
  const select = useRef(onSelect);
  select.current = onSelect;
  const [ready, setReady] = useState(false);
  // เพิ่มทุกครั้งที่เปลี่ยนสไตล์แผนที่ (สลับธีม) เพื่อส่งข้อมูลหมุดเข้าใหม่
  const [rev, setRev] = useState(0);

  useEffect(() => {
    let alive = true;
    import('maplibre-gl').then((ml) => {
      const el = box.current;
      if (!alive || !el) return;
      if (!document.getElementById('nag-map-css')) {
        const s = document.createElement('style');
        s.id = 'nag-map-css';
        s.textContent = CSS;
        document.head.appendChild(s);
      }
      lib.current = ml;
      const m = new ml.Map({
        container: el,
        style: STYLES[currentTheme()],
        center: [SIAM.lng, SIAM.lat],
        zoom: 12,
        attributionControl: { compact: true },
        dragRotate: false,
        pitchWithRotate: false,
        dragPan: { linearity: 0.5, deceleration: 7000, maxSpeed: 900 },
        fadeDuration: 0,
      });
      m.touchZoomRotate.disableRotation();

      const build = () => {
        const P = PALETTE[currentTheme()];
        // หมุดที่รวมกลุ่มให้อัตโนมัติ (ห่างกันไม่ถึง 40px) พร้อมรวมจำนวนงาน
        m.addSource('pins', { type: 'geojson', data: empty as never, cluster: true, clusterRadius: 40, clusterMaxZoom: 17, clusterProperties: { sum: ['+', ['get', 'count']] } });
        m.addSource('sel', { type: 'geojson', data: empty as never });
        m.addSource('me', { type: 'geojson', data: empty as never });

        const shadow = { 'circle-color': '#141428', 'circle-opacity': 0.22, 'circle-blur': 0.7, 'circle-translate': [0, 2] as [number, number] };
        const label = { 'text-font': FONT, 'text-allow-overlap': true, 'text-ignore-placement': true, 'text-size': 13 };
        const notCluster = ['!', ['has', 'point_count']] as never;
        const isCluster = ['has', 'point_count'] as never;

        // จุดตำแหน่งฉัน
        m.addLayer({ id: 'me-halo', type: 'circle', source: 'me', paint: { 'circle-radius': 16, 'circle-color': '#0A84FF', 'circle-opacity': 0.18 } });
        m.addLayer({ id: 'me-dot', type: 'circle', source: 'me', paint: { 'circle-radius': 7.5, 'circle-color': '#0A84FF', 'circle-stroke-width': 3, 'circle-stroke-color': '#FFFFFF' } });

        // กลุ่ม (วงขาวขอบดำ)
        m.addLayer({ id: 'group-shadow', type: 'circle', source: 'pins', filter: isCluster, paint: { ...shadow, 'circle-radius': 19 } });
        m.addLayer({ id: 'group', type: 'circle', source: 'pins', filter: isCluster, paint: { 'circle-radius': 17, 'circle-color': P.groupFill, 'circle-stroke-width': 2, 'circle-stroke-color': P.groupLine } });
        m.addLayer({ id: 'group-n', type: 'symbol', source: 'pins', filter: isCluster, layout: { ...label, 'text-field': ['to-string', ['get', 'sum']] }, paint: { 'text-color': P.groupText } });

        // หมุดสถานที่ (วงดำขอบขาว)
        m.addLayer({ id: 'pin-shadow', type: 'circle', source: 'pins', filter: notCluster, paint: { ...shadow, 'circle-radius': 17 } });
        m.addLayer({ id: 'pin', type: 'circle', source: 'pins', filter: notCluster, paint: { 'circle-radius': 15, 'circle-color': P.pin, 'circle-stroke-width': 2, 'circle-stroke-color': P.pinLine } });
        m.addLayer({ id: 'pin-n', type: 'symbol', source: 'pins', filter: notCluster, layout: { ...label, 'text-field': ['to-string', ['get', 'count']] }, paint: { 'text-color': P.pinText } });

        // หมุดที่เลือก (สีส้ม ใหญ่กว่า)
        m.addLayer({ id: 'sel-shadow', type: 'circle', source: 'sel', paint: { ...shadow, 'circle-radius': 22 } });
        m.addLayer({ id: 'sel', type: 'circle', source: 'sel', paint: { 'circle-radius': 19, 'circle-color': P.sel, 'circle-stroke-width': 2.5, 'circle-stroke-color': P.selLine } });
        m.addLayer({ id: 'sel-n', type: 'symbol', source: 'sel', layout: { ...label, 'text-size': 14, 'text-field': ['to-string', ['get', 'count']] }, paint: { 'text-color': P.selText } });

        // ซูมใกล้พอ (>= 15) แล้วโชว์ชื่อสถานที่ข้างหมุดเลย
        const nameLayout = { 'text-font': FONT, 'text-field': ['get', 'label'], 'text-size': 13, 'text-variable-anchor': ['left', 'right', 'top', 'bottom'], 'text-radial-offset': 1.7, 'text-max-width': 12 } as never;
        const namePaint = { 'text-color': P.name, 'text-halo-color': P.halo, 'text-halo-width': 2.2 };
        m.addLayer({ id: 'pin-name', type: 'symbol', source: 'pins', minzoom: 15, filter: notCluster, layout: nameLayout, paint: namePaint });
        m.addLayer({ id: 'sel-name', type: 'symbol', source: 'sel', minzoom: 15, layout: { ...(nameLayout as object), 'text-allow-overlap': true } as never, paint: namePaint });

        setReady(true);
        setRev((v) => v + 1);
      };

      m.on('load', () => {
        if (!alive) return;
        build();
      });
      // สลับธีม: โหลดสไตล์แผนที่ใหม่ แล้ววาดหมุดกลับเข้าไป
      const stopTheme = onThemeChange((t) => {
        if (!alive) return;
        m.once('style.load', () => alive && build());
        m.setStyle(STYLES[t]);
      });
      themeOff.current = stopTheme;

      // แตะ: หมุด → เลือก, กลุ่ม → ซูมเข้า, พื้นที่ว่าง → ปิดการ์ด (เผื่อพื้นที่แตะรอบหมุด ~12px ให้กดง่ายด้วยนิ้ว)
      m.on('click', (ev: MapMouseEvent) => {
        const { x, y } = ev.point;
        const hit = m.queryRenderedFeatures([[x - 12, y - 12], [x + 12, y + 12]], { layers: HIT });
        const f = hit.find((h) => h.layer.id === 'sel') ?? hit.find((h) => h.layer.id === 'pin') ?? hit.find((h) => h.layer.id === 'group');
        if (!f) return select.current(null);
        if (f.layer.id === 'group') {
          const src = m.getSource('pins') as GeoJSONSource;
          src.getClusterExpansionZoom(f.properties.cluster_id as number).then((zoom) => {
            m.easeTo({ center: (f.geometry as unknown as { coordinates: [number, number] }).coordinates, zoom: zoom + 0.3, duration: 450 });
          });
        } else select.current(String(f.properties.id));
      });
      m.on('mousemove', (ev: MapMouseEvent) => {
        if (!m.getLayer('pin')) return;
        const { x, y } = ev.point;
        const over = m.queryRenderedFeatures([[x - 10, y - 10], [x + 10, y + 10]], { layers: HIT }).length > 0;
        m.getCanvas().style.cursor = over ? 'pointer' : '';
      });

      map.current = m;
    });
    return () => {
      alive = false;
      themeOff.current?.();
      map.current?.remove();
      map.current = null;
    };
  }, []);

  // ส่งข้อมูลหมุดเข้าแผนที่ (หมุดที่เลือกแยกออกมาเป็นของตัวเอง จะได้ไม่ถูกรวมกลุ่ม)
  useEffect(() => {
    const m = map.current;
    if (!ready || !m) return;
    (m.getSource('pins') as GeoJSONSource).setData(toFC(pins.filter((p) => p.id !== selectedId)));
    (m.getSource('sel') as GeoJSONSource).setData(toFC(pins.filter((p) => p.id === selectedId)));
  }, [pins, selectedId, ready, rev]);

  // เลื่อนให้หมุดที่เลือกอยู่เหนือการ์ดด้านล่าง ถ้าโดนบัง
  useEffect(() => {
    const p = pins.find((x) => x.id === selectedId);
    const m = map.current;
    if (!p || !m) return;
    const pt = m.project([p.lng, p.lat]);
    const h = m.getContainer().clientHeight;
    if (pt.y > h - padding.bottom - 40 || pt.y < padding.top + 20) {
      m.easeTo({ center: [p.lng, p.lat], padding: { top: padding.top, bottom: padding.bottom, left: 0, right: 0 }, duration: 350 });
    }
  }, [selectedId]);

  // ซูมให้เห็นหมุดทั้งหมดเมื่อเปลี่ยนตัวกรอง
  useEffect(() => {
    const m = map.current;
    const ml = lib.current;
    if (!ready || !m || !ml || !pins.length) return;
    const b = new ml.LngLatBounds();
    pins.forEach((p) => b.extend([p.lng, p.lat]));
    m.fitBounds(b, {
      padding: { top: padding.top + 30, bottom: padding.base + 30, left: 40, right: 40 },
      maxZoom: 15,
      duration: m.loaded() ? 500 : 0,
    });
  }, [fitKey, ready]);

  // จุดตำแหน่งของฉัน
  useEffect(() => {
    const m = map.current;
    if (!ready || !m) return;
    (m.getSource('me') as GeoJSONSource).setData(
      me ? { type: 'FeatureCollection', features: [{ type: 'Feature', geometry: { type: 'Point', coordinates: [me.lng, me.lat] }, properties: {} }] } : (empty as never),
    );
  }, [me, ready]);

  useEffect(() => {
    const m = map.current;
    if (!ready || !m || !focus) return;
    m.flyTo({ center: [focus.p.lng, focus.p.lat], zoom: focus.zoom, padding: { top: padding.top, bottom: padding.base, left: 0, right: 0 }, duration: 700 });
  }, [focus?.key, ready]);

  return <View ref={box as never} style={{ position: 'absolute', inset: 0, backgroundColor: C.mapBg }} />;
}
