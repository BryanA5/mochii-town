/**
 * The uniforms of the coat racks (tile property uso = "perchero-<key>"): each one dresses you in some clothes, in its own
 * colors, and leaves the rest as it was. The clothes are the editor's own, found by name, so their place in the lists can change.
 */
import { CATALOG, itemColors, type Appearance, type ItemSlot } from './character.ts';

type Wear = Partial<Record<ItemSlot, [name: string, ...colors: string[]]>>;
export interface Outfit { name: string; intro: string; versions: { name: string; wear: Wear }[] }
const RACK = 'perchero-';
const profe: Wear = { top: ['saco de profesor', '#9a6b45', '#ffffff'] }, escolar: Wear = { top: ['saco escolar', '#34477e', '#fff3cf'] };
export const OUTFITS: Record<string, Outfit> = {
  chef: { name: 'Uniforme de chef', intro: '¡A cocinar!', versions: [
    { name: '', wear: { head: ['gorro de chef', '#ffffff'], top: ['chaqueta de chef', '#ffffff', '#8a2a30'], bottom: ['pantalon de vestir', '#4a5060'], shoes: ['zapatos de vestir', '#33333b'] } }] },
  mesero: { name: 'Uniforme de mesero', intro: '¡A atender las mesas!', versions: [
    { name: '', wear: { neck: ['corbatin', '#b8323f'], top: ['chaleco de mesero', '#3a3442', '#ffffff'], bottom: ['pantalon de vestir', '#3a3c48'], shoes: ['zapatos de vestir', '#33333b'] } }] },
  profesor: { name: 'Uniforme de profesor(a)', intro: '¡A dar clases!', versions: [
    { name: 'Con pantalón', wear: { ...profe, neck: ['corbata', '#2f6b52'], bottom: ['pantalon de vestir', '#5a6278'], shoes: ['zapatos de vestir', '#6b3f28'] } },
    { name: 'Con falda', wear: { ...profe, neck: ['lazo', '#2f6b52'], bottom: ['falda larga', '#5a6278'], shoes: ['balerinas', '#6b3f28'] } }] },
  escolar: { name: 'Uniforme escolar', intro: '¡A clases!', versions: [
    { name: 'Con pantalón', wear: { ...escolar, neck: ['corbata', '#c8323f'], bottom: ['pantalon de vestir', '#7d86a0'], shoes: ['zapatos de vestir', '#33333b'] } },
    { name: 'Con falda', wear: { ...escolar, neck: ['lazo', '#c8323f'], bottom: ['falda tableada', '#6f86c4'], socks: ['medias largas', '#ffffff'], shoes: ['zapatos de vestir', '#4a3428'] } }] },
};
export const isRack = (uso?: string) => !!uso?.startsWith(RACK) && uso.slice(RACK.length) in OUTFITS;
export const outfitOf = (uso: string): Outfit | undefined => OUTFITS[uso.slice(RACK.length)];
/** What each part is called in the warning. */
const PART: Partial<Record<ItemSlot, string>> = { head: 'lo de la cabeza', neck: 'lo del cuello', top: 'la ropa de arriba', bottom: 'la de abajo', socks: 'las medias', shoes: 'el calzado' };
const ORDER: ItemSlot[] = ['top', 'bottom', 'socks', 'shoes', 'head', 'neck'];
export const partsOf = (w: Wear) => ORDER.filter((s) => w[s]).map((s) => PART[s]!);
/** The same character with the uniform on: only its parts change. */
export function dress(a: Appearance, w: Wear): Appearance {
  const out = structuredClone(a);
  for (const [slot, [name, ...c]] of Object.entries(w) as [ItemSlot, [string, ...string[]]][]) {
    const id = CATALOG[slot].findIndex((s) => s.name === name);
    if (id > 0) out[slot] = { id, c: itemColors(slot, { id, c }) };
  }
  return out;
}
