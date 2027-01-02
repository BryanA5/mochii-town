import { RELIEVE } from '../../shared/src/relieve.ts';
import { ask, h, toast } from './dom.ts';
import { checkForUpdate, holdUpdates } from './update.ts';
import { VoteFx, playVote } from './votos.ts';
import { kitchenUI } from './cocina.ts';
import { loopCook, playCook } from './cocina-sonidos.ts';
import { boardsUI } from './pizarra.ts';
import { notebookUI } from './cuaderno.ts';
import { Court, type Aim } from './cancha.ts';
import { drawSchool, heldBar, isOpen as openBook, schoolPose } from './escuela-mano.ts';
import { playSchool } from './escuela-sonidos.ts';
import './escuela.css';
import { BALL, BOARD_REACH, SCHOOL_REACH, STEAL_REACH, USE_NAMES, isBook, isNotebook, isSchool, notebookTitle, isSigned, reachOf } from '../../shared/src/escuela.ts';
import { drawFire, drawFright, panicArms } from './fuego.ts';
import { FIRE_SPEED, PICK_REACH, cookItem, isDish, nearUse, servingSpot, useName, type Served } from '../../shared/src/cocina.ts';
import { framesOf, Animator, Blinker, drawCharacter, drawCharacterOutline, gazeToward, getFrame, headCenterOf, headTopOf, mixShift } from './sprites.ts';
import { expressionBar } from './expressions.ts';
import { gestureFace, gestureNow, startGesture, type Action, type Gesturing } from './gestos.ts';
import { Conejos } from './conejos.ts';
import { socialUI } from './social.ts';
import { faceIcon } from './charbar.ts';
import { drawText, textUnits, wrapText, FONT_LINE, FONT_TOP } from './pixelfont.ts';
import { loadMap, spriteFrame, garlandPieces, bulbOn, cycleBulbs, isTree, opaqueAt, type Glow, type Light, type MapArt, type MapSprite, type Pic } from './mapArt.ts';
import { staticsOf, tiled, ORD_PEOPLE, type Statics, type Box, type Bulb } from './statics.ts';
import { Lighting, lightsOn } from './lighting.ts';
import { castOf, drawGlints, drawMirror, drawRim, dropReal, litBy, litMap, ownLight, RealLight, REAL_KEY, realOn, toneAt } from './luces.ts';
import { Snow } from './snow.ts';
import { Music } from './music.ts';
import { gameVolume, instrumentVolume, playerVolume, setPlayerVolume, INSTRUMENT_DEFAULT, VOLUME_DEFAULT, type VolumeControl } from './volume.ts';
import { Fireflies } from './fireflies.ts';
import { Mountain } from './cima.ts';
import { bagUI, showSheet } from './mochila.ts';
import { forgetRescue, openTable, rescued, type DraftLayer, type Table } from './dibujo.ts';
import { tr } from './idioma.ts';
import { isRack, outfitOf } from '../../shared/src/atuendos.ts';
import { rackWindow } from './perchero.ts';
import { drawBrush, drawEasel, drawGhost, easelBox, onEasel, paintPose, seedOf, PAINT_DX, type Sheet } from './caballete.ts';
import { easelProblem, EASEL_DEEP, EASEL_HALF, type Easel, type Painting, NO_PICS_MS } from '../../shared/src/mochila.ts';
import './pintar.css';
import { SmokeFx } from './smoke.ts';
import { drawFlyShadow, flightTick, inAir, inTheAir, isLow, onGround, FLY_COLORS, FLY_ICON, LAND_COLORS, LAND_ICON, type Flight } from './vuelo.ts';
import { drawGlows } from './brillos.ts';
import { CrumbFx, drawHeldFood, foodUrl, eatFrame, eatMode, foodImage, foodName, isEdible, isFood, mouthOffset, Zzz, EAT_GONE_MS, type Eating } from './food.ts';
import { MAPS, type MapObject } from '../../shared/src/map.gen.ts';
import { phaseAt, skyAt, PHASES } from '../../shared/src/clock.ts';
import { MAIN_MAP, isMap, worldOf, type Door } from '../../shared/src/world.ts';
import { SnowFx, SNOWBALL, AIM_CURSOR, LIFT, snowballButtonUrl, skatePose, drawSkateShadow, drawBlades, drawHeldSnowball, handPoint, throwMode, throwPose, releasePose, playSfx, volumeAt, THROW_BACK_MS, type Throwing } from './winter.ts';
import { allUp, loadNotes, noteDown, noteOfKey, notePanel, noteUp, noteVolume, playPose, strum, updateVoices, wakeNotes, type Strum } from './instruments.ts';
import { CHAT_MAX, WALK_SPEED, RUN_SPEED, SKATE_MAX, SKATE_ACCEL, TAKE_REACH, isInstrument, type ClientMsg, type MenuOpen, type PlayerState, type Rank, type ServerMsg, type Status } from '../../shared/src/protocol.ts';
import { ANCHOR_Y, BLINK_EYES, poseHead, type Anim, type Appearance, type Expression, type FaceOverride, type PoseName } from '../../shared/src/character.ts';
import type { Character } from './store.ts';

/** A message over the head. w: a whisper (pink). until: when it is gone (it fades just before). */
/** rank: the speaker's (supporter: green, tiktoker: galaxy); whispers keep the plain dark box. */
interface Bubble { text: string; w: boolean; until: number; rank?: Rank }
/** bubbles: the last messages (up to 3, the newest at the bottom). typing: writing one ('l' local, 'w' a whisper to you). */
/** eating: playing the eating animation (from an "eat" message); zzz: the z's over the head (/zzz). */
interface Remote extends PlayerState, Flight { fly?: boolean; rx: number; ry: number; bubbles?: Bubble[]; typing?: Typing; animator: Animator; blink: Blinker; eating?: Eating | null; ate?: boolean; zzz: Zzz; tunes: Zzz; throwing?: Throwing | null; gesture?: Gesturing | null; strum?: Strum; /** On fire until then (performance.now()). */ fire?: number; /** The ball they are throwing (it leaves the hand when the arm comes forward). */ tiro?: Extract<ServerMsg, { t: 'tiro' }> | null }
/** The oven of the kitchen while it cooks (your own: the others see it off). */
const OVEN_ON = Object.values(import.meta.glob('../../assets/mapa/objetos/coc-horno-fuego-*.png', { eager: true, query: '?url', import: 'default' }) as Record<string, string>).map((url) => { const im = new Image(); im.src = url; return im; });
/** Each message stays over the head this long; at most this many are stacked. */
const BUBBLE_MS = 10000, BUBBLE_MAX = 3, BUBBLE_FADE = 600;
/** Adds a message to a player's stack (the oldest goes when there are already 3). */
function pushBubble(who: { bubbles?: Bubble[] }, text: string, w: boolean, rank?: Rank) {
  const now = performance.now();
  const list = (who.bubbles ?? []).filter((b) => b.until > now);
  list.push({ text, w, until: now + BUBBLE_MS, rank: w ? undefined : rank });
  who.bubbles = list.slice(-BUBBLE_MAX);
}
type Typing = '' | 'l' | 'w';
/** A chat panel line. name/id: the other person (clicking the name opens their card). tab: 'local' or a whisper tab (the other person's id). */
interface Line { time: string; pre: string; name: string; id: string; text: string; cls: string; tab: string; rank?: Rank }
/** At the farthest zoom-out, at most this many world pixels on screen (about 1024x640). */
const MAX_VIEW_AREA = 1400 * 800;
/** The old limit: zoom 1 shows a bit more than it did with it (CSS px per world px × ZOOM1_K). */
const OLD_VIEW_AREA = 1024 * 640, ZOOM1_K = 0.75;
/** Phones and tablets draw the world at most at this pixel ratio (and the names at HUD_DPR): far fewer pixels each frame. */
/** The angel's halo (CATALOG.head). */
const ANGEL = 17;
const COARSE = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
const WORLD_DPR = COARSE ? 1.5 : Infinity, HUD_DPR = COARSE ? 2 : Infinity;

/** A Christmas tree light's pixels as one path (world px) and their box; null if a pixel repeats (it would shine twice). */
const GLOW_PATHS = new WeakMap<Glow, { path: Path2D; x0: number; y0: number; x1: number; y1: number } | null>();
function glowPath(gw: Glow) {
  let g = GLOW_PATHS.get(gw);
  if (g === undefined) {
    const path = new Path2D(), seen = new Set<number>();
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity, ok = true;
    for (let k = 0; k < gw.px.length; k += 2) {
      const x = gw.px[k], y = gw.px[k + 1], key = y * 65536 + x;
      if (seen.has(key) || x !== Math.round(x) || y !== Math.round(y)) { ok = false; break; }
      seen.add(key);
      path.rect(x, y, 1, 1);
      x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
    }
    g = ok ? { path, x0, y0, x1, y1 } : null;
    GLOW_PATHS.set(gw, g);
  }
  return g;
}

/**
 * editInGame: opens the editor over the game (the swap list's pencil). It gets the character being
 * played and how to put another one (or a changed one) into the game; returns when it closes.
 */
interface GameHooks {
  onExit: () => void;
  /** The same person came in from another tab or device: this one is out. */
  onElsewhere: () => void;
  characters: () => Character[];
  onSwitch: (c: Character) => void;
  editInGame: (playing: () => Character, use: (c: Character) => void) => Promise<void>;
}
/** Where this player was (to come back there next time, unless the character always starts at the spawn point). */
const POS_KEY = 'ht.pos';
/** Going black (and back) through a door. */
const FADE_MS = 200;


const ICON: Record<string, string> = {
  bell: '<path d="M12 3a6 6 0 0 0-6 6v4l-2 3h16l-2-3V9a6 6 0 0 0-6-6zm0 19a3 3 0 0 0 3-3H9a3 3 0 0 0 3 3z"/>',
  swap: '<path d="M4 7h13l-3-3 1.4-1.4L21.8 9l-6.4 6.4L14 14l3-3H4zM20 17H7l3 3-1.4 1.4L2.2 15l6.4-6.4L10 10l-3 3h13z" transform="scale(.9) translate(1.3 1.3)"/>',
  friends: '<circle cx="9" cy="8" r="3.5"/><circle cx="17" cy="9" r="2.8"/><path d="M2 20c0-4 3-6.5 7-6.5s7 2.5 7 6.5zM16 20c0-2.5-.8-4.3-2.2-5.6 3.9-.9 8.2 1 8.2 5.6z"/>',
  gear: '<path d="M19.4 13a7.5 7.5 0 0 0 0-2l2.1-1.6-2-3.5-2.5 1a7.6 7.6 0 0 0-1.7-1L15 3h-4l-.3 2.9a7.6 7.6 0 0 0-1.7 1l-2.5-1-2 3.5L4.6 11a7.5 7.5 0 0 0 0 2l-2.1 1.6 2 3.5 2.5-1a7.6 7.6 0 0 0 1.7 1L11 21h4l.3-2.9a7.6 7.6 0 0 0 1.7-1l2.5 1 2-3.5zM13 15.5a3.5 3.5 0 1 1 0-7 3.5 3.5 0 0 1 0 7z" transform="translate(-1 0)"/>',
  send: '<path d="M5.6 5 4.2 6.4 9.8 12l-5.6 5.6L5.6 19l7-7zm7 0-1.4 1.4 5.6 5.6-5.6 5.6 1.4 1.4 7-7z"/>',
  chat: '<path d="M12 3C6.5 3 2 6.6 2 11c0 2.4 1.3 4.5 3.4 6L4 21l4.6-2.3c1.1.3 2.2.4 3.4.4 5.5 0 10-3.6 10-8s-4.5-8-10-8z"/>',
  pin: '<path d="M12 2a7 7 0 0 0-7 7c0 5.2 7 13 7 13s7-7.8 7-13a7 7 0 0 0-7-7zm0 9.6a2.6 2.6 0 1 1 0-5.2 2.6 2.6 0 0 1 0 5.2z"/>',
  pencil: '<path d="M3 17.2V21h3.8L17.8 10l-3.8-3.8zM20.7 7.1a1 1 0 0 0 0-1.4l-2.4-2.4a1 1 0 0 0-1.4 0l-1.8 1.8 3.8 3.8z"/>',
  search: '<path d="M10 3a7 7 0 0 1 5.6 11.2l5.1 5.1-1.4 1.4-5.1-5.1A7 7 0 1 1 10 3zm0 2a5 5 0 1 0 0 10 5 5 0 0 0 0-10z"/>',
  speaker: '<path d="M3 9h4l5-4v14l-5-4H3z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  mute: '<path d="M3 9h4l5-4v14l-5-4H3z"/><path d="M16 9l5 6M21 9l-5 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  exit: '<path d="M10 4H5a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h5v-2H6V6h4z"/><path d="M15 7l-1.4 1.4 2.6 2.6H9v2h7.2l-2.6 2.6L15 17l5-5z"/>',
  zoomIn: '<path d="M10 3a7 7 0 0 1 5.6 11.2l5.1 5.1-1.4 1.4-5.1-5.1A7 7 0 1 1 10 3zm0 2a5 5 0 1 0 0 10 5 5 0 0 0 0-10zm-1 2h2v2h2v2h-2v2H9v-2H7V9h2z"/>',
  zoomOut: '<path d="M10 3a7 7 0 0 1 5.6 11.2l5.1 5.1-1.4 1.4-5.1-5.1A7 7 0 1 1 10 3zm0 2a5 5 0 1 0 0 10 5 5 0 0 0 0-10zM7 9h6v2H7z"/>',
  chats: '<path d="M9 2C4.6 2 1 4.9 1 8.5c0 1.9 1 3.6 2.7 4.8L2.8 16.5l3.7-1.8c.8.2 1.6.3 2.5.3 4.4 0 8-2.9 8-6.5S13.4 2 9 2z"/><path d="M18.6 8.6c.3.6.4 1.2.4 1.9 0 4.4-4.3 7.6-9.4 7.9 1.3 1.5 3.6 2.6 6.4 2.6.7 0 1.4-.1 2-.2l3 1.5-.7-2.7c1.6-1 2.7-2.6 2.7-4.4 0-2.9-1.8-5.4-4.4-6.6z"/>',
};
const svg = (name: string) => {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 24 24');
  s.innerHTML = ICON[name];
  return s;
};

const STATUS_LABEL: Record<Status, string> = { online: 'En línea', away: 'Ausente', busy: 'Ocupado' };

/** A small pixel-art icon from rows of letters (a space or a dot = empty). */
function pixelIcon(rows: string[], colors: Record<string, string>): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.width = rows[0].length; cv.height = rows.length;
  const x = cv.getContext('2d')!;
  rows.forEach((r, y) => [...r].forEach((ch, i) => { if (colors[ch]) { x.fillStyle = colors[ch]; x.fillRect(i, y, 1, 1); } }));
  return cv;
}
/** Over the head while in a menu (the editor over the game, the expressions): a little window. */
const MENU_ICON = pixelIcon([
  '.oooooooooo.',
  'oLLLLLLLLLLo',
  'oLLLLLLLLLLo',
  'oDDDDDDDDDDo',
  'oDLLDLLLLLDo',
  'oDDDDDDDDDDo',
  'oDLLDLLLLLDo',
  'oDDDDDDDDDDo',
  '.oooooooooo.',
], { o: '#2a2226', L: '#e9dfd6', D: '#5a4c52' });
/** Busy with something of the kitchen: a spoon and a fork, crossed. */
const COOK_ICON = pixelIcon([
  '.ooo....o.o.o',
  'oLLLo..oLoLoL',
  'oLLLLo.oLLLLL',
  'oLLLLo..oLLLo',
  '.oLLLo.oLDoo.',
  '..oooLoLDo...',
  '....oLLDo....',
  '....oLDLo....',
  '...oLDoLLo...',
  '..oLDo.oLLo..',
  '.oLDo...oLLo.',
  'oLDo.....oLLo',
  'oLo.......oLo',
  '.o.........o.',
], { o: '#2a2226', L: '#f4f6fb', D: '#b9c2d4' });
/** At the blackboard: a piece of chalk and its line. */
const CHALK_ICON = pixelIcon([
  '........ooo.',
  '.......oWWWo',
  '......oWWWwo',
  '.....oWWWwo.',
  '....oWWWwo..',
  '....oWWwo...',
  '....oowo....',
  '.WW...o...W.',
  'W..W.....W..',
  '....WW.WW...',
  '......W.....',
], { o: '#2a2226', W: '#ffffff', w: '#c9d2dc' });
/** With a notebook open, reading or writing: an open book. */
const BOOK_ICON = pixelIcon([
  '..ooooo.ooooo..',
  '.oWWWWWoWWWWWo.',
  'ooWbbbWoWbbbWoo',
  'oPWWWWWoWWWWWPo',
  'oPWbbbWoWbbbWPo',
  'oPWWWWWoWWWWWPo',
  'oPWbbWWoWbbWWPo',
  'oPWWWWWoWWWWWPo',
  'oPPPPPwowPPPPPo',
  '.ooooooooooooo.',
], { o: '#2a2226', W: '#fffdf4', w: '#d9cfb8', b: '#7fa3d8', P: '#ff8fbd' });
/** Drawing: a brush; with the sheet lowered, an eye too (they can see you). */
const BRUSH_ICON = pixelIcon([
  '.........ooo',
  '........oRro',
  '.......oRrro',
  '......ommro.',
  '.....oLmmo..',
  '....oLlLo...',
  '...oLlLo....',
  '..oLlLo.....',
  '.oLlLo......',
  '.olLo.......',
  '..oo........',
], { o: '#2a2226', R: '#ff8a7a', r: '#e5383b', m: '#dfe3ec', L: '#eebb7c', l: '#c07f45' });
const EYE_ICON = pixelIcon([
  '...ooooo...',
  '.ooWWWWWoo.',
  'oWWoBBBoWWo',
  'oWWBBKhBWWo',
  'oWWBBKKBWWo',
  'oWWoBBBoWWo',
  '.ooWWWWWoo.',
  '...ooooo...',
], { o: '#2a2226', W: '#ffffff', B: '#4aa8ee', K: '#1b2440', h: '#ffffff' });
/** Away (a moon) and busy (a red circle), over the name. */
const STATUS_ICON: Partial<Record<Status, HTMLCanvasElement>> = {
  away: pixelIcon([
    '...ooo...',
    '..oYYo...',
    '.oYYo....',
    'oYYo.....',
    'oYYo.....',
    'oYYo...o.',
    '.oYYoooYo',
    '..oYYYYo.',
    '...oooo..',
  ], { o: '#5b3b06', Y: '#ffc53d' }),
  busy: pixelIcon([
    '..ooo..',
    '.oRRRo.',
    'oRRRRRo',
    'oRWWWRo',
    'oRRRRRo',
    '.oRRRo.',
    '..ooo..',
  ], { o: '#5c0b0b', R: '#e03131', W: '#ffffff' }),
};

export function startGame(root: HTMLElement, meIn: Character, token: string | undefined, hooks: GameHooks): () => void {
  let me = meIn;
  /** The map you are on: its size, collisions and doors. */
  let world = worldOf(MAIN_MAP);
  /** Its images load once; until then only the characters are drawn. */
  let map: MapArt | null = null;
  /** Falling snow, fallen flakes and footprints (only on this screen). */
  let snow: Snow | null = null;
  let snowOut: Snow | null = null;
  /** Changes to a map: its collisions now, its art as soon as it is loaded. Interiors have no snow. */
  const music = new Music();
  /** The realistic lights (luces.ts), and a map's art with or without them. */
  let real = realOn();
  const artOf = async (name: string) => {
    const a = await loadMap(name);
    return real ? litMap(name, a).catch((e) => { console.error(e); return a; }) : a;
  };
  function setReal(on: boolean) {
    localStorage.setItem(REAL_KEY, on ? 'on' : 'off');
    if (on === real) return;
    real = on;
    if (!on) dropReal();
    const name = world.name;
    void artOf(name).then((m) => { if (world.name === name && real === on) map = m; });
  }
  async function useMap(name: string) {
    world = worldOf(name);
    map = null; snow = null;
    lighting.night = world.map.night;
    if (COARSE) dropReal(); // a phone keeps only the place it is in
    music.setPlace(name);
    mountain.setMap(world);
    try {
      const m = await artOf(name);
      if (world.name !== name) return;
      map = m;
      if (!world.map.fondo) snow = snowOut ??= new Snow(m.surface, world.w, world.h);
      // where you could come down, found out now and not when you take off
      if (me.appearance.wings.id) setTimeout(() => worldOf(name).canLand(world.spawn.x, world.spawn.y), 400);
      // the maps behind its doors, ready before they are needed
      for (const d of world.doors) void (COARSE ? loadMap : artOf)(d.mapa).catch(() => {});
    } catch (e) { console.error(e); toast('No se pudo cargar el mapa'); }
  }

  const canvas = h('canvas', {}) as HTMLCanvasElement;
  const ctx = canvas.getContext('2d', { alpha: false })!;
  /** Names, bubbles and marks: over the world at the screen's own resolution (the world may be drawn smaller and stretched). */
  const hud = h('canvas.hud', {}) as HTMLCanvasElement;
  const hctx = hud.getContext('2d')!;
  let hudDirty = false;
  /** Black over the world while going through a door. */
  const fade = h('div.fade', {});
  /** Only shows connection problems. */
  const status = h('div.status', {}, 'Conectando…');
  const input = h('input', { maxlength: CHAT_MAX, placeholder: 'Escribe un mensaje… (Enter)' }) as HTMLInputElement;
  /** Whispering: who to (the chat bar turns pink until you click the name in it, or go to Local). */
  let whisperTo: { id: string; name: string } | null = null;
  const whisperChip = h('span.wchip', {});
  // the arrows at the end send the message (on a phone, easier than the keyboard's own key); pressing
  // them does not take the focus from the text box, so the keyboard stays up
  const sendBtn = h('button.csend', { title: 'Enviar (Enter)', onpointerdown: (e: Event) => e.preventDefault(), onclick: () => sendChat() }, svg('send'));
  /** Typing "/": the commands, with how to write them and what they do (click one to write it). */
  const cmdHelp = h('div.cmdhelp.hidden', {});
  const chatbar = h('div.chatbar.hidden', {}, cmdHelp, svg('chat'), whisperChip, input, sendBtn);
  /**
   * The chat panel (the two bubbles button): tabs (Local, and one per whisper conversation) over
   * the lines "time [name] message", with a scroll bar.
   */
  const chatlog = h('div.chatlog', {});
  const tabbar = h('div.ctabs', {});
  const chatpanel = h('div.chatpanel.hidden', {}, tabbar, h('div.cbox', {}, chatlog));
  const lines: Line[] = [];
  /** Whisper tabs by the other person's id. fresh: a message came while the tab was not open. */
  const wtabs = new Map<string, { name: string; fresh: boolean }>();
  let activeTab = 'local';
  const unread = h('span.unread.hidden', {});
  const popup = h('div.popup.hidden', {});
  let zoom = Number(localStorage.getItem('ht.zoom')) || (window.innerWidth < 700 ? 1 : 2);
  /** Names over everyone (off by default: a name shows when the pointer is over that player, or it is selected). */
  let showNames = localStorage.getItem('ht.allnames') === 'on';
  /** The player under the pointer ('me' for your own character). */
  let hoverId: string | null = null;
  let myStatus: Status = 'online';
  let myRank: Rank | undefined;

  /** hf: head turned to the other side (H). */
  /** ex: the face expression shown (null = the character's own face). */
  const self = { x: world.spawn.x, y: world.spawn.y, anim: 'idle' as Anim, hf: false, g: 0, ex: null as Expression | null, bubbles: [] as Bubble[], typing: '' as Typing,
    /** food: what the hand holds. sleep: /zzz. eating: the eating animation playing (ate: the food is already gone). */
    /** On fire until then (performance.now()). */
    fire: 0,
    food: null as string | null, sleep: false, cry: false, gesture: null as Gesturing | null, eating: null as Eating | null, ate: false,
    /** Flying, with wings. */
    ...onGround(), fly: false,
    /** Skating: the velocity (px/s), which builds up and glides. throwing: a snowball throw playing. */
    svx: 0, svy: 0, throwing: null as Throwing | null, tiro: null as Extract<ServerMsg, { t: 'tiro' }> | null,
    /** The last strum of the guitar. */
    strum: undefined as Strum | undefined,
    /** Drawing (1: the sheet is up; 2: lowered) and whether it has something drawn. */
    pinta: 0 as Painting, hoja: false };
  let snowFx = new SnowFx();
  /** This map's food taken by someone (index in its objects): hidden until it comes back. */
  const foodGone = new Set<number>();
  const FOOD_INDEX = new Map<MapObject, number>(Object.values(MAPS).flatMap((m) => m.objects.map((o, i) => [o, i] as const)));
  let crumbs = new CrumbFx();
  const myZzz = new Zzz(), myTunes = new Zzz(true);
  /** Notes float over someone who played in the last moment. */
  const tuning = (w: { food?: string | null; strum?: Strum }, now: number) => isInstrument(w.food) && !!w.strum && now - w.strum.at < 1200;
  /**
   * Double click: the eyes look that way (a world direction) and stay so while walking, turning or
   * sitting, until another double click or /e.
   */
  let lookDir: [number, number] | null = null;
  /** Just came through a door: looking into the room (or out of it) until you move. */
  let doorLook: [number, number] | null = null;
  /** Day and night: the server's clock minus ours; /hora can fix the time on this screen only. */
  let clockOffset = 0;
  let timeOverride: number | null = null;
  const lighting = new Lighting();
  const realLight = new RealLight();
  if (COARSE) lighting.every = realLight.every = 80;
  /** What each character looked like in the last frame: its shadow goes on the ground, before the things standing on it. */
  const casts = new Map<string, { pics: HTMLCanvasElement[]; face: 1 | -1; air: number; lift: number }>();
  const fireflies = new Fireflies();
  let smoke = new SmokeFx();
  const blink = new Blinker();
  let myId = '';
  /** Where this player was last time (read before anything saves the new position). */
  let lastPos: [number, number] | undefined, lastMap = MAIN_MAP, lastFly = false;
  try { const v = JSON.parse(localStorage.getItem(POS_KEY) ?? 'null'); if (Array.isArray(v) && v.length >= 2) { lastPos = [Number(v[0]), Number(v[1])]; lastFly = v[3] === 1; if (isMap(v[2])) lastMap = v[2]; else if (v[2] === 'cafeteria' && isMap('restaurante')) { lastMap = 'restaurante'; lastPos = [...MAPS.restaurante.spawn]; } } } catch { /* none saved */ }
  const savePos = () => localStorage.setItem(POS_KEY, JSON.stringify([Math.round(self.x), Math.round(self.y), world.name, ...(self.fly ? [1] : [])]));
  const others = new Map<string, Remote>();
  /** The chairlift, and the sled race at the top of the mountain. */
  const mountain = new Mountain({
    root, send: (m) => send(m),
    me: () => ({ id: myId, name: me.name, appearance: me.appearance, x: self.x, y: self.y, air: self.fly || self.alt > 0 }),
    player: (id) => others.get(id),
    goThrough: () => { const d = world.doorAt(self.x, self.y); if (d) goThrough(d); },
    ambient: () => lighting.ambient(skyAt(timeOverride ?? phaseAt(Date.now() + clockOffset))),
  });
  void useMap(me.appearance.respawn ? MAIN_MAP : lastMap);
  const social = socialUI({
    send: (m) => send(m),
    player: (id) => others.get(id),
    me: () => ({ id: myId, fid: null, name: me.name, appearance: me.appearance, st: myStatus, rank: myRank }),
    hasAccount: !!token,
    whisper: (id, name) => { setWhisper({ id, name }); openChat(); },
    log: (t) => log(t),
    held: () => (self.eating && self.ate ? null : isFood(self.food) || isInstrument(self.food) || (isSchool(self.food) && self.food !== BALL) ? self.food : null),
    dist: (id) => { const p = others.get(id); return p ? Math.hypot(p.rx - self.x, p.ry - self.y) : null; },
    now: () => Date.now() + clockOffset,
    noteVol: (p) => playerVolume(p.fid ?? p.id),
    setNoteVol: (p, v) => setPlayerVolume(p.fid ?? p.id, v),
    picture: (id) => pictureUrl(id),
    seePicture: (id, t) => void showSheet(gameEl(), pictureUrl(id), t, 'regalo para ti'),
  });
  const keys = new Set<string>();
  /** Keys held since before a door: they don't count until let go (else you would walk back through it). */
  const stale = new Set<string>();

  const animator = new Animator();
  /** X: (flying -> the ground) stand -> sit -> lie.  C: lie -> sit -> stand (-> flying, with wings). Each step plays its transition. */
  /** In the air you don't sit or lie down. */
  const upThere = () => { if (self.fly) toast('Primero baja al suelo', 1500); return self.fly; };
  const poseDown = () => { if (self.fly) return toggleFly(); self.anim = self.anim === 'sit' ? 'lie' : self.anim === 'lie' ? 'lie' : 'sit'; renderActions(); };
  const poseUp = () => {
    if (self.fly) return;
    if (self.anim !== 'sit' && self.anim !== 'lie' && !flyProblem()) return toggleFly();
    self.anim = self.anim === 'lie' ? 'sit' : 'idle'; renderActions();
  };
  const setPose = (a: Anim) => { if (a !== 'idle' && upThere()) return; self.anim = a; renderActions(); };

  // ---------------- UI
  const statusDot = h('span.sdot', {});
  const topBtn = (icon: string | HTMLElement, title: string, fn: () => void) =>
    h('button.ibtn', { title, onclick: (e: Event) => { e.stopPropagation(); fn(); } }, typeof icon === 'string' ? svg(icon) : icon);

  function openPopup(title: string, body: HTMLElement[]) {
    notifOpen = title === 'Notificaciones';
    toggleGear(false);
    popup.replaceChildren(h('div.ptitle', {}, title, h('button.pclose', { onclick: () => popup.classList.add('hidden') }, '✕')), ...body);
    popup.classList.remove('hidden');
  }
  const actionBar = h('div.actions', {});
  /** The snowball button, and whether you stand on snow (it follows you every frame). */
  let snowBtn: HTMLElement | null = null;
  let snowHere = false;
  /** Takes off or comes down. It stays the same element, so that a press is never lost while you move. */
  const flyIcons = [pixelIcon(FLY_ICON, FLY_COLORS), pixelIcon(LAND_ICON, LAND_COLORS)];
  const flyBtn = h('button.abtn.flybtn', { onclick: () => toggleFly() });
  /** Why it can't be used now ('' = it can). */
  const flyProblem = () => (self.fly ? (world.canLand(Math.round(self.x), Math.round(self.y)) ? '' : 'Aquí no puedes bajar: busca un lugar libre')
    : !me.appearance.wings.id ? 'Para volar, ponte unas alas: editor, Accesorios, Alas'
    : self.food === BALL ? 'Con el balón no se puede volar: suéltalo primero' : '');
  let flyShown = '';
  function paintFly() {
    const why = flyProblem(), key = (self.fly ? 'baja' : 'vuela') + why;
    if (key === flyShown) return;
    flyShown = key;
    flyBtn.replaceChildren(flyIcons[+self.fly]);
    flyBtn.classList.toggle('off', !!why);
    flyBtn.title = why || (self.fly ? 'Bajar al suelo (X)' : 'Volar (C)');
  }
  /** C (standing), X (flying) or the button. */
  function toggleFly() {
    if (travel || !map || !myId || mountain.busy || table || opening || editing) return;
    const why = flyProblem();
    if (why) { toast(why, 2000); return; }
    if (!self.fly && self.fire > performance.now()) { toast('¡Estás en llamas! Espera a que se apague', 1800); return; }
    self.x = Math.round(self.x); self.y = Math.round(self.y); self.svx = self.svy = 0;
    if (self.anim === 'sit' || self.anim === 'lie') setPose('idle');
    setSleep(false); going = null;
    self.fly = !self.fly;
    tellFly();
  }
  /** The server hears where first: that is where you go up or come down. */
  function tellFly() {
    send({ t: 'move', x: Math.round(self.x), y: Math.round(self.y), anim: self.anim, hf: self.hf, g: self.g, ex: self.ex });
    send({ t: 'fly', on: self.fly });
    savePos(); renderActions();
  }
  function renderActions() {
    // from a little above the pose's head down to its feet
    const crop = (pose: PoseName, x: number): [PoseName, number, number, number, number] => {
      const y = poseHead(pose)[1] - 4;
      return [pose, x, y, 52, ANCHOR_Y + 3 - y];
    };
    const CROPS = { idle: crop('stand', 13), sit: crop('sit', 13), lie: crop('lie', 19) } as Record<string, [PoseName, number, number, number, number]>;
    const icon = (anim: Anim, label: string) => {
      const [pose, x, y, w, hh] = CROPS[anim];
      const cv = h('canvas.pixel', { width: w, height: hh }) as HTMLCanvasElement;
      cv.getContext('2d')!.drawImage(getFrame(me.appearance, pose, self.hf), x, y, w, hh, 0, 0, w, hh);
      const on = self.anim === anim || (anim === 'idle' && (self.anim === 'walk' || self.anim === 'run'));
      return h('button.abtn' + (on ? '.on' : self.fly && anim !== 'idle' ? '.off' : ''), { title: label, onclick: () => setPose(anim) }, cv);
    };
    // turn the head: the head already turned to the other side (what pressing it will do)
    const [HX, HY] = poseHead('stand');
    const hc = h('canvas.pixel', { width: 34, height: 30 }) as HTMLCanvasElement;
    hc.getContext('2d')!.drawImage(getFrame(me.appearance, 'stand', !self.hf), HX - 4, HY - 3, 34, 30, 0, 0, 34, 30);
    const head = h('button.abtn.headbtn', { title: 'Girar la cabeza (H)', onclick: () => turnHead() }, hc);
    // eat: only with food in the hand
    const apple = h('img.pixel', { src: foodUrl('manzana'), alt: '' });
    const hasFood = isEdible(self.food);
    const eat = h('button.abtn.eatbtn' + (hasFood ? '' : '.off'), { title: hasFood ? 'Comer (E)' : 'Comer (E): recoge comida del mapa primero', disabled: !hasFood, onclick: () => startEat() }, apple);
    // snowball: only standing on snow (not on the path or the ice)
    snowBtn = h('button.abtn.snowbtn' + (snowHere ? '' : '.off'), { title: snowHere ? 'Bola de nieve (T)' : 'Bola de nieve (T): párate sobre la nieve', disabled: !snowHere, onclick: () => grabSnowball() },
      h('img.pixel', { src: snowballButtonUrl, alt: '' }));
    actionBar.replaceChildren(icon('idle', 'Levantarse (C)'), icon('sit', 'Sentarse (X)'), icon('lie', 'Acostarse (X dos veces)'), head, eat, snowBtn, flyBtn);
    paintFly();
  }
  renderActions();

  /** Notifications: friend requests, with Aceptar and Rechazar (it stays up to date while open). */
  let notifOpen = false;
  const showNotifications = () => { notifOpen = true; social.toggleFriends(false); openPopup('Notificaciones', social.renderRequests()); };
  social.onRequests = () => { if (notifOpen && !popup.classList.contains('hidden')) showNotifications(); };
  const bellBtn = topBtn('bell', 'Notificaciones', showNotifications);
  bellBtn.append(social.badge);
  const topbar = h('div.topbar', {},
    bellBtn,
    topBtn(statusDot, 'Estado', () => openPopup('Estado', (Object.keys(STATUS_LABEL) as Status[]).map((s) =>
      h('button.prow' + (s === myStatus ? '.on' : ''), { onclick: () => { setStatus(s); autoAway = false; popup.classList.add('hidden'); } },
        h(`span.sdot.${s}`, {}), STATUS_LABEL[s])))),
    topBtn('swap', 'Cambiar personaje', () => toggleSwap()),
    topBtn('friends', 'Amigos', () => { popup.classList.add('hidden'); toggleSwap(false); toggleGear(false); social.toggleFriends(); }),
    topBtn('gear', 'Menú', () => toggleGear()),
  );
  topbar.querySelector('[title="Amigos"]')!.classList.add('friendsbtn');
  function setStatus(s: Status) {
    if (s === myStatus) return;
    myStatus = s; statusDot.className = 'sdot ' + s;
    send({ t: 'status', st: s });
    social.renderCard();
  }
  statusDot.className = 'sdot online';

  /** P zooms in, O zooms out (also in the settings). */
  const zoomLabel = h('span', {}, `${zoom}x`);
  /**
   * The farthest zoom-out allowed for this window (it changes with the window size): never more
   * than MAX_VIEW_AREA world pixels on screen, and never more than the map, so no edge shows.
   */
  let zoomMin = 1;
  const setZoom = (z: number) => {
    zoom = Math.max(zoomMin, Math.min(Math.max(5, zoomMin), z));
    localStorage.setItem('ht.zoom', String(zoom)); zoomLabel.textContent = `${zoom}x`;
  };
  /**
   * The swap list (⇄): your characters with a search box, the one played in bold; the pencil opens
   * the editor over the game.
   */
  const swapSearch = h('input.csearch', { type: 'search', spellcheck: false }) as HTMLInputElement;
  const swapRows = h('div.clist', {});
  const swapPanel = h('div.cdrop.swapdrop.hidden', {},
    h('div.swaptop', {},
      h('div.csearchrow', {}, h('span.cicon', {}, '⌕'), swapSearch),
      h('button.swapedit', { title: 'Editar personaje', onclick: () => { toggleSwap(false); void editHere(); } }, svg('pencil'))),
    swapRows);
  const fillSwap = () => {
    const all = hooks.characters(), q = swapSearch.value.trim().toLowerCase();
    const shown = q ? all.filter((c) => c.name.toLowerCase().includes(q)) : all;
    swapSearch.placeholder = `Buscar (${shown.length} / ${all.length})`;
    swapRows.replaceChildren(...shown.map((c) =>
      h('button.crow' + (c.id === me.id ? '.on' : ''), { onclick: () => { toggleSwap(false); if (c.id !== me.id || dressed()) use(c); } },
        h('span.cface', {}, faceIcon(c.appearance)), h('span.cn', {}, c.name || 'Sin nombre'))));
    if (!shown.length) swapRows.append(h('div.cempty', {}, 'Ningún personaje con ese nombre'));
  };
  swapSearch.oninput = fillSwap;
  function toggleSwap(open = swapPanel.classList.contains('hidden')) {
    swapPanel.classList.toggle('hidden', !open);
    if (!open) return;
    popup.classList.add('hidden'); social.toggleFriends(false); toggleGear(false);
    swapSearch.value = ''; fillSwap();
    if (window.matchMedia('(hover: hover)').matches) swapSearch.focus();
  }
  /** Puts a character into the game (another one, or the same one changed). */
  function use(c: Character) {
    smoke.puff(self.x, self.y - self.air, performance.now());
    // without wings nobody stays up there: down to the nearest place with ground
    const falls = self.fly && !c.appearance.wings.id;
    if (falls) { const at = world.landNear(self.x, self.y); self.x = at.x; self.y = at.y; self.fly = false; }
    me = c; hooks.onSwitch(c); renderActions(); exBar.refresh(); social.renderCard();
    send({ t: 'look', name: c.name, appearance: c.appearance });
    if (falls) { send({ t: 'fly', on: false }); savePos(); }
  }
  /** The editor over the game: while it is open, others see the menu icon over your head. */
  let editing = false;
  async function editHere() {
    if (editing) return;
    editing = true; keys.clear();
    try { await hooks.editInGame(() => me, use); } finally { editing = false; }
  }

  /** /zzz: asleep (eyes closed, z's) until moving or writing something else. Everyone sees it. */
  function setSleep(on: boolean) {
    if (on === self.sleep) return;
    self.sleep = on;
    send({ t: 'sleep', on });
  }
  /** An action of the expression bar: crying stays on until it is turned off; the others are played once. Everyone sees them. */
  function doAction(a: Action) {
    if (a === 'robar') { steal(); return; }
    if (a === 'llorar') { self.cry = !self.cry; send({ t: 'cry', on: self.cry }); return; }
    if (self.gesture || mountain.busy) return;
    const now = performance.now();
    if (a === 'saludar') {
      if (isInstrument(self.food)) { toast('Primero desequípate el instrumento', 2000); return; }
      if (isSchool(self.food)) { toast('Primero libera tus manos', 2000); return; }
      if (self.throwing || self.eating || animator.busy(now) || !['idle', 'sit', 'lie'].includes(self.anim)) return;
    }
    setSleep(false);
    self.gesture = startGesture(a, self.anim, now);
    send({ t: 'gesture', g: a });
  }
  /** With an instrument in the hands nothing else can be picked up (only a gift you accept replaces it). */
  function handsBusy() {
    if (isSchool(self.food)) { toast(self.food === BALL ? 'Primero lanza o suelta el balón' : `Primero guarda o suelta ${foodName(self.food).replace(/^una? /, (m) => (m === 'una ' ? 'la ' : 'el '))}`, 2200); return true; }
    if (!isInstrument(self.food)) return false;
    toast('Primero desequípate el instrumento', 2000);
    return true;
  }
  /** An ingredient or a plate in the hand is not lost for something else: it is used, given or put down first. */
  function handFull() {
    if (!cookItem(self.food)) return false;
    toast(`Ya llevas ${foodName(self.food!)} en la mano: úsalo o quítalo de tu mano`, 3000);
    return true;
  }
  /** T or the snowball button: a snowball in the hand (it replaces the food it held). */
  function grabSnowball() {
    if (handsBusy() || handFull()) return;
    if (self.fly) { toast('Primero baja al suelo', 1500); return; }
    if (!world.onSnow(self.x, self.y)) { toast('Párate sobre la nieve para hacer una bola', 2000); return; }
    if (self.food === SNOWBALL || self.throwing) return;
    self.food = SNOWBALL; self.eating = null;
    send({ t: 'snowball' });
    playSfx('grab', 0.7);
    aimCursor();
    renderActions(); social.renderCard();
  }
  /** Throws the snowball in the hand to a world point. */
  function throwAt(wx: number, wy: number) {
    if (self.food !== SNOWBALL || self.throwing) return;
    self.throwing = { start: performance.now(), mode: throwMode(self.anim), tx: wx, ty: wy, launched: false };
    animator.face = wx < self.x ? -1 : 1;
    self.food = null;
    setSleep(false);
    send({ t: 'throw', x: Math.round(wx), y: Math.round(wy) });
    aimCursor();
    renderActions(); social.renderCard();
  }
  /** The aim cursor while holding a snowball (mouse only). */
  const aimCursor = () => { canvas.style.cursor = (self.food === SNOWBALL || self.food === BALL) && lastPointer === 'mouse' ? AIM_CURSOR : ''; };
  /** A screen point in world px. */
  const toWorld = (clientX: number, clientY: number): [number, number] => {
    const r = canvas.getBoundingClientRect();
    return [cam.x + ((clientX - r.left) * dpr) / scale, cam.y + ((clientY - r.top) * dpr) / scale];
  };
  /** E or the apple button: eats the food in the hand (standing, sitting or lying; walking cancels it). */
  function startEat() {
    const now = performance.now();
    const mode = eatMode(self.anim);
    if (!isEdible(self.food)) { if (isFood(self.food)) toast('Eso no se puede comer así', 1800); return; }
    if (self.eating || !mode || animator.busy(now)) return;
    setSleep(false);
    self.eating = { start: now, mode, food: self.food }; self.ate = false;
    send({ t: 'eat' });
  }
  /** Clicking food or an instrument on the map: near enough, the server gives it to you (food: and hides it for everyone). */
  function foodAt(clientX: number, clientY: number, only?: 'instrument'): number | null {
    if (!map) return null;
    const r = canvas.getBoundingClientRect();
    const wx = cam.x + ((clientX - r.left) * dpr) / scale, wy = cam.y + ((clientY - r.top) * dpr) / scale;
    for (const sp of map.sprites) {
      const o = sp.o;
      if (o.instrument ? o.instrument === self.food : (!o.food && !o.cosa) || only) continue;
      const i = FOOD_INDEX.get(o);
      if (i === undefined || foodGone.has(i)) continue;
      const im = spriteFrame(sp, performance.now());
      // its picture, with 3 px around (small things are hard to hit on a phone)
      if (wx >= o.x0 - 3 && wx <= o.x0 + im.width * sp.sx + 3 && wy >= o.y0 - 3 && wy <= o.y0 + im.height * sp.sy + 3) return i;
    }
    return null;
  }
  function takeFood(i: number) {
    const o = world.objects[i];
    if (handsBusy()) return; // also another instrument: one at a time
    if (!o.instrument && handFull()) return;
    if (Math.hypot(self.x - o.x, self.y - o.y) > TAKE_REACH) { toast(`Acércate más para ${o.instrument === 'violin' || o.instrument === 'piano' ? 'tomarlo' : o.instrument ? 'tomarla' : 'recogerla'}`, 1500); return; }
    send({ t: 'take', i });
  }

  // ---------------- the instruments: in the hands and standing still, sitting or lying, the panel of notes
  /** /drop: lets go of whatever the hand holds. */
  function dropHeld() {
    if (!self.food) return;
    if (self.food === BALL) court.waitToPick(1500);
    releaseAll();
    self.food = null; self.eating = null;
    send({ t: 'drop' });
    notes.show(false, 0);
    aimCursor(); renderActions(); social.renderCard();
  }
  /** The notes held down now (a key or a finger): each sounds until let go. */
  const pressed = new Set<string>();
  function play(n: string) {
    if (!notes.isOpen() || pressed.has(n)) return;
    pressed.add(n);
    setSleep(false);
    self.strum = strum(self.food, self.strum, performance.now());
    notes.press(n);
    void noteDown('me', self.food, n);
    send({ t: 'note', n });
  }
  function letGo(n: string) {
    if (!pressed.delete(n)) return;
    notes.press(n, false);
    noteUp('me', n);
    send({ t: 'note', n, off: true });
  }
  function releaseAll() { for (const n of [...pressed]) letGo(n); allUp('me'); }
  const notes = notePanel(play, letGo, dropHeld, releaseAll, () => bag.store());

  // in development (Vite) the game server is on port 2567; otherwise it is the same address that served
  // the page (npm run build + the server, or a tunnel to it)
  const url: string = import.meta.env.VITE_SERVER_URL
    ?? (import.meta.env.DEV ? `ws://${location.hostname}:2567` : `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}`);
  /** The same server, for the drawings. */
  const httpUrl = url.replace(/^ws/, 'http').replace(/\/+$/, '');
  // ---------------- the backpack and drawing
  /** A guest's backpack is kept with this secret of the browser. */
  const BAG_KEY = 'ht.bolsa';
  const bagSecret = (() => { let k = localStorage.getItem(BAG_KEY); if (!k) { k = Array.from(crypto.getRandomValues(new Uint8Array(18)), (b) => b.toString(16).padStart(2, '0')).join(''); localStorage.setItem(BAG_KEY, k); } return k; })();
  /** The key for sending and getting drawings (HTTP), given on coming in. */
  let httpKey = '';
  /** The blackboards' versions, when they came before the key. */
  let boardsLater: { i: number; v: string }[] | null = null;
  /** The last ball asked for by walking over it. */
  let lastPick = 0;
  const pictureUrl = (id: string) => `${httpUrl}/dibujo/${id}`;
  const bag = bagUI({
    send: (m) => send(m), picture: pictureUrl, me: () => me.name,
    paint: (d) => void startPaint(d), place: (d) => askPlacing(d), give: (d) => startGiving(d),
    canUse: () => !self.eating && !self.throwing,
  });
  /** The drawing table, while it is open. */
  let table: Table | null = null, opening = false;
  const tellPaint = () => send({ t: 'pinta', on: self.pinta, cara: animator.face, hoja: self.hoja });
  /** Opens the table: an empty sheet, a draft of the backpack, or the one left halfway. */
  async function startPaint(draft?: { id: string; t: string }, side?: 1 | -1) {
    if (table || opening || nota.isOpen() || pizarras.isOpen() || editing || travel || !map || !myId) return;
    if (mountain.busy) { toast('Ahora no puedes pintar', 2000); return; }
    if (upThere()) return;
    if (world.isOnIce(self.x, self.y)) { toast('Sobre el hielo no se puede pintar: párate en la nieve o en el camino', 3000); return; }
    if (self.eating || self.throwing) return;
    // room for what the hand holds and for the drawing (a draft has its slot already)
    const holds = isFood(self.food) || isInstrument(self.food) || (isSchool(self.food) && self.food !== BALL), needs = (holds ? 1 : 0) + (draft ? 0 : 1);
    if (needs && !bag.hasRoom(needs)) return;
    if (holds) bag.store();
    else if (self.food) dropHeld(); // a snowball
    opening = true;
    try {
      let from: { capas: DraftLayer[]; de?: string; t?: string } | undefined;
      if (draft) {
        const r = await fetch(`${httpUrl}/mochila/borrador/${draft.id}`, { headers: { 'x-llave': httpKey } }).then((x) => x.json(), () => null);
        if (!Array.isArray(r?.capas)) { toast(r?.error ?? 'No se pudo abrir el borrador. Prueba otra vez.', 3000); return; }
        from = { capas: r.capas, de: draft.id, t: draft.t };
        void forgetRescue();
      } else {
        const last = await rescued();
        if (last?.capas?.length) {
          const yes = await new Promise<boolean>((done) => ask('Dejaste un dibujo a medias. ¿Quieres recuperarlo?', () => done(true), () => done(false)));
          if (yes) from = last; else void forgetRescue();
        }
      }
      keys.clear(); closeChat(); popup.classList.add('hidden'); toggleSwap(false); toggleGear(false); social.toggleFriends(false); social.select(null); exBar.close(); bag.toggle(false); stopPlacing(); stopGiving();
      setSleep(false); self.svx = self.svy = 0; self.anim = 'idle';
      // the easel goes on the side with room
      if (side) animator.face = side; // the room's own easel is there
      else if (world.feetBlocked(self.x + PAINT_DX * animator.face, self.y) && !world.feetBlocked(self.x - PAINT_DX * animator.face, self.y)) animator.face = animator.face === 1 ? -1 : 1;
      table = await openTable(root.querySelector('.game') as HTMLElement, {
        onState: (s) => { self.pinta = s.oculta ? 2 : 1; self.hoja = s.hoja; tellPaint(); },
        openBag: () => bag.toggle(true),
        save: async (what) => {
          const r = await fetch(`${httpUrl}/mochila/dibujo`, { method: 'POST', headers: { 'x-llave': httpKey, 'content-type': 'application/json' }, body: JSON.stringify({ ...what, de: from?.de }) });
          const a = await r.json();
          return a.ok ? { id: a.id as string } : { error: a.error ?? 'No se pudo guardar el dibujo.', lleno: !!a.lleno };
        },
        onClose: (place) => { table = null; self.pinta = 0; self.hoja = false; tellPaint(); renderActions(); if (place) askPlacing(place); },
      }, from);
    } finally { opening = false; }
  }

  /** Easels on this map, and the one you are about to put (it follows the pointer, near you). */
  let easels: Easel[] = [];
  let placing: { id: string; t: string; x: number; y: number; giro: boolean; ok: boolean; why: string } | null = null;
  let hoverEasel: string | null = null;
  const putBtn = h('button.btn.green', { onclick: () => { if (placing?.ok) send({ t: 'poner', id: placing.id, x: Math.round(placing.x), y: Math.round(placing.y), giro: placing.giro, ...(bag.hasPlaced() && { cambiar: true as const }) }); } }, 'Colocar') as HTMLButtonElement;
  const placeHint = h('span', {});
  const placeBar = h('div.placebar.hidden', {}, placeHint, h('div', {},
    h('button.btn.ghost', { title: 'Rotar horizontalmente', onclick: () => { if (placing) placing.giro = !placing.giro; } }, '⇄ Rotar'), putBtn,
    h('button.btn.ghost', { onclick: () => { stopPlacing(); toast('El dibujo sigue en tu mochila', 2000); } }, 'Cancelar')));
  /** One drawing in the world at a time: with another one there, asks first (the old one leaves when the new one is up). */
  function askPlacing(d: { id: string; t: string }) {
    if (busyGiving()) return;
    if (!bag.hasPlaced()) { startPlacing(d); return; }
    ask('Ya existe un dibujo tuyo en el mundo. ¿Quieres retirarlo y colocar uno nuevo?', () => startPlacing(d), () => toast('El dibujo sigue en tu mochila', 2000));
  }
  function startPlacing(d: { id: string; t: string }) {
    if (table || travel || mountain.busy) return;
    stopGiving();
    placing = { ...d, x: self.x + 40 * animator.face, y: self.y + 4, giro: false, ok: false, why: '' };
    placeBar.classList.remove('hidden');
  }
  function stopPlacing() { placing = null; placeBar.classList.add('hidden'); }

  /** Giving a drawing: the next player you press is who gets it. */
  let giving: { id: string; t: string } | null = null;
  const giveHint = h('span', {});
  const giveTitle = h('b', {});
  const giveCancel = h('button.btn.ghost', { onclick: () => { if (offering) send({ t: 'regaloCancelar' }); else stopGiving(); } });
  const giveBar = h('div.placebar.givebar.hidden', {}, giveTitle, giveHint, h('div', {}, giveCancel));
  /** Offered, waiting for the answer (the bar stays, to take it back). */
  let offering = false;
  const busyGiving = () => { if (offering) toast('Espera la respuesta o cancela el envío de tu dibujo', 2500); return offering; };
  function giveSay(title: string, hint: string, cancel: string) { giveTitle.textContent = title; giveHint.textContent = hint; giveCancel.textContent = cancel; giveBar.classList.remove('hidden'); }
  function startGiving(d: { id: string; t: string }) {
    if (table || travel || mountain.busy || busyGiving()) return;
    stopPlacing(); social.select(null);
    giving = d;
    giveSay('Selecciona al jugador', `Toca a quien quieras regalarle «${d.t}»`, 'Cancelar');
  }
  function stopGiving() { giving = null; if (!offering) giveBar.classList.add('hidden'); }
  function giveTo(who: string | null) {
    const d = giving, p = who ? others.get(who) : null;
    if (!d || !who || !p) return;
    ask(`¿Quieres regalar tu dibujo «${d.t}» al jugador ${p.name}?`, () => { send({ t: 'regalar', id: d.id, to: who }); giving = null; offering = true; giveSay('Esperando respuesta…', `${p.name} tiene que aceptar tu dibujo «${d.t}»`, 'Cancelar envío'); });
  }
  /** Something standing would cover it there (a tree, a house, a rock in front). */
  function covered(x: number, y: number) {
    if (!map) return true;
    const now = performance.now();
    for (const sp of map.sprites) {
      const o = sp.o;
      if (o.flat) continue;
      const im = spriteFrame(sp, now);
      if (o.food || o.instrument) { // things to pick up stay at hand
        if (o.x0 < x + EASEL_HALF - 4 && o.x0 + im.width * sp.sx > x - EASEL_HALF + 4 && Math.abs(o.y - y) < 10) return true;
        continue;
      }
      if (o.y < y - EASEL_DEEP) continue;
      if (o.x0 > x + EASEL_HALF || o.x0 + im.width * sp.sx < x - EASEL_HALF || o.y0 > y || o.y < y - 50) continue;
      let hit = 0;
      for (let j = 0; j < 7; j++) for (let i = -2; i <= 2; i++)
        if (opaqueAt(im, Math.floor((x + i * 7 - o.x0) / sp.sx), Math.floor((y - 2 - j * 8 - o.y0) / sp.sy))) hit++;
      if (hit >= 4) return true;
    }
    return false;
  }
  function placeTick() {
    if (!placing) return;
    if (mountain.busy) return stopPlacing();
    const why = easelProblem(world, self.x, self.y, placing.x, placing.y, easels.filter((e) => !e.mio)) ?? (covered(placing.x, placing.y) ? 'ocupado' : null);
    placing.ok = !why;
    const say = why === 'lejos' ? 'Muy lejos: acércalo a ti' : why ? 'Ahí no se puede: busca un lugar libre en el suelo o la nieve' : 'Toca o arrastra para moverlo';
    const hint = tr(say);
    if (placeHint.textContent !== hint) placeHint.textContent = hint;
    placeBar.classList.toggle('mal', !!why);
    if (putBtn.disabled !== !!why) putBtn.disabled = !!why;
  }
  // ---------------- the kitchen: its things on the map, your oven, and the plates put on the tables
  const kitchen = kitchenUI({ host: () => gameEl(), send: (m) => send(m), held: () => (isFood(self.food) || isInstrument(self.food) ? self.food : null) });
  /** Everything put down on this map. */
  let served: Served[] = [];
  /** What the pointer is over: something of the kitchen ("uso") or a plate; on a phone, what was touched last. */
  let hoverUse: MapObject | null = null, hoverServed: string | null = null, markUntil = 0;
  const useSprites = () => (map?.sprites ?? []).filter((sp) => sp.o.uso);
  /** The kitchen's thing under a screen point: what stands on a counter goes before the counter. */
  function useAt(clientX: number, clientY: number): MapObject | null {
    const [wx, wy] = toWorld(clientX, clientY);
    const hit = useSprites().filter(({ o, frames }) => wx >= o.x0 - 3 && wx <= o.x0 + frames[0].width + 3 && wy >= o.y0 - 3 && wy <= o.y0 + frames[0].height + 3);
    return hit.sort((a, b) => (b.o.sortY ?? b.o.y) - (a.o.sortY ?? a.o.y))[0]?.o ?? null;
  }
  /** Where a plate's picture goes, in world px. */
  function servedBox(s: Served): { im: HTMLImageElement; x: number; y: number } | null {
    const im = foodImage(s.n);
    return im && { im, x: Math.round(s.x - im.width / 2), y: Math.round(s.y - s.up) - im.height + (isDish(s.n) ? 5 : 3) };
  }
  function servedAt(clientX: number, clientY: number): Served | null {
    const [wx, wy] = toWorld(clientX, clientY);
    return served.filter((s) => { const b = servedBox(s); return b && wx >= b.x - 3 && wx <= b.x + b.im.width + 3 && wy >= b.y - 3 && wy <= b.y + b.im.height + 3; }).sort((a, b) => b.y - a.y)[0] ?? null;
  }
  function pickServed(s: Served) {
    if (handsBusy()) return;
    if (isFood(self.food)) { toast(`Ya llevas ${foodName(self.food)} en la mano: úsalo o quítalo de tu mano`, 3000); return; }
    if (Math.hypot(self.x - s.x, self.y - s.y) > PICK_REACH) { toast('Acércate más para recogerlo', 1500); return; }
    send({ t: 'levantar', id: s.id });
    playCook('plato-levantar', 0.7);
  }
  /** Something of the kitchen pressed. On a phone the first touch only marks it, with its name. */
  function useThing(o: MapObject) {
    const u = o.uso!;
    if (lastPointer !== 'mouse' && u !== 'cesta-balones' && (hoverUse !== o || performance.now() > markUntil)) { hoverUse = o; markUntil = performance.now() + 5000; return; }
    if (USE_NAMES[u]) { useSchool(o); return; }
    if (!nearUse(world, self.x, self.y, u)) { toast(`Acércate más: ${useName(u)}`, 1500); return; }
    if (self.fire > performance.now()) { toast('¡Estás en llamas! Espera a que se apague', 1800); return; }
    if (u === 'basurero') { throwAway(); return; }
    keys.clear(); bag.toggle(false); setSleep(false);
    if (upThere()) return;
    kitchen.use(u);
  }
  // ---------------- the school (escuela.ts): the blackboard, the notebooks, what is carried, and the court
  const court = new Court();
  /** In the basketball court: from the foot of the wall with the scoreboard down. */
  const inCourt = () => world.objects.some((o) => o.marcador && self.y > o.y);
  const pizarras = boardsUI({
    http: httpUrl, key: () => httpKey, mapa: () => world.name, host: () => gameEl(), hides: (k) => noPics(k),
    near: (i) => { const o = world.objects[i]; return !!o && reachOf(o, self.x, self.y) <= BOARD_REACH; },
    hide: (a) => ask(`¿No ver lo que escribe y dibuja ${a.n} por 5 horas?`, () => { hidePics([a.k]); toast('No verás lo que escribe por 5 horas', 3000); }),
  });
  const nota = notebookUI({ http: httpUrl, key: () => httpKey, host: () => gameEl(), sign: (titulo) => send({ t: 'firmar', titulo }) });
  /** Both hands (or the only one) free: nothing, or a snowball that melts. */
  const handsFree = () => !self.food || self.food === SNOWBALL;
  const closeAll = () => { keys.clear(); closeChat(); popup.classList.add('hidden'); toggleSwap(false); toggleGear(false); social.toggleFriends(false); social.select(null); exBar.close(); bag.toggle(false); setSleep(false); };
  function useSchool(o: MapObject) {
    const i = FOOD_INDEX.get(o)!, w = (o.x - o.x0) * 2, d = reachOf(o, self.x, self.y, w);
    if (o.uso === 'pizarra') { closeAll(); pizarras.open(i); return; } // from far it can be looked at
    if (d > SCHOOL_REACH) { toast(`Acércate más: ${USE_NAMES[o.uso!]}`, 1500); return; }
    if (isRack(o.uso)) { atRack(o.uso!); return; }
    if ((o.uso === 'caballete' || o.uso === 'cesta-balones') && upThere()) return;
    if (o.uso === 'caballete') { paintAt(o); return; }
    if (o.uso === 'librero' ? !isBook(self.food) && (handsBusy() || handFull()) : handsBusy() || handFull()) return;
    if (isFood(self.food)) { toast(`Ya llevas ${foodName(self.food)} en la mano`, 2000); return; }
    send({ t: 'tomar', i });
    playSchool(o.uso === 'librero' ? 'libro-tomar' : 'balon-tomar', 0.7);
  }
  /** This character as it is saved. */
  const storedMe = () => hooks.characters().find((c) => c.id === me.id) ?? me;
  /** Wearing something that is not saved (a coat rack's uniform). */
  const dressed = () => JSON.stringify(storedMe().appearance) !== JSON.stringify(me.appearance);
  /** A coat rack: its uniform goes on without saving, so the editor (or the rack) can take it off. */
  function atRack(uso: string) {
    if (self.pinta || self.fire > performance.now()) { toast('Ahora no puedes cambiarte', 1800); return; }
    closeAll();
    const o = outfitOf(uso)!;
    rackWindow(o, storedMe().appearance, dressed(), (a) => { use({ ...me, appearance: a }); toast(`${o.name}. Para quitártelo: editor y «atrás ↶»`, 3500); }, () => { use(structuredClone(storedMe())); toast('Otra vez con tu ropa', 2200); });
  }
  /** A thing lying there (tile property "cosa"): a notebook, the wand. */
  function takeThing(i: number) {
    const o = world.objects[i];
    if (handsBusy() || handFull()) return;
    if (isFood(self.food)) { toast(`Ya llevas ${foodName(self.food)} en la mano`, 2000); return; }
    if (reachOf(o, self.x, self.y, (o.x - o.x0) * 2) > SCHOOL_REACH) { toast('Acércate más para tomarlo', 1500); return; }
    send({ t: 'tomar', i });
    playSchool(isNotebook(o.cosa) ? 'cuaderno-tomar' : 'varita-tomar', 0.7);
  }
  /** Walks by itself to a place near, and then does something there. */
  let going: { x: number; y: number; until: number; then: () => void } | null = null;
  /** One of the art room's easels: you stand beside it, and it is the one you draw on. */
  function paintAt(o: MapObject) {
    if (table || opening) return;
    const sides = ([1, -1] as const).map((s) => ({ s, x: Math.round(o.x) - PAINT_DX * s, y: Math.round(o.y) - 1 })).filter((p) => !world.feetBlocked(p.x, p.y)).sort((a, b) => Math.hypot(a.x - self.x, a.y - self.y) - Math.hypot(b.x - self.x, b.y - self.y));
    const at = sides[0];
    if (!at) { void startPaint(); return; }
    if (self.anim === 'sit' || self.anim === 'lie') setPose('idle');
    going = { x: at.x, y: at.y, until: performance.now() + 1600, then: () => void startPaint(undefined, at.s) };
  }

  /** Where the ball would go now (null: nothing is being aimed). */
  let aimTouch: { id: number; x: number; y: number } | null = null, aimMouse: [number, number] | null = null, thrownAt = 0;
  function aimNow(): Aim | null {
    if (self.food !== BALL || performance.now() - thrownAt < 700) return null;
    const at = aimTouch ? [aimTouch.x, aimTouch.y] as [number, number] : aimMouse;
    if (!at) return null;
    const [wx, wy] = toWorld(...at);
    // the finger back on yourself: nothing is thrown
    if (aimTouch && Math.abs(wx - self.x) < 16 && wy > self.y - 62 && wy < self.y + 10) return null;
    const id = playerAt(...at), p = id ? others.get(id) : null;
    return court.aim(world, self.x, self.y, wx, wy, !!aimTouch, p ? { id: id!, x: p.rx, y: p.ry } : aimTouch ? playerNear(wx, wy) : undefined);
  }
  /** A finger is not as exact as the mouse: whoever is around it. */
  const playerNear = (x: number, y: number) => { for (const [id, p] of others) if (Math.abs(p.rx - x) < 22 && y > p.ry - 72 && y < p.ry + 14) return { id, x: p.rx, y: p.ry }; return undefined; };
  function shoot(a: Aim | null) {
    if (!a || self.food !== BALL) return;
    if (a.far) { toast('Muy lejos del aro: acércate más', 1200); return; }
    thrownAt = performance.now(); court.waitToPick(1100); setSleep(false);
    animator.face = (a.hoop ? a.hoop.ring[2] : a.x) < self.x ? -1 : 1;
    send({ t: 'lanza', x: Math.round(a.x), y: Math.round(a.y), ...(a.to && { a: a.to }), ...(a.hoop && { aro: a.hoop.i }) });
  }
  function pickBall(id: string) { send({ t: 'agarra', id }); playSchool('balon-tomar', 0.7); }
  /** Whoever is right here with the ball, when it can be taken from them. */
  function robbable(): Remote | null {
    if (!handsFree() || seated(self.anim) || self.fly) return null;
    for (const p of others.values()) if (p.food === BALL && Math.hypot(p.rx - self.x, p.ry - self.y) <= STEAL_REACH) return p;
    return null;
  }
  function steal() {
    if (robbable()) { send({ t: 'robar' }); return; }
    // a miss says nothing: on a phone the message covered the button, and you want to try again at once
    if (!handsFree()) toast('Necesitas las manos libres para robar el balón', 1600);
  }
  const manos = heldBar({
    write: () => { if (isNotebook(self.food)) { closeAll(); nota.open(self.food); } },
    sign: () => { closeAll(); nota.askSign(); },
    drop: () => { if (isNotebook(self.food)) ask(`¿Soltar ${foodName(self.food)}? Se perderá con todo lo escrito. Si lo guardas en tu mochila, no se pierde.`, dropHeld); else dropHeld(); },
  });

  /** The bin: what the hand holds is gone (the finished dishes can't be thrown away). */
  function throwAway() {
    const f = self.food;
    if (isNotebook(f) || f === BALL) { toast('Eso no se bota aquí', 2000); return; }
    if (!f) { toast('No llevas nada en la mano para botar', 2000); return; }
    if (self.eating) return;
    if (isDish(f)) { toast('Los platos preparados no se botan: cómelo, regálalo o déjalo en una mesa', 3500); return; }
    releaseAll();
    send({ t: 'cocina', op: 'botar' });
    playCook('horno-quitar', 0.8);
    toast(`Botaste ${foodName(f)}`, 1600);
  }
  /** Puts what the hand holds where you pressed: a table, a counter or the floor. */
  function serveAt(clientX: number, clientY: number) {
    const [wx, wy] = toWorld(clientX, clientY), at = servingSpot(world, self.x, self.y, wx, wy, served);
    if (at === 'lejos') toast('Muy lejos: acércate para dejarlo ahí', 1600);
    else if (at === 'ocupado') toast('Ahí no se puede dejar', 1400);
    else { send({ t: 'servir', x: Math.round(wx), y: Math.round(wy) }); playCook('plato-poner', 0.7); animator.turn(wx - self.x); }
  }
  /** Its white line: the pixels around the picture. */
  const rings = new WeakMap<Pic, HTMLCanvasElement>();
  function ringOf(im: Pic) {
    let c = rings.get(im);
    if (c) return c;
    c = document.createElement('canvas');
    c.width = im.width + 2; c.height = im.height + 2;
    const g = c.getContext('2d')!;
    for (const [x, y] of [[0, 1], [2, 1], [1, 0], [1, 2]]) g.drawImage(im, x, y);
    g.globalCompositeOperation = 'source-in'; g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
    g.globalCompositeOperation = 'destination-out'; g.drawImage(im, 1, 1);
    rings.set(im, c);
    return c;
  }
  /** The arms of whoever carries food (the hand up, to the side), or runs on fire: the pose, and the legs it goes on (none: the pose's own). */
  function carryPose(food: string | null | undefined, burning: boolean, an: Animator, now: number): { pose: PoseName; legs?: PoseName; both?: boolean } | null {
    const p = an.pose(now), up = p === 'stand' || p.startsWith('walk') || p.startsWith('skate');
    if (burning) return up ? { pose: panicArms(now), legs: p, both: true } : null;
    if (!isFood(food)) return null;
    // getting up or down, the hand stays up too
    return p === 'stand' || p === 'sitA' ? { pose: 'throw2' } : up ? { pose: 'throw2', legs: p } : p === 'sit' || p === 'sitB' ? { pose: 'sitThrow2' } : p === 'lie' || p === 'kneel' ? { pose: 'lieThrow2' } : null;
  }
  /** The sound of the fire, while someone near burns. */
  let fireSound: { stop: () => void; volume: (v: number) => void } | null = null;
  /** The easel under a screen point (the one in front), or null. */
  function easelAt(clientX: number, clientY: number, who: string | null = null): Easel | null {
    const [wx, wy] = toWorld(clientX, clientY), pad = lastPointer === 'mouse' ? 0 : 6;
    // who: the player also there; whoever stands in front of the easel is chosen first (not yourself)
    const front = who && who !== 'me' ? others.get(who)?.ry ?? -Infinity : -Infinity;
    return easels.filter((e) => e.y >= front && onEasel(wx, wy, e.x, e.y, pad)).sort((a, b) => b.y - a.y)[0] ?? null;
  }
  const gameEl = () => root.querySelector('.game') as HTMLElement;
  /** The drawing of an easel being looked at: its counts follow the votes. */
  let seen: { id: string; sheet: ReturnType<typeof showSheet> } | null = null;
  const voteFx = new VoteFx();
  /** Whose drawings you asked not to see (Easel.llaves), and until when (ms). Kept in this browser. */
  const NO_PICS = 'mochii.sinDibujos';
  const noPicsOf = (): Record<string, number> => { try { const v = JSON.parse(localStorage.getItem(NO_PICS) ?? '{}'); return v && typeof v === 'object' ? v : {}; } catch { return {}; } };
  const noPics = (k: string) => (noPicsOf()[k] ?? 0) > Date.now();
  /** From now on, nothing drawn or written by them (also on the blackboard). */
  function hidePics(llaves: string[]) {
    const now = Date.now(), list = Object.fromEntries(Object.entries(noPicsOf()).filter(([, t]) => t > now));
    for (const k of llaves) list[k] = now + NO_PICS_MS;
    localStorage.setItem(NO_PICS, JSON.stringify(list));
    easels = easels.filter((x) => x.mio || !x.llaves.some(noPics));
    hoverEasel = null;
    pizarras.refresh();
  }
  function askNoPics(e: Easel) {
    const whose = e.llaves.length > 1 ? `de ${e.due} y de quien lo colocó aquí` : 'de esta persona';
    ask(`¿Bloquear los dibujos ${whose} por 5 horas?`, () => {
      hidePics(e.llaves);
      seen?.sheet.close(); seen = null;
      toast('No verás sus dibujos por 5 horas', 3000);
    });
  }
  function seeEasel(e: Easel) {
    const onVote = e.mio ? null : (v: Easel['yo'] | null) => {
      if (!easels.some((x) => x.id === e.id)) { toast('Ese dibujo ya no está en el mapa', 2000); return; }
      send({ t: 'votar', id: e.id, v: v ?? null });
    };
    seen = { id: e.id, sheet: showSheet(gameEl(), pictureUrl(e.dib), e.t, e.due, { n: e.n, mine: e.yo, onVote }, e.mio ? undefined : () => askNoPics(e)) };
  }
  /** Clicking an easel: its drawing big; on yours, Ver or Recoger. */
  function openEasel(e: Easel) {
    if (!e.mio) { seeEasel(e); return; }
    popup.classList.add('hidden');
    easelMenu.replaceChildren(h('b', {}, e.t),
      h('button', { onclick: () => { easelMenu.classList.add('hidden'); send({ t: 'recoger', id: e.id }); } }, 'Recoger'),
      h('button', { onclick: () => { easelMenu.classList.add('hidden'); seeEasel(e); } }, 'Ver'));
    easelMenu.classList.remove('hidden');
    menuEasel = e;
  }
  const easelMenu = h('div.bmenu.emenu.hidden', {});
  let menuEasel: Easel | null = null;
  /** Takes the "pick it up" notice out of the bell. */
  let dropNotice: (() => void) | null = null;
  /** The playing pose of someone holding an instrument, or null: walking, or getting up or down, it is out of sight. */
  const guitarPose = (w: { food?: string | null; strum?: Strum }, anim: Anim, an: Animator, moving: boolean, now: number) =>
    !isInstrument(w.food) || an.busy(now) || (anim === 'idle' && moving) ? null : playPose(w.food, anim, w.strum, now);

  /** H turns the head to the other side (standing, sitting or lying). */
  const turnHead = () => { self.hf = !self.hf; renderActions(); };

  // ---------------- the gear menu (zoom, music volume, settings, leave) and the settings window
  /** A volume slider with its speaker (the speaker mutes / unmutes). Kept in step with every other one. */
  const volBeforeMute = new Map<VolumeControl, number>();
  function volumeRow(of: VolumeControl = music) {
    const range = h('input.vol', { type: 'range', min: 0, max: 100, step: 1, value: Math.round(of.volume * 100) }) as HTMLInputElement;
    const spk = h('button.spk', { title: 'Silenciar' }) as HTMLButtonElement;
    const paint = (v: number) => {
      range.value = String(Math.round(v * 100));
      range.style.setProperty('--p', `${Math.round(v * 100)}%`);
      spk.replaceChildren(svg(v > 0 ? 'speaker' : 'mute'));
    };
    paint(of.volume);
    range.oninput = () => of.setVolume(Number(range.value) / 100);
    spk.onclick = () => {
      if (of.volume > 0) { volBeforeMute.set(of, of.volume); of.setVolume(0); } else of.setVolume(volBeforeMute.get(of) || 0.4);
    };
    const off = of.onChange(paint);
    const row = h('div.gvol', {}, spk, range);
    // stop listening once the row is gone
    new MutationObserver((_, ob) => { if (!row.isConnected) { off(); ob.disconnect(); } }).observe(document.body, { childList: true, subtree: true });
    return row;
  }
  const gearMenu = h('div.gearmenu.hidden', {});
  function toggleGear(open = gearMenu.classList.contains('hidden')) {
    gearMenu.classList.toggle('hidden', !open);
    if (!open) { gearMenu.replaceChildren(); return; }
    hideLightsTip();
    popup.classList.add('hidden'); toggleSwap(false); social.toggleFriends(false);
    gearMenu.replaceChildren(
      h('div.gzoom', {}, svg('search'), h('span', {}, 'Zoom '), zoomLabel, h('span.grow', {}),
        h('button.gmini', { title: 'Alejar (O)', onclick: () => setZoom(zoom - 1) }, '−'),
        h('button.gmini', { title: 'Acercar (P)', onclick: () => setZoom(zoom + 1) }, '+')),
      volumeRow(),
      h('button.gitem', { onclick: () => { toggleGear(false); openSettings(); } }, 'Configuración'),
      h('div.gsep', {}),
      h('button.gitem.gexit', { onclick: () => hooks.onExit() }, svg('exit'), 'Salir del juego'),
    );
  }

  /** Settings saved on this device. */
  const AFK_KEY = 'ht.afk', AWAY_KEY = 'ht.ausente', SEE_KEY = 'ht.atraves', FPS_KEY = 'ht.fps';
  const AFK_OPTIONS = [5, 10, 15, 30, 60];
  const AWAY_OPTIONS = [0, 1, 3, 5, 10, 15];
  /** Minutes doing nothing before the game takes you out. */
  let afkMin = AFK_OPTIONS.includes(Number(localStorage.getItem(AFK_KEY))) ? Number(localStorage.getItem(AFK_KEY)) : 15;
  /** Minutes doing nothing before the status turns to Ausente by itself (0 = never). */
  let awayMin = AWAY_OPTIONS.includes(Number(localStorage.getItem(AWAY_KEY))) ? Number(localStorage.getItem(AWAY_KEY)) : 0;
  /** Every tree see-through (F4), not only the one you are behind. */
  let seeThrough = localStorage.getItem(SEE_KEY) === 'on';
  let showFps = localStorage.getItem(FPS_KEY) === 'on';
  const setSeeThrough = (on: boolean) => { seeThrough = on; localStorage.setItem(SEE_KEY, on ? 'on' : 'off'); };
  const fpsEl = h('div.fps.hidden', {});
  const setShowFps = (on: boolean) => { showFps = on; localStorage.setItem(FPS_KEY, on ? 'on' : 'off'); fpsEl.classList.toggle('hidden', !on); };
  setShowFps(showFps);

  let settingsBg: HTMLElement | null = null;
  /**
   * The settings window: tabs (Juego, Pantalla, Sonido, Controles). Changes apply with OK; Cancelar
   * puts everything back (the volume is heard while moving it, and goes back too).
   */
  function openSettings(first = 'Juego') {
    if (settingsBg) return;
    const start = { afk: afkMin, away: awayMin, names: showNames, see: seeThrough, snow: localStorage.getItem('ht.nieve') !== 'off', fps: showFps, real };
    const startVol = [music, gameVolume, instrumentVolume].map((v) => [v, v.volume] as const);
    const d = { ...start };
    const DEFAULTS = { afk: 15, away: 0, names: false, see: false, snow: true, fps: false, real: true };

    const select = (opts: number[], val: number, label: (n: number) => string, set: (n: number) => void) => {
      const s = h('select.sselect', {}, ...opts.map((n) => h('option', { value: n, selected: n === val }, label(n)))) as HTMLSelectElement;
      s.onchange = () => set(Number(s.value));
      return s;
    };
    const selRow = (title: string, control: HTMLElement, after: string, desc: string) =>
      h('div.srow', {}, h('div.sline', {}, h('b', {}, title), control, after ? h('b', {}, after) : ''), h('div.sdesc', {}, desc));
    const check = (title: string, val: boolean, desc: string, set: (v: boolean) => void) => {
      const c = h('input', { type: 'checkbox', checked: val }) as HTMLInputElement;
      c.onchange = () => set(c.checked);
      return h('label.srow.schk', {}, c, h('div', {}, h('b', {}, title), h('div.sdesc', {}, desc)));
    };
    const keyRow = (k: string, what: string) => h('div.skey', {}, h('span.kbd', {}, k), h('span', {}, what));

    const tabs: Record<string, () => HTMLElement[]> = {
      Juego: () => [
        selRow('Tiempo de inactividad', select(AFK_OPTIONS, d.afk, String, (n) => (d.afk = n)), 'minutos',
          'Cuánto tiempo puedes quedarte sin hacer nada antes de que el juego te saque.'),
        selRow('Mostrar ausente después de', select(AWAY_OPTIONS, d.away, (n) => (n ? `${n} min` : 'Nunca'), (n) => (d.away = n)), '',
          'Pone tu estado en Ausente cuando no haces nada (no cambia el estado Ocupado).'),
      ],
      Pantalla: () => [
        check('Mostrar siempre los nombres', d.names, 'Los nombres de todos encima de su cabeza, sin pasarles el cursor.', (v) => (d.names = v)),
        check('Ver a través de los obstáculos', d.see, 'Todos los árboles se ven transparentes, para ver lo que hay detrás [F4].', (v) => (d.see = v)),
        check('Luces realistas', d.real, 'Sol, sombras, reflejos y faroles que iluminan de verdad. Apágalas si el juego va lento.', (v) => (d.real = v)),
        check('Nieve cayendo', d.snow, 'Desactívala si el juego va lento (las huellas se quedan).', (v) => (d.snow = v)),
        check('Mostrar FPS', d.fps, 'Muestra cuántas imágenes por segundo dibuja el juego.', (v) => (d.fps = v)),
      ],
      Sonido: () => {
        const vol = (title: string, of: VolumeControl, desc: string) =>
          h('div.srow', {}, h('div.sline', {}, h('b', {}, title)), volumeRow(of), h('div.sdesc', {}, desc));
        return [
          vol('Volumen de la música', music, 'La música de fondo de cada lugar.'),
          vol('Volumen del juego', gameVolume, 'Los sonidos del juego: bolas de nieve, cocina, escuela…'),
          vol('Volumen de los instrumentos', instrumentVolume, 'Los instrumentos que tocan los jugadores (y el tuyo).'),
        ];
      },
      Controles: () => [
        keyRow('W A S D / flechas', 'Moverse (o arrastra el dedo en el celular)'),
        keyRow('Shift', 'Caminar en vez de correr'),
        keyRow('X', 'Sentarse; dos veces: acostarse'),
        keyRow('C', 'Levantarse'),
        keyRow('C / X', 'De pie y con alas puestas: volar / bajar al suelo'),
        keyRow('H', 'Girar la cabeza'),
        keyRow('Doble clic', 'Mirar hacia ese lado'),
        keyRow('1 … 0', 'Expresiones'),
        keyRow('Enter', 'Escribir en el chat'),
        keyRow('P / O', 'Acercar / alejar'),
        keyRow('F4', 'Ver a través de los obstáculos'),
        keyRow('I', 'Abrir la mochila'),
        keyRow('Esc', 'Cerrar menús; con un instrumento, soltarlo'),
        keyRow('/drop', 'Soltar lo que tienes en la mano (se escribe en el chat)'),
      ],
    };
    let tab = 'Juego';
    const tabBar = h('div.stabs', {});
    const body = h('div.sbody', {});
    const show = (t: string) => {
      tab = t;
      tabBar.replaceChildren(...Object.keys(tabs).map((k) => h('button.stab' + (k === tab ? '.on' : ''), { onclick: () => show(k) }, k)));
      body.replaceChildren(...tabs[t]());
    };
    const close = () => { settingsBg?.remove(); settingsBg = null; window.removeEventListener('keydown', onEsc, true); };
    const cancel = () => { for (const [v, was] of startVol) if (v.volume !== was) v.setVolume(was); close(); };
    const ok = () => {
      afkMin = d.afk; localStorage.setItem(AFK_KEY, String(d.afk));
      awayMin = d.away; localStorage.setItem(AWAY_KEY, String(d.away));
      if (!awayMin && autoAway) { autoAway = false; setStatus('online'); }
      showNames = d.names; localStorage.setItem('ht.allnames', d.names ? 'on' : 'off');
      setSeeThrough(d.see);
      if (snowOut) snowOut.setFalling(d.snow); else localStorage.setItem('ht.nieve', d.snow ? 'on' : 'off');
      setShowFps(d.fps);
      setReal(d.real);
      close();
    };
    const reset = () => { Object.assign(d, DEFAULTS); music.setVolume(0.4); gameVolume.setVolume(VOLUME_DEFAULT); instrumentVolume.setVolume(INSTRUMENT_DEFAULT); show(tab); };
    const onEsc = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); cancel(); } };
    window.addEventListener('keydown', onEsc, true);
    settingsBg = h('div.modal-bg.setbg', { onclick: (e: Event) => { if (e.target === settingsBg) cancel(); } },
      h('div.settings', {},
        h('div.ahead', {}, h('h2', {}, 'Configuración'), h('button.aclose', { title: 'Cerrar', onclick: cancel }, '✕')),
        tabBar, body,
        h('div.sfoot', {},
          h('button.btn.ghost', { onclick: reset }, 'Restablecer'),
          h('span.grow', {}),
          h('button.btn.ghost', { onclick: cancel }, 'Cancelar'),
          h('button.btn.ghost', { onclick: ok }, 'OK'))));
    show(first);
    root.querySelector('.game')?.append(settingsBg);
  }

  /** On entering, until it is closed once: where the realistic lights are turned off (it points at the gear). */
  const TIP_KEY = 'ht.luces.aviso';
  const lightsTip = h('div.lucestip', { role: 'status' },
    h('b', {}, 'Nuevo: luces realistas'),
    h('span', {}, 'Si el juego te va lento, apágalas aquí arriba: Configuración, pestaña Pantalla.'),
    h('div.ltbtns', {},
      h('button.btn.ghost', { onclick: () => { hideLightsTip(); openSettings('Pantalla'); } }, 'Ver la opción'),
      h('button.btn.green', { onclick: () => hideLightsTip() }, 'Entendido')));
  const gearBtn = topbar.lastElementChild;
  function hideLightsTip() {
    if (!lightsTip.isConnected) return;
    lightsTip.remove(); gearBtn?.classList.remove('senalado');
    localStorage.setItem(TIP_KEY, '1');
  }
  const tipOn = real && localStorage.getItem(TIP_KEY) !== '1';
  gearBtn?.classList.toggle('senalado', tipOn);

  /** The bottom bar of face expressions (and its editor, from the pencil). */
  // using an expression also drops the double-click gaze (the expression's face is what shows)
  const exBar = expressionBar(() => me.appearance, () => self.ex, (e) => { self.ex = e; lookDir = null; },
    doAction, (a) => a === 'llorar' && self.cry);
  /** /e: back to the own face, eyes to the center. */
  const resetFace = () => { self.ex = null; lookDir = null; exBar.refresh(); };

  const logBtn = h('button.ibtn.logbtn', { title: 'Ver el chat', onclick: () => toggleLog() }, svg('chats'), unread);
  // touch: a joystick appears where the thumb goes down (and goes away when it lifts)
  const joyKnob = h('div.joyknob', {});
  const joyEl = h('div.joy.hidden', {}, joyKnob);
  root.append(h('div.game', {},
    canvas, hud, fade, joyEl, status, bag.button, bag.win, placeBar, giveBar, easelMenu, fpsEl, social.card, social.toasts, chatpanel, topbar, tipOn ? lightsTip : '', popup, swapPanel, gearMenu, social.fpanel, actionBar, exBar.el, notes.el, manos.el, court.banner, chatbar,
    logBtn,
    h('button.ibtn.chatbtn', { title: 'Chat (Enter)', onclick: () => openChat() }, svg('chat')),
    // the zoom, also here (many don't look for it in the settings)
    h('div.zoombox', {},
      h('button.ibtn', { title: 'Acercar (P)', onclick: (e: Event) => { e.stopPropagation(); setZoom(zoom + 1); } }, svg('zoomIn')),
      h('button.ibtn', { title: 'Alejar (O)', onclick: (e: Event) => { e.stopPropagation(); setZoom(zoom - 1); } }, svg('zoomOut'))),
  ));

  // the backpack goes beside the expression bar, whatever its width
  const exRow = root.querySelector('.exbar') as HTMLElement;
  const barSize = new ResizeObserver(() => gameEl().style.setProperty('--exw', `${exRow.offsetWidth}px`));
  barSize.observe(exRow);

  function openChat() {
    if (mountain.racing) return; // the race covers the chat: typing there would take the lane keys
    chatbar.classList.remove('hidden'); input.focus(); updateTyping();
  }
  function closeChat() { input.blur(); chatbar.classList.add('hidden'); updateTyping(); cmdHelp.classList.add('hidden'); }
  /** Whisper mode: the bar turns pink and shows "Para [name]:"; clicking the name goes back to Local. */
  function setWhisper(w: { id: string; name: string } | null) {
    whisperTo = w;
    chatbar.classList.toggle('whisper', !!w);
    whisperChip.replaceChildren(...(w ? ['Para ', h('button.wname', { title: 'Volver a hablar en Local', onclick: () => { setWhisper(null); input.focus(); } }, `[${w.name}]`), ':'] : []));
    input.placeholder = w ? '' : 'Escribe un mensaje… (Enter)';
    updateTyping();
  }
  function toggleLog(show?: boolean) {
    const on = show ?? chatpanel.classList.contains('hidden');
    chatpanel.classList.toggle('hidden', !on);
    logBtn.classList.toggle('on', on);
    if (on) { unread.classList.add('hidden'); chatlog.scrollTop = chatlog.scrollHeight; }
  }

  // ---------------- chat tabs
  function renderTabs() {
    tabbar.replaceChildren(
      h('button.ctab' + (activeTab === 'local' ? '.on' : ''), { onclick: () => showTab('local') }, svg('pin'), 'Local'),
      ...[...wtabs].map(([id, t]) => h('button.ctab.wtab' + (activeTab === id ? '.on' : '') + (t.fresh ? '.fresh' : ''), { onclick: () => showTab(id) },
        svg('chat'), t.name,
        h('span.cx', { title: 'Cerrar', onclick: (e: Event) => { e.stopPropagation(); closeTab(id); } }, '✕'))),
    );
  }
  /** Local: back to talking to everyone in view. A whisper tab: its conversation, and the bar whispers to that person. */
  function showTab(id: string) {
    const t = wtabs.get(id);
    activeTab = t ? id : 'local';
    if (t) { t.fresh = false; setWhisper({ id, name: t.name }); openChat(); } else setWhisper(null);
    renderTabs(); renderLog();
  }
  function closeTab(id: string) {
    wtabs.delete(id);
    if (whisperTo?.id === id) setWhisper(null);
    if (activeTab === id) showTab('local'); else renderTabs();
  }
  const shown = (l: Line) => activeTab === 'local' || l.tab === activeTab;
  /** The lines of whoever's card is open get a light shade. */
  let shaded: string | null = null;
  function shadeLines() {
    shaded = social.selected;
    for (const el of chatlog.children) (el as HTMLElement).classList.toggle('hl', !!shaded && (el as HTMLElement).dataset.id === shaded);
  }
  function lineEl(l: Line) {
    const who = l.name
      ? [l.pre && tr(l.pre), h('span.lwho' + (l.id && l.id !== myId ? '.link' : ''), { onclick: () => clickName(l) }, `[${l.name}]`), ' ']
      : [];
    // what people write is never translated
    const el = h('div' + (l.cls === 'sys' && !l.name ? '' : '.nt') + (l.cls ? '.' + l.cls : '') + (l.id && l.id === shaded ? '.hl' : ''), {}, h('span.ltime', {}, l.time + ' '), ...who, l.rank ? h('span.ltxt', {}, l.text) : l.text);
    if (l.id) el.dataset.id = l.id;
    return el;
  }
  function renderLog() {
    chatlog.replaceChildren(...lines.filter(shown).map(lineEl));
    chatlog.scrollTop = chatlog.scrollHeight;
  }
  /** Clicking a [name]: their card (top left); on a whisper line, the bar also whispers to them. */
  function clickName(l: Line) {
    if (!l.id || l.id === myId) return;
    if (others.has(l.id)) social.select(l.id);
    if (l.cls === 'whisper') { setWhisper({ id: l.id, name: l.name }); openChat(); }
  }

  // ---------------- typing dots (over your head; a whisper's only for that person, in pink)
  let typingSent = '';
  function updateTyping() {
    const v = input.value.trim();
    const on = !chatbar.classList.contains('hidden') && v !== '' && !v.startsWith('/');
    const key = on ? (whisperTo ? 'w:' + whisperTo.id : 'l') : '';
    if (key === typingSent) return;
    if (typingSent) send({ t: 'typing', on: false });
    if (on) send({ t: 'typing', on: true, to: whisperTo?.id });
    typingSent = key;
    self.typing = on ? (whisperTo ? 'w' : 'l') : '';
  }
  input.addEventListener('input', updateTyping);

  /** The commands shown when typing "/" (the same ones command() runs). */
  const COMMANDS: { cmd: string; use: string; does: string }[] = [
    { cmd: 'zzz', use: '/zzz', does: 'hace dormir a tu personaje' },
    { cmd: 'e', use: '/e', does: 'vuelve a tu cara normal (quita la expresión)' },
    { cmd: 'drop', use: '/drop', does: 'suelta lo que tienes en la mano' },
    { cmd: 'hora', use: '/hora dia | atardecer | noche | amanecer | auto', does: 'cambia la hora solo en tu pantalla (auto: la del mundo)' },
  ];
  function updateCmdHelp() {
    const v = input.value;
    const word = v.startsWith('/') ? v.slice(1).split(/\s/)[0].toLowerCase() : null;
    // the list while writing the command's name; once a space follows, only that command's line
    const list = word === null ? [] : COMMANDS.filter((c) => (v.includes(' ') ? c.cmd === word : c.cmd.startsWith(word)));
    cmdHelp.classList.toggle('hidden', !list.length);
    cmdHelp.replaceChildren(...(list.length ? [h('div.chtitle', {}, 'Comandos'), ...list.map((c) => h('div.chrow', {
      // pointerdown: the text box keeps the focus (and the phone its keyboard)
      onpointerdown: (e: Event) => { e.preventDefault(); input.value = '/' + c.cmd + (c.use.includes(' ') ? ' ' : ''); updateCmdHelp(); updateTyping(); },
    }, h('span.chuse', {}, c.use), h('span.chdoes', {}, '= ' + c.does)))] : []));
  }
  input.addEventListener('input', updateCmdHelp);

  /** The world rectangle on screen: chat from players outside it is not heard. */
  let view = { x0: 0, y0: 0, x1: 0, y1: 0 };
  const inCamera = (p: Remote) => p.rx >= view.x0 - 8 && p.rx <= view.x1 + 8 && p.ry >= view.y0 && p.ry - 60 <= view.y1;

  // ---------------- network
  const ws = new WebSocket(url);
  const send = (m: ClientMsg) => ws.readyState === WebSocket.OPEN && ws.send(JSON.stringify(m));
  ws.onopen = () => send({ t: 'hello', token, name: me.name, appearance: me.appearance, bolsa: bagSecret, ...(!me.appearance.respawn && lastPos && { at: lastPos, mapa: lastMap }), ...(lastFly && { vuela: true }) });
  /** The notice of an update, counting down. */
  let restartTimer: ReturnType<typeof setInterval> | undefined;
  function showRestart(ms: number) {
    clearInterval(restartTimer);
    if (!ms) { social.pin(null); return; }
    const at = performance.now() + ms, left = h('b', {});
    const el = h('div.nrow.nreinicio', { role: 'status' }, h('div.nmid', {}, h('span', {}, 'El juego se reiniciará en ', left, ', por una actualización.')));
    const show = () => {
      const s = Math.max(0, Math.ceil((at - performance.now()) / 1000));
      left.textContent = s >= 60 ? '1 minuto' : !s ? 'unos segundos' : s === 1 ? '1 segundo' : `${s} segundos`;
      if (!s) clearInterval(restartTimer);
    };
    restartTimer = setInterval(show, 250);
    show();
    social.pin(el);
    log(`El juego se reiniciará en ${left.textContent}, por una actualización.`);
  }
  holdUpdates(() => ws.readyState === WebSocket.OPEN);
  ws.onclose = () => {
    clearInterval(restartTimer); social.pin(null);
    status.textContent = 'Desconectado. Recarga para volver a entrar.';
    // a new version restarts the server: look for it a few times while it comes back
    for (const ms of [3000, 15000, 40000, 90000]) setTimeout(() => void checkForUpdate(), ms);
  };
  ws.onerror = () => (status.textContent = 'No se pudo conectar con el servidor.');
  /** Someone who was already on fire when you met. */
  const burningFor = (p: PlayerState) => { const left = (p.fuego ?? 0) - (Date.now() + clockOffset); return left > 0 ? { fire: performance.now() + left } : {}; };
  /** Everyone else on this map, and its food that is gone now. */
  function setPlayers(players: PlayerState[], gone: number[]) {
    others.clear();
    for (const p of players) if (p.id !== myId) others.set(p.id, { ...inTheAir(p.fly), ...p, ...burningFor(p), rx: p.x, ry: p.y, animator: new Animator(p.anim), blink: new Blinker(), zzz: new Zzz(), tunes: new Zzz(true) });
    foodGone.clear(); for (const i of gone) foodGone.add(i);
  }

  // ---------------- doors: the screen goes black, the server moves you to the other map, and it comes back
  /** Going through a door (you can't move meanwhile). */
  let travel: Door | null = null;
  let travelTimer: ReturnType<typeof setTimeout> | undefined;
  /** A door works only after your feet have been off every door: you never bounce back through it. */
  let doorReady = false;
  function goThrough(d: Door) {
    travel = d; doorReady = false;
    self.svx = self.svy = 0;
    if (self.anim !== 'sit' && self.anim !== 'lie') self.anim = 'idle';
    send({ t: 'move', x: Math.round(self.x), y: Math.round(self.y), anim: self.anim, hf: self.hf, g: self.g, ex: self.ex });
    fade.classList.add('on');
    travelTimer = setTimeout(() => {
      send({ t: 'enter', mapa: d.mapa });
      // no answer: back to playing where you are
      // the server always answers (also when it can't go): only a lost connection takes this long
      travelTimer = setTimeout(endTravel, 15000);
    }, FADE_MS);
  }
  function endTravel() { clearTimeout(travelTimer); travel = null; fade.classList.remove('on'); }
  function arrive(m: Extract<ServerMsg, { t: 'map' }>) {
    clearTimeout(travelTimer);
    for (const k of keys) stale.add(k);
    keys.clear(); dropTouch();
    self.x = m.x; self.y = m.y; self.svx = self.svy = 0;
    self.throwing = null; self.eating = null; self.gesture = null;
    Object.assign(self, onGround(), { fly: false });
    stopPlacing(); stopGiving(); easelMenu.classList.add('hidden');
    kitchen.close(); pizarras.clear(); nota.stop(); court.clear(); going = null; aimTouch = null; served = []; hoverUse = hoverServed = null;
    doorReady = false;
    doorLook = travel && travel.mapa === m.mapa ? [0, travel.look === 'up' ? -100 : 100] : null;
    voteFx.clear();
    snowFx = new SnowFx(); crumbs = new CrumbFx(); smoke = new SmokeFx();
    hoverId = null;
    setPlayers(m.players, m.gone);
    social.renderCard();
    savePos();
    // black until the new map can be drawn
    void (m.mapa === world.name ? Promise.resolve() : useMap(m.mapa)).then(endTravel);
  }

  ws.onmessage = (ev) => {
    const m = JSON.parse(ev.data) as ServerMsg;
    if (mountain.onMessage(m)) return;
    if (m.t === 'otraVentana') { if (!kicked) { kicked = true; nota.keep(); hooks.onExit(); hooks.onElsewhere(); } return; }
    if (m.t === 'servidos') { served = m.list; return; }
    if (m.t === 'balones') { court.onLoose(m.list); return; }
    if (m.t === 'cancha') { court.onScore(m, inCourt()); return; }
    if (m.t === 'pizarras') { if (httpKey) pizarras.onList(m.list); else boardsLater = m.list; return; }
    if (m.t === 'firmado') { if (m.ok) { playSchool('cuaderno-firmar', 0.8); toast('Cuaderno firmado: ahora solo se puede leer', 2800); } else toast(m.msg ?? 'No se pudo firmar', 3000); return; }
    if (m.t === 'robada') {
      const v = m.id === myId ? self : others.get(m.id);
      court.pop(m.id, '¡ROBADA!');
      playSchool('balon-robar', v ? 0.9 * volumeAt(m.id === myId ? 0 : Math.hypot((v as Remote).rx - self.x, (v as Remote).ry - self.y)) : 0);
      if (m.id === myId) court.waitToPick(500);
      return;
    }
    if (m.t === 'tiro') {
      const w = m.id === myId ? self : others.get(m.id), now = performance.now();
      if (!w) return;
      w.food = null; w.eating = null; w.tiro = m;
      w.throwing = { start: now, mode: throwMode(w.anim), tx: m.x, ty: m.y, launched: false };
      if (m.id === myId) { aimCursor(); renderActions(); social.renderCard(); court.waitToPick(700); }
      else { const p = others.get(m.id)!; p.animator.face = (m.aro !== undefined ? world.objects[m.aro]?.aro?.[2] ?? m.x : m.x) < p.rx ? -1 : 1; }
      return;
    }
    if (m.t === 'fuego') {
      const p = m.id === myId ? self : others.get(m.id);
      if (p) p.fire = performance.now() + m.ms;
      if (m.id === myId) { kitchen.close(); setSleep(false); if (self.anim === 'sit' || self.anim === 'lie') setPose('idle'); }
      return;
    }
    if ((m.t === 'horno' || m.t === 'plato') && kitchen.onMessage(m)) return;
    if (m.t === 'bolsa') {
      bag.onBag(m);
      if (m.que === 'vuelve') { dropNotice?.(); dropNotice = null; const say = `Tu dibujo «${m.titulo}» fue recogido y guardado en tu mochila.`; social.notify(say); toast(say, 4000); }
      else if (m.que === 'guardado' && m.titulo !== undefined) { dropNotice?.(); dropNotice = null; toast('Dibujo guardado en tu mochila', 2000); }
      else if (m.que === 'regalo') { const say = `${m.de} te regaló el dibujo «${m.titulo}». Está en tu mochila.`; social.notify(say); toast(say, 4000); }
      return;
    }
    if (m.t === 'regalado') { offering = false; stopGiving(); toast(m.msg, 3500); return; }
    if (m.t === 'regaloPide' || m.t === 'regaloFin') { social.onPresent(m); return; }
    if (m.t === 'voto') {
      const e = easels.find((x) => x.id === m.id);
      if (e) { voteFx.add(e.x, e.y, m.v); playVote(m.v, m.yo ? 0.8 : 0.45 * volumeAt(Math.hypot(e.x - self.x, e.y - self.y))); }
      return;
    }
    if (m.t === 'reinicio') { showRestart(m.ms); return; }
    if (m.t === 'llave') { httpKey = m.llave; bag.setGuest(m.guest); if (boardsLater) { pizarras.onList(boardsLater); boardsLater = null; } return; }
    if (m.t === 'pinta') { const p = others.get(m.id); if (p) { p.pinta = m.on; p.cara = m.cara; p.hoja = m.hoja; if (m.on) p.animator.face = m.cara; } return; }
    if (m.t === 'caballetes') {
      easels = m.list.filter((e) => e.mio || !e.llaves.some(noPics));
      const e = seen && easels.find((x) => x.id === seen!.id);
      if (e) seen!.sheet.votes(e.n, e.yo);
      if (menuEasel && !easels.some((e) => e.id === menuEasel!.id)) { menuEasel = null; easelMenu.classList.add('hidden'); }
      return;
    }
    if (m.t === 'puesto') {
      if (!m.ok) { toast(m.msg ?? 'No se pudo colocar', 2500); return; }
      stopPlacing();
      dropNotice?.();
      dropNotice = social.notify('Recoge o guarda tu dibujo: si no lo haces, en 1 minuto se guarda solo en tu mochila.');
      showNotifications();
      return;
    }
    if (m.t === 'welcome') {
      myId = m.id;
      clockOffset = m.time - Date.now();
      setPlayers(m.players, m.gone);
      const mine = m.players.find((p) => p.id === myId);
      if (mine) { self.x = mine.x; self.y = mine.y; myRank = mine.rank; Object.assign(self, inTheAir(mine.fly), { fly: !!mine.fly }); if (mine.mapa !== world.name) void useMap(mine.mapa); }
      social.onWelcome();
      status.textContent = '';
    } else if (m.t === 'map') {
      arrive(m);
    } else if (m.t === 'clock') {
      clockOffset = m.time - Date.now();
    } else if (m.t === 'add') {
      others.set(m.p.id, { ...inTheAir(m.p.fly), ...m.p, ...burningFor(m.p), rx: m.p.x, ry: m.p.y, animator: new Animator(m.p.anim), blink: new Blinker(), zzz: new Zzz(), tunes: new Zzz(true) });
    } else if (m.t === 'remove') {
      const gone = others.get(m.id);
      others.delete(m.id);
      social.onGone(gone, !!m.hid);
      if (wtabs.has(m.id) && !m.hid && !m.far) addLine({ pre: '', name: '', id: '', text: `${wtabs.get(m.id)!.name} se desconectó.`, cls: 'sys', tab: m.id });
      if (whisperTo?.id === m.id && !m.far) setWhisper(null);
    } else if (m.t === 'typing') {
      const p = others.get(m.id);
      if (p) p.typing = m.on ? (m.w ? 'w' : 'l') : '';
    } else if (m.t === 'ui') {
      const p = others.get(m.id);
      if (p) p.ui = m.on;
    } else if (m.t === 'sleep') {
      const p = others.get(m.id);
      if (p) p.sleep = m.on;
    } else if (m.t === 'cry') {
      const p = others.get(m.id);
      if (p) p.cry = m.on;
    } else if (m.t === 'fly') {
      if (m.id === myId) { self.fly = m.on; if (m.x !== undefined) { self.x = m.x; self.y = m.y!; } savePos(); renderActions(); }
      else { const p = others.get(m.id); if (p) { p.fly = m.on; if (m.x !== undefined) { p.x = m.x; p.y = m.y!; } } }
    } else if (m.t === 'gesture') {
      const p = others.get(m.id);
      if (p) p.gesture = startGesture(m.g, p.anim, performance.now());
    } else if (m.t === 'food') {
      if (m.on) foodGone.delete(m.i); else foodGone.add(m.i);
    } else if (m.t === 'held') {
      if (m.food === BALL && (m.id === myId || inCourt())) playSchool('balon-atrapar', 0.6 * (m.id === myId ? 1 : 0.5));
      if (m.id === myId) { if (m.food !== self.food) { releaseAll(); if (!isNotebook(m.food)) nota.stop(); } self.food = m.food; if (m.food) self.eating = null; aimCursor(); renderActions(); social.renderCard(); kitchen.refresh(); }
      else { const p = others.get(m.id); if (p) { if (m.food !== p.food) allUp(p.id); p.food = m.food; if (m.food) p.eating = null; } }
    } else if (m.t === 'note') {
      const p = others.get(m.id);
      if (p && m.off) noteUp(p.id, m.n);
      else if (p) { p.strum = strum(p.food, p.strum, performance.now()); void noteDown(p.id, p.food, m.n, noteVolume(Math.hypot(p.rx - self.x, p.ry - self.y)) * playerVolume(p.fid ?? p.id)); }
    } else if (m.t === 'throw') {
      const p = others.get(m.id);
      if (p) { p.food = null; p.eating = null; p.tiro = null; p.throwing = { start: performance.now(), mode: throwMode(p.anim), tx: m.x, ty: m.y, launched: false }; p.animator.face = m.x < p.rx ? -1 : 1; }
    } else if (m.t === 'gift' || m.t === 'giftGone' || m.t === 'giftEnd') {
      social.onGift(m);
    } else if (m.t === 'eat') {
      const p = others.get(m.id);
      const mode = p && eatMode(p.anim);
      if (p?.food && mode) { p.eating = { start: performance.now(), mode, food: p.food }; p.ate = false; }
    } else if (m.t === 'status') {
      const p = others.get(m.id);
      if (p) { p.st = m.st; if (social.selected === m.id) social.renderCard(); }
    } else if (m.t === 'whisper') {
      const mine = m.from === myId;
      const otherId = mine ? m.to : m.from, otherName = mine ? m.toName : m.fromName;
      const other = others.get(otherId);
      // the pink bubble: only the two of you see it
      const speaker = mine ? self : other;
      if (speaker) pushBubble(speaker, m.text, true);
      if (!mine && other) other.typing = '';
      const t = wtabs.get(otherId);
      if (!t) { wtabs.set(otherId, { name: otherName, fresh: activeTab !== otherId }); renderTabs(); }
      else if (activeTab !== otherId && !mine && !t.fresh) { t.fresh = true; renderTabs(); }
      addLine({ pre: mine ? 'Para ' : 'De ', name: otherName, id: otherId, text: m.text, cls: 'whisper', tab: otherId });
      if (!mine && chatpanel.classList.contains('hidden')) unread.classList.remove('hidden');
    } else if (m.t === 'social') {
      social.setData(m);
    } else if (m.t === 'notice') {
      log(m.msg);
      toast(m.msg);
    } else if (m.t === 'moves') {
      for (const [id, x, y, anim, hf, g, ex] of m.list) {
        const p = others.get(id);
        if (p) Object.assign(p, { x, y, anim, hf: !!hf, g: g ?? 0, ex: ex ?? null });
      }
    } else if (m.t === 'look') {
      const p = others.get(m.id);
      if (p) { smoke.puff(p.rx, p.ry - p.air, performance.now()); p.name = m.name; p.appearance = m.appearance as Appearance; if (social.selected === m.id) social.renderCard(); }
      const t = wtabs.get(m.id);
      if (t) { t.name = m.name; renderTabs(); }
    } else if (m.t === 'chat') {
      const other = others.get(m.id);
      // Local is only who is on your screen
      if (m.id !== myId && (!other || !inCamera(other))) { if (other) other.typing = ''; return; }
      const who = m.id === myId ? self : other!;
      const name = m.id === myId ? me.name : other!.name;
      const rank = m.id === myId ? myRank : other!.rank;
      pushBubble(who, m.text, false, rank);
      if (other) other.typing = '';
      addLine({ pre: '', name, id: m.id, text: m.text, cls: rank ? 'rk-' + rank : '', tab: 'local', rank });
    } else if (m.t === 'error') {
      status.textContent = m.msg;
      toast(m.msg);
    }
  };
  /** Adds a chat panel line (with the time). Keeps the last 300; follows new lines when at the bottom. */
  function addLine(l: Omit<Line, 'time'>) {
    const d = new Date();
    const line = { ...l, time: `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}` };
    lines.push(line);
    if (lines.length > 300) lines.shift();
    if (!shown(line)) return;
    const atBottom = chatlog.scrollHeight - chatlog.scrollTop - chatlog.clientHeight < 24;
    chatlog.append(lineEl(line));
    while (chatlog.children.length > 300) chatlog.firstChild!.remove();
    if (atBottom) chatlog.scrollTop = chatlog.scrollHeight;
  }
  /** A system line (in grey). */
  const log = (text: string) => addLine({ pre: '', name: '', id: '', text, cls: 'sys', tab: 'local' });
  /** Chat commands run here and are not sent. */
  function command(text: string) {
    let [cmd, arg = ''] = text.slice(1).split(/\s+/);
    // TEMPORARY (for testing): /night and /day = /hora noche and /hora dia
    if (/^(night|day)$/i.test(cmd)) { arg = cmd.toLowerCase() === 'night' ? 'noche' : 'dia'; cmd = 'hora'; }
    if (cmd.toLowerCase() !== 'zzz') setSleep(false);
    if (cmd.toLowerCase() === 'e') resetFace();
    else if (cmd.toLowerCase() === 'zzz') setSleep(true);
    else if (cmd.toLowerCase() === 'drop') { if (self.food) dropHeld(); else toast('No tienes nada en la mano', 2000); }
    else if (cmd.toLowerCase() === 'hora') {
      // only on this screen: to see the map at another time of day (auto = the world's clock)
      const half = (a: number, b: number) => (a + b) / 2;
      const at: Record<string, number | null> = {
        dia: 0.2, atardecer: half(PHASES.dusk, PHASES.night), noche: half(PHASES.night, PHASES.dawn), amanecer: half(PHASES.dawn, 1), auto: null,
      };
      const k = arg.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
      if (!(k in at)) return log('Uso: /hora dia | atardecer | noche | amanecer | auto');
      timeOverride = at[k];
      log(k === 'auto' ? 'Hora: la del mundo' : `Hora (solo en tu pantalla): ${k}`);
    }
    else log(`Comando desconocido: /${cmd}`);
  }
  function sendChat() {
    const text = input.value.trim();
    // writing anything else wakes you up
    if (text && !text.startsWith('/')) setSleep(false);
    if (text.startsWith('/')) command(text);
    else if (text && whisperTo) send({ t: 'whisper', to: whisperTo.id, text });
    else if (text) send({ t: 'chat', text });
    input.value = '';
    updateCmdHelp();
    closeChat();
    updateTyping();
  }

  // ---------------- input
  const onKey = (e: KeyboardEvent) => {
    // a note held is let go wherever the key is released (the chat may have opened meanwhile)
    if (e.type === 'keyup') { const n = noteOfKey(e); if (n && pressed.has(n)) { letGo(n); keys.delete(e.key.toLowerCase()); return; } }
    if (editing || settingsBg || nota.isOpen() || pizarras.isOpen()) return; // the editor over the game (or the settings, a notebook, the blackboard) takes the keys
    const mesa = (table && !table.isHidden()) || kitchen.isOpen();
    if (document.activeElement === input) {
      if (e.type === 'keydown' && e.key === 'Enter') sendChat();
      if (e.type === 'keydown' && e.key === 'Escape') closeChat();
      return;
    }
    if (document.activeElement instanceof HTMLInputElement || document.activeElement instanceof HTMLTextAreaElement) return;
    const k = e.key.toLowerCase();
    // drawing: the table has its own keys; with the sheet lowered, only the zoom
    if (e.type === 'keydown' && (table || kitchen.isOpen()) && k !== 'enter' && (mesa || (k !== 'p' && k !== 'o'))) return;
    // Ctrl+C (copying from the chat) and the browser's other shortcuts are not game keys
    if (e.type === 'keydown' && (e.ctrlKey || e.metaKey)) return;
    // loading (black screen): no actions either, only the chat
    if (e.type === 'keydown' && (travel || !map) && k !== 'enter') return;
    if (e.type === 'keydown') {
      if (k === 'enter') { openChat(); e.preventDefault(); return; }
      // with an instrument its keys are only for notes, also while the panel is hidden (walking)
      const n = isInstrument(self.food) ? noteOfKey(e) : null;
      if (n) { e.preventDefault(); if (!e.repeat) play(n); return; }
      if (k === 'x' && !e.repeat) poseDown();
      if (k === 'c' && !e.repeat) poseUp();
      if (k === 'h' && !e.repeat) turnHead();
      if (k === 'e' && !e.repeat) startEat();
      if (k === 't' && !e.repeat) grabSnowball();
      if (k === 'i' && !e.repeat) bag.toggle();
      if (k === 'p') setZoom(zoom + 1);
      if (k === 'o') setZoom(zoom - 1);
      if (k === 'f4') { setSeeThrough(!seeThrough); toast(seeThrough ? 'Ver a través de los obstáculos: sí' : 'Ver a través de los obstáculos: no', 1500); e.preventDefault(); }
      if (k === 'escape' && (bag.isOpen() || placing || giving || !easelMenu.classList.contains('hidden'))) { bag.toggle(false); stopPlacing(); stopGiving(); easelMenu.classList.add('hidden'); }
      else if (k === 'escape') {
        // with a menu open, Esc closes it; otherwise it puts the guitar away
        if ([popup, swapPanel, gearMenu, social.fpanel].every((el) => el.classList.contains('hidden')) && !exBar.isOpen() && isInstrument(self.food)) dropHeld();
        popup.classList.add('hidden'); toggleSwap(false); toggleGear(false); exBar.close(); social.toggleFriends(false); social.select(null);
      }
      if (/^[0-9]$/.test(k) && !e.repeat) exBar.pick((Number(k) + 9) % 10);
      if (!e.repeat) stale.delete(k);
      if (!stale.has(k)) keys.add(k);
      if (k.startsWith('arrow')) e.preventDefault();
    } else {
      keys.delete(k); stale.delete(k);
    }
  };
  window.addEventListener('keydown', onKey);
  window.addEventListener('keyup', onKey);
  const onBlur = () => { keys.clear(); releaseAll(); };
  window.addEventListener('blur', onBlur);

  // ---------------- doing something: keeps you in the game (AFK timeout) and takes away the automatic
  // Ausente. The first click or key also starts the music (browsers only allow sound after one).
  let lastActive = performance.now();
  let autoAway = false;
  let kicked = false;
  const onActive = () => {
    lastActive = performance.now();
    if (autoAway) { autoAway = false; if (myStatus === 'away') setStatus('online'); }
    music.start();
    wakeNotes();
  };
  window.addEventListener('keydown', onActive, true);
  window.addEventListener('pointerdown', onActive, true);
  // on a phone the browser lets the sound start only when the finger lifts (pointerdown is too early)
  window.addEventListener('pointerup', onActive, true);
  window.addEventListener('touchend', onActive, true);
  window.addEventListener('wheel', onActive, true);
  // back from another app or tab: the sound may have been stopped meanwhile
  const onVisible = () => { if (!document.hidden) { wakeNotes(); music.start(); } };
  document.addEventListener('visibilitychange', onVisible);
  // closing or reloading the page: where you are at that moment, flying or not
  const onLeave = () => { if (myId && map && !travel && !kicked) savePos(); };
  window.addEventListener('pagehide', onLeave);

  let cam = { x: 0, y: 0 };
  let scale = 2;
  let dpr = 1;
  // clicking the world closes the chat and popups; clicking a player shows their card (top left)
  const tapWorld = (x: number, y: number) => {
    if (travel || !map || kitchen.isOpen() || nota.isOpen() || pizarras.isOpen()) return;
    // a click that closes something does only that: it doesn't also put down what the hand holds
    const closesMenu = !popup.classList.contains('hidden') || !chatbar.classList.contains('hidden') || !swapPanel.classList.contains('hidden') || !gearMenu.classList.contains('hidden'), closes = closesMenu || !!social.selected;
    closeChat();
    popup.classList.add('hidden');
    toggleSwap(false);
    toggleGear(false);
    easelMenu.classList.add('hidden');
    if (bag.isOpen()) { bag.toggle(false); return; }
    if (table) { social.select(playerAt(x, y)); return; }
    if (placing) return;
    if (giving) { giveTo(playerAt(x, y)); return; }
    // an instrument within reach is taken even with a snowball in the hand
    const inst = foodAt(x, y, 'instrument'), io = inst === null ? null : world.objects[inst];
    if (io && self.food === SNOWBALL && !playerAt(x, y) && Math.hypot(self.x - io.x, self.y - io.y) <= TAKE_REACH) { takeFood(inst!); return; }
    if (self.food === SNOWBALL) { const [wx, wy] = toWorld(x, y); throwAt(wx, wy); return; }
    // the ball goes where you press: to the basket, to someone, or to the floor
    if (self.food === BALL) { if (!closesMenu) { aimMouse = [x, y]; const a = aimNow(); if (lastPointer !== 'mouse') aimMouse = null; shoot(a); } return; }
    // food under your own character is picked up; else a click on yourself shows your own card
    const who = playerAt(x, y, true), food = who && who !== 'me' ? null : foodAt(x, y);
    if (food !== null) { if (world.objects[food].cosa) takeThing(food); else takeFood(food); return; }
    // a ball on the floor
    if (!who || who === 'me') { const [wx, wy] = toWorld(x, y), b = court.at(wx, wy); if (b) { if (!handsBusy() && !handFull()) { if (Math.hypot(b.x - self.x, b.y - self.y) > 46) toast('Acércate más al balón', 1200); else pickBall(b.id); } return; } }
    // an easel (whoever stands in front of it is chosen first)
    const easel = easelAt(x, y, who);
    if (easel) { openEasel(easel); return; }
    // a plate on a table, something of the kitchen; and with food in the hand, the place to put it
    const plate = who && who !== 'me' ? null : servedAt(x, y), use = who && who !== 'me' ? null : useAt(x, y);
    if (plate) { pickServed(plate); return; }
    if (use) { useThing(use); return; }
    hoverUse = null;
    if (!who && !closes && isFood(self.food) && !self.eating && !(self.fire > performance.now())) { serveAt(x, y); return; }
    social.select(who);
  };
  /**
   * Touch (phone, tablet): a finger that moves becomes a joystick centered where it went down (far from
   * the center runs, near it walks); a finger that only taps works like a click; two quick taps on the
   * same spot = double click (the character looks there). With the ball, a finger that stays still (or a second one, while
   * the first walks) aims: the guide follows it, and letting go throws.
   */
  const JOY_R = 52, JOY_DEAD = 8, JOY_WALK = 30, TAP_MOVE = 10, AIM_HOLD = 220;
  let touch: { id: number; x0: number; y0: number; x: number; y: number; joy: boolean } | null = null;
  let lastTap = { t: 0, x: 0, y: 0 };
  /** The finger that was moving you lets go (it must be put down again). */
  function dropTouch() { touch = null; joyEl.classList.add('hidden'); joyKnob.style.transform = ''; }
  let lastPointer = 'mouse';
  const canAim = () => self.food === BALL && !aimTouch && !travel && !table && !placing && !giving;
  function startAim(id: number, x: number, y: number) { aimTouch = { id, x, y }; canvas.setPointerCapture(id); closeChat(); }
  /** Putting an easel: the pointer carries it. */
  let carrying: number | null = null;
  const carry = (e: PointerEvent) => { const [wx, wy] = toWorld(e.clientX, e.clientY); if (placing) { placing.x = Math.round(wx); placing.y = Math.round(wy) + 20; } };
  canvas.onpointerdown = (e) => {
    lastPointer = e.pointerType;
    if (placing && !travel) { if (carrying === null) { carrying = e.pointerId; canvas.setPointerCapture(e.pointerId); closeChat(); popup.classList.add('hidden'); carry(e); } return; }
    if (e.pointerType === 'mouse') return tapWorld(e.clientX, e.clientY);
    if (touch) { if (canAim()) startAim(e.pointerId, e.clientX, e.clientY); return; } // one finger moves; another one aims the ball
    touch = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, joy: false };
    canvas.setPointerCapture(e.pointerId);
    if (canAim()) { const t = touch; setTimeout(() => { if (touch === t && !t.joy && canAim()) { dropTouch(); startAim(t.id, t.x, t.y); } }, AIM_HOLD); }
  };
  // the pointer over a player shows their name
  canvas.onpointermove = (e) => {
    if (carrying === e.pointerId) { carry(e); return; }
    if (aimTouch?.id === e.pointerId) { aimTouch.x = e.clientX; aimTouch.y = e.clientY; return; }
    if (touch && e.pointerId === touch.id) {
      touch.x = e.clientX; touch.y = e.clientY;
      if (!touch.joy && Math.hypot(touch.x - touch.x0, touch.y - touch.y0) > TAP_MOVE) {
        touch.joy = true;
        closeChat();
        joyEl.style.left = `${touch.x0}px`; joyEl.style.top = `${touch.y0}px`;
        joyEl.classList.remove('hidden');
      }
      if (touch.joy) {
        const dx = touch.x - touch.x0, dy = touch.y - touch.y0, d = Math.hypot(dx, dy), k = d > JOY_R ? JOY_R / d : 1;
        joyKnob.style.transform = `translate(${dx * k}px, ${dy * k}px)`;
      }
      return;
    }
    if (e.pointerType !== 'mouse') return;
    aimMouse = [e.clientX, e.clientY];
    hoverId = playerAt(e.clientX, e.clientY, true);
    hoverEasel = placing ? null : easelAt(e.clientX, e.clientY, hoverId)?.id ?? null;
    hoverServed = (hoverId && hoverId !== 'me') || placing ? null : servedAt(e.clientX, e.clientY)?.id ?? null;
    hoverUse = (hoverId && hoverId !== 'me') || placing || hoverServed ? null : useAt(e.clientX, e.clientY);
    canvas.style.cursor = self.food === SNOWBALL || self.food === BALL ? AIM_CURSOR : (hoverId && hoverId !== 'me') || !!hoverEasel || !!hoverServed || !!hoverUse || (!hoverId && foodAt(e.clientX, e.clientY) !== null) ? 'pointer' : '';
  };
  const touchEnd = (e: PointerEvent) => {
    if (carrying === e.pointerId) { carrying = null; return; }
    if (aimTouch?.id === e.pointerId) { const a = e.type === 'pointerup' ? aimNow() : null; aimTouch = null; shoot(a); return; }
    if (!touch || e.pointerId !== touch.id) return;
    const t = touch;
    touch = null;
    joyEl.classList.add('hidden');
    joyKnob.style.transform = '';
    if (t.joy || e.type === 'pointercancel' || aimTouch) return;
    const now = performance.now();
    if (now - lastTap.t < 350 && Math.hypot(t.x - lastTap.x, t.y - lastTap.y) < 30) {
      lookAt(t.x, t.y);
      lastTap.t = 0;
    } else {
      tapWorld(t.x, t.y);
      lastTap = { t: now, x: t.x, y: t.y };
    }
  };
  canvas.onpointerup = touchEnd;
  canvas.onpointercancel = touchEnd;
  canvas.oncontextmenu = (e) => { if (lastPointer !== 'mouse') e.preventDefault(); }; // a long press is for aiming
  /** The joystick's push: [x, y] from -1 to 1 and whether it walks (near the center) — or null. */
  const joyPush = () => {
    if (!touch?.joy) return null;
    const dx = touch.x - touch.x0, dy = touch.y - touch.y0, d = Math.hypot(dx, dy);
    return d < JOY_DEAD ? null : { x: dx / d, y: dy / d, walk: d < JOY_WALK };
  };
  canvas.onpointerleave = () => { aimMouse = null; hoverId = hoverEasel = hoverServed = null; if (lastPointer === 'mouse') hoverUse = null; canvas.style.cursor = ''; };
  /** The player under a screen point (the one in front), or null. withSelf: your own character counts too ('me'). */
  function playerAt(clientX: number, clientY: number, withSelf = false): string | null {
    const r = canvas.getBoundingClientRect();
    const wx = cam.x + ((clientX - r.left) * dpr) / scale, wy = cam.y + ((clientY - r.top) * dpr) / scale;
    let best: Remote | null = null;
    const now = performance.now();
    for (const p of others.values()) {
      const at = p.ry - liftOf(p.rx, p.ry, p.anim) - p.air, top = at - headTopOf(p.animator.pose(now)) - 6;
      if (Math.abs(wx - p.rx) <= 12 && wy >= top && wy <= at + 3 && (!best || p.ry > best.ry)) best = p;
    }
    if (withSelf) {
      const at = self.y - liftOf(self.x, self.y, self.anim) - self.air, top = at - headTopOf(animator.pose(now)) - 6;
      if (Math.abs(wx - self.x) <= 12 && wy >= top && wy <= at + 3 && (!best || self.y > best.ry)) return 'me';
    }
    return best?.id ?? null;
  }
  // double click: the character looks that way, and keeps looking that way
  canvas.ondblclick = (e) => { if (lastPointer === 'mouse') lookAt(e.clientX, e.clientY); };
  function lookAt(clientX: number, clientY: number) {
    const r = canvas.getBoundingClientRect();
    const [hx, hy] = headCenterOf(animator.pose(performance.now()), animator.face);
    const dx = cam.x + ((clientX - r.left) * dpr) / scale - (self.x + hx);
    const dy = cam.y + ((clientY - r.top) * dpr) / scale - (self.y - self.air + hy);
    const len = Math.hypot(dx, dy);
    lookDir = gazeToward(dx, dy, 1, false) ? [(dx / len) * 100, (dy / len) * 100] : null;
  }

  // ---------------- trees you walk behind turn see-through (only on your screen)
  const SEE_THROUGH = 0.45;
  const treeFade = new Map<MapSprite, number>();
  /** True when the tree is drawn over your character: you are behind it and it covers you. */
  function behindTree(sp: MapSprite, im: Pic, pose: PoseName) {
    const o = sp.o;
    if (!isTree(o) || self.y >= o.y) return false;
    const x0 = Math.round(self.x) - 9, x1 = Math.round(self.x) + 9;
    const y1 = Math.round(self.y) - self.air, y0 = y1 - headTopOf(pose);
    const w = im.width * sp.sx;
    if (x1 < o.x0 || x0 >= o.x0 + w || y1 < o.y0 || y0 >= o.y) return false;
    for (let y = Math.max(y0, o.y0); y <= Math.min(y1, o.y - 1); y += 2)
      for (let x = Math.max(x0, o.x0); x <= Math.min(x1, o.x0 + w - 1); x += 2)
        if (opaqueAt(im, Math.floor((x - o.x0) / sp.sx), Math.floor((y - o.y0) / sp.sy))) return true;
    return false;
  }
  /** The tree's opacity this frame, easing towards see-through or back. */
  function treeAlpha(sp: MapSprite, im: Pic, pose: PoseName, dt: number) {
    const target = (seeThrough && isTree(sp.o)) || behindTree(sp, im, pose) ? SEE_THROUGH : 1;
    const cur = treeFade.get(sp) ?? 1;
    if (cur === target) return cur;
    const step = dt * 4;
    const next = cur < target ? Math.min(target, cur + step) : Math.max(target, cur - step);
    if (next === 1) treeFade.delete(sp); else treeFade.set(sp, next);
    return next;
  }

  // ---------------- snowball throws, for you and the others
  /** Skating now: on ice, in a pose with skates. */
  const seated = (a: Anim) => a === 'sit' || a === 'lie';
  /** How high (px) over its feet's place someone is drawn: sitting on a stool. */
  const liftOf = (x: number, y: number, a: Anim) => (seated(a) ? world.seatLift(Math.round(x), Math.round(y)) : 0);
  const skating = (x: number, y: number, pose: PoseName) => skatePose(pose) && world.isOnIce(x, y);
  /** The throwing pose this frame (null: not throwing); lets the ball go when the arm comes forward. */
  function throwTick(w: { throwing?: Throwing | null; air: number }, x: number, y: number, face: 1 | -1, now: number): PoseName | null {
    const t = w.throwing;
    if (!t) return null;
    const pose = throwPose(t, now);
    if (!t.launched && now - t.start >= THROW_BACK_MS) {
      t.launched = true;
      const rp = releasePose(t);
      const lift = w.air || (t.mode === 'stand' && world.isOnIce(x, y) ? LIFT : 0);
      const [hx, hy] = handPoint(rp, face);
      const ball = (w as { tiro?: Extract<ServerMsg, { t: 'tiro' }> | null }).tiro;
      if (ball) { court.launch(world, ball, x + hx, y + hy - lift, y, now, Math.hypot(x - self.x, y - self.y)); (w as { tiro?: unknown }).tiro = null; }
      else snowFx.launch(x + hx, y + hy - lift, y, t.tx, t.ty, now);
      if (!ball) playSfx('throw', 0.7 * volumeAt(Math.hypot(x - self.x, y - self.y)));
    }
    if (!pose) { w.throwing = null; return null; }
    return pose;
  }

  // ---------------- eating and sleeping, for you and the others
  type Eater = { air: number; eating?: Eating | null; ate?: boolean; food?: string | null };
  /**
   * The eating animation this frame (null: not eating). When the food is gone it drops the crumbs and
   * empties the hand (yours: tells the server).
   */
  function eatTick(w: Eater, mine: boolean, anim: Anim, x: number, y: number, face: 1 | -1, now: number) {
    const e = w.eating;
    if (!e) return null;
    // sat down, got up or walked meanwhile: stops (the food stays in the hand if not eaten yet)
    if (eatMode(anim) !== e.mode) { w.eating = null; return null; }
    const fr = eatFrame(e, now);
    if (!w.ate && now - e.start >= EAT_GONE_MS) {
      w.ate = true;
      const [mx, my] = mouthOffset(fr?.pose ?? 'eat1', face);
      crumbs.drop(e.food, x + mx, y - w.air + my, face, now);
      if (mine) { self.food = null; send({ t: 'eaten' }); renderActions(); social.renderCard(); } else w.food = null;
    }
    if (!fr) { w.eating = null; return null; }
    return fr;
  }
  /** What the hand shows: while eating, that food until it is gone; otherwise what it holds. */
  const heldNow = (w: Eater, eat: ReturnType<typeof eatTick>) => {
    const f = w.eating ? (w.ate || (eat && eat.bites < 0) ? null : w.eating.food) : w.food;
    return isFood(f) ? f : null;
  };
  /** Asleep: eyes closed (over any expression or blink). Chewing: the mouth opens and closes. */
  const faceNow = (f: FaceOverride, asleep: boolean, mouth?: number): FaceOverride => {
    if (!asleep && mouth === undefined) return f;
    const out = { ...f };
    if (asleep) { out.eyes = BLINK_EYES.closed; out.eyesL = undefined; }
    if (mouth !== undefined) out.mouth = mouth;
    return out;
  };

  const conejos = new Conejos();

  // ---------------- loop
  let last = performance.now();
  let lastSent = 0;
  let sentState = '';
  let raf = 0;
  let lastAnim: Anim = 'idle';
  let inMenu: MenuOpen = false, wasSeated = false;
  let lastPosSave = 0;
  let fpsFrames = 0, fpsAt = performance.now();

  const frame = (now: number) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (social.selected !== shaded) shadeLines();

    // movement (the sprite mirrors to face left or right, never shows its back)
    let vx = 0, vy = 0;
    if (keys.has('a') || keys.has('arrowleft')) vx -= 1;
    if (keys.has('d') || keys.has('arrowright')) vx += 1;
    if (keys.has('w') || keys.has('arrowup')) vy -= 1;
    if (keys.has('s') || keys.has('arrowdown')) vy += 1;
    // running is the default; holding Shift walks (same frames, slower); the joystick walks near its center
    const joy = joyPush();
    if (joy) { vx = joy.x; vy = joy.y; }
    // black screen (going through a door, or the map still loading) or not in the game yet: no moving,
    // or the steps would be taken on a map that is not the one shown (and end up outside its walls)
    const frozen = !!travel || !map || !myId;
    if (frozen) { self.svx = self.svy = 0; }
    if (frozen || mountain.busy || table || opening || kitchen.isOpen() || nota.isOpen() || pizarras.isOpen()) vx = vy = 0;
    if (going) {
      const dx = going.x - self.x, dy = going.y - self.y, d = Math.hypot(dx, dy);
      if (frozen || vx || vy) going = null; // you go somewhere else
      else if (d < 3 || now > going.until) { const g = going; going = null; if (d < 3) { self.x = g.x; self.y = g.y; } if (d < 40) g.then(); }
      else { vx = Math.abs(dx) < 1.5 ? 0 : dx / d; vy = Math.abs(dy) < 1.5 ? 0 : dy / d; }
    }
    if (vx || vy) doorLook = null;
    const walking = !!going || (joy ? joy.walk : keys.has('shift'));
    let resting = self.anim === 'sit' || self.anim === 'lie';
    const flying = self.fly || self.alt > 0, blocked = self.fly ? world.flyBlocked : world.feetBlocked;
    const onIce = !flying && world.isOnIce(self.x, self.y);
    // sitting down next to a stool: onto it (unless someone is there)
    if (resting && !wasSeated && !onIce) {
      const s = world.seatNear(self.x, self.y);
      if (s && ![...others.values()].some((p) => seated(p.anim) && Math.hypot(p.x - s.x, p.y - s.y) < 4)) { self.x = Math.round(s.x); self.y = Math.round(s.y); }
    }
    wasSeated = resting;
    // getting up on the ice: keeps the speed it was sliding with
    if (resting && onIce && (vx || vy)) { self.anim = 'idle'; resting = false; }
    /** Moves by the skating speed, in steps of at most 2 px; hitting something bounces that part of it back a little. */
    const slide = () => {
      const sx = self.svx * dt, sy = self.svy * dt;
      const n = Math.max(1, Math.ceil(Math.max(Math.abs(sx), Math.abs(sy)) / 2));
      for (let k = 0; k < n; k++) {
        if (sx) { if (!world.feetBlocked(self.x + sx / n, self.y)) self.x += sx / n; else { self.svx *= -0.3; break; } }
        if (sy) { if (!world.feetBlocked(self.x, self.y + sy / n)) self.y += sy / n; else { self.svy *= -0.3; break; } }
      }
    };
    if (resting && onIce && Math.hypot(self.svx, self.svy) > 5) {
      // sat or lay down while skating: goes on sliding, a little slower
      const k = Math.pow(0.965, dt * 60);
      self.svx *= k; self.svy *= k;
      slide();
    } else if (!resting && onIce) {
      // skating: the input pushes the velocity (it builds up slowly), without input it glides and slows down
      const len = Math.hypot(vx, vy);
      if (len) {
        self.svx += (vx / len) * SKATE_ACCEL * dt; self.svy += (vy / len) * SKATE_ACCEL * dt;
        const sp = Math.hypot(self.svx, self.svy);
        if (sp > SKATE_MAX) { self.svx *= SKATE_MAX / sp; self.svy *= SKATE_MAX / sp; }
      } else {
        const k = Math.pow(0.97, dt * 60);
        self.svx *= k; self.svy *= k;
        if (Math.hypot(self.svx, self.svy) < 5) self.svx = self.svy = 0;
      }
      slide();
      animator.turn(len ? vx : self.svx);
      const speed = Math.hypot(self.svx, self.svy);
      // pushing while it still gains speed; at full speed or without input it glides (standing)
      self.anim = len && speed < SKATE_MAX * 0.97 ? 'skate' : 'idle';
      if (len || speed) { setSleep(false); self.eating = null; }
    } else if (vx || vy) {
      const len = Math.hypot(vx, vy), speed = self.fire > now && !flying ? RUN_SPEED * FIRE_SPEED : walking ? WALK_SPEED : RUN_SPEED;
      const sx = (vx / len) * speed * dt, sy = (vy / len) * speed * dt;
      // stepping onto the ice keeps some of this speed
      self.svx = (vx / len) * speed * 0.6; self.svy = (vy / len) * speed * 0.6;
      // in steps of at most 2 px: a slow frame must not jump over a thin collision area
      const n = Math.max(1, Math.ceil(Math.max(Math.abs(sx), Math.abs(sy)) / 2));
      for (let k = 0; k < n; k++) {
        if (sx && !blocked(self.x + sx / n, self.y)) self.x += sx / n;
        if (sy && !blocked(self.x, self.y + sy / n)) self.y += sy / n;
      }
      animator.turn(vx);
      self.anim = walking ? 'walk' : 'run';
      // walking wakes you up and stops eating (the food stays in the hand, unless already eaten)
      setSleep(false);
      self.eating = null;
    } else {
      self.svx = self.svy = 0;
      if (self.anim === 'walk' || self.anim === 'run' || self.anim === 'skate') self.anim = 'idle';
    }
    flightTick(self, animator, me.appearance, seedOf(myId), Math.abs(vx) > 0.35, world.shadowAt(self.x, self.y), dt, now);
    paintFly();
    // stepping on a door (flying, you pass over it)
    if (myId && !travel && !flying) {
      const door = world.doorAt(self.x, self.y);
      if (!door) doorReady = true;
      else if (doorReady) { if (mountain.door(now)) doorReady = false; else goThrough(door); }
    }
    mountain.update(now);
    // the snowball button follows the ground under you
    const snowNow = !resting && !flying && world.onSnow(self.x, self.y);
    if (snowNow !== snowHere) { snowHere = snowNow; renderActions(); }
    animator.set(self.anim, now);
    // the action icons only change between standing, sitting and lying
    const iconAnim: Anim = self.anim === 'walk' || self.anim === 'run' ? 'idle' : self.anim;
    if (iconAnim !== lastAnim) { lastAnim = iconAnim; renderActions(); }

    // gaze: the double-clicked direction, in the world (so it holds while walking or turning)
    const myEat = eatTick(self, true, self.anim, self.x, self.y, animator.face, now);
    const myThrow = throwTick(self, self.x, self.y, animator.face, now);
    const still = !vx && !vy && !self.svx && !self.svy;
    const myGuitar = guitarPose(self, self.anim, animator, !still, now);
    const myGesture = gestureNow(self, self.anim, now);
    const myMix = self.pinta || myThrow || myEat || myGesture?.pose || myGuitar ? null : (self.fire > now ? null : schoolPose(self.food, openBook(self.food, nota.isOpen() && 'cuaderno'), animator, now)) ?? carryPose(self.food, self.fire > now, animator, now);
    const myPose = self.pinta ? paintPose(seedOf(myId), self.pinta === 2 ? 0 : now) : myThrow ?? myEat?.pose ?? myGesture?.pose ?? myGuitar ?? myMix?.pose ?? animator.pose(now);
    kitchen.tick(!!travel || !map || editing || !!table || opening || mountain.busy);
    // not on a sled (nor while it asks): the notes' buttons would be under the race's
    bag.setHolding((isFood(self.food) && !self.eating) || isInstrument(self.food) || (isSchool(self.food) && self.food !== BALL) ? self.food : null);
    manos.el.classList.toggle('apunta', !!aimTouch);
    manos.show(!travel && !editing && !table && !mountain.busy && !mountain.asking ? self.food : null, lastPointer !== 'mouse' || COARSE);
    exBar.setReady(!!robbable());
    // a ball right under your feet is taken on the way
    if (handsFree() && !flying && !frozen && !table && !opening && !seated(self.anim) && now - lastPick > 350) { const b = court.underfoot(self.x, self.y, now); if (b) { lastPick = now; pickBall(b.id); } }
    placeTick();
    const playing = isInstrument(self.food) && !travel && !editing && !mountain.busy && !mountain.asking && (still || self.anim === 'sit' || self.anim === 'lie');
    if (playing) { void loadNotes(self.food); notes.held(self.food!); }
    else if (pressed.size) releaseAll(); // walked away, or put it down
    if (playing || notes.isOpen()) notes.show(playing, now);
    updateVoices((who) => {
      const p = who === 'me' ? null : others.get(who);
      return who === 'me' ? 1 : p ? noteVolume(Math.hypot(p.rx - self.x, p.ry - self.y)) * playerVolume(p.fid ?? p.id) : null;
    });
    const look = lookDir ?? doorLook;
    self.g = look ? gazeToward(look[0], look[1], animator.face, self.hf) : 0;

    // a menu open (the editor over the game, the expressions): the others see an icon over the head
    const menuNow: MenuOpen = kitchen.isOpen() ? 'cocina' : nota.isOpen() ? 'cuaderno' : pizarras.isOpen() ? 'pizarra' : editing || exBar.isOpen();
    if (menuNow !== inMenu) { inMenu = menuNow; send({ t: 'ui', on: inMenu }); }
    // doing nothing: Ausente by itself after a while (never over Ocupado), and out of the game later
    const idle = now - lastActive;
    if (awayMin && !autoAway && myStatus === 'online' && idle > awayMin * 60000) { autoAway = true; setStatus('away'); }
    if (!kicked && idle > afkMin * 60000) {
      kicked = true;
      toast('Saliste del juego por estar inactivo mucho tiempo', 6000);
      hooks.onExit();
      return;
    }
    // frames per second (Configuración > Pantalla)
    if (showFps) {
      fpsFrames++;
      if (now - fpsAt >= 500) { fpsEl.textContent = `${Math.round((fpsFrames * 1000) / (now - fpsAt))} FPS`; fpsFrames = 0; fpsAt = now; }
    }
    // where you are, to come back here next time
    if (myId && map && !travel && now - lastPosSave > 2000) { lastPosSave = now; savePos(); }
    const state = `${Math.round(self.x)},${Math.round(self.y)},${self.anim},${self.hf},${self.g},${self.ex}`;
    if (!travel && map && myId && state !== sentState && now - lastSent > 100) {
      send({ t: 'move', x: Math.round(self.x), y: Math.round(self.y), anim: self.anim, hf: self.hf, g: self.g, ex: self.ex });
      sentState = state; lastSent = now;
    }
    for (const p of others.values()) {
      const k = Math.min(1, dt * 10);
      p.animator.turn(p.x - p.rx);
      p.rx += (p.x - p.rx) * k;
      p.ry += (p.y - p.ry) * k;
      if (Math.abs(p.x - p.rx) < 0.5) p.rx = p.x;
      if (Math.abs(p.y - p.ry) < 0.5) p.ry = p.y;
      p.animator.set(p.anim, now);
      flightTick(p, p.animator, p.appearance, seedOf(p.id), Math.abs(p.x - p.rx) > 1.5, world.shadowAt(p.rx, p.ry), dt, now);
    }

    // racing: the race covers everything
    if (mountain.racing) { raf = requestAnimationFrame(frame); return; }
    // ---- render: integer device pixels per world pixel => crisp, no shimmer
    const eye = mountain.placeOf(myId, now) ?? self;
    // the world: an integer number of canvas px (scale) per world px, the canvas stretched by CSS to
    // c CSS px per world px (c from the zoom). On a phone the canvas stays small: much less to draw.
    const cssW = window.innerWidth, cssH = window.innerHeight, rdpr = window.devicePixelRatio || 1;
    // an interior may be smaller than the screen: its background color goes around it
    const inside = world.map.fondo, WORLD_W = world.w, WORLD_H = world.h;
    const cMin = Math.max(Math.sqrt((cssW * cssH) / MAX_VIEW_AREA), inside ? 0 : cssW / WORLD_W, inside ? 0 : cssH / WORLD_H, 1 / rdpr);
    const c = zoom <= 1
      ? Math.max(cMin, ZOOM1_K * Math.max(Math.ceil(Math.sqrt((cssW * cssH * rdpr * rdpr) / OLD_VIEW_AREA)), Math.round(rdpr)) / rdpr)
      : Math.max(cMin, Math.round(zoom * rdpr) / rdpr);
    scale = Math.max(1, Math.floor(c * Math.min(rdpr, WORLD_DPR) + 1e-6));
    // not a whole number of screen pixels per world pixel (zoom 1): drawn bigger and shrunk smoothly, so all the
    // pixels look the same size (stretched, some are twice as big as others: the faces suffer)
    const uneven = !COARSE && RELIEVE.on && c * rdpr - scale > 0.05;
    if (uneven) scale++;
    if (canvas.style.imageRendering !== (uneven ? 'auto' : '')) canvas.style.imageRendering = uneven ? 'auto' : '';
    const vw = Math.ceil(cssW / c), vh = Math.ceil(cssH / c);
    if (canvas.width !== vw * scale || canvas.height !== vh * scale) { canvas.width = vw * scale; canvas.height = vh * scale; }
    canvas.style.width = `${vw * c}px`; canvas.style.height = `${vh * c}px`;
    dpr = scale / c; // canvas px per CSS px (for the pointer)
    const hdpr = Math.min(rdpr, HUD_DPR), hs = c * hdpr;
    const hw = Math.round(cssW * hdpr), hh = Math.round(cssH * hdpr);
    if (hud.width !== hw || hud.height !== hh) { hud.width = hw; hud.height = hh; hud.style.width = `${cssW}px`; hud.style.height = `${cssH}px`; hudDirty = true; }
    if (hudDirty) { hctx.clearRect(0, 0, hw, hh); hudDirty = false; }
    const W = canvas.width, H = canvas.height;
    // until the server says where we are, nothing: no flash of the spawn point before the real place
    if (!myId) { ctx.fillStyle = '#1b1b22'; ctx.fillRect(0, 0, W, H); raf = requestAnimationFrame(frame); return; }
    // the camera follows the player; at the map's edges it stops and the player walks on to the edge
    cam = {
      x: vw >= WORLD_W ? Math.floor((WORLD_W - vw) / 2) : Math.max(0, Math.min(WORLD_W - vw, Math.round(eye.x) - Math.floor(vw / 2))),
      y: vh >= WORLD_H ? Math.floor((WORLD_H - vh) / 2) : Math.max(0, Math.min(WORLD_H - vh, Math.round(eye.y) - 30 - Math.floor(vh / 2))),
    };
    view = { x0: cam.x, y0: cam.y, x1: cam.x + vw, y1: cam.y + vh };
    ctx.imageSmoothingEnabled = false;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = inside ?? '#e6ecf7';
    ctx.fillRect(0, 0, W, H);
    // the time of day (the same for everyone)
    const phase = timeOverride ?? phaseAt(Date.now() + clockOffset), sky = skyAt(phase);
    const tone = (realLight.tone = toneAt(phase)), lit = map?.real ?? null;
    // ground and flat decorations; footprints and fallen snow; the shadows (at night they fade: hardly any sun)
    const sv = { camX: cam.x, camY: cam.y, vw, vh, scale };
    let stx: Statics | null = null;
    const faded: [number, number][] = [];
    if (map) {
      tiled(map.ground).draw(ctx, cam.x, cam.y, vw, vh, scale);
      if (snow) {
        const walkers = self.alt ? [] : [{ id: 'me', x: self.x, y: self.y }];
        for (const p of others.values()) if (!p.alt && inCamera(p)) walkers.push({ id: p.id, x: p.rx, y: p.ry });
        snow.update(dt, now, sv, cssW * cssH * Math.min(rdpr, 2) ** 2, walkers);
        snow.drawGround(ctx, sv, now);
      }
      if (lit) {
        realLight.ground(ctx, sv, lit);
        if (!inside) drawGlints(ctx, sv, map.surface, map.ground.width, tone, now);
        for (const [id, c] of casts) {
          const p = id === 'me' ? { x: self.x, y: self.y } : others.has(id) ? { x: others.get(id)!.rx, y: others.get(id)!.ry } : null;
          if (!p) continue;
          const sx = (Math.round(p.x) - cam.x) * scale, sy = (Math.round(p.y) - cam.y) * scale;
          castOf(ctx, c.pics, p.x, p.y, sx, sy, scale, c.face, c.air, tone, lit, map.lights, now);
          // upside down on the ice (indoors only the furniture is reflected)
          if (inside || c.air > 4 || c.lift > 6) continue;
          let room = 0;
          while (room < 60 && world.isOnIce(p.x, p.y + room + 4)) room += 4;
          drawMirror(ctx, c.pics, sx, sy, scale, c.face, room, 0.24);
        }
        casts.clear();
      }
      ctx.globalAlpha = inside ? 1 : 1 - 0.75 * sky.night;
      if (!lit) tiled(map.shadows).draw(ctx, cam.x, cam.y, vw, vh, scale);
      // the shadows of the food still on the map (they go away with it)
      for (const sp of map.sprites) {
        const fs = sp.foodShadow;
        if (!fs || foodGone.has(FOOD_INDEX.get(sp.o) ?? -1)) continue;
        if (fs[1] > cam.x + vw || fs[1] + fs[0].width < cam.x || fs[2] > cam.y + vh || fs[2] + fs[0].height < cam.y) continue;
        ctx.drawImage(fs[0], (fs[1] - cam.x) * scale, (fs[2] - cam.y) * scale, fs[0].width * scale, fs[0].height * scale);
      }
      ctx.globalAlpha = 1;
      // the still things, all at once (statics.ts); a tree turning see-through leaves the layer
      // (it is drawn by itself, faded) and goes back in once solid again
      stx = staticsOf(map, map.ground.width, map.ground.height, (sp) => isTree(sp.o));
      if (COARSE) stx.keepBulbs = 120;
      for (const i of stx.trees) {
        const it = stx.items[i], sp = it.sp!;
        if (it.x > cam.x + vw || it.x + it.w < cam.x || it.top > cam.y + vh || sp.o.y < cam.y) continue;
        const a = treeAlpha(sp, sp.frames[0], myPose, dt);
        stx.setOut(i, a < 1);
        if (a < 1) faded.push([i, a]);
      }
      stx.layer.draw(ctx, cam.x, cam.y, vw, vh, scale);
      if (lit) realLight.panes(ctx, sv, lit);
    }

    const toScreen = (x: number, y: number) => [(Math.round(x) - cam.x) * scale, (Math.round(y) - cam.y) * scale];
    // what moves or changes, sorted by y (ties: in the order of the map, then the characters); each
    // one followed by the still things in front of it that overlap it (front, clipped to box)
    type D = { y: number; ord: number; draw: () => void; box?: Box; front?: number[] };
    const list: D[] = [];
    const inView = (x: number, y: number) => x > cam.x - 80 && x < cam.x + vw + 80 && y > cam.y - 20 && y < cam.y + vh + 110;
    // bulbs that something moving is drawn under (it is behind them): in the list, after it; the
    // rest all together right after the layer (statics.ts)
    const listed = new Set<Bulb>();
    if (map && stx) {
      const st = stx;
      for (const i of st.moving) {
        const it = st.items[i], sp = it.sp!, o = sp.o, im = spriteFrame(sp, now);
        if (o.food && foodGone.has(FOOD_INDEX.get(o) ?? -1)) continue;
        if (o.x0 > cam.x + vw || o.x0 + im.width * sp.sx < cam.x || o.y0 > cam.y + vh || o.y < cam.y) continue;
        const a = treeAlpha(sp, im, myPose, dt);
        for (const bl of st.bulbsOverItem(i)) listed.add(bl);
        list.push({ y: it.y, ord: it.ord, draw: () => st.drawMoving(ctx, i, im, a, cam.x, cam.y, scale) });
      }
      for (const [i, a] of faded) {
        const it = st.items[i], im = it.sp!.frames[0], [sx, sy] = toScreen(it.x, it.top);
        for (const bl of st.bulbsOverItem(i)) listed.add(bl);
        list.push({ y: it.y, ord: it.ord, box: [it.x, it.top, it.w, it.h], front: st.frontOf(i), draw: () => {
          ctx.globalAlpha = a;
          ctx.drawImage(im, sx, sy, im.width * scale, im.height * scale);
          ctx.globalAlpha = 1;
        } });
      }
    }
    /** A character's box: its whole frame (both ways), the outline, the skates' lift. */
    const charBox = (x: number, y: number): Box => [Math.round(x) - 68, Math.round(y) - 106, 136, 116];
    let ordP = ORD_PEOPLE;
    /** The flames in front of a character, and its eyes over them. */
    const fright = (sx: number, sy: number, face: 1 | -1, pose: PoseName, seed: number, left: number) => {
      drawFire(ctx, 'frente', sx, sy, scale, now, seed, Math.min(1, left / 1200));
      const [, hy] = headCenterOf(pose, face);
      if (left > 500) drawFright(ctx, sx, sy + Math.round(hy - 2) * scale, scale, face, now);
    };
    /** over: flying, over the low things even when they are nearer (a rock, a fence, the hill); trees and houses still cover them. */
    const charItem = (x: number, y: number, draw: () => void, feet = y, over = false): D => {
      const box = charBox(x, feet), ord = ordP++;
      if (over) {
        box[3] += y - feet + 4; // down to the shadow
        for (const bl of stx?.bulbsOver(box, y, ord) ?? []) listed.add(bl);
        let last = y;
        for (const i of stx?.moving ?? []) { const o = stx!.items[i].sp!.o, oy = o.sortY ?? o.y; if (oy >= y && oy < y + (inside ? 100 : 44) && Math.abs(o.x - x) < 24 + o.x - o.x0 && isLow(o, !!inside)) last = Math.max(last, oy + 0.01); }
        return { y: last, ord, box, front: stx?.front(box, y, ord).filter((i) => { const sp = stx!.items[i].sp; return !sp || !isLow(sp.o, !!inside); }), draw };
      }
      if (stx) for (const bl of stx.bulbsOver(box, y, ord)) listed.add(bl);
      return { y, ord, box, front: stx?.front(box, y, ord), draw };
    };
    /** Someone with the legs stretched out (lying back) beside a table: what reaches over it from the hips down (the legs) goes under its top, the rest over it. */
    const pushChar = (x: number, y: number, lift: number, stretched: boolean, draw: () => void, over = false) => {
      const LEGS = 16, foot = y - lift;
      const t = stretched ? world.objects.find((o) => o.mesa && y <= o.y + 2 && foot > o.y0 + 4 && foot - LEGS < o.y && (x < o.mesa[0] ? o.mesa[0] - x : x - o.mesa[0] - o.mesa[2]) > 0 && (x < o.mesa[0] ? o.mesa[0] - x : x - o.mesa[0] - o.mesa[2]) < 60) : undefined;
      if (!t?.mesa) { list.push(charItem(x, y, draw, foot, over)); return; }
      const line = t.sortY ?? t.y, right = x < t.mesa[0];
      const [rx, ry] = toScreen(right ? t.mesa[0] : t.mesa[0] + t.mesa[2] - 90, foot - LEGS), rw = 90 * scale, rh = (LEGS + 12) * scale;
      const cut = (legs: boolean) => () => {
        ctx.save();
        ctx.beginPath();
        if (!legs) ctx.rect(0, 0, W, H);
        ctx.rect(rx, ry, rw, rh);
        ctx.clip('evenodd');
        draw();
        ctx.restore();
      };
      list.push(charItem(x, Math.min(y, line - 0.01), cut(true), foot), charItem(x, Math.max(y, line + 0.2), cut(false), foot));
    };
    /** ground: y on the ground, when it is not y (flying). */
    const people: { id: string; x: number; y: number; ground?: number; name: string; bubbles?: Bubble[]; typing?: Typing; pose: PoseName; st: Status; ui: MenuOpen; pinta?: Painting }[] = [];
    // the little rabbits: everyone sees the same ones (the server's clock moves them); they run from whoever comes close
    if (map) for (const r of conejos.items(world, Date.now() + clockOffset, [[self.x, self.y], ...[...others.values()].map((p): [number, number] => [p.rx, p.ry])])) {
      if (r.box[0] > cam.x + vw || r.box[0] + r.box[2] < cam.x || r.box[1] > cam.y + vh || r.box[1] + r.box[3] < cam.y) continue;
      const ord = ordP++;
      if (stx) for (const bl of stx.bulbsOver(r.box, r.y, ord)) listed.add(bl);
      list.push({ y: r.y, ord, box: r.box, front: stx?.front(r.box, r.y, ord), draw: () => r.draw(ctx, toScreen, scale) });
    }
    // the chairlift and the sleds waiting (with whoever is on them)
    for (const it of mountain.items(now)) {
      if (it.box[0] > cam.x + vw || it.box[0] + it.box[2] < cam.x || it.box[1] > cam.y + vh || it.box[1] + it.box[3] < cam.y) continue;
      const ord = ordP++;
      if (stx) for (const bl of stx.bulbsOver(it.box, it.y, ord)) listed.add(bl);
      list.push({ y: it.y, ord, box: it.box, front: stx?.front(it.box, it.y, ord), draw: () => it.draw(ctx, toScreen, scale) });
    }
    // the easels put on the map, and the one you are about to put
    const easelItem = (x: number, y: number, draw: (sx: number, sy: number) => void) => {
      const box = easelBox(x, y);
      if (box[0] > cam.x + vw || box[0] + box[2] < cam.x || box[1] > cam.y + vh || box[1] + box[3] < cam.y) return;
      const ord = ordP++;
      if (stx) for (const bl of stx.bulbsOver(box, y, ord)) listed.add(bl);
      list.push({ y, ord, box, front: stx?.front(box, y, ord), draw: () => { const [sx, sy] = toScreen(x, y); draw(sx, sy); } });
    };
    // the plates and the food put on the tables or the floor
    for (const s of served) {
      const b = servedBox(s);
      if (!b || b.x > cam.x + vw || b.x + b.im.width < cam.x || b.y > cam.y + vh || b.y + b.im.height < cam.y) continue;
      const ord = ordP++, box: Box = [b.x - 1, b.y - 1, b.im.width + 2, b.im.height + 2];
      list.push({ y: s.y, ord, box, front: stx?.front(box, s.y, ord), draw: () => {
        const [sx, sy] = toScreen(b.x, b.y);
        if (!s.up) { ctx.globalAlpha = 0.22; ctx.fillStyle = '#2a1c24'; ctx.fillRect(sx + 2 * scale, sy + (b.im.height - 2) * scale, (b.im.width - 4) * scale, 3 * scale); ctx.globalAlpha = 1; }
        if (hoverServed === s.id) ctx.drawImage(ringOf(b.im), sx - scale, sy - scale, (b.im.width + 2) * scale, (b.im.height + 2) * scale);
        ctx.drawImage(b.im, sx, sy, b.im.width * scale, b.im.height * scale);
      } });
    }
    // your oven, cooking: only you see it on
    const baking = kitchen.progress(), ovenSp = baking === null ? undefined : useSprites().find((sp) => sp.o.uso === 'horno');
    if (ovenSp) {
      const { o } = ovenSp, im = OVEN_ON[Math.floor(now / 130) % OVEN_ON.length], y = (o.sortY ?? o.y) + 0.01, ord = ordP++, box: Box = [o.x0 - 1, o.y0 - 2, im.width + 2, im.height + 3];
      if (im.complete && im.naturalWidth) list.push({ y, ord, box, front: stx?.front(box, y, ord), draw: () => { const [sx, sy] = toScreen(o.x0, o.y0 - (Math.floor(now / 90) % 3 === 0 ? 1 : 0)); ctx.drawImage(im, sx, sy, im.width * scale, im.height * scale); } });
    }
    // the balls on the floor, what is written on the blackboards, and the points
    for (const b of court.items(now)) {
      if (b.x < cam.x - 12 || b.x > cam.x + vw + 12 || b.y < cam.y - 4 || b.y > cam.y + vh + 50) continue;
      const ord = ordP++;
      list.push({ y: b.y, ord, box: b.box, front: stx?.front(b.box, b.y, ord), draw: () => b.draw(ctx, toScreen, scale) });
    }
    for (const sp of map?.sprites ?? []) {
      const o = sp.o;
      if ((!o.pizarra && !o.marcador) || o.x0 > cam.x + vw || o.x < cam.x - 200 || o.y0 > cam.y + vh || o.y < cam.y) continue;
      const y = (o.sortY ?? o.y) + 0.01, ord = ordP++, box: Box = [o.x0, o.y0, (o.x - o.x0) * 2, o.y - o.y0], cv = o.pizarra && pizarras.small(FOOD_INDEX.get(o)!);
      if (o.pizarra && !cv) continue;
      list.push({ y, ord, box, front: stx?.front(box, y, ord), draw: () => {
        if (o.marcador) { court.drawBoard(ctx, o, toScreen, scale, now); return; }
        const [bx, by, bw, bh] = o.pizarra!, [sx, sy] = toScreen(bx, by);
        ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(cv!, sx, sy, bw * scale, bh * scale);
        ctx.imageSmoothingEnabled = false;
      } });
    }
    for (const e of easels) easelItem(e.x, e.y, (sx, sy) => drawEasel(ctx, sx, sy, scale, !!e.giro, { url: pictureUrl(e.dib) }, now));
    /** The easel in front of someone drawing. */
    const painterEasel = (id: string, x: number, y: number, face: 1 | -1, hoja: boolean, t: number) => {
      const sheet: Sheet = hoja ? { seed: seedOf(id) } : null;
      easelItem(x + PAINT_DX * face, y + 1, (sx, sy) => drawEasel(ctx, sx, sy, scale, face === -1, sheet, t));
    };
    /** A character just drawn: the light on its edge, and its frames for the shadow of the next frame. */
    const lightUp = (id: string, pics: HTMLCanvasElement[], x: number, y: number, sx: number, sy: number, face: 1 | -1, air: number, lift: number, rim: boolean) => {
      casts.set(id, { pics, face, air, lift });
      if (rim) drawRim(ctx, pics, sx, sy, scale, face, litBy(x, y, tone, lit!, map!.lights));
    };
    for (const p of others.values()) {
      if (mountain.hides(p.id, now)) {
        const at = mountain.placeOf(p.id, now);
        if (at && inView(at.x, at.y)) people.push({ id: p.id, x: at.x, y: at.y, name: p.name, bubbles: p.bubbles, typing: p.typing, pose: 'sit', st: p.st, ui: !!p.ui });
        continue;
      }
      if (!inView(p.rx, p.ry)) continue;
      const lift = liftOf(p.rx, p.ry, p.anim) + p.air, [sx, sy] = toScreen(p.rx, p.ry - lift);
      const eat = eatTick(p, false, p.anim, p.rx, p.ry, p.animator.face, now);
      const thr = throwTick(p, p.rx, p.ry, p.animator.face, now);
      const guitar = guitarPose(p, p.anim, p.animator, p.rx !== p.x || p.ry !== p.y, now);
      if (guitar) void loadNotes(p.food);
      const gest = gestureNow(p, p.anim, now);
      const paints = !!p.pinta && p.anim === 'idle';
      if (paints) { if (p.cara) p.animator.face = p.cara; painterEasel(p.id, p.rx, p.ry, p.animator.face, !!p.hoja, now); }
      const burning = (p.fire ?? 0) > now, mix = paints || thr || eat || gest?.pose || guitar ? null : (burning ? null : schoolPose(p.food, openBook(p.food, p.ui), p.animator, now)) ?? carryPose(p.food, burning, p.animator, now);
      const pose = paints ? paintPose(seedOf(p.id), now) : thr ?? eat?.pose ?? gest?.pose ?? guitar ?? mix?.pose ?? p.animator.pose(now);
      const sk = !p.alt && skating(p.rx, p.ry, pose);
      const look0 = gestureFace(faceNow(p.blink.face(p.appearance, p.ex, now), !!p.sleep, eat?.mouth), gest, p.cry, now);
      // in flames the eyes are covered: the same face all the time, so that hardly any picture has to be made
      const look = inAir(p, burning && mix?.legs ? { noShadow: sk, legs: mix.legs, both: mix.both } : sk || lift || guitar || mix?.legs ? { ...look0, noShadow: sk || lift > 0, item: guitar ? p.food! : undefined, ...(mix?.legs && { legs: mix.legs, both: mix.both }) } : look0);
      const held = paints || burning ? null : heldNow(p, eat), ball = !paints && p.food === SNOWBALL && !p.throwing;
      // the player you clicked: a thick white outline
      const picked = social.selected === p.id;
      pushChar(p.rx, p.ry, lift, p.anim === 'lie', () => {
        const by = sk ? sy - LIFT * scale : sy;
        if (p.alt) drawFlyShadow(ctx, p, sx, sy + lift * scale, scale);
        if (sk) { drawSkateShadow(ctx, sx, sy, scale); drawBlades(ctx, mix?.legs ?? pose, sx, by, scale, p.animator.face); }
        if (picked) drawCharacterOutline(ctx, p.appearance, pose, sx, by, scale, p.animator.face, p.hf, p.g, look);
        if (burning) drawFire(ctx, 'atras', sx, by, scale, now, seedOf(p.id) % 7, Math.min(1, ((p.fire ?? 0) - now) / 1200));
        drawCharacter(ctx, p.appearance, pose, sx, by, scale, p.animator.face, p.hf, burning ? 0 : p.g, look);
        if (lit) lightUp(p.id, framesOf(p.appearance, pose, p.hf, burning ? 0 : p.g, look), p.rx, p.ry, sx, by, p.animator.face, p.air, lift, !COARSE || picked);
        if (held) drawHeldFood(ctx, held, eat?.bites ?? 0, pose, sx, by, scale, p.animator.face, eat?.atMouth, mix?.legs && mixShift(pose, mix.legs));
        if (isSchool(p.food) && !paints && !burning && !thr) drawSchool(ctx, p.food, openBook(p.food, p.ui), p.appearance, pose, getFrame(p.appearance, pose, p.hf, p.g, look, true), sx, by, scale, p.animator.face, now + seedOf(p.id) * 37, p.rx !== p.x || p.ry !== p.y, mix?.legs && mixShift(pose, mix.legs));
        if (burning) fright(sx, by, p.animator.face, p.animator.pose(now), seedOf(p.id) % 7, (p.fire ?? 0) - now);
        if (ball) drawHeldSnowball(ctx, pose, sx, by, scale, p.animator.face);
        if (paints) drawBrush(ctx, pose, sx, by, scale, p.animator.face);
      }, p.air > 12);
      people.push({ id: p.id, x: p.rx, y: p.ry - lift, ground: p.ry, name: p.name, bubbles: p.bubbles, typing: p.typing, pose, st: p.st, ui: p.ui ?? false, pinta: p.pinta });
    }
    if (mountain.hides(myId, now)) people.push({ id: 'me', x: eye.x, y: eye.y, name: me.name, bubbles: self.bubbles, typing: self.typing, pose: 'sit', st: myStatus, ui: inMenu });
    else {
      const lift = liftOf(self.x, self.y, self.anim) + self.air, [sx, sy] = toScreen(self.x, self.y - lift);
      const pose = myPose;
      const g = self.g, look = gestureFace(faceNow(blink.face(me.appearance, self.ex, now), self.sleep, myEat?.mouth), myGesture, self.cry, now);
      const held = heldNow(self, myEat), bites = myEat?.bites ?? 0, atMouth = myEat?.atMouth;
      const sk = !self.alt && skating(self.x, self.y, pose), ball = self.food === SNOWBALL && !self.throwing;
      const lookS = inAir(self, self.fire > now && myMix?.legs ? { noShadow: sk, legs: myMix.legs, both: myMix.both } : sk || lift || myGuitar || myMix?.legs ? { ...look, noShadow: sk || lift > 0, item: myGuitar ? self.food! : undefined, ...(myMix?.legs && { legs: myMix.legs, both: myMix.both }) } : look);
      const burning = self.fire > now;
      if (self.pinta) painterEasel(myId, self.x, self.y, animator.face, self.hoja, self.pinta === 2 ? 40_000 : now);
      ordP = ORD_PEOPLE * 2;
      pushChar(self.x, self.y, lift, self.anim === 'lie', () => {
        const by = sk ? sy - LIFT * scale : sy;
        if (self.alt) drawFlyShadow(ctx, self, sx, sy + lift * scale, scale);
        if (sk) { drawSkateShadow(ctx, sx, sy, scale); drawBlades(ctx, myMix?.legs ?? pose, sx, by, scale, animator.face); }
        if (burning) drawFire(ctx, 'atras', sx, by, scale, now, 1, Math.min(1, (self.fire - now) / 1200));
        drawCharacter(ctx, me.appearance, pose, sx, by, scale, animator.face, self.hf, burning ? 0 : g, lookS);
        if (lit) lightUp('me', framesOf(me.appearance, pose, self.hf, burning ? 0 : g, lookS), self.x, self.y, sx, by, animator.face, self.air, lift, true);
        if (held && !burning) drawHeldFood(ctx, held, bites, pose, sx, by, scale, animator.face, atMouth, myMix?.legs && mixShift(pose, myMix.legs));
        if (isSchool(self.food) && !self.pinta && !burning && !myThrow) drawSchool(ctx, self.food, openBook(self.food, nota.isOpen() && 'cuaderno'), me.appearance, pose, getFrame(me.appearance, pose, self.hf, g, lookS, true), sx, by, scale, animator.face, now, !still, myMix?.legs && mixShift(pose, myMix.legs));
        if (burning) fright(sx, by, animator.face, animator.pose(now), 1, self.fire - now);
        if (ball) drawHeldSnowball(ctx, pose, sx, by, scale, animator.face);
        if (self.pinta) drawBrush(ctx, pose, sx, by, scale, animator.face);
      }, self.air > 12);
      people.push({ id: 'me', x: self.x, y: self.y - lift, ground: self.y, name: me.name, bubbles: self.bubbles, typing: self.typing, pose, st: myStatus, ui: inMenu, pinta: self.pinta });
    }
    const bulbs: Bulb[] = [];
    if (map && stx) {
      const st = stx;
      for (const gl of map.garlands) {
        if (Math.max(gl.ax, gl.bx) < cam.x || Math.min(gl.ax, gl.bx) > cam.x + vw || Math.max(gl.ay, gl.by) + 40 < cam.y || Math.min(gl.ay, gl.by) > cam.y + vh) continue;
        for (const piece of garlandPieces(gl)) {
          const bl = st.bulbOf.get(piece);
          if (!bl) continue;
          if (listed.has(bl)) list.push({ y: bl.y, ord: bl.ord, draw: () => st.drawBulbs(ctx, [bl], cam.x, cam.y, scale, now) });
          else bulbs.push(bl);
        }
      }
      st.drawBulbs(ctx, bulbs, cam.x, cam.y, scale, now, [vw, vh]);
    }
    list.sort((a, b) => a.y - b.y || a.ord - b.ord);
    for (const d of list) {
      d.draw();
      if (stx && d.front?.length) stx.redraw(ctx, d.front, d.box!, cam.x, cam.y, scale);
    }
    voteFx.draw(ctx, toScreen, scale, now);
    // the kitchen's thing under the pointer: a white line around it
    if (hoverUse && lastPointer !== 'mouse' && now > markUntil) hoverUse = null;
    const marked = hoverUse && !kitchen.isOpen() && !nota.isOpen() && !pizarras.isOpen() ? useSprites().find((sp) => sp.o === hoverUse) : undefined;
    if (marked) { const im = marked.frames[0], [sx, sy] = toScreen(marked.o.x0 - 1, marked.o.y0 - 1); ctx.drawImage(ringOf(im), sx, sy, (im.width + 2) * scale, (im.height + 2) * scale); }
    // the easel in your hands: over everything, green or red
    if (placing) { const [sx, sy] = toScreen(placing.x, placing.y); drawGhost(ctx, sx, sy, scale, placing.giro, { url: pictureUrl(placing.id) }, placing.ok, now); }
    // the falling snow, over the whole world (before the night's lightmap: dark, except near a light)
    snow?.drawAir(ctx, sv, now);
    // crumbs falling from a mouth, and the z's of whoever sleeps (in the world: the night darkens them too)
    crumbs.draw(ctx, toScreen, scale, now);
    // snowballs in the air and their bursts: over the map, the objects and the players
    snowFx.draw(ctx, toScreen, scale, now, [self.x, self.y]);
    court.drawAir(ctx, toScreen, scale, now, [self.x, self.y]);
    // where your throw would go
    const aiming = aimNow();
    if (aiming) { if (still && Math.abs(aiming.x - self.x) > 6) animator.turn(aiming.x - self.x); const f: 1 | -1 = aiming.x < self.x ? -1 : 1, [hx, hy] = handPoint('throw2', f); court.drawAim(ctx, aiming, [self.x + hx, self.y + hy], self.y, toScreen, scale, now, !!aimTouch); }
    // the puff of smoke of a change of look
    smoke.draw(ctx, toScreen, scale, now);
    for (const p of others.values()) if ((p.sleep || p.zzz.busy) && inView(p.rx, p.ry))
      p.zzz.draw(ctx, !!p.sleep, p.animator.pose(now), p.rx, p.ry - p.air, p.animator.face, toScreen, scale, now);
    myZzz.draw(ctx, self.sleep, myPose, self.x, self.y - self.air, animator.face, toScreen, scale, now);
    for (const p of others.values()) if ((tuning(p, now) || p.tunes.busy) && inView(p.rx, p.ry))
      p.tunes.draw(ctx, tuning(p, now), p.animator.pose(now), p.rx, p.ry - p.air, p.animator.face, toScreen, scale, now);
    myTunes.draw(ctx, tuning(self, now), myPose, self.x, self.y - self.air, animator.face, toScreen, scale, now);
    // night and lights over the whole scene (names and bubbles go on top, unlit)
    if (map) {
      const near = (l: Light) => l.x + l.r * 2 > cam.x - 48 && l.x - l.r * 2 < cam.x + vw + 48 && l.y + l.r * 2 > cam.y - 48 && l.y - l.h - l.r * 2 < cam.y + vh + 48;
      cycleBulbs(map.bulbs, now);
      const nightOn = inside ? 0 : lit ? lightsOn(sky) * Math.max(0, tone.lamps * 2 - 1) : lightsOn(sky);
      fireflies.update(now, { x0: cam.x, y0: cam.y, x1: cam.x + vw, y1: cam.y + vh }, nightOn);
      const lights: Light[] = [...map.lights.filter(near), ...fireflies.lights(now, nightOn)];
      const shine = (l: Light) => ('a' in l ? (l as Light & { a: number }).a : l.kind === 'bulb' ? 0.7 * bulbOn((l as Light & { i: number }).i, now) : 1);
      if (lit) {
        // each character is seen a little better than the night around; an angel's halo gives light
        for (const [x, y, a, air] of [[self.x, self.y, me.appearance, self.air] as const, ...[...others.values()].map((p) => [p.rx, p.ry, p.appearance, p.air] as const)])
          if (near({ x, y, r: 60, h: 40 } as Light)) lights.push(...ownLight(x, y, air, a.head.id === ANGEL));
        realLight.light(ctx, sv, lit, lights, now, shine, map.bulbs);
        // the garlands' bulbs shine by themselves, over the darkness
        if (!COARSE && tone.lamps > 0.3) stx?.drawBulbs(ctx, bulbs.filter((b) => !b.occ.length), cam.x, cam.y, scale, now);
      } else lighting.apply(ctx, { camX: cam.x, camY: cam.y, vw, vh, scale }, lights, sky, now, shine, map.bulbs);
      // fireflies over everything, glowing in the dark
      fireflies.draw(ctx, toScreen, scale, now, nightOn);
      // the Christmas tree's baubles and star shine by themselves (over the darkness), twinkling
      const on = lightsOn(sky);
      if (on > 0) {
        // characters standing in front of the tree hide its lights (roughly: their box)
        const front = people.map((p) => [p.x - 10, p.y - headTopOf(p.pose) - 2, p.x + 10, p.y + 2, p.ground ?? p.y]);
        const hidden = (gw: { oy: number }, x: number, y: number) => front.some(([a, b, c, d, py]) => py > gw.oy && x >= a && x <= c && y >= b && y <= d);
        if (COARSE) drawGlows(ctx, map.glows, front, cam.x, cam.y, vw, vh, scale, now, on);
        else for (const gw of map.glows) {
          const [x, y] = [gw.px[0], gw.px[1]];
          if (x < cam.x - 4 || x > cam.x + vw + 4 || y < cam.y - 4 || y > cam.y + vh + 4) continue;
          ctx.globalAlpha = on * (gw.star ? 1 : 0.35 + 0.65 * bulbOn(gw.i, now));
          ctx.fillStyle = gw.fill;
          // nobody in front of it: all its pixels in one go (one path, world px scaled to the screen)
          const gp = glowPath(gw);
          if (gp && !front.some(([a, b, c, d, py]) => py > gw.oy && gp.x0 <= c && gp.x1 >= a && gp.y0 <= d && gp.y1 >= b)) {
            ctx.setTransform(scale, 0, 0, scale, -cam.x * scale, -cam.y * scale);
            ctx.fill(gp.path);
            ctx.setTransform(1, 0, 0, 1, 0, 0);
            continue;
          }
          for (let k = 0; k < gw.px.length; k += 2) {
            if (hidden(gw, gw.px[k], gw.px[k + 1])) continue;
            const [sx, sy] = toScreen(gw.px[k], gw.px[k + 1]);
            ctx.fillRect(sx, sy, scale, scale);
          }
        }
        ctx.globalAlpha = 1;
      }
    }

    // name tags + chat bubbles (on the HUD canvas: hs HUD px per world px)
    const toHud = (x: number, y: number) => [Math.round((Math.round(x) - cam.x) * hs), Math.round((Math.round(y) - cam.y) * hs)];
    // (only cleared and drawn when there is something on it: an untouched canvas costs the phone nothing)
    hctx.imageSmoothingEnabled = false;
    // the bubbles' pixels grow with the zoom (never smaller than 2 screen pixels)
    const bu = Math.max(Math.round(2 * hdpr), Math.round(hs * 0.75));
    const nameSize = Math.max(Math.round(13 * hdpr), Math.round(hs * 5));
    for (const p of people) {
      const headTop = headTopOf(p.pose) + 2;
      const [sx, sy0] = toHud(p.x, p.y - headTop);
      const sy = sy0 - 6 * hdpr;
      const named = showNames || p.id === hoverId || p.id === social.selected;
      if (named) {
        // the name grows with the zoom, like the bubbles
        hctx.font = `bold ${nameSize}px "Segoe UI", sans-serif`;
        hctx.textAlign = 'center';
        hctx.lineWidth = Math.max(3 * hdpr, nameSize / 4.5); hctx.strokeStyle = '#000'; hctx.fillStyle = '#fff';
        hctx.strokeText(p.name, sx, sy); hctx.fillText(p.name, sx, sy);
      }
      // over the name: the status (away, busy: only with the name, like on hover) and the menu icon
      // (in the editor or the expressions: always, they may not be looking)
      const marks = [named && p.st !== 'online' ? STATUS_ICON[p.st] : null, p.ui ? (p.ui === 'cocina' ? COOK_ICON : p.ui === 'pizarra' ? CHALK_ICON : p.ui === 'cuaderno' ? BOOK_ICON : MENU_ICON) : null, p.pinta ? BRUSH_ICON : null, p.pinta === 2 ? EYE_ICON : null].filter((m): m is HTMLCanvasElement => !!m);
      if (named || marks.length || p.typing || p.bubbles?.some((b) => b.until > now)) hudDirty = true;
      let by = sy - (named ? nameSize + 4 * hdpr : 2 * hdpr);
      if (marks.length) {
        const gap = 2 * bu, w = marks.reduce((t, m) => t + m.width * bu, 0) + gap * (marks.length - 1);
        let mx = Math.round(sx - w / 2), my2 = 0;
        const mh = Math.max(...marks.map((m) => m.height)) * bu;
        if (p.pinta) by -= 2 * bu;
        // drawing: over a dark box, so that it is seen on the snow
        if (p.pinta) { hctx.fillStyle = BUBBLE_BG; pixelBox(hctx, mx - 2 * bu, Math.round(by - mh) - 2 * bu, w + 4 * bu, mh + 4 * bu, bu); my2 = 2 * bu; }
        for (const m of marks) {
          hctx.drawImage(m, mx, Math.round(by - mh + (mh - m.height * bu) / 2), m.width * bu, m.height * bu);
          mx += m.width * bu + gap;
        }
        by -= mh + 2 * hdpr + my2;
      }
      // a message stays up for a while; with none, the dots while writing
      // the stack: the newest message at the bottom (with the tail), older ones above; while writing,
      // the dots go at the bottom. Each one fades out on its own when its time is up.
      let bottom = by;
      if (p.typing) bottom -= drawTyping(hctx, sx, bottom, bu, p.typing === 'w', now) + bu;
      const live = (p.bubbles ?? []).filter((b) => b.until > now);
      for (let i = live.length - 1; i >= 0; i--) {
        const b = live[i];
        hctx.globalAlpha = Math.min(1, (b.until - now) / BUBBLE_FADE);
        bottom -= drawBubble(hctx, b.text, sx, bottom, bu, b.w, !p.typing && i === live.length - 1, b.rank, now) + bu;
        hctx.globalAlpha = 1;
      }
    }
    // an easel under the pointer: whose it is; and your easel's options over it
    const he = hoverEasel && easels.find((e) => e.id === hoverEasel);
    if (he) {
      const [sx, sy] = toHud(he.x, he.y - 60);
      hudDirty = true;
      hctx.font = `bold ${nameSize}px "Segoe UI", sans-serif`; hctx.textAlign = 'center';
      hctx.lineWidth = Math.max(3 * hdpr, nameSize / 4.5); hctx.strokeStyle = '#000'; hctx.fillStyle = '#fff';
      const whose = tr(`Dibujo de ${he.due}`); hctx.strokeText(whose, sx, sy); hctx.fillText(whose, sx, sy);
    }
    // the kitchen: what the pointer is over, and how long your oven still needs
    const label = (say: string, x: number, y: number) => {
      const text = tr(say);
      let [sx, sy] = toHud(x, y);
      hudDirty = true;
      hctx.font = `bold ${nameSize}px "Segoe UI", sans-serif`; hctx.textAlign = 'center';
      hctx.lineWidth = Math.max(3 * hdpr, nameSize / 4.5); hctx.strokeStyle = '#000'; hctx.fillStyle = '#fff';
      // never cut by the edge of the screen
      const half = hctx.measureText(text).width / 2 + 6 * hdpr;
      sx = Math.max(half, Math.min(hw - half, sx)); sy = Math.max(nameSize + 4 * hdpr, sy);
      hctx.strokeText(text, sx, sy); hctx.fillText(text, sx, sy);
    };
    // a throw's text over whoever lost the ball
    if (court.drawPops(hctx, (id) => { const p = people.find((q) => q.id === (id === myId ? 'me' : id)); return p ? toHud(p.x, p.y - headTopOf(p.pose) - 4) : null; }, Math.max(18 * hdpr, hs * 9), now)) hudDirty = true;
    if (marked) label((USE_NAMES[marked.o.uso!] ?? useName(marked.o.uso!)) + (lastPointer === 'mouse' ? '' : ' · toca otra vez'), marked.o.x0 + marked.frames[0].width / 2, marked.o.y0 - 4);
    const overPlate = hoverServed ? served.find((s) => s.id === hoverServed) : undefined, plateBox = overPlate && servedBox(overPlate);
    if (overPlate && plateBox) { const t = foodName(overPlate.n).replace(/^(una?|unos|unas) /, ''); label(t[0].toUpperCase() + t.slice(1), overPlate.x, plateBox.y - 3); }
    if (ovenSp && baking !== null) {
      const w = 60, [bx, by] = toHud(ovenSp.o.x - w / 2, ovenSp.o.y0 - 12), [ex] = toHud(ovenSp.o.x + w / 2, 0), hh2 = Math.max(6, Math.round(6 * hs)), u = Math.max(1, Math.round(hs));
      hudDirty = true;
      hctx.fillStyle = '#1b1220'; hctx.fillRect(bx - u * 2, by - u * 2, ex - bx + u * 4, hh2 + u * 4);
      hctx.fillStyle = '#ffffff'; hctx.fillRect(bx - u, by - u, ex - bx + u * 2, hh2 + u * 2);
      hctx.fillStyle = '#3a2b38'; hctx.fillRect(bx, by, ex - bx, hh2);
      // red, then yellow in the middle, then green
      hctx.fillStyle = `hsl(${Math.round(baking * 125)} 78% 48%)`; hctx.fillRect(bx, by, Math.round((ex - bx) * baking), hh2);
    }
    // someone on fire near you is heard
    let burnVol = self.fire > now ? 0.7 : 0;
    for (const p of others.values()) if ((p.fire ?? 0) > now) burnVol = Math.max(burnVol, 0.5 * volumeAt(Math.hypot(p.rx - self.x, p.ry - self.y)));
    if (burnVol > 0.02) { fireSound ??= loopCook('fuego', burnVol); fireSound.volume(burnVol); } else if (fireSound) { fireSound.stop(); fireSound = null; }
    if (menuEasel && !easelMenu.classList.contains('hidden')) {
      easelMenu.style.left = `${Math.round((menuEasel.x - cam.x) * c)}px`; easelMenu.style.top = `${Math.round((menuEasel.y - 58 - cam.y) * c)}px`;
    }
    raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);

  return () => {
    kicked = true; // a late message does nothing
    holdUpdates(null); clearInterval(restartTimer);
    if (myId) savePos();
    pizarras.clear(); nota.stop(); table?.stop(); barSize.disconnect(); kitchen.stop(); fireSound?.stop();
    clearTimeout(travelTimer);
    cancelAnimationFrame(raf);
    ws.close();
    mountain.stop();
    music.stop();
    settingsBg?.remove();
    social.stop();
    window.removeEventListener('keydown', onActive, true);
    window.removeEventListener('pointerdown', onActive, true);
    window.removeEventListener('pointerup', onActive, true);
    window.removeEventListener('touchend', onActive, true);
    document.removeEventListener('visibilitychange', onVisible);
    window.removeEventListener('pagehide', onLeave);
    window.removeEventListener('wheel', onActive, true);
    window.removeEventListener('keydown', onKey);
    window.removeEventListener('keyup', onKey);
    window.removeEventListener('blur', onBlur);
  };
}

// ---------------- chat bubbles: see-through dark boxes of square pixels over the head
const BUBBLE_BG = 'rgba(50,52,60,0.78)';
const PINK = '#ff9fd2';

/** A box with stepped corners. The pieces never overlap, so the see-through color stays even. */
function pixelBox(ctx: CanvasRenderingContext2D, x0: number, y0: number, w: number, hgt: number, u: number) {
  ctx.fillRect(x0 + 2 * u, y0, w - 4 * u, u);
  ctx.fillRect(x0 + u, y0 + u, w - 2 * u, u);
  ctx.fillRect(x0, y0 + 2 * u, w, hgt - 4 * u);
  ctx.fillRect(x0 + u, y0 + hgt - 2 * u, w - 2 * u, u);
  ctx.fillRect(x0 + 2 * u, y0 + hgt - u, w - 4 * u, u);
}

/**
 * Under the box, pointing at the head: a small pointed tail, or for a whisper a dashed line with a V
 * in the middle. cx is the left edge of the middle bubble pixel column.
 */
function bubbleTail(ctx: CanvasRenderingContext2D, cx: number, x0: number, w: number, bottom: number, u: number, whisper: boolean) {
  if (!whisper) {
    ctx.fillRect(cx - 2 * u, bottom, 5 * u, u);
    ctx.fillRect(cx - u, bottom + u, 3 * u, u);
    ctx.fillRect(cx, bottom + 2 * u, u, u);
    return;
  }
  const y = bottom + u;
  // dashes of 4 pixels with a 1 pixel gap, from the V out to the box's edges
  for (let end = cx - u; end > x0 + u; end -= 5 * u) {
    const a = Math.max(x0 + u, end - 4 * u);
    ctx.fillRect(a, y, end - a, u);
  }
  for (let a = cx + 2 * u; a < x0 + w - u; a += 5 * u) ctx.fillRect(a, y, Math.min(4 * u, x0 + w - u - a), u);
  ctx.fillRect(cx - u, y + u, u, u);
  ctx.fillRect(cx + u, y + u, u, u);
  ctx.fillRect(cx, y + 2 * u, u, u);
}

/**
 * A message over the head (bottom: the box's lower edge; u: one bubble pixel on screen), in the
 * chat's pixel font. Whispers: pink letters and the dashed tail.
 */
/** The ranks' boxes. Green: light at the top, deep below, a shine line. Galaxy: deep purple to violet, a pink glow and a few stars. */
function rankFill(ctx: CanvasRenderingContext2D, rank: Rank, x0: number, y0: number, w: number, hgt: number, u: number, seed: number, now: number) {
  if (rank === 'supporter') {
    const g = ctx.createLinearGradient(0, y0, 0, y0 + hgt);
    g.addColorStop(0, 'rgba(168,240,170,0.95)'); g.addColorStop(0.45, 'rgba(64,192,96,0.95)'); g.addColorStop(1, 'rgba(22,128,62,0.95)');
    ctx.fillStyle = g;
    pixelBox(ctx, x0, y0, w, hgt, u);
    ctx.fillStyle = 'rgba(230,255,230,0.55)';
    ctx.fillRect(x0 + 2 * u, y0 + u, w - 4 * u, u);
    // a glint that crosses now and then
    const k = ((now / 2600 + seed % 7 / 7) % 1) * 1.6 - 0.3;
    if (k > 0 && k < 1) { ctx.fillStyle = 'rgba(240,255,240,0.5)'; const gx = x0 + Math.round(k * (w - 4 * u) / u) * u; ctx.fillRect(gx, y0 + u, 2 * u, hgt - 2 * u); }
    return '#06331a';
  }
  const g = ctx.createLinearGradient(x0, y0, x0 + w, y0 + hgt);
  g.addColorStop(0, 'rgba(28,14,70,0.94)'); g.addColorStop(0.4, 'rgba(78,30,128,0.94)'); g.addColorStop(0.7, 'rgba(140,60,196,0.94)'); g.addColorStop(1, 'rgba(52,32,140,0.94)');
  ctx.fillStyle = g;
  pixelBox(ctx, x0, y0, w, hgt, u);
  const neb = ctx.createRadialGradient(x0 + w * 0.7, y0 + hgt * 0.3, 0, x0 + w * 0.7, y0 + hgt * 0.3, Math.max(w, hgt) * 0.5);
  neb.addColorStop(0, 'rgba(255,120,215,0.35)'); neb.addColorStop(1, 'rgba(255,120,215,0)');
  ctx.fillStyle = neb;
  ctx.fillRect(x0 + 2 * u, y0 + 2 * u, w - 4 * u, hgt - 4 * u);
  // stars on the bubble's pixels, each twinkling at its own pace
  let r = seed || 1;
  const rnd = () => ((r = (r * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
  const cols = Math.round(w / u), rows = Math.round(hgt / u), n = Math.max(3, Math.round(cols * rows / 70));
  for (let i = 0; i < n; i++) {
    const sx = 1 + Math.floor(rnd() * (cols - 2)), sy = 1 + Math.floor(rnd() * (rows - 2)), ph = rnd() * 6.28;
    ctx.fillStyle = `rgba(255,255,255,${(0.35 + 0.45 * Math.sin(now / 420 + ph) ** 2).toFixed(2)})`;
    ctx.fillRect(x0 + sx * u, y0 + sy * u, u, u);
  }
  return '#fff';
}

function drawBubble(ctx: CanvasRenderingContext2D, text: string, x: number, bottom: number, u: number, whisper: boolean, tail: boolean, rank?: Rank, now = 0): number {
  const lines = wrapText(ctx, text, u, 110);
  const widths = lines.map((l) => textUnits(ctx, l, u) - 1);
  // an odd number of bubble pixels wide (4 of space each side), so the tail sits in the middle
  const half = Math.ceil((Math.max(...widths) + 8 - 1) / 2);
  const w = (2 * half + 1) * u;
  const hgt = (lines.length * (FONT_LINE + 1) + 2) * u;
  const cx = Math.round(x) - Math.floor(u / 2);
  const x0 = cx - half * u, y0 = Math.round(bottom) - hgt;
  let ink = whisper ? PINK : '#fff';
  if (rank) {
    let seed = 7;
    for (const ch of text) seed = (seed * 31 + ch.charCodeAt(0)) & 0xffff;
    ink = rankFill(ctx, rank, x0, y0, w, hgt, u, seed, now);
    // the tail in the box's lower color
    ctx.fillStyle = rank === 'supporter' ? 'rgba(22,128,62,0.95)' : 'rgba(100,44,170,0.94)';
  } else {
    ctx.fillStyle = BUBBLE_BG;
    pixelBox(ctx, x0, y0, w, hgt, u);
  }
  if (tail) bubbleTail(ctx, cx, x0, w, y0 + hgt, u, whisper);
  ctx.fillStyle = ink;
  lines.forEach((l, i) => {
    // each line centered, on whole bubble pixels
    const lx = cx - Math.floor((widths[i] - 1) / 2) * u;
    drawText(ctx, l, lx, y0 + (1 - FONT_TOP + i * (FONT_LINE + 1)) * u, u);
  });
  return hgt;
}

/** Writing a message: three dots that light up and hop one after the other (pink for a whisper). */
function drawTyping(ctx: CanvasRenderingContext2D, x: number, bottom: number, u: number, whisper: boolean, now: number): number {
  const d = 3 * u, gap = 2 * u;
  const half = 9; // 19 bubble pixels wide: 3 pixels of space, dots of 3 with 2 between
  const w = (2 * half + 1) * u, hgt = 11 * u;
  const cx = Math.round(x) - Math.floor(u / 2);
  const x0 = cx - half * u, y0 = Math.round(bottom) - hgt;
  ctx.fillStyle = BUBBLE_BG;
  pixelBox(ctx, x0, y0, w, hgt, u);
  bubbleTail(ctx, cx, x0, w, y0 + hgt, u, whisper);
  const step = Math.floor(now / 220) % 4; // 0..2: that dot is lit; 3: a short rest
  for (let i = 0; i < 3; i++) {
    const on = i === step;
    ctx.fillStyle = on ? (whisper ? PINK : '#fff') : (whisper ? '#9c6a86' : '#8e9199');
    ctx.fillRect(x0 + 3 * u + i * (d + gap), y0 + 4 * u - (on ? u : 0), d, d);
  }
  return hgt;
}
