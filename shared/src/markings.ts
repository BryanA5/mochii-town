// Markings: shapes painted on the head (the face editor's "Marcas"). Each one says, for a pixel of
// the head (head-local: 26 columns, 23 rows; the eyes are on rows 14..19, the left one on screen
// at columns 6..14 and the other at 18..24), which of its colors goes there, or -1.

export interface Marking {
  name: string;
  /** Default colors (one per region). */
  colors: string[];
  at: (lx: number, ly: number) => number;
}

const ORANGE = '#f59f00', BLUE = '#339af0', GREEN = '#51cf66', PINK = '#f06595', PURPLE = '#9775fa',
  YELLOW = '#ffd43b', RED = '#ff6b6b', TEAL = '#22b8cf', BROWN = '#8d5a3b', WHITE = '#f1f3f5', BLACK = '#343a40';
const inCircle = (lx: number, ly: number, cx: number, cy: number, r: number) => (lx - cx) ** 2 + (ly - cy) ** 2 <= r * r;
const pix = (list: [number, number][]) => { const s = new Set(list.map(([x, y]) => x * 100 + y)); return (lx: number, ly: number) => s.has(lx * 100 + ly); };
/** The first region whose test passes, or -1. */
const first = (...tests: ((x: number, y: number) => boolean)[]) => (x: number, y: number) => {
  for (let i = 0; i < tests.length; i++) if (tests[i](x, y)) return i;
  return -1;
};

const FRECKLES_L = pix([[7, 20], [9, 21], [11, 20], [8, 22]]);
const FRECKLES_R = pix([[19, 20], [21, 21], [23, 20], [20, 22]]);
const MOLE = pix([[21, 21]]);
const STAR = pix([[21, 19], [20, 20], [21, 20], [22, 20], [21, 21], [19, 20], [23, 20], [21, 18], [21, 22]]);
const STAR_C = pix([[21, 20]]);
const HEART = pix([[19, 19], [20, 19], [22, 19], [23, 19], [19, 20], [20, 20], [21, 20], [22, 20], [23, 20], [20, 21], [21, 21], [22, 21], [21, 22]]);
const HEART_HI = pix([[19, 19], [20, 19]]);
const TEAR = pix([[10, 20], [10, 21], [9, 22], [10, 22], [11, 22]]);
const TEAR_HI = pix([[10, 20]]);
const DIAMOND = (cx: number, cy: number, r: number) => (x: number, y: number) => Math.abs(x - cx) + Math.abs(y - cy) <= r;

export const MARKINGS: Marking[] = [
  // (new shapes go at the end: the index is what a saved character keeps)
  { name: 'Mitades', colors: [ORANGE, BLUE], at: (x) => (x < 13 ? 0 : 1) },
  { name: 'Mitad izquierda', colors: [PINK], at: (x) => (x < 13 ? 0 : -1) },
  { name: 'Mitad derecha', colors: [GREEN], at: (x) => (x >= 13 ? 0 : -1) },
  { name: 'Diagonal', colors: [PURPLE, YELLOW], at: (x, y) => (x + y * 0.9 < 24 ? 0 : 1) },
  { name: 'Frente', colors: [TEAL], at: (_, y) => (y < 7 ? 0 : -1) },
  { name: 'Coronilla y mentón', colors: [PURPLE, PINK], at: (_, y) => (y < 6 ? 0 : y >= 20 ? 1 : -1) },
  { name: 'Mitad de abajo', colors: [WHITE], at: (_, y) => (y >= 17 ? 0 : -1) },
  { name: 'Mentón', colors: [YELLOW], at: (_, y) => (y >= 20 ? 0 : -1) },
  { name: 'Antifaz', colors: [BLACK, PURPLE], at: (x, y) => (y >= 12 && y <= 19 && x >= 3 && x <= 25 ? (y <= 13 ? 1 : 0) : -1) },
  { name: 'Banda', colors: [RED, WHITE, BLUE], at: (_, y) => (y >= 8 && y <= 9 ? 0 : y >= 10 && y <= 11 ? 1 : y >= 12 && y <= 13 ? 2 : -1) },
  { name: 'Parche (ojo derecho)', colors: [BROWN, ORANGE], at: first((x, y) => inCircle(x, y, 10, 16, 3.5), (x, y) => inCircle(x, y, 10, 16, 5)) },
  { name: 'Parche (ojo izquierdo)', colors: [BROWN, ORANGE], at: first((x, y) => inCircle(x, y, 21, 16, 3.5), (x, y) => inCircle(x, y, 21, 16, 5)) },
  { name: 'Los dos parches', colors: [BLUE, GREEN], at: first((x, y) => inCircle(x, y, 10, 16, 4.5), (x, y) => inCircle(x, y, 21, 16, 4.5)) },
  { name: 'Mejillas', colors: [PINK, RED], at: first((x, y) => inCircle(x, y, 8, 20.5, 1.8), (x, y) => inCircle(x, y, 21, 20.5, 1.8)) },
  { name: 'Lados', colors: [ORANGE, BLUE, YELLOW], at: (x) => (x <= 2 ? 2 : x <= 4 ? 0 : x >= 24 ? 2 : x >= 22 ? 1 : -1) },
  { name: 'Rayas de tigre', colors: [BLACK, ORANGE], at: (x, y) => ((x <= 5 || x >= 21) && y > 4 && y < 20 ? (y % 4 === 1 ? 0 : y % 4 === 3 ? 1 : -1) : -1) },
  { name: 'Raya central', colors: [WHITE, TEAL], at: (x, y) => (y < 13 ? (x === 13 ? 0 : x >= 12 && x <= 14 ? 1 : -1) : -1) },
  { name: 'Cicatriz', colors: [RED], at: (x, y) => (y >= 3 && y <= 12 && Math.abs(x - (y + 10)) < 0.6 ? 0 : -1) },
  { name: 'Pecas', colors: [BROWN, ORANGE], at: first(FRECKLES_L, FRECKLES_R) },
  { name: 'Lunar', colors: [BLACK], at: (x, y) => (MOLE(x, y) ? 0 : -1) },
  { name: 'Estrella', colors: [YELLOW, ORANGE], at: first(STAR_C, STAR) },
  { name: 'Corazón', colors: [RED, PINK], at: first(HEART_HI, HEART) },
  { name: 'Lágrima', colors: [WHITE, BLUE], at: first(TEAR_HI, TEAR) },
  { name: 'Manchas', colors: [ORANGE, BLUE, GREEN, PINK], at: first((x, y) => inCircle(x, y, 6, 6, 3), (x, y) => inCircle(x, y, 19, 4, 2.5), (x, y) => inCircle(x, y, 22, 11, 2), (x, y) => inCircle(x, y, 4, 13, 1.6)) },
  { name: 'Cuartos', colors: [ORANGE, BLUE, GREEN, PINK], at: (x, y) => (y < 12 ? (x < 13 ? 0 : 1) : (x < 13 ? 2 : 3)) },
  { name: 'Franjas', colors: [RED, YELLOW, GREEN, BLUE], at: (_, y) => Math.min(3, Math.floor(y / 6)) },
  { name: 'Arcoíris', colors: [RED, ORANGE, YELLOW, GREEN], at: (_, y) => (y < 3 ? 0 : y < 5 ? 1 : y < 7 ? 2 : y < 9 ? 3 : -1) },
  { name: 'Hocico', colors: [WHITE, PINK], at: first((x, y) => inCircle(x, y, 15, 21, 4.5) && !inCircle(x, y, 15, 19, 1.2), (x, y) => inCircle(x, y, 15, 19, 1.2)) },
  { name: 'Pintura de guerra', colors: [RED, BLUE, YELLOW], at: (x, y) => (y === 18 && (x >= 3 && x <= 7) ? 0 : y === 18 && x >= 20 && x <= 24 ? 1 : y === 20 && (x >= 3 && x <= 6 || x >= 21 && x <= 24) ? 2 : -1) },
  { name: 'Rombo', colors: [PURPLE, TEAL], at: first(DIAMOND(13, 5, 1), DIAMOND(13, 5, 3)) },
  { name: 'Dálmata', colors: [BLACK, BROWN], at: first((x, y) => inCircle(x, y, 7, 4, 2), (x, y) => inCircle(x, y, 18, 8, 1.5), (x, y) => inCircle(x, y, 22, 3, 1.2), (x, y) => inCircle(x, y, 4, 10, 1.2)) },
  { name: 'Ojeras', colors: [PURPLE], at: (x, y) => (y === 20 && (x >= 7 && x <= 12 || x >= 19 && x <= 23) ? 0 : -1) },
];
