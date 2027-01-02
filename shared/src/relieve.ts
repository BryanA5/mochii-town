// Volume for the characters, worked out from their layers when a frame is made (the drawings are not touched): what
// is on top casts a shadow on what is under it (the fringe on the forehead, the hat on the hair, the chin on the
// scarf, the jacket on the trousers), the hair gets a darker side and a soft shine, and the lines inside a hairstyle
// or a garment are softer than its silhouette.

/** on = false: exactly as before (the page with ?antes, to compare). */
export const RELIEVE = { on: !/[?&]antes\b/.test((globalThis as { location?: { search?: string } }).location?.search ?? '') };

/** What a pixel is: 0 nothing special, 1 the line of a drawing, 3 its shade, 5 its plain color (hair tones). */
export interface Layers {
  W: number; H: number;
  /** Height and group (-1 = empty) of each pixel. */
  z: Float32Array; g: Int16Array;
  /** Hair: its tone (1, 3, 5); 0 = not hair. */
  tone: Uint8Array;
  /** 1 = the main line of a garment or accessory. */
  line: Uint8Array;
  /** 1 = the plain color of a hood; 2 = a cape or wings (any color). */
  vol: Uint8Array;
  /** 1 = clothes, hair or an accessory; 0 = the bare body (it has its own shading). */
  art: Uint8Array;
  /** 1 = drawn on the face (eyes, brows, mouth): never in shadow, or the look is lost. */
  ink: Uint8Array;
}
type Out = Uint8ClampedArray;

/** Right under what casts it, and the rest of the shadow. */
export const NEAR = [0.75, 0.69, 0.74];
const SOFT = [0.89, 0.865, 0.885];
const mul = (o: Out, i: number, k: readonly number[]) => { const p = i * 4; o[p] *= k[0]; o[p + 1] *= k[1]; o[p + 2] *= k[2]; };
const HAIR_SIDE = [0.87, 0.845, 0.87];
/** The shine: a lighter tone of the same color (nearly nothing on dark hair). */
const shine = (o: Out, i: number) => { const p = i * 4; for (let k = 0; k < 3; k++) o[p + k] += (255 - o[p + k]) * 0.1 + o[p + k] * 0.09; };

/** The hair and the lines: before the face is drawn. head: where the head is (left, top, width). */
export function relieveHair(o: Out, L: Layers, head: [number, number, number]) {
  const { W, H, g, tone, line, vol } = L, N = W * H, [hx, hy, hw] = head, cx = hx + hw / 2;
  // (only the lines are looked at, and nothing is made per pixel: on a phone it has to be quick)
  const at: number[] = [], to: number[] = [], end = N - W;
  for (let i = W; i < end; i++) {
    if (tone[i] !== 1 && line[i] !== 1) continue;
    // a line with its own drawing all around: inside it, so softer
    const l = i - 1, r = i + 1, u = i - W, d = i + W, q = g[i];
    const inHair = tone[i] === 1 && tone[l] > 0 && tone[r] > 0 && tone[u] > 0 && tone[d] > 0;
    if (!inHair && !(line[i] === 1 && g[l] === q && g[r] === q && g[u] === q && g[d] === q)) continue;
    let n = 0, c0 = 0, c1 = 0, c2 = 0;
    for (let k = 0; k < 4; k++) {
      const j = k === 0 ? l : k === 1 ? r : k === 2 ? u : d;
      if (inHair ? tone[j] === 1 : line[j]) continue;
      n++; c0 += o[j * 4]; c1 += o[j * 4 + 1]; c2 += o[j * 4 + 2];
    }
    if (!n) continue;
    const t = inHair ? 0.42 : 0.3, p = i * 4;
    at.push(p); to.push(o[p] + (c0 / n - o[p]) * t, o[p + 1] + (c1 / n - o[p + 1]) * t, o[p + 2] + (c2 / n - o[p + 2]) * t);
  }
  for (let k = 0; k < at.length; k++) { o[at[k]] = to[k * 3]; o[at[k] + 1] = to[k * 3 + 1]; o[at[k] + 2] = to[k * 3 + 2]; }
  for (let y = 0; y < H; y++) for (let x = 0; x < W;) {
    if (tone[y * W + x] !== 5) { x++; continue; }
    // a lock, from line to line: darker towards the outside of the head
    let e = x; while (e < W && tone[y * W + e] === 5 && g[y * W + e] === g[y * W + x]) e++;
    const n = e - x, left = (x + e) / 2 < cx, dark = n < 3 ? 0 : Math.min(3, Math.round(n * 0.28));
    for (let a = x; a < e; a++) {
      const i = y * W + a, out = left ? a - x : e - 1 - a, inn = left ? e - 1 - a : a - x;
      if (out < dark) mul(o, i, HAIR_SIDE);
      else {
        // the shine: a band around the top of the head, broken by the locks
        const d = (a + 0.5 - cx) / (hw / 2), band = Math.floor(y - (hy + 4 + d * d * 6));
        if (Math.abs(d) < 0.9 && band >= 0 && band < 3 && n > 3 && out > dark + (band === 1 ? 0 : 1) && inn > (band === 1 ? 0 : 1)) shine(o, i);
      }
    }
    x = e;
  }
  // a hood: round like the head, darker at both sides, with the same shine (higher: it is bigger)
  for (let y = 0; y < H; y++) for (let x = 0; x < W;) {
    if (vol[y * W + x] !== 1) { x++; continue; }
    let e = x; while (e < W && vol[y * W + e] === 1) e++;
    const n = e - x, mid = x < cx - 3 && e > cx + 3, left = (x + e) / 2 < cx, dark = n < 4 ? 0 : Math.min(3, Math.round(n * 0.25));
    for (let a = x; a < e; a++) {
      const i = y * W + a, toL = a - x, toR = e - 1 - a;
      if ((mid || left) && toL < dark || (mid || !left) && toR < dark) { mul(o, i, HAIR_SIDE); continue; }
      const d = (a + 0.5 - cx) / (hw / 2), band = Math.floor(y - (hy + d * d * 6));
      if (d > -0.8 && d < 0.45 && band >= 0 && band < 3 && n > 5 && toL > dark + (band === 1 ? 0 : 1) && toR > dark + (band === 1 ? 0 : 1)) shine(o, i);
    }
    x = e;
  }
}

/** How far down a layer's shadow goes on what is under it, by their heights (z). */
function reach(from: number, to: number): number {
  if (from >= 9) return to < 8.9 ? 3 : 0; // a hat (a tiara, a bow: a bit lower, 1)
  if (from >= 8.3) return to < 8.2 ? 1 : 0; // horns, headphones
  if (from > 8.08 && from < 8.19) return to > 8.08 ? 0 : to > 6.9 ? 3 : 2; // a hood: on the hair, the face and the shoulders
  if (from >= 8) return to <= 7.5 ? (to > 6.9 ? 4 : 2) : 0; // the hair: on the face, on the clothes
  if (from >= 7.5) return 0; // glasses and face things: too thin
  if (from >= 6.9) return to <= 6 ? 2 : 0; // the head
  if (from >= 5.85) return to < 5.85 ? 2 : 0; // the neck accessory, the collar of a cape
  return to < from - 0.04 ? 1 : 0; // a garment on the next one
}
/**
 * The shadows: after the face is drawn. brow: the row where the eyes start; the hair's shadow stays on the forehead,
 * over it (under it, with a long fringe, only a soft touch next to the hair: the cheeks stay clean).
 */
export function relieveShadows(o: Out, L: Layers, brow: number) {
  const { W, H, z, g, ink, art, tone, vol } = L;
  for (let y = H - 1; y > 0; y--) for (let x = 0; x < W; x++) {
    const i = y * W + x;
    if (g[i] < 0 || ink[i]) continue;
    if (vol[i] === 2) {
      // on the back: in the shade of the whole body, at its sides too
      let near = 9;
      for (let k = 1; k <= 3 && near > k; k++) if ((x >= k && z[i - k] > 0.9) || (x + k < W && z[i + k] > 0.9) || (y >= k && z[i - k * W] > 0.9)) near = k;
      if (near < 9) mul(o, i, near === 1 ? NEAR : SOFT);
      continue;
    }
    for (let k = 1; k <= 4 && y - k >= 0; k++) {
      const j = i - k * W;
      if (g[j] < 0) break;
      if (g[j] === g[i] || z[j] <= z[i]) continue;
      if (!art[j] && z[j] < 6.9) break; // one part of the bare body on another
      if (tone[j] && tone[i]) break; // the front and the back of a hairstyle: one piece
      const low = y > brow && z[i] > 6.9 && z[i] < 7.55; // the face and the ears, from the eyes down
      const r = low ? 1 : reach(z[j], z[i]);
      if (k <= r) mul(o, i, k === 1 && r > 1 ? NEAR : SOFT);
      break;
    }
  }
}
