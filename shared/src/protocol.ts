import type { Anim, Appearance, Expression } from './character.ts';
import type { BagClientMsg, BagServerMsg, Painting } from './mochila.ts';
import type { CookClientMsg, CookServerMsg } from './cocina.ts';
import type { SchoolClientMsg, SchoolServerMsg } from './escuela.ts';
import type { LiftClientMsg, LiftServerMsg, RaceClientMsg, RaceServerMsg } from './trineos.ts';

export const NET_ANIMS: readonly Anim[] = ['idle', 'walk', 'run', 'sit', 'lie', 'skate'];

/** What a player shows to others: online shows nothing, away a moon, busy a red circle. */
export type Status = 'online' | 'away' | 'busy';
export const STATUSES: readonly Status[] = ['online', 'away', 'busy'];

/** A special player card (server/rangos.json); none = the basic one. */
export type Rank = 'supporter' | 'tiktoker';

/** The gestures played once: wave the hand, nod (yes), shake the head (no). */
export type Gesture = 'saludar' | 'si' | 'no';
export const GESTURES: readonly Gesture[] = ['saludar', 'si', 'no'];

/** Busy with a window: some menu, or something of the kitchen (another icon over the head), at the blackboard, or with a notebook open. */
export type MenuOpen = boolean | 'cocina' | 'pizarra' | 'cuaderno';
export interface PlayerState {
  id: string;
  /** The map they are on (map.gen.ts MAPS): only those on the same one see each other. */
  mapa: string;
  name: string;
  appearance: Appearance;
  x: number;
  y: number;
  anim: Anim;
  /** Head turned to the other side (H). */
  hf: boolean;
  /** Where the pupils look (0 center ... 8, see GAZES in character.ts). */
  g: number;
  /** The face expression shown (null = the character's own face). */
  ex: Expression | null;
  st: Status;
  /** The account's public key (an opaque hash), or null for guests: only accounts have friends. */
  fid: string | null;
  rank?: Rank;
  /** In a menu (the editor or the expressions): an icon over the head says they may not be looking. */
  ui?: MenuOpen;
  /** Asleep (/zzz): eyes closed and z's over the head, until they move or write something else. */
  sleep?: boolean;
  /** Crying (an action that stays on until they turn it off). */
  cry?: boolean;
  /** In the air, with their wings (only outside; see vuelo.ts). */
  fly?: boolean;
  /** Drawing: an easel in front of them. cara: the side they face; hoja: the sheet has something drawn. */
  pinta?: Painting; cara?: 1 | -1; hoja?: boolean;
  /** What the hand holds: a food (its name in assets/sprites/comida/), SNOWBALL, an instrument, or nothing. */
  food?: string | null;
  /** On fire until then (ms since 1970, the server's clock): a mistake in the kitchen. */
  fuego?: number;
}

/** A friend (or someone asking to be one), with the character they last played. */
export interface FriendInfo {
  fid: string;
  name: string;
  appearance: Appearance;
  /** Their player id while they are connected, else null (offline). */
  id: string | null;
  st: Status;
  /** Last time they were seen connected (ms since 1970). */
  seen: number;
  /** The map they are on while connected (mapa, cafeteria, cima...). */
  mapa?: string;
  rank?: Rank;
  /** What you wrote about this friend, and whether they are pinned on top of your list (only you see both). */
  note?: string;
  pin?: boolean;
}

export type ClientMsg =
  /** at: where this player was when they left (their character doesn't always start at the spawn point). */
  | { t: 'getSocial' }
  /** Makes a snowball (only standing on snow): it goes in the hand. */
  | { t: 'snowball' }
  /** Throws the snowball in the hand to the ground point (x, y). */
  | { t: 'throw'; x: number; y: number }
  /** bolsa: a guest's secret key to their backpack (an account's goes with the account). */
  | { t: 'hello'; token?: string; name: string; appearance: Appearance; at?: [number, number]; mapa?: string; bolsa?: string; vuela?: boolean }
  /** Stepped on a door that leads to this map: the server answers with 'map'. */
  | { t: 'enter'; mapa: string }
  | { t: 'move'; x: number; y: number; anim: Anim; hf?: boolean; g?: number; ex?: Expression | null }
  | { t: 'look'; name: string; appearance: Appearance }
  | { t: 'chat'; text: string }
  | { t: 'status'; st: Status }
  /** Opened or closed a menu (the editor, the expressions). */
  | { t: 'ui'; on: MenuOpen }
  | { t: 'whisper'; to: string; text: string }
  /** Writing a message not sent yet (to: a whisper, only that person sees the dots). */
  | { t: 'typing'; on: boolean; to?: string }
  /** to: a player id (add) or a friend key fid (accept, decline, remove). */
  | { t: 'friend'; op: 'add' | 'accept' | 'decline' | 'remove'; to: string }
  /** to: a player id, or an account key fid (also while they are offline). Neither sees the other any more. */
  | { t: 'block'; to: string }
  /** The same, but only for `min` minutes (HIDE_MAX_MIN at most). */
  | { t: 'hide'; to: string; min: number }
  /** Your note about a friend ('' removes it) or their pin. */
  | { t: 'friendSet'; to: string; note?: string; pin?: boolean }
  /** /zzz (on) or woke up (moved, wrote something). */
  | { t: 'sleep'; on: boolean }
  /** Takes off, or comes down here (or at the nearest place where that can be done). */
  | { t: 'fly'; on: boolean }
  /** Started or stopped crying. */
  | { t: 'cry'; on: boolean }
  /** Waves, nods or shakes the head (once: everyone plays it). */
  | { t: 'gesture'; g: Gesture }
  /** Picks up the food of object i of your map (the server decides who gets it), or takes its instrument. */
  | { t: 'take'; i: number }
  /** Lets go of whatever the hand holds (food, snowball or instrument): it is gone. */
  | { t: 'drop' }
  /** Plays a note on the instrument in the hands (see isNote). */
  /** A note pressed, or let go (off). */
  | { t: 'note'; n: string; off?: true }
  /** Started eating the food in the hand (everyone plays the animation). */
  | { t: 'eat' }
  /** Finished eating: the food is gone from the hand. */
  | { t: 'eaten' }
  /** Offers what the hand holds to another player (one offer at a time; it lapses after GIFT_MS). */
  | { t: 'give'; to: string }
  /** The answer to an offer from player `from`. */
  | { t: 'giftAnswer'; from: string; ok: boolean }
  /** The chairlift and the sled race (trineos.ts). */
  | LiftClientMsg | RaceClientMsg
  /** The backpack, drawing and the easels (mochila.ts). */
  | BagClientMsg
  /** The kitchen, and the plates put on the tables (cocina.ts). */
  | CookClientMsg
  /** The school (escuela.ts). */
  | SchoolClientMsg;

export type ServerMsg =
  /** time: the server's clock (ms since 1970), for day and night (see clock.ts). */
  | { t: 'welcome'; id: string; players: PlayerState[]; time: number; gone: number[] }
  /** The server's clock again (every minute), so day and night stay in step. */
  | { t: 'clock'; time: number }
  | { t: 'add'; p: PlayerState }
  /** hid: gone because you hid or blocked them (not because they left). */
  /** far: went to another map (still connected). */
  | { t: 'remove'; id: string; hid?: 1; far?: 1 }
  /** You are on this map now, here, with these players (you included); gone: its food taken by someone. */
  | { t: 'map'; mapa: string; x: number; y: number; players: PlayerState[]; gone: number[] }
  | { t: 'moves'; list: [id: string, x: number, y: number, anim: Anim, hf: 0 | 1, g: number, ex: Expression | null][] }
  | { t: 'look'; id: string; name: string; appearance: Appearance }
  | { t: 'chat'; id: string; text: string }
  | { t: 'status'; id: string; st: Status }
  | { t: 'ui'; id: string; on: MenuOpen }
  /** A whisper: to you (from someone) or yours echoed back (to someone). */
  | { t: 'whisper'; from: string; fromName: string; to: string; toName: string; text: string }
  /** Your friends, the requests waiting for your answer, those you asked, and who you blocked. */
  | { t: 'social'; friends: FriendInfo[]; requests: FriendInfo[]; sent: string[]; blocked: string[] }
  | { t: 'notice'; msg: string }
  /** An update restarts the game in ms (0: it is not coming after all). */
  | { t: 'reinicio'; ms: number }
  /** w: the dots are a whisper to you (pink). */
  | { t: 'typing'; id: string; on: boolean; w?: 1 }
  | { t: 'error'; msg: string }
  /** You came in from another tab or device (or came back): this one is out, so that there is only one of you. */
  | { t: 'otraVentana' }
  | { t: 'sleep'; id: string; on: boolean }
  | { t: 'cry'; id: string; on: boolean }
  /** Took off or came down; x, y: put there by the server (it was not a place to land, or the wings are gone). To yourself: only then. */
  | { t: 'fly'; id: string; on: boolean; x?: number; y?: number }
  | { t: 'gesture'; id: string; g: Gesture }
  /** Map food i was taken (on: false, hidden for everyone) or came back (on: true). */
  | { t: 'food'; i: number; on: boolean }
  /** What a player holds now (null: nothing). */
  | { t: 'held'; id: string; food: string | null }
  /** A player near you played a note. */
  | { t: 'note'; id: string; n: string; off?: true }
  /** Someone threw their snowball to (x, y): everyone plays the throw and the flight. */
  | { t: 'throw'; id: string; x: number; y: number }
  /** A player started eating. */
  | { t: 'eat'; id: string }
  /** Someone offers you what they hold (until: ms left to answer). */
  | { t: 'gift'; from: string; name: string; food: string; ms: number }
  /** That offer is over (answered, lapsed, or the giver left / no longer has it). */
  | { t: 'giftGone'; from: string }
  /** Your offer to `to` ended: accepted, declined, lapsed, or not possible. */
  | { t: 'giftEnd'; to: string; name: string; result: 'accepted' | 'declined' | 'expired' | 'failed' }
  /** The chairlift and the sled race (trineos.ts). */
  | LiftServerMsg | RaceServerMsg
  /** The backpack, drawing and the easels (mochila.ts). */
  | BagServerMsg
  /** The kitchen, and the plates put on the tables (cocina.ts). */
  | CookServerMsg
  /** The school (escuela.ts). */
  | SchoolServerMsg;

/** World pixels per second: walking (Shift held) and running (the default). */
export const WALK_SPEED = 92;
export const RUN_SPEED = 150;
/** Skating: top speed and how fast it is reached (px/s²). */
export const SKATE_MAX = RUN_SPEED * 1.6;
export const SKATE_ACCEL = 220;
/** What the hand holds when it is a snowball (PlayerState.food). */
export const SNOWBALL = 'bola-nieve';
/** Instruments (also PlayerState.food): taken from the map objects with "instrument". */
export const INSTRUMENTS = ['guitarra', 'trompeta', 'violin', 'flauta', 'piano'];
export const isInstrument = (held: string | null | undefined) => !!held && INSTRUMENTS.includes(held);
/** The notes, low to high; each one in octaves 3, 4 and 5 ("la4"). */
export const NOTE_NAMES = ['do', 're', 'mi', 'fa', 'sol', 'la', 'si'];
export const isNote = (n: unknown): n is string => typeof n === 'string' && /^(do|re|mi|fa|sol|la|si)[345]$/.test(n);
/** How far (world px) an instrument is heard: it fades in and out up to here. */
export const NOTE_DIST = 240;
/** Notes also reach those this much farther: silent, but they fade in if they come closer while it rings. */
export const NOTE_MARGIN = 120;
export const CHAT_MAX = 120;
export const NAME_MAX = 24;
export const NOTE_MAX = 300;
export const HIDE_MAX_MIN = 24 * 60;
/** How near (world px, from the feet to the food's base) you must be to pick food up. */
export const TAKE_REACH = 72;
/** How near you must be to offer what you hold to someone. */
export const GIVE_REACH = 110;
/** How long an offer of an object waits for an answer. */
export const GIFT_MS = 15_000;
