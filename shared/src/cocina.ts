/**
 * The restaurant's kitchen: the ingredients and where each one is kept, what the tools do to them, the
 * recipes of the book, each player's own oven, and the plates and food put down on tables or the floor.
 * Shared by the client and the server (the server has the last word on everything here).
 */
import type { World } from './world.ts';

/** name: with its article, for messages ("un tomate"). edible: it can be eaten as it is. */
export interface CookItem { name: string; edible?: true; dish?: true }
export const COOK_ITEMS = {
  // --- fruit
  fresa: { name: 'una fresa', edible: true },
  limon: { name: 'un limón' },
  // --- vegetables
  tomate: { name: 'un tomate', edible: true },
  lechuga: { name: 'una lechuga', edible: true },
  papa: { name: 'una papa' },
  albahaca: { name: 'albahaca' },
  // --- the pantry
  harina: { name: 'harina' },
  azucar: { name: 'azúcar' },
  sal: { name: 'sal' },
  aceite: { name: 'aceite' },
  miel: { name: 'miel', edible: true },
  chocolate: { name: 'chocolate', edible: true },
  fideos: { name: 'unos fideos' },
  'salsa-tomate': { name: 'salsa de tomate' },
  // --- the bakery shelf
  'pan-molde': { name: 'un pan entero', edible: true },
  'pan-hamburguesa': { name: 'un pan de hamburguesa', edible: true },
  masa: { name: 'una bola de masa' },
  // --- the fridge
  huevo: { name: 'un huevo' },
  leche: { name: 'leche', edible: true },
  queso: { name: 'queso', edible: true },
  mantequilla: { name: 'mantequilla' },
  carne: { name: 'carne cruda' },
  salchicha: { name: 'una salchicha', edible: true },
  hielo: { name: 'hielo' },
  agua: { name: 'una botella de agua', edible: true },
  // --- made with the tools
  'huevo-crudo': { name: 'un huevo sin cocer' },
  'huevo-frito': { name: 'un huevo frito', edible: true },
  'huevo-dorado': { name: 'un huevo dorado', edible: true },
  'huevo-quemado': { name: 'un huevo quemado' },
  'huevo-batido': { name: 'un huevo batido' },
  'carne-cocida': { name: 'carne cocida', edible: true },
  'carne-quemada': { name: 'carne quemada' },
  'pan-rodajas': { name: 'pan en rodajas', edible: true },
  'tomate-rodajas': { name: 'tomate en rodajas', edible: true },
  'limon-rodajas': { name: 'limón en rodajas' },
  'zanahoria-rodajas': { name: 'zanahoria en rodajas', edible: true },
  'papa-bastones': { name: 'papa en bastones' },
  'masa-estirada': { name: 'una masa estirada' },
  // --- the dishes
  espagueti: { name: 'espagueti', edible: true, dish: true },
  pizza: { name: 'una pizza', edible: true, dish: true },
  hamburguesa: { name: 'una hamburguesa', edible: true, dish: true },
  'helado-fresa': { name: 'un helado de fresa', edible: true, dish: true },
  'sandwich-huevo': { name: 'un sándwich de huevo', edible: true, dish: true },
  panqueques: { name: 'unos panqueques', edible: true, dish: true },
  'papas-fritas': { name: 'unas papas fritas', edible: true, dish: true },
  ensalada: { name: 'una ensalada', edible: true, dish: true },
  'pastel-chocolate': { name: 'un pastel de chocolate', edible: true, dish: true },
  limonada: { name: 'una limonada', edible: true, dish: true },
  desayuno: { name: 'un desayuno completo', edible: true, dish: true },
} satisfies Record<string, CookItem>;
export type CookName = keyof typeof COOK_ITEMS;
export const cookItem = (n: string | null | undefined): CookItem | null => (n && Object.hasOwn(COOK_ITEMS, n) ? COOK_ITEMS[n as CookName] : null);
/** Things from before this kitchen that also go in the oven or under the knife. */
export const isIngredient = (n: string | null | undefined): n is string => !!n && ((!!cookItem(n) && !cookItem(n)!.dish) || n === 'zanahoria' || n === 'manzana' || n === 'platano');
export const isDish = (n: string | null | undefined) => !!cookItem(n)?.dish;

/** Where things are kept (the map objects with "uso" = the key), each one with its shelves from top to bottom. */
export const STORES: Record<string, { name: string; about: string; shelves: string[][] }> = {
  'estante-1': { name: 'Estante 1', about: 'Frutas', shelves: [['fresa', 'limon'], ['manzana', 'platano']] },
  'estante-2': { name: 'Estante 2', about: 'Verduras', shelves: [['tomate', 'lechuga', 'papa'], ['zanahoria', 'albahaca']] },
  'estante-3': { name: 'Estante 3', about: 'Despensa', shelves: [['harina', 'azucar', 'sal'], ['aceite', 'miel', 'salsa-tomate'], ['chocolate', 'fideos']] },
  'estante-4': { name: 'Estante 4', about: 'Panadería', shelves: [['pan-molde', 'pan-hamburguesa'], ['masa']] },
  nevera: { name: 'Refrigeradora', about: 'Productos fríos', shelves: [['hielo', 'agua'], ['leche', 'queso', 'mantequilla'], ['huevo', 'carne', 'salchicha']] },
};
/** The other things of the kitchen you can use, and what they are called. */
export const TOOLS: Record<string, string> = { libro: 'Libro de cocina', horno: 'Horno especial', sarten: 'Sartén', tabla: 'Tabla de cortar', batidora: 'Batidora', basurero: 'Basurero' };
export const useName = (u: string) => STORES[u]?.name ?? TOOLS[u] ?? u;
/** How near (world px, from the feet to the nearest point of its base) you must be to use one of them. */
export const USE_REACH = 100;

/** Is someone at (px, py) near enough to the thing with this "uso" on their map? */
export function nearUse(w: World, px: number, py: number, uso: string, slack = 0): boolean {
  return w.objects.some((o) => { if (o.uso !== uso) return false; const half = o.x - o.x0; return Math.hypot(Math.max(o.x - half - px, 0, px - o.x - half), o.y - py) <= USE_REACH + slack; });
}

/** What each tool makes out of what you bring: what can come out. */
const EGG = ['huevo-crudo', 'huevo-frito', 'huevo-dorado', 'huevo-quemado'];
export const MAKES: Record<string, Record<string, string[]>> = {
  sarten: { huevo: EGG, 'huevo-crudo': EGG, 'huevo-frito': EGG, carne: ['carne', 'carne-cocida', 'carne-quemada'] },
  tabla: { 'pan-molde': ['pan-rodajas'], tomate: ['tomate-rodajas'], limon: ['limon-rodajas'], zanahoria: ['zanahoria-rodajas'], papa: ['papa-bastones'], masa: ['masa-estirada'] },
  batidora: { huevo: ['huevo-batido'] },
};
export const isBurnt = (n: string) => n === 'huevo-quemado' || n === 'carne-quemada';

/** One page of the book each. how: a line for whoever does not know where to start. */
export interface Recipe { dish: CookName; needs: string[]; how: string }
export const OVEN_SLOTS = 6;
export const RECIPES: Recipe[] = [
  { dish: 'ensalada', needs: ['lechuga', 'tomate-rodajas', 'zanahoria-rodajas', 'aceite'], how: 'Todo fresco. El tomate y la zanahoria pasan antes por la tabla de cortar.' },
  { dish: 'papas-fritas', needs: ['papa-bastones', 'aceite', 'sal'], how: 'Corta la papa en bastones. Crujen más si las compartes.' },
  { dish: 'sandwich-huevo', needs: ['pan-rodajas', 'huevo-frito', 'tomate-rodajas'], how: 'El huevo, frito: ni crudo ni dorado. Ojo con la sartén.' },
  { dish: 'desayuno', needs: ['huevo-dorado', 'salchicha', 'pan-rodajas', 'mantequilla'], how: 'Deja el huevo un poco más en la sartén, hasta que se dore.' },
  { dish: 'espagueti', needs: ['fideos', 'salsa-tomate', 'queso', 'albahaca'], how: 'Los fideos no se parten. Nunca.' },
  { dish: 'pizza', needs: ['masa-estirada', 'salsa-tomate', 'queso', 'albahaca'], how: 'Estira la masa con el rodillo de la tabla antes de llevarla al horno.' },
  { dish: 'hamburguesa', needs: ['pan-hamburguesa', 'carne-cocida', 'lechuga', 'tomate-rodajas', 'queso'], how: 'La carne se cocina primero en la sartén.' },
  { dish: 'panqueques', needs: ['harina', 'leche', 'huevo-batido', 'miel'], how: 'El huevo va batido. La miel, sin medida.' },
  { dish: 'pastel-chocolate', needs: ['harina', 'azucar', 'huevo', 'mantequilla', 'chocolate'], how: 'Aquí el huevo va entero, con cáscara y todo. El horno sabe qué hacer.' },
  { dish: 'helado-fresa', needs: ['fresa', 'leche', 'azucar', 'hielo'], how: '¿Un helado en el horno? Es un horno especial.' },
  { dish: 'limonada', needs: ['limon-rodajas', 'agua', 'azucar', 'hielo'], how: 'Para acompañar cualquier plato. Bien fría.' },
];
/** The dish these ingredients make (exactly these, in any order), or null. */
export function recipeOf(things: string[]): CookName | null {
  const key = [...things].sort().join();
  return RECIPES.find((r) => [...r.needs].sort().join() === key)?.dish ?? null;
}
/** How long the oven takes, and how long the fire of a mistake lasts. */
export const COOK_MS = 9000, FIRE_MS = 10_000;
/** Running on fire: this many times faster. */
export const FIRE_SPEED = 1.45;

// ---------------- things put down
/** A plate or a food put down by someone. y: the line that sorts it with the characters; (x, y - up): where its base shows. */
export interface Served { id: string; n: string; x: number; y: number; up: number }
/** How near your feet you can put something down, and pick it up again. */
export const SERVE_REACH = 96, PICK_REACH = 104;
/** It stays there this long (on a table; on the floor, only FLOOR_MS, on every map); and this many per player and per map at most (the oldest one goes). */
export const SERVE_MS = 5 * 60_000, FLOOR_MS = 60_000, SERVE_EACH = 6, SERVE_MAX = 60;
/** Two things this close are in the same place. */
const APART = 11;
export type Spot = { x: number; y: number; up: number };
/** Where a thing goes when you, at (px, py), press the world point (wx, wy): on a tabletop or on the floor. */
export function servingSpot(w: World, px: number, py: number, wx: number, wy: number, others: Served[], slack = 0): Spot | 'lejos' | 'ocupado' {
  const x = Math.round(wx), y = Math.round(wy);
  const t = w.objects.filter((o) => o.mesa && x >= o.mesa[0] && x <= o.mesa[0] + o.mesa[2] && y >= o.mesa[1] && y <= o.mesa[1] + o.mesa[3]).sort((a, b) => (b.sortY ?? b.y) - (a.sortY ?? a.y))[0];
  // to a table: as near as its nearest edge
  const far = t?.mesa ? Math.hypot(Math.max(t.mesa[0] - px, 0, px - t.mesa[0] - t.mesa[2]), Math.max(t.mesa[1] - py, 0, py - t.y)) + Math.hypot(x - px, y - py) * 0.4 : Math.hypot(x - px, y - py);
  if (far > SERVE_REACH + slack) return 'lejos';
  if (others.some((o) => Math.hypot(o.x - x, o.y - o.up - y) < APART)) return 'ocupado';
  if (t) { const line = (t.sortY ?? t.y) + 0.4 + (y - t.mesa![1]) / 1000; return { x, y: line, up: line - y }; }
  if (w.feetBlocked(x, y) || w.isOnIce(x, y) || w.doorAt(x, y, 10)) return 'ocupado';
  return { x, y, up: 0 };
}

export type CookClientMsg =
  /** Takes ingredient n from the shelf or the fridge `de`. */
  | { t: 'cocina'; op: 'tomar'; de: string; n: string }
  /** A tool finished with what the hand holds: n is what came out (null: it fell out of the pan). */
  | { t: 'cocina'; op: 'hecho'; con: string; n: string | null }
  /** Your oven: put in what you hold; take slot i out; cook; take the finished dish. */
  | { t: 'cocina'; op: 'meter' }
  | { t: 'cocina'; op: 'sacar'; i: number }
  | { t: 'cocina'; op: 'cocinar' }
  | { t: 'cocina'; op: 'recoger' }
  /** Throws what the hand holds into the bin (not a finished dish). */
  | { t: 'cocina'; op: 'botar' }
  /** Puts what the hand holds down at the world point (x, y); takes one that is there. */
  | { t: 'servir'; x: number; y: number }
  | { t: 'levantar'; id: string };
export type CookServerMsg =
  /** Your oven now. ms: what is left of the cooking; plato: a finished dish waiting for you. mal: those were not a dish. */
  | { t: 'horno'; dentro: string[]; ms?: number; plato?: string; mal?: 1 }
  /** Your dish is ready. mano: it is in your hand now (else it waits in the oven: your hand was busy). */
  | { t: 'plato'; n: string; mano: boolean }
  /** Someone is on fire for ms. */
  | { t: 'fuego'; id: string; ms: number }
  /** Everything put down on your map. */
  | { t: 'servidos'; list: Served[] };
