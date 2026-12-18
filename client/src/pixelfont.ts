/**
 * The chat's own pixel font (only for what players write: the bubbles over the heads).
 * Each glyph is drawn with square pixels of the bubble's size. Rows are counted from the top
 * of the capital letters (row 0); the baseline is under row 6, descenders reach row 8 and
 * accents on capitals go up to row -3.
 */
type Glyph = { w: number; px: [number, number][] };

/** top: the glyph's first row. rows: '#' a pixel, '.' empty, '/' a new row. */
function g(top: number, rows: string): Glyph {
  const lines = rows.split('/');
  const px: [number, number][] = [];
  lines.forEach((r, y) => [...r].forEach((c, x) => { if (c === '#') px.push([x, top + y]); }));
  return { w: Math.max(...lines.map((l) => l.length)), px };
}

const G: Record<string, Glyph> = {
  // lowercase: x-height rows 2..6
  a: g(2, '.##./...#/.###/#..#/.###'),
  b: g(0, '#.../#.../###./#..#/#..#/#..#/###.'),
  c: g(2, '.###/#.../#.../#.../.###'),
  d: g(0, '...#/...#/.###/#..#/#..#/#..#/.###'),
  e: g(2, '.##./#..#/####/#.../.###'),
  f: g(0, '..##/.#../####/.#../.#../.#../.#..'),
  g: g(2, '.###/#..#/#..#/#..#/.###/...#/###.'),
  h: g(0, '#.../#.../###./#..#/#..#/#..#/#..#'),
  i: g(0, '#/./#/#/#/#/#'),
  j: g(0, '..#/.../..#/..#/..#/..#/..#/..#/##.'),
  k: g(0, '#.../#.../#..#/#.#./##../#.#./#..#'),
  l: g(0, '#./#./#./#./#./#./.#'),
  m: g(2, '####./#.#.#/#.#.#/#.#.#/#.#.#'),
  n: g(2, '###./#..#/#..#/#..#/#..#'),
  o: g(2, '.##./#..#/#..#/#..#/.##.'),
  p: g(2, '###./#..#/#..#/#..#/###./#.../#...'),
  q: g(2, '.###/#..#/#..#/#..#/.###/...#/...#'),
  r: g(2, '#.##/##../#.../#.../#...'),
  s: g(2, '.###/#.../.##./...#/###.'),
  t: g(0, '#../#../###/#../#../#../.##'),
  u: g(2, '#..#/#..#/#..#/#..#/.###'),
  v: g(2, '#...#/#...#/.#.#./.#.#./..#..'),
  w: g(2, '#...#/#...#/#.#.#/#.#.#/.#.#.'),
  x: g(2, '#...#/.#.#./..#../.#.#./#...#'),
  y: g(2, '#..#/#..#/#..#/#..#/.###/...#/###.'),
  z: g(2, '####/...#/.##./#.../####'),
  // capitals: rows 0..6
  A: g(0, '.###./#...#/#...#/#####/#...#/#...#/#...#'),
  B: g(0, '####./#...#/#...#/####./#...#/#...#/####.'),
  C: g(0, '.####/#..../#..../#..../#..../#..../.####'),
  D: g(0, '####./#...#/#...#/#...#/#...#/#...#/####.'),
  E: g(0, '#####/#..../#..../####./#..../#..../#####'),
  F: g(0, '#####/#..../#..../####./#..../#..../#....'),
  G: g(0, '.####/#..../#..../#..##/#...#/#...#/.####'),
  H: g(0, '#...#/#...#/#...#/#####/#...#/#...#/#...#'),
  I: g(0, '###/.#./.#./.#./.#./.#./###'),
  J: g(0, '....#/....#/....#/....#/#...#/#...#/.###.'),
  K: g(0, '#...#/#..#./#.#../##.../#.#../#..#./#...#'),
  L: g(0, '#..../#..../#..../#..../#..../#..../#####'),
  M: g(0, '#...#/##.##/#.#.#/#.#.#/#...#/#...#/#...#'),
  N: g(0, '#...#/##..#/#.#.#/#..##/#...#/#...#/#...#'),
  O: g(0, '.###./#...#/#...#/#...#/#...#/#...#/.###.'),
  P: g(0, '####./#...#/#...#/####./#..../#..../#....'),
  Q: g(0, '.###./#...#/#...#/#...#/#.#.#/#..#./.##.#'),
  R: g(0, '####./#...#/#...#/####./#.#../#..#./#...#'),
  S: g(0, '.####/#..../#..../.###./....#/....#/####.'),
  T: g(0, '#####/..#../..#../..#../..#../..#../..#..'),
  U: g(0, '#...#/#...#/#...#/#...#/#...#/#...#/.###.'),
  V: g(0, '#...#/#...#/#...#/#...#/.#.#./.#.#./..#..'),
  W: g(0, '#...#/#...#/#...#/#.#.#/#.#.#/##.##/#...#'),
  X: g(0, '#...#/#...#/.#.#./..#../.#.#./#...#/#...#'),
  Y: g(0, '#...#/#...#/.#.#./..#../..#../..#../..#..'),
  Z: g(0, '#####/....#/...#./..#../.#.../#..../#####'),
  // digits
  '1': g(0, '..#../.##../#.#../..#../..#../..#../#####'),
  '2': g(0, '.###./#...#/....#/...#./..#../.#.../#####'),
  '3': g(0, '####./....#/....#/.###./....#/....#/####.'),
  '4': g(0, '...#./..##./.#.#./#..#./#####/...#./...#.'),
  '5': g(0, '#####/#..../####./....#/....#/#...#/.###.'),
  '6': g(0, '.###./#..../#..../####./#...#/#...#/.###.'),
  '7': g(0, '#####/....#/...#./..#../..#../..#../..#..'),
  '8': g(0, '.###./#...#/#...#/.###./#...#/#...#/.###.'),
  '9': g(0, '.###./#...#/#...#/.####/....#/....#/.###.'),
  '0': g(0, '.###./#...#/#..##/#.#.#/##..#/#...#/.###.'),
  // signs
  '.': g(6, '#'),
  ',': g(6, '.#/#.'),
  '!': g(0, '#/#/#/#/#/./#'),
  '¡': g(2, '#/./#/#/#/#/#'),
  '?': g(0, '.###./#...#/....#/...#./..#../...../..#..'),
  '¿': g(2, '..#../...../..#../.#.../#..../#...#/.###.'),
  ':': g(3, '#/././#'),
  ';': g(3, '.#/../../.#/#.'),
  '-': g(4, '###'),
  '_': g(7, '#####'),
  '+': g(2, '..#../..#../#####/..#../..#..'),
  '=': g(3, '####/..../####'),
  '*': g(1, '#.#/.#./#.#'),
  "'": g(0, '#/#'),
  '"': g(0, '#.#/#.#'),
  '`': g(0, '#./.#'),
  '´': g(0, '.#/#.'),
  '(': g(0, '.#/#./#./#./#./#./.#'),
  ')': g(0, '#./.#/.#/.#/.#/.#/#.'),
  '[': g(0, '##/#./#./#./#./#./##'),
  ']': g(0, '##/.#/.#/.#/.#/.#/##'),
  '{': g(0, '.##/.#./.#./#../.#./.#./.##'),
  '}': g(0, '##./.#./.#./..#/.#./.#./##.'),
  '/': g(0, '....#/...#./...#./..#../.#.../.#.../#....'),
  '\\': g(0, '#..../.#.../.#.../..#../...#./...#./....#'),
  '|': g(0, '#/#/#/#/#/#/#/#'),
  '<': g(2, '..#/.#./#../.#./..#'),
  '>': g(2, '#../.#./..#/.#./#..'),
  '#': g(1, '.#.#./#####/.#.#./#####/.#.#.'),
  '%': g(0, '##..#/##.#./...#./..#../.#.../.#.##/#..##'),
  '&': g(0, '.##../#..#./#.#../.#.../#.#.#/#..#./.##.#'),
  '@': g(0, '.###./#...#/#.###/#.#.#/#.###/#..../.####'),
  '$': g(0, '..#../.####/#.#../.###./..#.#/####./..#..'),
  '^': g(0, '.#./#.#'),
  '~': g(3, '.#.#/#.#.'),
  '°': g(0, '.#./#.#/.#.'),
  '€': g(0, '..###/.#.../####./.#.../####./.#.../..###'),
};

// accented letters: the base letter with its mark above (a free row between them)
const MARKS = {
  acute: (w: number) => { const c = Math.floor((w - 1) / 2); return [[Math.min(w - 1, c + 1), 0], [c, 1]]; },
  grave: (w: number) => { const c = Math.floor((w - 1) / 2); return [[Math.max(0, c - 1), 0], [c, 1]]; },
  diaeresis: (w: number) => [[0, 1], [w - 1, 1]],
  tilde: (w: number) => (w >= 5 ? [[1, 0], [2, 0], [4, 0], [0, 1], [3, 1]] : [[0, 0], [1, 0], [3, 0], [0, 1], [2, 1], [3, 1]]),
  circumflex: (w: number) => { const c = Math.floor((w - 1) / 2); return [[c, 0], [c - 1, 1], [c + 1, 1]]; },
} as Record<string, (w: number) => number[][]>;
const ACCENTED: [string, string, keyof typeof MARKS][] = [
  ['á', 'a', 'acute'], ['é', 'e', 'acute'], ['ó', 'o', 'acute'], ['ú', 'u', 'acute'], ['ý', 'y', 'acute'],
  ['à', 'a', 'grave'], ['è', 'e', 'grave'], ['ò', 'o', 'grave'], ['ù', 'u', 'grave'],
  ['â', 'a', 'circumflex'], ['ê', 'e', 'circumflex'], ['ô', 'o', 'circumflex'], ['û', 'u', 'circumflex'],
  ['ä', 'a', 'diaeresis'], ['ë', 'e', 'diaeresis'], ['ö', 'o', 'diaeresis'], ['ü', 'u', 'diaeresis'],
  ['ñ', 'n', 'tilde'], ['ã', 'a', 'tilde'], ['õ', 'o', 'tilde'],
  ['Á', 'A', 'acute'], ['É', 'E', 'acute'], ['Í', 'I', 'acute'], ['Ó', 'O', 'acute'], ['Ú', 'U', 'acute'],
  ['À', 'A', 'grave'], ['È', 'E', 'grave'], ['Ò', 'O', 'grave'], ['Ù', 'U', 'grave'],
  ['Ü', 'U', 'diaeresis'], ['Ö', 'O', 'diaeresis'], ['Ä', 'A', 'diaeresis'], ['Ñ', 'N', 'tilde'],
];
for (const [ch, base, mark] of ACCENTED) {
  const b = G[base];
  // lowercase marks sit on rows -1..0 (row 1 free); capitals on rows -3..-2
  const top = base === base.toLowerCase() ? -1 : -3;
  G[ch] = { w: b.w, px: [...b.px, ...MARKS[mark](b.w).map(([x, y]) => [x, top + y] as [number, number])] };
}
// the i loses its dot under an accent
G['í'] = g(-1, '.#/#./../#/#/#/#/#');
G['ì'] = g(-1, '#./.#/../.#/.#/.#/.#/.#');
G['ï'] = g(0, '#.#/.../.#./.#./.#./.#./.#.');
G['î'] = g(-1, '.#./#.#/.../.#./.#./.#./.#./.#.');
G['ç'] = g(2, '.###/#.../#.../#.../.###/..#./.#..');
G['Ç'] = g(0, '.####/#..../#..../#..../#..../#..../.####/..#../.#...');

/** Rows of one line of text: from the capitals' accents (-3) to the descenders (8). */
export const FONT_TOP = -3;
export const FONT_LINE = 12;
const SPACE = 3;

/** A glyph, or (for emoji and letters it lacks) null: those are drawn with the system font. */
function glyphOf(ch: string): Glyph | null {
  if (G[ch]) return G[ch];
  // a letter with an accent this font lacks: the plain letter
  const plain = ch.normalize('NFD').replace(/[̀-ͯ]/g, '');
  return plain.length === 1 && G[plain] ? G[plain] : null;
}

const systemFont = (u: number) => `${Math.round(8.5 * u)}px "Segoe UI Emoji", "Segoe UI", sans-serif`;

/** Width of a text in font pixels (with the space after each letter). */
export function textUnits(ctx: CanvasRenderingContext2D, text: string, u: number): number {
  let w = 0;
  ctx.font = systemFont(u);
  for (const ch of text) {
    if (ch === ' ') { w += SPACE; continue; }
    const gl = glyphOf(ch);
    w += (gl ? gl.w : Math.ceil(ctx.measureText(ch).width / u)) + 1;
  }
  return w;
}

/** Splits a text in lines at most maxUnits wide (long words are cut). */
export function wrapText(ctx: CanvasRenderingContext2D, text: string, u: number, maxUnits: number): string[] {
  const lines: string[] = [];
  let line = '';
  const fits = (s: string) => textUnits(ctx, s, u) - 1 <= maxUnits;
  for (let word of text.split(' ')) {
    while (!fits(word)) {
      // cut the word where it stops fitting
      let n = 1;
      const chars = [...word];
      while (n < chars.length && fits(chars.slice(0, n + 1).join(''))) n++;
      if (line) { lines.push(line); line = ''; }
      lines.push(chars.slice(0, n).join(''));
      word = chars.slice(n).join('');
    }
    const t = line ? line + ' ' + word : word;
    if (line && !fits(t)) { lines.push(line); line = word; } else line = t;
  }
  lines.push(line);
  return lines;
}

/** Draws one line: x is its left edge, capTop the top of the capitals (row 0), in screen pixels. */
export function drawText(ctx: CanvasRenderingContext2D, text: string, x: number, capTop: number, u: number) {
  let cx = 0;
  for (const ch of text) {
    if (ch === ' ') { cx += SPACE; continue; }
    const gl = glyphOf(ch);
    if (gl) {
      for (const [px, py] of gl.px) ctx.fillRect(x + (cx + px) * u, capTop + py * u, u, u);
      cx += gl.w + 1;
    } else {
      ctx.font = systemFont(u);
      ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
      ctx.fillText(ch, x + cx * u, capTop + 7 * u);
      cx += Math.ceil(ctx.measureText(ch).width / u) + 1;
    }
  }
}
