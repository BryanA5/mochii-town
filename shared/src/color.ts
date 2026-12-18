export type RGB = [number, number, number];

export function isHex(s: unknown): s is string {
  return typeof s === 'string' && /^#?[0-9a-fA-F]{6}$/.test(s);
}

export function hexToRgb(hex: string): RGB {
  const n = parseInt(hex.replace('#', ''), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function rgbToHex([r, g, b]: RGB): string {
  return '#' + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
}

export function mix(a: RGB, b: RGB, t: number): RGB {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

const mul = (c: RGB, k: RGB): RGB => [c[0] * k[0], c[1] * k[1], c[2] * k[2]];
/** The base model's outline color: every outline leans towards it. */
const INK: RGB = [100, 67, 93];

/**
 * Shade ratios measured on the artist's sprite sheet (skin #ffe6df): every color keeps the same
 * relationship as skin -> shade #ecd2cf -> outline #64435d. The deep shade keeps the older
 * shade -> deep relationship (the sheet has no deep tone).
 */
const SHADE: RGB = [236 / 255, 210 / 230, 207 / 223];
const DEEP: RGB = [SHADE[0] * (216 / 236), SHADE[1] * (179 / 204), SHADE[2] * (182 / 202)];
const LINE: RGB = [100 / 255, 67 / 230, 93 / 223];

/** Dark purple outline (all outlines share the same family, like the base model). */
export function outlineOf(c: RGB): RGB {
  return mix(mul(c, LINE), INK, 0.08);
}

/** Soft pinkish inner shade (skin #ffe6df -> #ecd2cf). */
export function shadowOf(c: RGB): RGB {
  return mul(c, SHADE);
}

/** Deeper shade: under the chin, creases. */
export function deepOf(c: RGB): RGB {
  return mul(c, DEEP);
}

export function lightOf(c: RGB): RGB {
  return mix(c, [255, 255, 255], 0.35);
}
