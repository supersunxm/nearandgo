import 'maplibre-gl/dist/maplibre-gl.css';
import type { Map as MLMap, Marker } from 'maplibre-gl';
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { SIAM } from '../lib/geo';
import { C } from '../lib/theme';
import type { EventMapProps, Pin } from './EventMap.types';

// แผนที่ฟรี ไม่ต้องใช้คีย์: OpenFreeMap (ข้อมูล OpenStreetMap)
const STYLE = 'https://tiles.openfreemap.org/styles/positron';

const CSS = `
.nag-pin{display:flex;align-items:center;justify-content:center;min-width:30px;height:30px;padding:0 9px;box-sizing:border-box;
  border-radius:999px;border:2px solid #fff;background:${C.ink};color:#fff;cursor:pointer;
  font:600 13px/1 NotoSansThai_600SemiBold,system-ui,sans-serif;box-shadow:0 4px 12px rgba(20,20,40,.28);
  transition:transform .15s ease, background-color .15s ease}
.nag-pin:hover{transform:scale(1.08)}
.nag-group{background:#fff;color:${C.ink};border-color:rgba(28,28,30,.85);min-width:34px;height:34px}
.nag-name{display:none;margin-left:7px;max-width:150px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;
  font:600 12px/1 NotoSansThai_600SemiBold,system-ui,sans-serif}
.nag-pin.named{padding:0 11px 0 9px}
.nag-pin.named .nag-name{display:inline}
.nag-pin.on{background:${C.accent};transform:scale(1.22)}
.nag-pin:focus-visible{outline:3px solid ${C.accent};outline-offset:2px}
.nag-me{width:16px;height:16px;border-radius:50%;background:#0A84FF;border:3px solid #fff;
  box-shadow:0 0 0 8px rgba(10,132,255,.18),0 2px 6px rgba(0,0,0,.25)}
.maplibregl-ctrl-bottom-right{bottom:96px}
.maplibregl-ctrl-attrib.maplibregl-compact{background:rgba(255,255,255,.75)}
`;

export function EventMap({ pins, selectedId, onSelect, me, fitKey, focus, padding }: EventMapProps) {
  const box = useRef<HTMLElement | null>(null);
  const map = useRef<MLMap | null>(null);
  const lib = useRef<typeof import('maplibre-gl') | null>(null);
  const markers = useRef(new Map<string, { m: Marker; el: HTMLButtonElement }>());
  const meMarker = useRef<Marker | null>(null);
  const select = useRef(onSelect);
  select.current = onSelect;
  const [ready, setReady] = useState(false);

  // สร้างแผนที่ครั้งเดียว (โหลดไลบรารีเฉพาะในเบราว์เซอร์ หน้าเว็บที่สร้างตอน build จะไม่แตะ)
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
        style: STYLE,
        center: [SIAM.lng, SIAM.lat],
        zoom: 12,
        attributionControl: { compact: true },
        dragRotate: false,
        dragPan: { linearity: 0.5, deceleration: 7000, maxSpeed: 900 },
        fadeDuration: 0,
        pitchWithRotate: false,
      });
      m.touchZoomRotate.disableRotation();
      m.on('click', (ev) => {
        // แตะพื้นที่ว่างบนแผนที่ = ปิดการ์ด
        if (!(ev.originalEvent.target as HTMLElement).closest('.nag-pin')) select.current(null);
      });
      m.on('load', () => {
        // ย่อป้ายเครดิตแผนที่ให้เหลือปุ่ม (i) ไม่บังหมุด
        el.querySelector('.maplibregl-ctrl-attrib')?.classList.remove('maplibregl-compact-show');
        if (alive) setReady(true);
      });
      map.current = m;
    });
    return () => {
      alive = false;
      map.current?.remove();
      map.current = null;
      markers.current.clear();
    };
  }, []);

  // หมุดสถานที่: หมุดที่ซ้อนกันบนจอ (ห่างกันไม่ถึง 34px) รวมเป็นกลุ่มเดียว แตะกลุ่มแล้วซูมเข้า
  const pinsRef = useRef(pins);
  pinsRef.current = pins;
  const selRef = useRef(selectedId);
  selRef.current = selectedId;
  const draw = useRef(() => {});
  draw.current = () => {
    const m = map.current;
    const ml = lib.current;
    if (!m || !ml) return;
    const list = [...pinsRef.current].sort((a, b) => b.count - a.count);
    const pts = list.map((p) => m.project([p.lng, p.lat]));
    const used = new Array(list.length).fill(false);
    const groups: Pin[][] = [];
    // หมุดที่เลือกอยู่แยกเดี่ยวเสมอ
    list.forEach((p, i) => {
      if (p.id === selRef.current) {
        used[i] = true;
        groups.push([p]);
      }
    });
    for (let i = 0; i < list.length; i++) {
      if (used[i]) continue;
      used[i] = true;
      const g = [list[i]];
      for (let j = i + 1; j < list.length; j++) {
        if (!used[j] && Math.hypot(pts[i].x - pts[j].x, pts[i].y - pts[j].y) < 34) {
          used[j] = true;
          g.push(list[j]);
        }
      }
      groups.push(g);
    }
    const keep = new Set<string>();
    for (const g of groups) {
      const key = g.map((p) => p.id).sort().join('+');
      keep.add(key);
      const count = g.reduce((n, p) => n + p.count, 0);
      const aria = g.length === 1 ? `${g[0].label} ${count} งาน` : `${g.length} สถานที่ ${count} งาน แตะเพื่อซูม`;
      const on = g.length === 1 && g[0].id === selRef.current;
      let x = markers.current.get(key);
      if (!x) {
        const el = document.createElement('button');
        el.type = 'button';
        el.className = g.length === 1 ? 'nag-pin' : 'nag-pin nag-group';
        el.title = g.map((p) => p.label).join(', ');
        el.addEventListener('click', (ev) => {
          ev.stopPropagation();
          if (g.length === 1) return select.current(g[0].id);
          const b = new ml.LngLatBounds();
          g.forEach((p) => b.extend([p.lng, p.lat]));
          m.fitBounds(b, { padding: { top: padding.top + 60, bottom: padding.base + 50, left: 60, right: 60 }, maxZoom: 18, duration: 500 });
        });
        // จุดกึ่งกลางของกลุ่ม
        const lng = g.reduce((n, p) => n + p.lng, 0) / g.length;
        const lat = g.reduce((n, p) => n + p.lat, 0) / g.length;
        x = { m: new ml.Marker({ element: el, anchor: 'center' }).setLngLat([lng, lat]).addTo(m), el };
        markers.current.set(key, x);
      }
      let num = x.el.querySelector('.nag-num');
      if (!num) {
        x.el.textContent = '';
        num = document.createElement('span');
        num.className = 'nag-num';
        x.el.appendChild(num);
        const nm = document.createElement('span');
        nm.className = 'nag-name';
        nm.textContent = g.length === 1 ? g[0].label : '';
        x.el.appendChild(nm);
      }
      num.textContent = String(count);
      // ซูมใกล้พอ (>= 15) แล้วโชว์ชื่อสถานที่ข้างหมุดเลย
      x.el.classList.toggle('named', g.length === 1 && m.getZoom() >= 15);
      x.el.setAttribute('aria-label', aria);
      x.el.classList.toggle('on', on);
      if (g.length === 1) x.el.setAttribute('aria-pressed', String(on));
      x.m.getElement().style.zIndex = on ? '3' : g.length > 1 ? '2' : '1';
    }
    for (const [key, x] of markers.current) {
      if (!keep.has(key)) {
        x.m.remove();
        markers.current.delete(key);
      }
    }
  };

  useEffect(() => {
    const m = map.current;
    if (!ready || !m) return;
    const f = () => draw.current();
    m.on('zoomend', f);
    return () => {
      m.off('zoomend', f);
    };
  }, [ready]);

  useEffect(() => {
    if (ready) draw.current();
  }, [pins, selectedId, ready]);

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
    const ml = lib.current;
    if (!ready || !m || !ml) return;
    if (!me) {
      meMarker.current?.remove();
      meMarker.current = null;
      return;
    }
    if (!meMarker.current) {
      const el = document.createElement('div');
      el.className = 'nag-me';
      el.setAttribute('aria-label', 'ตำแหน่งของฉัน');
      meMarker.current = new ml.Marker({ element: el }).setLngLat([me.lng, me.lat]).addTo(m);
    } else meMarker.current.setLngLat([me.lng, me.lat]);
  }, [me, ready]);

  useEffect(() => {
    const m = map.current;
    if (!ready || !m || !focus) return;
    m.flyTo({ center: [focus.p.lng, focus.p.lat], zoom: focus.zoom, padding: { top: padding.top, bottom: padding.base, left: 0, right: 0 }, duration: 700 });
  }, [focus?.key, ready]);

  return <View ref={box as never} style={{ position: 'absolute', inset: 0, backgroundColor: '#EEF0F2' }} />;
}
