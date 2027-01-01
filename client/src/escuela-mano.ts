/**
 * The school's things in the hands (assets/sprites/escuela/): how each one is held and drawn, and the buttons under the
 * character while it holds one (Escribir, Firmar, Leer, Soltar; to put it away, the one over the backpack).
 */
import { h } from './dom.ts';
import { getFrame, type Animator } from './sprites.ts';
import { handOf } from './food.ts';
import { BALL, WAND, baseOf, isBook, isNotebook, isSchool, isSigned } from '../../shared/src/escuela.ts';
import { ANCHOR_X, ANCHOR_Y, PAD_TOP, PAD_X, type Anim, type Appearance, type PoseName } from '../../shared/src/character.ts';

const PNG = import.meta.glob('../../assets/sprites/escuela/*.png', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const images = new Map(Object.entries(PNG).map(([p, url]) => { const im = new Image(); im.src = url; return [p.slice(p.lastIndexOf('/') + 1, -4), im] as const; }));
const img = (n: string) => { const im = images.get(n); return im?.complete && im.naturalWidth ? im : null; };
export const schoolUrl = (n: string) => PNG[`../../assets/sprites/escuela/${baseOf(n)}.png`] ?? '';
export const ballImage = (k: number) => img(`balon-${(((Math.floor(k) % 4) + 4) % 4) + 1}`);

/** Reading: is it held open, with both hands? (a notebook only while its owner is writing or reading) */
export const isOpen = (n: string | null | undefined, ui: unknown) => isBook(n) || (isNotebook(n) && ui === 'cuaderno');
/** The arms of whoever holds something of the school: the pose, and the legs it goes on (none: the pose's own). */
export function schoolPose(n: string | null | undefined, open: boolean, an: Animator, now: number): { pose: PoseName; legs?: PoseName; both?: boolean } | null {
  if (!isSchool(n) || (!open && n !== BALL && n !== WAND)) return null;
  const p = an.pose(now), up = p.startsWith('walk') || p.startsWith('skate'), [st, si, li]: PoseName[] = open ? ['piano1', 'sitPiano1', 'liePiano1'] : ['throw2', 'sitThrow2', 'lieThrow2'];
  return p === 'stand' || p === 'sitA' ? { pose: st } : up ? { pose: st, legs: p } : p === 'sit' || p === 'sitB' ? { pose: si } : p === 'lie' || p === 'kneel' ? { pose: li } : null;
}
/** The middle of an open book in the 80×80 frame. */
const LAP = { up: [40.5, 44], down: [38.5, 56] };
/** Bouncing the ball beside the body: how high it is over the ground (px) and how much it has turned. */
const BOUNCE_IDLE = 620, BOUNCE_RUN = 360;
export const bounceAt = (now: number, moving: boolean) => { const T = moving ? BOUNCE_RUN : BOUNCE_IDLE, t = (now % T) / T; return Math.sin(Math.PI * t); };

/** Draws what the hand holds over the character drawn with the same (x, y, scale, face). shift: the arms on other legs. */
export function drawSchool(ctx: CanvasRenderingContext2D, n: string, open: boolean, app: Appearance, pose: PoseName, frame: HTMLCanvasElement | null, x: number, y: number, scale: number, face: 1 | -1, now: number, moving: boolean, shift: [number, number] = [0, 0]) {
  const low = pose.startsWith('sit') || pose.startsWith('lie');
  ctx.save();
  // the frame's own px from here on, mirrored with the character
  if (face === 1) ctx.translate(Math.round(x - ANCHOR_X * scale), Math.round(y - ANCHOR_Y * scale));
  else { ctx.translate(Math.round(x + (ANCHOR_X + 1) * scale), Math.round(y - ANCHOR_Y * scale)); ctx.scale(-1, 1); }
  const put = (im: HTMLImageElement | null, fx: number, fy: number) => { if (im) ctx.drawImage(im, Math.round(fx) * scale, Math.round(fy) * scale, im.width * scale, im.height * scale); };
  const [hx, hy] = handOf(pose), [dx, dy] = shift;
  if (open) {
    const im = img('abierto-' + baseOf(n)), [cx, cy] = low ? LAP.down : LAP.up;
    if (im) {
      const fx = Math.round(cx - im.width / 2) + dx, fy = Math.round(cy - im.height / 2) + dy;
      put(im, fx, fy);
      // the hands hold it by its sides: a bit of each one again, over the covers
      const fr = frame ?? getFrame(app, pose, false, 0, {}, true);
      for (const [a, w] of [[fx - 2, 5], [fx + im.width - 3, 5]] as const) ctx.drawImage(fr, a + PAD_X, fy + 7 + PAD_TOP, w, 5, a * scale, (fy + 7) * scale, w * scale, 5 * scale);
    }
  } else if (n === BALL) {
    if (low) put(img('balon-1'), hx - 7 + dx, hy - 13 + dy);
    else {
      // from under the hand to the floor and back
      const k = bounceAt(now, moving), top = hy + dy + 1, floor = ANCHOR_Y - 13, fy = floor + (top - floor) * k;
      ctx.fillStyle = `rgba(0,0,0,${0.12 + 0.12 * (1 - k)})`;
      const w = 5 + Math.round(3 * (1 - k)); ctx.fillRect((Math.round(hx + dx) - w) * scale, ANCHOR_Y * scale, w * 2 * scale, 2 * scale);
      put(ballImage(now / (moving ? 90 : 160)), hx - 7 + dx, fy);
    }
  } else if (n === WAND) put(img('varita-mano'), hx - 5 + dx, hy - 21 + dy);
  // closed, a notebook has a smaller drawing for the hand
  else { const im = img('mano-' + baseOf(n)) ?? img(baseOf(n)); if (im) put(im, hx - im.width / 2 + dx, hy - 4 + dy); }
  ctx.restore();
}
export const isResting = (a: Anim) => a === 'sit' || a === 'lie';

export interface HeldApi { write: () => void; sign: () => void; drop: () => void; /** The aiming pad: from where it was pressed (-1 to 1); null: let go of it without throwing. */ aim: (v: [number, number] | null, go: boolean) => void }
/** The buttons over the bar while something of the school is in the hands. */
export function heldBar(api: HeldApi) {
  const btn = (label: string, fn: () => void, cls = '') => h('button.nstore' + cls, { onclick: (e: Event) => { (e.currentTarget as HTMLElement).blur(); fn(); } }, label);
  // touch: press the pad and pull towards where the ball goes; let go to throw
  const knob = h('i', {}), pad = h('div.mnpad', { role: 'button', 'aria-label': 'Lanzar: mantén y apunta' }, knob, h('span', {}, 'Lanzar'));
  const vec = (e: PointerEvent): [number, number] => { const r = pad.getBoundingClientRect(), x = (e.clientX - r.left - r.width / 2) / 62, y = (e.clientY - r.top - r.height / 2) / 62, d = Math.hypot(x, y); return d > 1 ? [x / d, y / d] : [x, y]; };
  pad.onpointerdown = (e) => {
    e.preventDefault();
    pad.setPointerCapture(e.pointerId);
    const move = (m: PointerEvent) => { const v = vec(m); knob.style.transform = `translate(${v[0] * 26}px, ${v[1] * 26}px)`; api.aim(Math.hypot(...v) > 0.18 ? v : null, false); };
    pad.onpointermove = move;
    pad.onpointerup = pad.onpointercancel = (u) => { pad.onpointermove = pad.onpointerup = pad.onpointercancel = null; knob.style.transform = ''; const v = vec(u); api.aim(u.type === 'pointerup' && Math.hypot(...v) > 0.18 ? v : null, true); };
  };
  const el = h('div.mano.hidden', {});
  let shown = '';
  return {
    el,
    show(n: string | null, touch: boolean) {
      const key = n && isSchool(n) ? `${n}/${touch}` : '';
      if (key === shown) return;
      shown = key;
      el.classList.toggle('hidden', !key);
      if (!key || !n) return;
      const drop = btn('Soltar', api.drop);
      el.replaceChildren(...(n === BALL ? [touch ? pad : h('span.mnnota', {}, 'Apunta y haz clic para lanzar'), drop]
        : isNotebook(n) ? (isSigned(n) ? [btn('Leer', api.write, '.mnsi'), drop] : [btn('Escribir', api.write, '.mnsi'), btn('Firmar', api.sign, '.mnfirma'), drop])
          : [drop]));
    },
  };
}
