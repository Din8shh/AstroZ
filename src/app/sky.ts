// Design 2.0 "living sky": the colour of the sky through one panchangam day (handover section 4, Sky gradient).
// Design data, not a rule table: the stops are anchored to the day's own sunrise (SR), sunset (SS) and next
// sunrise (NSR), so the sky is the same shape in December and June and in every city.
// Times are minutes from local midnight of the panchangam date, running past 1440 until the next sunrise.

export type SunMinutes = { sr: number; ss: number; nsr: number };
export type RGB = readonly [number, number, number];
export type SkyTone = 'light' | 'dark';

export type Sky = {
  top: RGB;
  bottom: RGB;
  /** 'light' when the sky's luminance (0.6 × top + 0.4 × bottom) is above 0.62: text is ink; else starlight. */
  tone: SkyTone;
  /** Tone of the lower sky alone (bottom colour), for text that sits low on the screen such as the drag hint. */
  toneLow: SkyTone;
  /** Opacity of the star field: 1 at night, 0 in full day, 0.35 around sunrise and sunset. */
  stars: number;
  /** True between sunset and sunrise (the moon rides the wheel instead of the sun). */
  night: boolean;
};

type Stop = { at: number; top: string; bottom: string };

/** Colour stops for a day, in time order (exact values from design/handoff-2/Main.dc.html). */
export function skyStops({ sr, ss, nsr }: SunMinutes): Stop[] {
  const midday = (sr + ss) / 2;
  return [
    { at: -Infinity, top: '#0B0A26', bottom: '#231A5A' },
    { at: sr - 99, top: '#0B0A26', bottom: '#231A5A' }, // night
    { at: sr - 44, top: '#1E1D52', bottom: '#5B3470' }, // pre-dawn
    { at: sr, top: '#3B3C82', bottom: '#F29C5E' }, // sunrise
    { at: sr + 51, top: '#F7C98B', bottom: '#FFE9C9' }, // morning
    { at: sr + 141, top: '#FFD98A', bottom: '#FFF3DC' }, // day
    { at: midday, top: '#FFE3A1', bottom: '#FFF8EC' }, // midday
    { at: ss - 134, top: '#FFC56E', bottom: '#FFE7C2' }, // afternoon
    { at: ss - 34, top: '#C9577A', bottom: '#F6A35A' }, // golden
    { at: ss, top: '#7A3B78', bottom: '#F2803A' }, // sunset
    { at: ss + 36, top: '#2E2468', bottom: '#8E3B6B' }, // dusk
    { at: ss + 96, top: '#0E0C2C', bottom: '#2A1F5E' }, // night
    { at: nsr - 99, top: '#0B0A26', bottom: '#231A5A' }, // deep night
    { at: nsr - 40, top: '#1E1D52', bottom: '#5B3470' }, // pre-dawn
    { at: nsr, top: '#3B3C82', bottom: '#F29C5E' }, // sunrise again
    { at: Infinity, top: '#3B3C82', bottom: '#F29C5E' },
  ];
}

export function hexToRgb(hex: string): RGB {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

const mix = (a: RGB, b: RGB, f: number): RGB => [0, 1, 2].map((i) => Math.round(a[i]! + (b[i]! - a[i]!) * f)) as unknown as RGB;

/** Relative brightness 0..1 (Rec. 601 weights, as on the boards). */
export const luminance = (c: RGB) => (0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]) / 255;

export const rgb = (c: RGB) => `rgb(${c[0]}, ${c[1]}, ${c[2]})`;

/** The sky at minute t of the panchangam day. */
export function skyAt(t: number, sun: SunMinutes): Sky {
  const stops = skyStops(sun);
  let i = 0;
  while (i < stops.length - 2 && stops[i + 1]!.at <= t) i++;
  const a = stops[i]!, b = stops[i + 1]!;
  const span = b.at - a.at;
  const f = Number.isFinite(span) && span > 0 ? Math.max(0, Math.min(1, (t - a.at) / span)) : 0;
  const top = mix(hexToRgb(a.top), hexToRgb(b.top), f);
  const bottom = mix(hexToRgb(a.bottom), hexToRgb(b.bottom), f);
  const tone: SkyTone = luminance(top) * 0.6 + luminance(bottom) * 0.4 > 0.62 ? 'light' : 'dark';
  const fullDay = t > sun.sr + 20 && t < sun.ss - 10;
  const night = !(t > sun.sr - 30 && t < sun.ss + 40);
  const toneLow: SkyTone = luminance(bottom) > 0.62 ? 'light' : 'dark';
  return { top, bottom, tone, toneLow, stars: night ? 1 : fullDay ? 0 : 0.35, night: t < sun.sr || t > sun.ss };
}

/** CSS background for the sky: the gradient settles into the bottom colour 520 px down, as on the board. */
export const skyBackground = (s: Sky) => `linear-gradient(180deg, ${rgb(s.top)} 0%, ${rgb(s.bottom)} 520px, ${rgb(s.bottom)} 100%)`;
