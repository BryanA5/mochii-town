/**
 * Like, dislike and "me gusta" (heart) of the drawings: the row under a sheet seen big, the sounds, and
 * the little icons that go up from an easel when someone votes. The server counts (server/src/bolsa.ts).
 */
import likeUrl from '../../assets/pintar/like.mp3?url';
import dislikeUrl from '../../assets/pintar/dislike.mp3?url';
import heartUrl from '../../assets/pintar/corazon.mp3?url';
import { h } from './dom.ts';
import { gameVolume } from './volume.ts';
import { VOTES, type Tally, type Vote } from '../../shared/src/mochila.ts';

const THUMB = '<path d="M2 10h4v11H2zM7.500 10.300 11.600 2.500c1.700 0 2.900 1.200 2.900 2.900L13.900 9H20a2 2 0 0 1 2 2.400l-1.500 7.500A2.600 2.600 0 0 1 18 21H9.500l-2-1z"/>';
const PATHS: Record<Vote, string> = {
  like: THUMB,
  dislike: `<g transform="rotate(180 12 12) translate(24 0) scale(-1 1)">${THUMB}</g>`,
  corazon: '<path d="M12 21 3.300 12.400a5.400 5.400 0 0 1 7.600-7.600L12 5.900l1.100-1.100a5.400 5.400 0 0 1 7.600 7.600z"/>',
};
const NAMES: Record<Vote, string> = { like: 'Like', dislike: 'Dislike', corazon: 'Me gusta' };
const svg = (v: Vote) => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.innerHTML = PATHS[v]; return s; };

const SOUNDS: Record<Vote, string> = { like: likeUrl, dislike: dislikeUrl, corazon: heartUrl };
export function playVote(v: Vote, vol = 1) {
  const n = Math.max(0, Math.min(1, vol * gameVolume.volume));
  if (n < 0.02) return;
  const a = new Audio(SOUNDS[v]);
  a.volume = n;
  void a.play().catch(() => {});
}

/** The three buttons with their counts. onVote null: only to look (your own drawing). */
export function voteBar(n: Tally, mine: Vote | undefined, onVote: ((v: Vote | null) => void) | null) {
  let now = mine;
  const nums = VOTES.map(() => h('b', {}));
  const btns = VOTES.map((v, i) => h('button.vvoto.v' + v, {
    title: NAMES[v], 'aria-label': NAMES[v],
    onclick: (e: Event) => {
      if (!onVote) return;
      const b = e.currentTarget as HTMLElement, on = now !== v;
      b.blur();
      onVote(on ? v : null);
      if (!on) return;
      const up = h('span.vsube.v' + v, {}, svg(v));
      b.append(up);
      setTimeout(() => up.remove(), 1100);
    },
  }, svg(v), nums[i]));
  const el = h('div.vvotos' + (onVote ? '' : '.solover'), {}, ...btns);
  function set(t: Tally, m: Vote | undefined) {
    now = m;
    VOTES.forEach((v, i) => { nums[i].textContent = String(t[i]); btns[i].classList.toggle('on', v === m); });
  }
  set(n, mine);
  return { el, set };
}

// ---------------- the icons in the world, in pixels: '#' the color, 'o' the cuff; a dark line goes around
const UP = ['....##...', '...###...', '...##....', 'oo#######', 'oo#######', 'oo######.', 'oo######.', 'oo.####..'];
const ART: Record<Vote, [rows: string[], color: string]> = {
  like: [UP, '#4aa8ee'],
  dislike: [[...UP].reverse(), '#ff7a45'],
  corazon: [['.##.##.', '#######', '#######', '.#####.', '..###..', '...#...'], '#ff4d79'],
};
const icons = new Map<Vote, HTMLCanvasElement>();
function icon(v: Vote) {
  let cv = icons.get(v);
  if (cv) return cv;
  const [rows, color] = ART[v];
  cv = document.createElement('canvas');
  cv.width = rows[0].length + 2; cv.height = rows.length + 2;
  const c = cv.getContext('2d')!;
  const each = (fn: (x: number, y: number, k: string) => void) => rows.forEach((r, y) => [...r].forEach((k, x) => { if (k !== '.') fn(x + 1, y + 1, k); }));
  c.fillStyle = '#2a2036';
  each((x, y) => { c.fillRect(x - 1, y, 3, 1); c.fillRect(x, y - 1, 1, 3); });
  each((x, y, k) => { c.fillStyle = k === 'o' ? '#ffffff' : color; c.fillRect(x, y, 1, 1); });
  icons.set(v, cv);
  return cv;
}
const UP_MS = 1700, RISE = 26;
export class VoteFx {
  private list: { x: number; y: number; v: Vote; t0: number; k: number }[] = [];
  /** (x, y): the easel's base. */
  add(x: number, y: number, v: Vote) { this.list.push({ x, y, v, t0: performance.now(), k: Math.random() * 6 }); }
  clear() { this.list = []; }
  draw(ctx: CanvasRenderingContext2D, toScreen: (x: number, y: number) => number[], scale: number, now: number) {
    this.list = this.list.filter((f) => now - f.t0 < UP_MS);
    for (const f of this.list) {
      const t = Math.max(0, now - f.t0) / UP_MS, im = icon(f.v), rise = 1 - (1 - t) ** 2;
      const [sx, sy] = toScreen(f.x + Math.round(Math.sin(t * 7 + f.k) * 2), f.y - 60 - rise * RISE);
      ctx.globalAlpha = Math.min(1, t * 10, (1 - t) * 2.5);
      ctx.drawImage(im, Math.round(sx - (im.width / 2) * scale), Math.round(sy - im.height * scale), im.width * scale, im.height * scale);
    }
    ctx.globalAlpha = 1;
  }
}
