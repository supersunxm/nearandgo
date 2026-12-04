import { Camera, GeoJSONSource, Layer, Map, type CameraRef, type GeoJSONSourceRef } from '@maplibre/maplibre-react-native';
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { SIAM } from '../lib/geo';
import { C } from '../lib/theme';
import type { EventMapProps, Pin } from './EventMap.types';

/**
 * แผนที่บนแอป (iOS/Android): MapLibre แบบ native ใช้แผนที่ฟรีชุดเดียวกับเว็บ (OpenFreeMap) ไม่ต้องใช้คีย์ Google
 * หน้าตาหมุดเหมือนบนเว็บ (EventMap.web.tsx)
 */
const STYLE = 'https://tiles.openfreemap.org/styles/positron';
const FONT = ['Noto Sans Bold'];

const toFC = (pins: Pin[]): GeoJSON.FeatureCollection => ({
  type: 'FeatureCollection',
  features: pins.map((p) => ({
    type: 'Feature',
    geometry: { type: 'Point', coordinates: [p.lng, p.lat] },
    properties: { id: p.id, label: p.label, count: p.count },
  })),
});

const shadow = { 'circle-color': '#141428', 'circle-opacity': 0.22, 'circle-blur': 0.7, 'circle-translate': [0, 2] } as const;
const label = { 'text-font': FONT, 'text-allow-overlap': true, 'text-ignore-placement': true, 'text-size': 13 } as const;
const notCluster = ['!', ['has', 'point_count']] as never;
const isCluster = ['has', 'point_count'] as never;
const nameLayout = {
  'text-font': FONT,
  'text-field': ['get', 'label'],
  'text-size': 13,
  'text-variable-anchor': ['left', 'right', 'top', 'bottom'],
  'text-radial-offset': 1.7,
  'text-max-width': 12,
} as never;
const namePaint = { 'text-color': C.ink, 'text-halo-color': '#FFFFFF', 'text-halo-width': 2.2 };
const HIT = { top: 12, bottom: 12, left: 12, right: 12 };

export function EventMap({ pins, selectedId, onSelect, me, fitKey, focus, padding }: EventMapProps) {
  const cam = useRef<CameraRef>(null);
  const src = useRef<GeoJSONSourceRef>(null);
  const [ready, setReady] = useState(false);
  // แตะหมุดแล้วแผนที่ก็ได้รับการแตะด้วย จึงจำไว้ว่าเพิ่งแตะหมุด จะได้ไม่ปิดการ์ดทันที
  const hitAt = useRef(0);

  // ซูมให้เห็นหมุดทั้งหมดเมื่อเปลี่ยนตัวกรอง
  useEffect(() => {
    if (!ready || !pins.length) return;
    const lng = pins.map((p) => p.lng);
    const lat = pins.map((p) => p.lat);
    const pad = { top: padding.top + 30, bottom: padding.base + 30, left: 40, right: 40 };
    if (pins.length === 1) {
      cam.current?.easeTo({ center: [lng[0], lat[0]], zoom: 15, padding: pad, duration: 500 });
      return;
    }
    cam.current?.fitBounds([Math.min(...lng), Math.min(...lat), Math.max(...lng), Math.max(...lat)], { padding: pad, duration: 500 });
  }, [fitKey, ready]);

  // เลือกหมุดแล้วเลื่อนให้อยู่เหนือการ์ดด้านล่าง
  useEffect(() => {
    const p = pins.find((x) => x.id === selectedId);
    if (!p || !ready) return;
    cam.current?.easeTo({ center: [p.lng, p.lat], padding: { top: padding.top, bottom: padding.bottom, left: 0, right: 0 }, duration: 350 });
  }, [selectedId]);

  useEffect(() => {
    if (!ready || !focus) return;
    cam.current?.flyTo({ center: [focus.p.lng, focus.p.lat], zoom: focus.zoom, padding: { top: padding.top, bottom: padding.base, left: 0, right: 0 }, duration: 700 });
  }, [focus?.key, ready]);

  const pressPins = async (ev: { nativeEvent: { features: GeoJSON.Feature[] } }) => {
    const f = ev.nativeEvent.features?.[0];
    if (!f) return;
    hitAt.current = Date.now();
    const props = (f.properties ?? {}) as Record<string, unknown>;
    if (props.cluster) {
      const zoom = await src.current?.getClusterExpansionZoom(props.cluster_id as number);
      const [lng, lat] = (f.geometry as GeoJSON.Point).coordinates;
      if (zoom != null) cam.current?.easeTo({ center: [lng, lat], zoom: zoom + 0.3, duration: 450 });
    } else if (props.id != null) onSelect(String(props.id));
  };

  return (
    <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: '#EEF0F2' }}>
      <Map
        style={{ flex: 1 }}
        mapStyle={STYLE}
        touchRotate={false}
        touchPitch={false}
        compass={false}
        logo={false}
        attributionPosition={{ bottom: padding.base + 8, right: 8 }}
        onDidFinishLoadingMap={() => setReady(true)}
        onPress={() => {
          if (Date.now() - hitAt.current > 400) onSelect(null);
        }}
      >
        <Camera ref={cam} initialViewState={{ center: [SIAM.lng, SIAM.lat], zoom: 12 }} />

        {/* จุดตำแหน่งฉัน */}
        <GeoJSONSource id="me" data={toFC(me ? [{ id: 'me', lat: me.lat, lng: me.lng, count: 0, label: '' }] : [])}>
          <Layer id="me-halo" type="circle" paint={{ 'circle-radius': 16, 'circle-color': '#0A84FF', 'circle-opacity': 0.18 }} />
          <Layer id="me-dot" type="circle" paint={{ 'circle-radius': 7.5, 'circle-color': '#0A84FF', 'circle-stroke-width': 3, 'circle-stroke-color': '#FFFFFF' }} />
        </GeoJSONSource>

        {/* หมุดสถานที่ รวมกลุ่มอัตโนมัติ (หมุดที่เลือกแยกออกไป จะได้ไม่ถูกรวม) */}
        <GeoJSONSource
          id="pins"
          ref={src}
          data={toFC(pins.filter((p) => p.id !== selectedId))}
          cluster
          clusterRadius={40}
          clusterMaxZoom={17}
          clusterProperties={{ sum: ['+', ['get', 'count']] } as never}
          onPress={pressPins}
          hitbox={HIT}
        >
          <Layer id="group-shadow" type="circle" filter={isCluster} paint={{ ...shadow, 'circle-radius': 19 } as never} />
          <Layer id="group" type="circle" filter={isCluster} paint={{ 'circle-radius': 17, 'circle-color': '#FFFFFF', 'circle-stroke-width': 2, 'circle-stroke-color': C.ink }} />
          <Layer id="group-n" type="symbol" filter={isCluster} layout={{ ...label, 'text-field': ['to-string', ['get', 'sum']] } as never} paint={{ 'text-color': C.ink }} />
          <Layer id="pin-shadow" type="circle" filter={notCluster} paint={{ ...shadow, 'circle-radius': 17 } as never} />
          <Layer id="pin" type="circle" filter={notCluster} paint={{ 'circle-radius': 15, 'circle-color': C.ink, 'circle-stroke-width': 2, 'circle-stroke-color': '#FFFFFF' }} />
          <Layer id="pin-n" type="symbol" filter={notCluster} layout={{ ...label, 'text-field': ['to-string', ['get', 'count']] } as never} paint={{ 'text-color': '#FFFFFF' }} />
          <Layer id="pin-name" type="symbol" minzoom={15} filter={notCluster} layout={nameLayout} paint={namePaint} />
        </GeoJSONSource>

        {/* หมุดที่เลือก: ไลม์ ใหญ่กว่า ตัวเลขดำ */}
        <GeoJSONSource id="sel" data={toFC(pins.filter((p) => p.id === selectedId))} onPress={pressPins} hitbox={HIT}>
          <Layer id="sel-shadow" type="circle" paint={{ ...shadow, 'circle-radius': 22 } as never} />
          <Layer id="sel" type="circle" paint={{ 'circle-radius': 19, 'circle-color': C.lime, 'circle-stroke-width': 2.5, 'circle-stroke-color': C.ink }} />
          <Layer id="sel-n" type="symbol" layout={{ ...label, 'text-size': 14, 'text-field': ['to-string', ['get', 'count']] } as never} paint={{ 'text-color': C.ink }} />
          <Layer id="sel-name" type="symbol" minzoom={15} layout={{ ...(nameLayout as object), 'text-allow-overlap': true } as never} paint={namePaint} />
        </GeoJSONSource>
      </Map>
    </View>
  );
}
