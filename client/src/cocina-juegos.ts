/**
 * The kitchen's hand work, each one over the game on a small pixel stage (320×220): the frying pan you hold by
 * its handle, the board where you cut slice by slice, the rolling pin and the blender. Mouse or finger.
 * done(what came out), done(null): it fell out of the pan; done(undefined): closed, nothing changes.
 */
import { h } from './dom.ts';
import { bigUrl } from './food.ts';
import { loopCook, playCook } from './cocina-sonidos.ts';

const ART = import.meta.glob('../../assets/cocina/*.png', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
export const cookArt = (name: string) => ART[`../../assets/cocina/${name}.png`] ?? '';
const pics = new Map<string, HTMLImageElement>();
function pic(url: string): HTMLImageElement {
  let im = pics.get(url);
  if (!im) { im = new Image(); im.src = url; pics.set(url, im); }
  return im;
}
const art = (n: string) => pic(cookArt(n));
const W = 320, H = 220;
/** On a phone, the finger that opens a window also sends it a click when it lifts: only presses that began in it count. */
export function ownPresses(el: HTMLElement) {
  let began = false;
  el.addEventListener('pointerdown', () => { began = true; }, true);
  el.addEventListener('click', (e) => { if (!began && e.detail > 0) { e.stopPropagation(); e.preventDefault(); } }, true);
}
export type Done = (made: string | null | undefined) => void;
export interface Work { close: () => void }

interface Stage { ctx: CanvasRenderingContext2D; say: (t: string) => void; end: (made: string | null | undefined, wait?: number) => void; ok: HTMLButtonElement }
interface Play {
  /** Every frame, dt in seconds. */
  tick(dt: number, now: number): void;
  down?(x: number, y: number): void; move?(x: number, y: number): void; up?(): void;
  /** The green check. */
  ok?(): void;
  stop?(): void;
}
/** The stage: the picture as big as fits (whole screen px per art px), a hint above it, the green check and the X. */
function stage(host: HTMLElement, title: string, hint: string, check: boolean, done: Done, make: (s: Stage) => Play): Work {
  const cv = document.createElement('canvas'), ctx = cv.getContext('2d')!;
  const tip = h('span.ctip', {}, hint);
  const ok = h('button.cok' + (check ? '' : '.hidden'), { title: 'Listo: sacarlo', 'aria-label': 'Listo', onclick: () => play.ok?.() }, '✓') as HTMLButtonElement;
  const el = h('div.cocina.ctrabajo', {},
    h('div.ccaja', {}, h('div.ccab', {}, h('div', {}, h('b', {}, title), tip), ok, h('button.cx', { title: 'Salir (Esc)', 'aria-label': 'Salir', onclick: () => finish(undefined) }, '✕')), cv));
  let k = 1, raf = 0, last = performance.now(), over = false, held: number | null = null;
  function fit() {
    const r = window.devicePixelRatio || 1, zoom = (cv as HTMLCanvasElement & { currentCSSZoom?: number }).currentCSSZoom ?? 1;
    const w = (window.innerWidth / zoom) - 16, hh = (window.innerHeight / zoom) - 84, d = r * zoom;
    k = Math.max(1, Math.floor(Math.min((w * d) / W, (hh * d) / H, 5 * r)));
    cv.width = W * k; cv.height = H * k;
    cv.style.width = `${(W * k) / d}px`; cv.style.height = `${(H * k) / d}px`;
  }
  function finish(made: string | null | undefined) {
    if (over) return;
    over = true;
    cancelAnimationFrame(raf); play.stop?.();
    window.removeEventListener('resize', fit); window.removeEventListener('keydown', key, true);
    el.remove();
    done(made);
  }
  let ending = false;
  const s: Stage = {
    ctx, ok, say: (t) => { if (tip.textContent !== t) tip.textContent = t; },
    end: (made, wait = 0) => { if (ending) return; ending = true; ok.disabled = true; setTimeout(() => finish(made), wait); },
  };
  const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); finish(undefined); } };
  const at = (e: PointerEvent): [number, number] => { const r = cv.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * W, ((e.clientY - r.top) / r.height) * H]; };
  cv.onpointerdown = (e) => { if (held !== null || ending) return; held = e.pointerId; cv.setPointerCapture(e.pointerId); play.down?.(...at(e)); };
  cv.onpointermove = (e) => { if (held === null || held === e.pointerId) play.move?.(...at(e)); };
  cv.onpointerup = cv.onpointercancel = (e) => { if (e.pointerId === held) { held = null; play.up?.(); } };
  const play = make(s);
  ownPresses(el);
  host.append(el);
  fit();
  window.addEventListener('resize', fit); window.addEventListener('keydown', key, true);
  const loop = (now: number) => {
    const dt = Math.min(0.04, (now - last) / 1000);
    last = now;
    ctx.setTransform(k, 0, 0, k, 0, 0);
    ctx.imageSmoothingEnabled = false;
    play.tick(dt, now);
    if (!over) raf = requestAnimationFrame(loop);
  };
  raf = requestAnimationFrame(loop);
  return { close: () => finish(undefined) };
}
const put = (ctx: CanvasRenderingContext2D, im: HTMLImageElement, x: number, y: number) => { if (im.complete && im.naturalWidth) ctx.drawImage(im, Math.round(x), Math.round(y)); };
const putMid = (ctx: CanvasRenderingContext2D, im: HTMLImageElement, x: number, y: number) => put(ctx, im, x - im.naturalWidth / 2, y - im.naturalHeight / 2);
/** An ellipse of whole pixels. */
function oval(ctx: CanvasRenderingContext2D, cx: number, cy: number, rx: number, ry: number, color: string) {
  ctx.fillStyle = color;
  for (let y = -Math.floor(ry); y <= Math.floor(ry); y++) { const w = Math.round(rx * Math.sqrt(Math.max(0, 1 - (y / ry) ** 2))); if (w) ctx.fillRect(Math.round(cx) - w, Math.round(cy) + y, w * 2, 1); }
}
/** Little squares that fly and go out. */
interface Bit { x: number; y: number; vx: number; vy: number; g: number; t: number; life: number; c: string; s: number }
class Bits {
  list: Bit[] = [];
  add(b: Partial<Bit> & { x: number; y: number; c: string }) { this.list.push({ vx: 0, vy: 0, g: 0, t: 0, life: 0.6, s: 1, ...b }); }
  draw(ctx: CanvasRenderingContext2D, dt: number) {
    this.list = this.list.filter((b) => (b.t += dt) < b.life);
    for (const b of this.list) {
      b.vy += b.g * dt; b.x += b.vx * dt; b.y += b.vy * dt;
      ctx.globalAlpha = Math.min(1, (1 - b.t / b.life) * 1.6) * (b.c === SMOKE || b.c === SOOT ? 0.4 : 1);
      ctx.fillStyle = b.c;
      const s = Math.round(b.s * (b.c === SMOKE || b.c === SOOT ? 1 + (b.t / b.life) * 1.5 : 1));
      ctx.fillRect(Math.round(b.x - s / 2), Math.round(b.y - s / 2), s, s);
    }
    ctx.globalAlpha = 1;
  }
}
const SMOKE = '#e8ebf2', SOOT = '#3a3540';
const rnd = (a: number, b: number) => a + Math.random() * (b - a);

// ---------------- the frying pan
/** What it goes through: from this many seconds on the fire, its picture and what it is called. */
const COOKING: Record<string, { at: number; n: string; say: string; c: string }[]> = {
  huevo: [{ at: 0, n: 'huevo-crudo', say: 'Crudo', c: '#cfe6ee' }, { at: 5, n: 'huevo-frito', say: 'Frito', c: '#ffffff' }, { at: 11, n: 'huevo-dorado', say: 'Dorado', c: '#f2b33d' }, { at: 17, n: 'huevo-quemado', say: '¡Quemado!', c: '#6b4650' }],
  carne: [{ at: 0, n: 'carne', say: 'Cruda', c: '#e8717a' }, { at: 6, n: 'carne-cocida', say: 'Cocida', c: '#b4703f' }, { at: 14, n: 'carne-quemada', say: '¡Quemada!', c: '#6b4650' }],
};
export function panGame(host: HTMLElement, item: string, done: Done): Work {
  const steps = COOKING[item === 'carne' ? 'carne' : 'huevo'], full = steps[steps.length - 1].at + 4;
  const what = item === 'carne' ? 'La carne' : 'El huevo';
  return stage(host, 'Sartén', 'Mantén el mango y mueve la sartén. ¡Que no se caiga!', true, done, (s) => {
    const { ctx } = s, bits = new Bits();
    /** The middle of the pan at rest; the pan's floor, seen from above. */
    const CX = 176, CY = 118, RX = 69, RY = 38;
    const pan = { x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0 };
    const egg = { x: rnd(-14, 14), y: rnd(-6, 8), z: 46, vx: 0, vy: 0, vz: 0, spin: 0 };
    let grab: [number, number] | null = null, out = false, outT = 0;
    let cook = item === 'huevo-frito' ? steps[1].at : 0, shown = 0;
    const fry = loopCook('sarten-freir', 0.6);
    const step = () => steps.reduce((k, st, i) => (cook >= st.at ? i : k), 0);
    return {
      down(x, y) { grab = [x - pan.tx, y - pan.ty]; },
      move(x, y) { if (grab) { pan.tx = Math.max(-84, Math.min(84, x - grab[0])); pan.ty = Math.max(-74, Math.min(50, y - grab[1])); } },
      up() { grab = null; pan.tx = pan.ty = 0; },
      ok() { if (!out) { playCook('preparado'); s.end(steps[step()].n); } },
      stop() { fry.stop(); },
      tick(dt, now) {
        // the pan follows the hand
        const ox = pan.x, oy = pan.y, pvy = pan.vy, k = 1 - Math.exp(-dt * (grab ? 26 : 9));
        pan.x += (pan.tx - pan.x) * k; pan.y += (pan.ty - pan.y) * k;
        if (dt > 0) { pan.vx = (pan.x - ox) / dt; pan.vy = (pan.y - oy) / dt; }
        const air = egg.z > 0.5;
        if (!out) {
          if (!air) {
            // it slides: the pan drags it, but only so much (moved fast, it slips under it); thrown up and stopped, it tosses it
            const dx = pan.vx - egg.vx, dy = pan.vy - egg.vy, dv = Math.hypot(dx, dy), pull = dv ? Math.min(1 - Math.exp(-dt * 5), (620 * dt) / dv) : 0;
            egg.vx += dx * pull; egg.vy += dy * pull;
            if (pvy < -150 && pan.vy > pvy * 0.55) { egg.vz = Math.min(250, -pvy * 0.62); egg.vy = pvy * 0.12; egg.z = 1; playCook('sarten-lanzar', 0.7); }
          } else { egg.vz -= 560 * dt; egg.spin += dt * 7; }
          egg.x += (egg.vx - pan.vx) * dt; egg.y += (egg.vy - pan.vy) * dt; egg.z = Math.max(0, egg.z + egg.vz * dt);
          // the wall around the floor
          const rx = RX - 13, ry = RY - 9, d = Math.hypot(egg.x / rx, egg.y / ry);
          if (d > 1) {
            const nx = egg.x / rx / d, ny = egg.y / ry / d, rel = (egg.vx - pan.vx) * nx + (egg.vy - pan.vy) * ny;
            if (egg.z < 15 && egg.vz >= 0 && rel > 235) { egg.vz = Math.max(egg.vz, 110 + Math.min(rel, 500) * 0.16); egg.z = 15.5; playCook('sarten-lanzar', 0.7); } // over the edge
            else if (egg.z < 15 && egg.vz < 0 && d > 1.42) { out = true; playCook('sarten-caer'); s.say('¡Se cayó!'); s.end(null, 900); } // it comes down outside
            else if (egg.z < 15) {
              egg.x = nx * rx; egg.y = ny * ry;
              if (rel > 0) { egg.vx -= rel * nx * 1.45; egg.vy -= rel * ny * 1.45; if (rel > 90) playCook('sarten-golpe', Math.min(1, rel / 400)); }
            }
          }
          if (!out && egg.z <= 0 && egg.vz < 0) {
            egg.vz = 0; egg.spin = 0;
            if (Math.hypot(egg.x / (RX + 5), egg.y / (RY + 5)) > 1) { out = true; playCook('sarten-caer'); s.say('¡Se cayó!'); s.end(null, 900); }
            else { playCook('sarten-golpe', 0.5); for (let i = 0; i < 12; i++) bits.add({ x: CX + pan.x + egg.x + rnd(-14, 14), y: CY + pan.y + 8 + egg.y + rnd(-6, 6), vx: rnd(-50, 50), vy: rnd(-70, -20), g: 260, c: '#ffd98a', life: 0.5 }); }
          }
          // it cooks while it touches the pan, and the pan the fire
          const hot = Math.hypot(pan.x, pan.y) < 62;
          if (egg.z <= 0 && hot) cook += dt;
          fry.volume(egg.z <= 0 && hot ? 0.6 : 0.12);
          const n = step();
          if (egg.z <= 0 && Math.random() < dt * (10 + n * 5)) bits.add({ x: CX + pan.x + egg.x + rnd(-19, 19), y: CY + pan.y + 8 + egg.y + rnd(-9, 9), vy: rnd(-26, -8), vx: rnd(-8, 8), g: 60, c: Math.random() < 0.5 ? '#ffe9b0' : '#d9dde8', life: 0.4 });
          if (n >= 1 && Math.random() < dt * (n === steps.length - 1 ? 22 : 5)) bits.add({ x: CX + pan.x + egg.x + rnd(-14, 14), y: CY + pan.y + egg.y - 4, vy: rnd(-34, -18), vx: rnd(-5, 5), c: n === steps.length - 1 ? SOOT : SMOKE, s: 4, life: 1.3 });
          if (n !== shown) { shown = n; s.say(n === steps.length - 1 ? `¡${what} se quema! Sácalo ya` : `${what}: ${steps[n].say.toLowerCase()}. Pulsa ✓ para sacarlo`); }
        } else { outT += dt; egg.z -= 300 * dt; egg.x += egg.vx * dt; egg.y += egg.vy * dt; }
        // ---- drawn
        put(ctx, art('hornilla'), 0, 0);
        for (let r = 52, i = 0; r > 8; r -= 8, i++) { ctx.globalAlpha = 0.72 + 0.28 * Math.sin(now / 230 + i); oval(ctx, 160, 146, r, r * 0.56, '#ff7a2a'); oval(ctx, 160, 146, r - 2, (r - 2) * 0.56, '#ffc04a'); oval(ctx, 160, 146, r - 4, (r - 4) * 0.56, '#5a1f22'); }
        ctx.globalAlpha = 1;
        const px = CX - 160 + pan.x, py = CY - 84 + pan.y;
        const im = pic(bigUrl(steps[step()].n));
        const eggAt = () => {
          const ex = CX + pan.x + egg.x, ey = CY + pan.y + 8 + egg.y;
          if (egg.z > 1 && !out) { ctx.globalAlpha = 0.35; oval(ctx, ex, ey + 2, 17, 7, '#000'); ctx.globalAlpha = 1; }
          if (!im.complete || !im.naturalWidth) return;
          // seen from the pan's angle, and turning over in the air
          const sq = 0.74 * (egg.z > 1 ? Math.max(0.16, Math.abs(Math.cos(egg.spin))) : 1), w = im.naturalWidth, hh = Math.max(3, Math.round(im.naturalHeight * sq));
          ctx.drawImage(im, Math.round(ex - w / 2), Math.round(ey - egg.z - hh / 2), w, hh);
        };
        put(ctx, art('sarten-mango'), px, py);
        put(ctx, art('sarten-atras'), px, py);
        if (egg.z < 16 && !out) { eggAt(); put(ctx, art('sarten-frente'), px, py); } else { put(ctx, art('sarten-frente'), px, py); eggAt(); }
        bits.draw(ctx, dt);
        // how done it is
        const bw = 130, bx = 95, by = 9;
        ctx.fillStyle = '#2a1a24'; ctx.fillRect(bx - 2, by - 2, bw + 4, 11);
        steps.forEach((st, i) => { const a = bx + (st.at / full) * bw, b = bx + ((steps[i + 1]?.at ?? full) / full) * bw; ctx.fillStyle = st.c; ctx.fillRect(Math.round(a), by, Math.round(b) - Math.round(a), 7); });
        const mx = Math.round(bx + Math.min(1, cook / full) * bw);
        ctx.fillStyle = '#2a1a24'; ctx.fillRect(mx - 2, by - 4, 5, 15); ctx.fillStyle = '#ffd117'; ctx.fillRect(mx - 1, by - 3, 3, 13);
        if (outT > 0.05 && Math.random() < 0.5) bits.add({ x: rnd(120, 230), y: 200, vy: -40, c: SMOKE, s: 4 });
      },
    };
  });
}

// ---------------- the cutting board
const CUTS: Record<string, { n: number; made: string; inner: string; edge: string }> = {
  'pan-molde': { n: 6, made: 'pan-rodajas', inner: '#fbe3b0', edge: '#c07a34' },
  tomate: { n: 4, made: 'tomate-rodajas', inner: '#f2684e', edge: '#c9332d' },
  limon: { n: 4, made: 'limon-rodajas', inner: '#ffe76a', edge: '#f1c22e' },
  zanahoria: { n: 6, made: 'zanahoria-rodajas', inner: '#ffc078', edge: '#ea7a22' },
  papa: { n: 6, made: 'papa-bastones', inner: '#fff3bd', edge: '#c9975a' },
};
export function cutGame(host: HTMLElement, item: string, done: Done): Work {
  const cut = CUTS[item];
  return stage(host, 'Tabla de cortar', 'Pulsa cada marca azul para cortar ahí', false, done, (s) => {
    const { ctx } = s, im = art('corte-' + item), bits = new Bits();
    const cuts = Array.from({ length: cut.n }, () => false);
    let over = -1, chop: { i: number; t: number; hit: boolean } | null = null, knife = 250;
    const MID = 168, Y = 112;
    /** Where cut i is in the picture (its leaves are not cut). */
    const xOf = (i: number) => { const w = im.naturalWidth * (item === 'zanahoria' ? 0.76 : item === 'tomate' ? 0.86 : 1); return Math.round((w * (i + 1)) / (cut.n + 1)); };
    /** How far the piece right of cut i has moved away: each cut opens 5 px. */
    const gone = (x: number) => { let g = 0; cuts.forEach((c, i) => { if (c && xOf(i) <= x) g += 5; }); return g - (cuts.filter(Boolean).length * 5) / 2; };
    const left = () => MID - im.naturalWidth / 2;
    const cutX = (i: number) => left() + xOf(i) + gone(xOf(i) - 1) + (cuts[i] ? 2.5 : 0);
    const under = (x: number, y: number) => {
      if (Math.abs(y - Y) > 66) return -1;
      let best = -1, d = 14;
      cuts.forEach((c, i) => { const k = Math.abs(cutX(i) - x); if (!c && k < d) { d = k; best = i; } });
      return best;
    };
    const go = (i: number) => { if (i >= 0 && !chop) { chop = { i, t: 0, hit: false }; over = i; } };
    return {
      down(x, y) { go(under(x, y)); },
      move(x, y) { if (!chop) over = under(x, y); },
      tick(dt, now) {
        put(ctx, art('tabla'), 0, 0);
        if (!im.complete || !im.naturalWidth) return;
        const hh = im.naturalHeight, top = Math.round(Y - hh / 2);
        ctx.globalAlpha = 0.25; oval(ctx, MID, Y + hh / 2 + 1, im.naturalWidth / 2 + 6, 7, '#4a2416'); ctx.globalAlpha = 1;
        // the pieces between the cuts already made
        const edges = [0, ...cuts.flatMap((c, i) => (c ? [xOf(i)] : [])), im.naturalWidth];
        for (let i = 0; i + 1 < edges.length; i++) {
          const a = edges[i], w = edges[i + 1] - a, x = Math.round(left() + a + gone(a));
          ctx.drawImage(im, a, 0, w, hh, x, top, w, hh);
          if (i + 2 < edges.length) { const r = hh * 0.36; oval(ctx, x + w, Y + 1, 4, r, cut.edge); oval(ctx, x + w + 0.5, Y + 1, 3, r - 3, cut.inner); }
        }
        // the marks
        cuts.forEach((c, i) => {
          if (c) return;
          const x = Math.round(cutX(i)), on = over === i;
          ctx.globalAlpha = on ? 0.7 : 0.55 + 0.1 * Math.sin(now / 260 + i); ctx.fillStyle = on ? '#3fd66a' : '#3f6df0';
          ctx.fillRect(x - 5, top - 12, 10, hh + 24);
          ctx.globalAlpha = 1; ctx.fillStyle = on ? '#c8ffd6' : '#b5c8ff';
          ctx.fillRect(x - 5, top - 12, 10, 1); ctx.fillRect(x - 5, top + hh + 11, 10, 1); ctx.fillRect(x - 5, top - 12, 1, 24 + hh); ctx.fillRect(x + 4, top - 12, 1, 24 + hh);
        });
        // the knife goes over the mark under the pointer, and down when it cuts
        const to = over >= 0 ? cutX(over) : 268;
        knife += (to - knife) * (1 - Math.exp(-dt * 20));
        let ky = 26;
        if (chop) {
          chop.t += dt;
          const t = chop.t / 0.3;
          ky = t < 0.3 ? 26 - 16 * (t / 0.3) : t < 0.55 ? 10 + 32 * ((t - 0.3) / 0.25) : 42 - 16 * Math.min(1, (t - 0.55) / 0.45);
          if (t >= 0.5 && !chop.hit) {
            chop.hit = true; cuts[chop.i] = true; playCook('cortar');
            const x = cutX(chop.i);
            for (let j = 0; j < 10; j++) bits.add({ x: x + rnd(-4, 4), y: Y + rnd(-hh / 2, hh / 2), vx: rnd(-46, 46), vy: rnd(-50, 0), g: 200, c: Math.random() < 0.6 ? cut.inner : cut.edge, life: 0.6 });
          }
          if (t >= 1) { chop = null; over = -1; if (cuts.every(Boolean)) { s.say('¡Listo!'); playCook('preparado'); s.end(cut.made, 650); } }
        }
        const kn = art('cuchillo');
        put(ctx, kn, knife - kn.naturalWidth / 2, ky);
        bits.draw(ctx, dt);
      },
    };
  });
}

// ---------------- the rolling pin
export function rollGame(host: HTMLElement, done: Done): Work {
  return stage(host, 'Estirar la masa', 'Mantén pulsado el rodillo y pásalo por encima de la masa', false, done, (s) => {
    const { ctx } = s, bits = new Bits();
    const pin = { x: 160, y: 186, tx: 160, ty: 186, turn: 0 };
    let p = 0, held = false, sound = 0, ended = false;
    const CX = 160, CY = 108;
    return {
      down(x, y) { held = true; pin.tx = x; pin.ty = y; },
      move(x, y) { if (held) { pin.tx = Math.max(110, Math.min(210, x)); pin.ty = Math.max(46, Math.min(192, y)); } },
      up() { held = false; },
      tick(dt, now) {
        const oy = pin.y, ox = pin.x, k = 1 - Math.exp(-dt * 24);
        pin.x += (pin.tx - pin.x) * k; pin.y += (pin.ty - pin.y) * k;
        const moved = Math.abs(pin.y - oy) + Math.abs(pin.x - ox) * 0.25;
        pin.turn += pin.y - oy;
        const e = 1 - (1 - p) ** 1.6, rx = 27 + 61 * e, ry = 23 + 25 * e, thick = Math.round(16 * (1 - e) + 3);
        const on = held && Math.abs(pin.y - CY) < ry + 12;
        if (on && p < 1) {
          p = Math.min(1, p + moved * 0.00082);
          if (moved > 1.5 && now - sound > 420) { sound = now; playCook('amasar', 0.8); }
          if (moved > 1 && Math.random() < 0.35) bits.add({ x: CX + rnd(-rx, rx), y: pin.y, vx: rnd(-20, 20), vy: rnd(-24, -4), g: 60, c: '#fffaf0', life: 0.6 });
        }
        if (p >= 1 && !ended) { ended = true; held = false; pin.ty = 194; s.say('¡Lista para el horno!'); playCook('preparado'); s.end('masa-estirada', 800); }
        put(ctx, art('tabla'), 0, 0);
        for (let i = 0; i < 34; i++) { ctx.fillStyle = '#fff4dc'; ctx.fillRect(60 + ((i * 53) % 206), 56 + ((i * 37) % 116), 2, 1); }
        // the dough: a ball that opens
        const squash = on ? Math.min(3, moved * 0.4) : 0;
        ctx.globalAlpha = 0.25; oval(ctx, CX, CY + thick + 3, rx + 4, ry, '#4a2416'); ctx.globalAlpha = 1;
        oval(ctx, CX, CY + thick / 2 + 1, rx + 1 + squash, ry + 1, '#8a6238');
        oval(ctx, CX, CY + thick / 2, rx + squash, ry, '#d1b07a');
        oval(ctx, CX, CY - thick / 2, rx + 1 + squash, ry + 1, '#8a6238');
        ctx.fillStyle = '#d1b07a'; ctx.fillRect(Math.round(CX - rx - squash), Math.round(CY - thick / 2), Math.round((rx + squash) * 2), thick);
        oval(ctx, CX, CY - thick / 2, rx + squash, ry, '#f3dfb4');
        oval(ctx, CX - 2, CY - thick / 2 - 2, rx * 0.86, ry * 0.82, '#fbefd0');
        oval(ctx, CX + 1, CY - thick / 2 + 1, rx * 0.74, ry * 0.7, '#f5e2b8');
        for (let i = 0; i < 6; i++) { ctx.fillStyle = '#e0c690'; ctx.fillRect(Math.round(CX + Math.cos(i * 1.9) * rx * 0.5), Math.round(CY - thick / 2 + Math.sin(i * 2.3) * ry * 0.45), 3, 1); }
        bits.draw(ctx, dt);
        const r = art('rodillo'), py = pin.y - r.naturalHeight / 2 - (on ? 6 : 0);
        ctx.globalAlpha = 0.28; ctx.fillStyle = '#4a2416'; ctx.fillRect(Math.round(pin.x - 96), Math.round(pin.y + 14), 192, 6); ctx.globalAlpha = 1;
        put(ctx, r, pin.x - r.naturalWidth / 2, py);
        // it turns: the grain goes round
        ctx.fillStyle = '#b8783c';
        for (let i = 0; i < 3; i++) { const g = ((pin.turn + i * 11) % 33 + 33) % 33; if (g > 3 && g < 30) ctx.fillRect(Math.round(pin.x - 60 + i * 34), Math.round(py + 4 + g * 0.9), 26, 1); }
        const bw = 130; ctx.fillStyle = '#2a1a24'; ctx.fillRect(93, 13, bw + 4, 9); ctx.fillStyle = '#7a4c34'; ctx.fillRect(95, 15, bw, 5); ctx.fillStyle = '#7be08f'; ctx.fillRect(95, 15, Math.round(bw * p), 5);
      },
    };
  });
}

// ---------------- the blender
export function mixGame(host: HTMLElement, done: Done): Work {
  return stage(host, 'Batidora', 'Pulsa el botón para encenderla', false, done, (s) => {
    const { ctx } = s, bits = new Bits();
    const X = 95, Y = 14, NEED = 3.2;
    let on = false, t = 0, fall = 0, sound: { stop: () => void } | null = null;
    return {
      down(x, y) { if (!on && fall >= 1 && Math.hypot(x - (X + 65), y - (Y + 148)) < 22) { on = true; s.say('Batiendo…'); sound = loopCook('batidora', 0.7); } },
      stop() { sound?.stop(); },
      tick(dt, now) {
        fall = Math.min(1, fall + dt * 1.6);
        if (on && t < NEED) { t += dt; if (t >= NEED) { on = false; sound?.stop(); s.say('¡Bien batido!'); playCook('preparado'); s.end('huevo-batido', 700); } }
        const j = on ? Math.round(Math.sin(now / 17) * 1.4) : 0, mix = Math.min(1, t / NEED), x = X + j;
        put(ctx, art('mesada'), 0, 0);
        ctx.globalAlpha = 0.25; oval(ctx, X + 65, Y + 186, 58, 7, '#4a2416'); ctx.globalAlpha = 1;
        // what is inside: the egg, then the foam going round
        const top = Y + 92 - mix * 26 + (on ? Math.sin(now / 60) * 1.5 : 0), bottom = Y + 111;
        const half = (yy: number) => 27 + (bottom - yy) * 0.094;
        if (fall >= 1) {
          for (let yy = Math.round(top); yy < bottom; yy++) {
            const w = Math.round(half(yy)), wave = on ? Math.sin(now / 40 + yy / 3) : 0;
            ctx.fillStyle = t === 0 ? '#e6f3f6' : ['#ffd257', '#ffe07f', '#ffc83f'][Math.floor(yy / 4 + now / 90) % 3];
            ctx.fillRect(x + 65 - w, yy, w * 2, 1);
            if (t > 0 && wave > 0.6) { ctx.fillStyle = '#fff3c0'; ctx.fillRect(Math.round(x + 65 + wave * w * 0.6 - 6), yy, 12, 1); }
          }
          if (t === 0) { oval(ctx, x + 60, Y + 100, 13, 8, '#ffbe2e'); oval(ctx, x + 56, Y + 97, 4, 2, '#ffe28a'); }
          else { ctx.fillStyle = '#fff8dc'; for (let i = 0; i < 9; i++) ctx.fillRect(Math.round(x + 40 + i * 6), Math.round(top - 1 + Math.sin(now / 50 + i * 2)), 5, 3); }
        } else { const yy = Y - 20 + fall * fall * 112; oval(ctx, X + 62, yy, 12, 9, '#ffbe2e'); }
        // the blades
        ctx.fillStyle = '#8a92a8'; const b = on ? Math.abs(Math.sin(now / 24)) * 15 : 13; ctx.fillRect(Math.round(x + 65 - b), Y + 107, Math.round(b * 2), 2); ctx.fillRect(x + 64, Y + 105, 3, 6);
        put(ctx, art('batidora-vaso'), x, Y);
        put(ctx, art('batidora-tapa'), x, Y + (fall < 1 ? -24 * (1 - fall) - 12 : 0));
        put(ctx, art('batidora-base'), x, Y);
        const bt = art(`batidora-boton-${on || t >= NEED ? 1 : 0}`), pulse = !on && t === 0 && fall >= 1 ? Math.round(Math.abs(Math.sin(now / 300)) * 2) : 0;
        if (pulse) { ctx.globalAlpha = 0.5; oval(ctx, X + 65, Y + 148, 14 + pulse, 14 + pulse, '#ffffff'); ctx.globalAlpha = 1; }
        putMid(ctx, bt, x + 65, Y + 148);
        if (on && Math.random() < 0.3) bits.add({ x: x + rnd(44, 88), y: Y + 26, vy: rnd(-24, -8), vx: rnd(-10, 10), c: '#ffe9b0', life: 0.5 });
        bits.draw(ctx, dt);
      },
    };
  });
}
