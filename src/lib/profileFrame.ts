import { useSyncExternalStore } from 'react';

/** The site's own gold frame, used whenever a profile has not chosen a colour. */
export const DEFAULT_FRAME = { accent: '#D4AF37', light: '#F4E4BC' } as const;

/** Colour families offered to profile owners, each from darkest to lightest. */
export const FRAME_PALETTE: ReadonlyArray<{ name: string; shades: readonly string[] }> = [
  { name: 'Red', shades: ['#4f1414', '#7a1515', '#931313', '#b31217', '#cc1f24', '#e0393e', '#ef5f61', '#f98e90', '#febcc0', '#fff0f0'] },
  { name: 'Orange', shades: ['#522a1b', '#5f3220', '#7a4324', '#99501f', '#bf6223', '#e07b2e', '#f2994a', '#fcb673', '#ffd09e', '#ffecd6'] },
  { name: 'Yellow', shades: ['#40300f', '#503a12', '#6d5215', '#a5811d', '#d6ad28', '#eec83c', '#f6dc55', '#f8e87a', '#f9f19e', '#faf7d2'] },
  { name: 'Green', shades: ['#1f3d35', '#21473b', '#285c4a', '#2a7556', '#2f946b', '#46b97f', '#5fd196', '#82e3ab', '#a7f3c6', '#defde5'] },
  { name: 'Teal', shades: ['#243b40', '#2d5557', '#37787a', '#389190', '#3fb3ac', '#54d1c4', '#7ee8d8', '#a8f3e6', '#cdfaf3', '#efffff'] },
  { name: 'Blue', shades: ['#20324d', '#233a5c', '#284873', '#2a5587', '#2c66a0', '#357cc0', '#4f9ddf', '#78baed', '#aad8f8', '#dbeefa'] },
  { name: 'Indigo', shades: ['#2b2c56', '#37386a', '#404383', '#4b51a3', '#6373d4', '#7b8eef', '#98acf8', '#b9c8fc', '#d8e0fe', '#e6ecff'] },
  { name: 'Purple', shades: ['#31235b', '#46298f', '#5333a8', '#6a40c8', '#8156e0', '#9b6ced', '#b085f5', '#c9a7f8', '#dfc8fc', '#f1e4ff'] },
  { name: 'Pink', shades: ['#421425', '#6b1836', '#871c41', '#b0224d', '#c62e5a', '#e0507a', '#ee7c9c', '#f6a3bd', '#fcc8d8', '#ffe8ee'] },
  { name: 'Slate', shades: ['#1f2630', '#2c353f', '#3d4654', '#4f5a6a', '#64707f', '#7c8796', '#98a2b0', '#b4bdc8', '#d3dae3', '#f6f8fb'] },
  { name: 'Grey', shades: ['#2b2b2b', '#414141', '#555555', '#6b6b6b', '#838383', '#999999', '#b0b0b0', '#c8c8c8', '#e0e0e0', '#fafafa'] },
];

/** A saved colour is only ever a plain six-digit hex value; anything else is ignored. */
export function frameColor(value: unknown): string | null {
  return typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value.trim()) ? value.trim().toLowerCase() : null;
}

function channels(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function luminance(hex: string): number {
  const [r, g, b] = channels(hex).map((c) => {
    const v = c / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
/** Black or white, whichever reads better on the given colour. */
export function inkOn(hex: string): '#000000' | '#ffffff' {
  return luminance(hex) > 0.179 ? '#000000' : '#ffffff';
}
function lighten(hex: string, amount: number): string {
  return '#' + channels(hex).map((c) => Math.round(c + (255 - c) * amount).toString(16).padStart(2, '0')).join('');
}

export interface FrameTones { accent: string; light: string; ink: string; edgeInk: string }

/** Header, footer and border colours for a profile's chosen colour, or the site gold without one. */
export function frameTones(value: unknown): FrameTones {
  const accent = frameColor(value);
  if (!accent) return { ...DEFAULT_FRAME, ink: '#000000', edgeInk: '#000000' };
  const light = lighten(accent, 0.6);
  return { accent, light, ink: inkOn(light), edgeInk: inkOn(accent) };
}

// The open profile's saved colour, and the colour being tried in Edit Profile (undefined = not editing).
let saved: string | null = null;
let preview: string | null | undefined;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function setProfileFrame(value: unknown) { const next = frameColor(value); if (next !== saved) { saved = next; emit(); } }
export function setFramePreview(value: string | null | undefined) {
  const next = value === undefined ? undefined : frameColor(value);
  if (next !== preview) { preview = next; emit(); }
}
const current = () => (preview === undefined ? saved : preview);
export function useProfileFrame(): FrameTones {
  const value = useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, current, () => null);
  return frameTones(value);
}
