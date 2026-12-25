// Offline places: public/data/cities.json (GeoNames, CC BY 4.0), precached by the service worker.
// Search runs on the main thread; it is string matching, not astrology.
import type { Lang } from './types';

export type Place = { id: string; nameEn: string; nameTe?: string; admin: string; cc: string; lat: number; lon: number; tz: string };

type Raw = { fields: string[]; tz: string[]; rows: [string, string, string, string, number, number, number, string, string][] };

/** Hyderabad: the default home city until the user picks one. */
export const DEFAULT_PLACE: Place = { id: '1269843', nameEn: 'Hyderabad', nameTe: 'హైదరాబాద్', admin: 'Telangana', cc: 'IN', lat: 17.384, lon: 78.4564, tz: 'Asia/Kolkata' };

type Indexed = Place & { keys: string[] };
let loading: Promise<Indexed[]> | null = null;

/** Lower-case, strip accents and punctuation, so "Viśākhapaṭnam" ~ "visakhapatnam". */
const fold = (s: string) => s.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^\p{L}\p{N}\p{M}]+/gu, ' ').trim();

function loadPlaces(): Promise<Indexed[]> {
  loading ??= fetch(`${import.meta.env.BASE_URL}data/cities.json`)
    .then((r) => {
      if (!r.ok) throw new Error(`cities.json ${r.status}`);
      return r.json() as Promise<Raw>;
    })
    .then((d) => d.rows.map(([id, en, ascii, te, lat, lon, tz, admin, cc]) => ({
      // GeoNames writes Indian names with macrons (Nizāmābād); people here write them without.
      id, nameEn: cc === 'IN' && ascii ? ascii : en, ...(te && { nameTe: te }), admin, cc, lat, lon, tz: d.tz[tz] ?? 'UTC',
      keys: [fold(en), fold(ascii), te].filter(Boolean),
    })));
  loading.catch(() => { loading = null; });
  return loading;
}

/** Places whose name starts with (best) or contains the query, largest first. */
export async function searchPlaces(query: string, limit = 8): Promise<Place[]> {
  const q = fold(query);
  if (q.length < 2 && !/[ఀ-౿]/.test(query)) return [];
  const all = await loadPlaces();
  const starts: Indexed[] = [], contains: Indexed[] = [];
  for (const p of all) {
    if (p.keys.some((k) => k.startsWith(q) || k.startsWith(query.trim()))) starts.push(p);
    else if (p.keys.some((k) => k.includes(q) || k.includes(query.trim()))) contains.push(p);
    if (starts.length >= limit) break;
  }
  return [...starts, ...contains].slice(0, limit).map(({ keys: _keys, ...p }) => p);
}

export async function placeById(id: string): Promise<Place | undefined> {
  if (id === DEFAULT_PLACE.id) return DEFAULT_PLACE;
  return (await loadPlaces()).find((p) => p.id === id);
}

/** Town chips of the first run in India. Not Warangal: its Telugu name in cities.json is the district's, to be fixed by a person. */
export const FIRST_TOWNS = ['1269843', '1253184', '1253102', '1270668', '1254360', '1261529', '1267076', '1261258'];

/**
 * For a phone set to a time zone outside India: the biggest town on that clock as a guess, and the next four to change
 * it to. Empty in India and wherever the list has no town, because one Indian clock cannot tell two towns apart.
 * Read from the device's own setting: no location permission, nothing sent.
 */
export async function townsOnClock(tz: string, limit = 5): Promise<Place[]> {
  if (tz === 'Asia/Kolkata' || tz === 'Asia/Calcutta') return [];
  const out: Place[] = [];
  for (const { keys: _keys, ...p } of await loadPlaces()) { // largest first
    if (p.tz === tz && out.push(p) >= limit) break;
  }
  return out;
}

/** Places by id, in the order asked; unknown ids are left out. */
export async function placesById(ids: string[]): Promise<Place[]> {
  const found = await Promise.all(ids.map((id) => placeById(id).catch(() => undefined)));
  return found.filter((p) => p !== undefined);
}

export const placeName = (p: Place, lang: Lang) => (lang === 'te' && p.nameTe ? p.nameTe : p.nameEn);
export const placeLabel = (p: Place, lang: Lang) => `${placeName(p, lang)}${p.admin ? `, ${p.admin}` : ''}`;
