import type { ReactNode, RefObject } from 'react';
import { TextInput, View } from 'react-native';
import { photoUrl } from '../../lib/artists';
import type { Artist, SearchEvent, Venue } from '../../lib/search';
import { venueTypeLong, type VenueType } from '../../lib/venues';
import { T } from '../T';
import { Button, CardGrid, Chip, ChipRow, Empty, EventCard, Page, PageTitle, RowGrid, SearchBox, SectionHead, Thumb, Tile } from './kit';
import { W } from './theme';

type W8 = { text: string; live: boolean };
type EvRow = { e: SearchEvent; w: W8 };
export type SearchWebProps = {
  q: string;
  setQ: (s: string) => void;
  inputRef: RefObject<React.ComponentRef<typeof TextInput> | null>;
  onSubmit: () => void;
  whens: { v: string; label: string }[];
  when: string;
  setWhen: (v: never) => void;
  chips: [string, string][];
  filter: string;
  setFilter: (v: never) => void;
  filtersOn: boolean;
  clearFilters: () => void;
  loading: boolean;
  results: null | {
    events: EvRow[];
    artists: { a: Artist; n: number }[];
    venues: { v: Venue; n: number }[];
    hidden: number;
  };
  browse: null | {
    soon: EvRow[];
    venues: { v: Venue; n: number }[];
    artists: { a: Artist; list: EvRow[] }[];
  };
  recent: string[];
  clearRecent: () => void;
  more: { events: boolean; artists: boolean; venues: boolean };
  showMore: (k: 'events' | 'artists' | 'venues') => void;
  shortWhen: (e: SearchEvent) => string;
};

const count = (n: number, filtersOn: boolean) => (n ? `${n} งาน` : filtersOn ? 'ไม่มีงานตามตัวกรอง' : 'ยังไม่มีงาน');

function ArtistTiles({ list }: { list: { a: Artist; right: string; line?: string }[] }) {
  return (
    <RowGrid cols={3}>
      {list.map(({ a, right, line }) => (
        <Tile
          key={a.id}
          href={`/artist/${encodeURIComponent(a.id)}`}
          thumb={<Thumb uri={photoUrl(a.profile_image_url, 160)} text={a.name} round size={56} />}
          title={a.name}
          lines={[{ text: line ?? a.genre ?? '', accent: !!line }]}
          right={right}
        />
      ))}
    </RowGrid>
  );
}

function VenueTiles({ list, filtersOn }: { list: { v: Venue; n: number }[]; filtersOn: boolean }) {
  return (
    <RowGrid cols={3}>
      {list.map(({ v, n }) => (
        <Tile
          key={v.id}
          href={`/venue/${encodeURIComponent(v.id)}`}
          thumb={<Thumb text={v.name_th} size={56} />}
          title={v.name_th}
          lines={[{ text: [venueTypeLong(v.type as VenueType), v.district].filter(Boolean).join(' · ') }, { text: v.nearest_station ?? '' }]}
          right={n ? `${n} งาน` : undefined}
          rightSub={n ? undefined : count(n, filtersOn)}
        />
      ))}
    </RowGrid>
  );
}

function Cards({ rows }: { rows: EvRow[] }) {
  return (
    <CardGrid>
      {rows.map(({ e, w }) => <EventCard key={e.id} e={e} when={w.text} live={w.live} />)}
    </CardGrid>
  );
}

function More({ n, onPress }: { n: number; onPress: () => void }) {
  return (
    <View style={{ alignItems: 'center', marginTop: 12 }}>
      <Button small onPress={onPress}>ดูทั้งหมด {n} รายการ</Button>
    </View>
  );
}

function Block({ title, right, note, children }: { title: string; right?: string; note?: string; children: ReactNode }) {
  return (
    <View>
      <SectionHead title={title} right={right} note={note} />
      {children}
    </View>
  );
}

/** หน้าค้นหาบนเว็บ: ช่องค้นหาใหญ่ ตัวกรอง แล้วผลแยกเป็นศิลปิน · ห้าง & สถานที่ · งาน */
export function SearchPageWeb(p: SearchWebProps) {
  const { results, browse } = p;
  return (
    <Page>
      <PageTitle title="ค้นหา" sub="งาน ศิลปิน ห้างและสถานที่ในกรุงเทพฯ พิมพ์ได้ทั้งไทยและอังกฤษ" />

      <View style={{ marginTop: 18, gap: 12 }}>
        <SearchBox
          value={p.q}
          onChange={p.setQ}
          placeholder="เช่น PP Krit, พารากอน, คริสต์มาส"
          label="ค้นหางาน ศิลปิน หรือสถานที่"
          onSubmit={p.onSubmit}
          inputRef={p.inputRef}
        />
        <ChipRow>
          {p.whens.map((w) => <Chip key={w.v} label={w.label} on={p.when === w.v} onPress={() => p.setWhen(w.v as never)} />)}
        </ChipRow>
        <ChipRow>
          {p.chips.map(([id, label]) => <Chip key={id} label={label} on={p.filter === id} onPress={() => p.setFilter(id as never)} />)}
        </ChipRow>
      </View>

      {p.loading ? (
        <View style={{ marginTop: 36 }}>
          <T size={15} color={W.sub}>กำลังโหลดข้อมูล…</T>
        </View>
      ) : results ? (
        <>
          {results.events.length + results.artists.length + results.venues.length > 0 && (
            <T size={14} color={W.sub} style={{ marginTop: 22 }}>
              ผลการค้นหา “{p.q.trim()}” ·{' '}
              {[
                `${results.events.length} งาน`,
                results.artists.length ? `${results.artists.length} ศิลปิน` : '',
                results.venues.length ? `${results.venues.length} สถานที่` : '',
              ].filter(Boolean).join(' · ')}
              {p.filtersOn ? ' · ตามตัวกรอง' : ''}
            </T>
          )}

          {results.artists.length > 0 && (
            <Block title="ศิลปิน" right={`${results.artists.length}`}>
              <ArtistTiles
                list={(p.more.artists ? results.artists : results.artists.slice(0, 6)).map(({ a, n }) => ({ a, right: n ? `${n} งาน` : '' }))}
              />
              {!p.more.artists && results.artists.length > 6 && <More n={results.artists.length} onPress={() => p.showMore('artists')} />}
            </Block>
          )}

          {results.venues.length > 0 && (
            <Block title="ห้าง & สถานที่" right={`${results.venues.length}`}>
              <VenueTiles list={p.more.venues ? results.venues : results.venues.slice(0, 6)} filtersOn={p.filtersOn} />
              {!p.more.venues && results.venues.length > 6 && <More n={results.venues.length} onPress={() => p.showMore('venues')} />}
            </Block>
          )}

          {results.events.length > 0 && (
            <Block title="งาน" right={`${results.events.length} งาน`}>
              <Cards rows={p.more.events ? results.events : results.events.slice(0, 12)} />
              {!p.more.events && results.events.length > 12 && <More n={results.events.length} onPress={() => p.showMore('events')} />}
            </Block>
          )}

          {results.events.length === 0 && (results.hidden > 0 || (!results.artists.length && !results.venues.length)) && (
            <View style={{ marginTop: 28 }}>
              <Empty
                title={results.artists.length || results.venues.length ? 'ยังไม่มีงานที่ตรงกับคำค้น' : `ไม่พบ “${p.q.trim()}”`}
                note={
                  results.hidden
                    ? `มี ${results.hidden} งานที่ตรง แต่อยู่นอกตัวกรองที่เลือก`
                    : 'ลองพิมพ์สั้นลง หรือใช้ชื่ออังกฤษ/ไทยอีกแบบ เช่น “พารากอน” หรือ “Paragon”'
                }
                action={results.hidden ? { label: 'ดูทุกวันทุกหมวด', onPress: p.clearFilters } : undefined}
              />
            </View>
          )}
        </>
      ) : browse ? (
        <>
          {p.recent.length > 0 && (
            <View style={{ marginTop: 24, gap: 8 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <T w={600} size={14} color={W.sub}>ค้นหาล่าสุด</T>
                <T w={600} size={14} color={W.accent} onPress={p.clearRecent} accessibilityRole="button">ล้าง</T>
              </View>
              <ChipRow>
                {p.recent.map((r) => <Chip key={r} label={r} on={false} onPress={() => p.setQ(r)} />)}
              </ChipRow>
            </View>
          )}

          {browse.artists.length > 0 && (
            <Block title="ศิลปินที่มีงานเร็ว ๆ นี้">
              <ArtistTiles list={browse.artists.slice(0, 9).map(({ a, list }) => ({ a, right: `${list.length} งาน`, line: p.shortWhen(list[0].e) }))} />
            </Block>
          )}

          {browse.venues.length > 0 && (
            <Block title="ห้าง & สถานที่ที่มีงานเยอะ">
              <VenueTiles list={browse.venues.slice(0, 6)} filtersOn={p.filtersOn} />
            </Block>
          )}

          <Block title={p.when === 'today' ? 'วันนี้' : 'กำลังจัดและเร็ว ๆ นี้'} right={`${browse.soon.length} งาน`}>
            {browse.soon.length ? (
              <>
                <Cards rows={p.more.events ? browse.soon : browse.soon.slice(0, 12)} />
                {!p.more.events && browse.soon.length > 12 && <More n={browse.soon.length} onPress={() => p.showMore('events')} />}
              </>
            ) : (
              <Empty title="ไม่มีงานตามตัวกรองที่เลือก" action={{ label: 'ดูทุกวันทุกหมวด', onPress: p.clearFilters }} />
            )}
          </Block>
        </>
      ) : null}
    </Page>
  );
}
