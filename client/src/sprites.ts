import { renderCharacter, PAD_X, PAD_TOP, ANCHOR_X, ANCHOR_Y, poseHeadTop, poseHeadCenter, expressionFace, eyesOpen, BLINK_EYES, type Anim, type Appearance, type Expression, type FaceOverride, type PoseName } from '../../shared/src/character.ts';
import { POSE_BITMAPS, WALK_FRAMES } from '../../shared/src/poses.gen.ts';
import { Kept, onSheet } from './hojas.ts';

const cache = new WeakMap<Appearance, Map<string, { cv: HTMLCanvasElement; used: number }>>();
/** All the frames kept at once (about 55 KB each). */
const frames = new Kept(900);
/** In normal memory, not on the graphics card (see hojas.ts). */
const IN_MEMORY: CanvasRenderingContext2DSettings = { willReadFrequently: true };

/**
 * headFlip: the head turned to the other side (H key). gaze: where the pupils look (0 = center).
 * face: eyes, brows or mouth shown instead of the character's own (an expression or a blink).
 * full: with the room around the 80x80 frame (PAD_X, PAD_TOP) for hair and tails that stick out of it; without
 * it, just the 80x80 frame (thumbnails crop it).
 */
export function getFrame(app: Appearance, pose: PoseName, headFlip = false, gaze = 0, face: FaceOverride = {}, full = false): HTMLCanvasElement {
  if (face.legs && full) return mixFrame(app, pose, headFlip, gaze, face);
  let m = cache.get(app);
  if (!m) cache.set(app, (m = new Map()));
  // every field separated: "walk1" + gaze 2 must not read as "walk12" with the eyes centered
  const key = `${pose}/${headFlip ? 1 : 0}/${gaze}/${face.eyes ?? ""},${face.eyesL ?? ""},${face.brows ?? ""},${face.mouth ?? ""},${face.look ?? ""},${face.lookL ?? ""}${face.noShadow ? '/ns' : ''}${face.item ? '/' + face.item : ''}${face.head ? '/h' + face.head : ''}${face.tears !== undefined ? '/t' + face.tears : ''}${face.fly !== undefined ? '/f' + face.fly : ''}${face.wings ? '/w' : ''}${full ? '/full' : ''}`;
  let cv = frames.get(m, key);
  if (!cv) {
    const fr = renderCharacter(app, pose, headFlip, gaze, face, false, full);
    cv = document.createElement('canvas');
    cv.width = fr.width; cv.height = fr.height;
    cv.getContext('2d', IN_MEMORY)!.putImageData(new ImageData(fr.data, fr.width, fr.height), 0, 0);
    frames.put(m, key, cv);
  }
  return cv;
}

/** How much a pose of the arms moves to sit on the legs of another one (px of the frame). */
export function mixShift(arms: PoseName, legs: PoseName): [number, number] {
  const a = POSE_BITMAPS[arms], l = POSE_BITMAPS[legs];
  return [l.hx - a.hx, l.hy - a.hy];
}
/** A dressed frame's pixels, read once (reading a canvas back is slow, above all on a phone). */
const pixelCache = new WeakMap<HTMLCanvasElement, Uint32Array>();
function pixels(cv: HTMLCanvasElement): Uint32Array {
  let p = pixelCache.get(cv);
  if (!p) pixelCache.set(cv, (p = new Uint32Array(cv.getContext('2d')!.getImageData(0, 0, cv.width, cv.height).data.buffer)));
  return p;
}
/**
 * Of a pose, by its tags, each pixel that is: an arm or a sleeve next to it (raised: only the raised one); and what is not
 * hair hanging free (notHair). Found once per pose.
 */
interface ArmMasks { arms: Uint8Array; raised: Uint8Array; notHair: Uint8Array }
const armCache = new Map<string, ArmMasks>();
function armMasks(pose: PoseName, W: number, H: number): ArmMasks {
  const key = `${pose}/${W}x${H}`;
  let got = armCache.get(key);
  if (got) return got;
  const p = POSE_BITMAPS[pose], N = W * H, ox = PAD_X + p.ox, oy = PAD_TOP + p.oy;
  const some = (set: string) => {
    const m = new Uint8Array(N);
    p.tags.forEach((row, j) => { for (let i = 0; i < row.length; i++) { const x = i + ox, y = j + oy; if (x >= 0 && y >= 0 && x < W && y < H && set.includes(row[i])) m[y * W + x] = 1; } });
    return m;
  };
  /** Grown d px to every side. */
  const grow = (m: Uint8Array, d: number) => {
    const o = new Uint8Array(N);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (m[y * W + x])
      for (let j = Math.max(0, y - d); j <= Math.min(H - 1, y + d); j++) o.fill(1, j * W + Math.max(0, x - d), j * W + Math.min(W - 1, x + d) + 1);
    return o;
  };
  const free = new Uint8Array(N).fill(1); // no tag there
  p.tags.forEach((row, j) => { for (let i = 0; i < row.length; i++) { const x = i + ox, y = j + oy; if (row[i] !== '.' && x >= 0 && y >= 0 && x < W && y < H) free[y * W + x] = 0; } });
  const body = grow(some('pLlKkFft'), 1);
  const arm = (set: string) => { const m = some(set), g = grow(m, 2); for (let i = 0; i < N; i++) if (free[i] && g[i] && !body[i]) m[i] = 1; return m; };
  const low = grow(some('abc'), 4), notHair = new Uint8Array(N);
  for (let i = 0; i < N; i++) if (!free[i] || body[i] || low[i]) notHair[i] = 1;
  armCache.set(key, (got = { arms: arm('abcABC'), raised: arm('ABC'), notHair }));
  return got;
}
/**
 * Where each pixel of a mixed frame comes from: it depends only on the two poses, not on the clothes or the eyes, and
 * finding it out is slow, so it is done once per pair. first: a pixel of the arms' frame; then: the one used if that one
 * is empty (from W * H on, of the legs' frame); -1: none.
 */
const plans = new Map<string, { first: Int32Array; then: Int32Array }>();
function mixPlan(arms: PoseName, legs: PoseName, both: boolean, W: number, H: number) {
  const key = `${arms}/${legs}/${both ? 1 : 0}/${W}x${H}`;
  let plan = plans.get(key);
  if (plan) return plan;
  const N = W * H, first = new Int32Array(N).fill(-1), then = new Int32Array(N).fill(-1);
  const pu = POSE_BITMAPS[arms], pl = POSE_BITMAPS[legs], [dx, dy] = mixShift(arms, legs);
  const mu = armMasks(arms, W, H), ml = armMasks(legs, W, H);
  const hip = PAD_TOP + pl.hp[1], neck = PAD_TOP + pl.nk[1] - 1, mid = PAD_X + pu.nk[0];
  const at = (a: number, b: number) => (a >= 0 && b >= 0 && a < W && b < H ? b * W + a : -1);
  const has = (m: Uint8Array, a: number, b: number) => a >= 0 && b >= 0 && a < W && b < H && m[b * W + a] === 1;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const ux = x - dx, uy = y - dy, i = y * W + x;
    if (both) {
      // the left half is the right one in a mirror, from the shoulders down; over them, only the raised arm
      const mx = 2 * mid - ux - 1;
      if (y >= neck && y < hip) first[i] = ux < mid ? at(mx, uy) : at(ux, uy);
      else if (y < neck) { first[i] = at(ux, uy); if (ux < mid && has(mu.raised, mx, uy)) then[i] = at(mx, uy); }
      else if (has(mu.raised, ux, uy)) first[i] = at(ux, uy);
      else if (ux < mid && has(mu.raised, mx, uy)) first[i] = at(mx, uy);
    } else if (y < hip || has(mu.arms, ux, uy)) first[i] = at(ux, uy);
    if (y >= hip) {
      if (!ml.arms[i]) then[i] = N + i;
      // behind the arm taken out: the hair (or whatever hangs there) of the other frame
      else if (!has(mu.notHair, ux, uy)) then[i] = at(ux, uy);
    }
  }
  plans.set(key, (plan = { first, then }));
  return plan;
}
/**
 * One pose from the waist up with the legs of another one (face.legs): walking with a plate in the hand, or
 * running with the arms up (face.both: the raised arm on both sides). Made from the two frames already
 * dressed, so it works with any clothes: the arms of the legs' frame are taken out by its tags.
 */
function mixFrame(app: Appearance, arms: PoseName, headFlip: boolean, gaze: number, face: FaceOverride): HTMLCanvasElement {
  let m = cache.get(app);
  if (!m) cache.set(app, (m = new Map()));
  const { legs, both, ...rest } = face;
  const key = `mix/${arms}/${legs}/${both ? 1 : 0}/${headFlip ? 1 : 0}/${gaze}/${JSON.stringify(rest)}`;
  const hit = frames.get(m, key);
  if (hit) return hit;
  const top = getFrame(app, arms, headFlip, gaze, rest, true), low = getFrame(app, legs!, headFlip, gaze, rest, true);
  const W = low.width, H = low.height;
  const u = pixels(top), l = pixels(low), out = new ImageData(W, H), o = new Uint32Array(out.data.buffer);
  const { first, then } = mixPlan(arms, legs!, !!both, W, H), N = W * H;
  for (let i = 0; i < N; i++) {
    let c = first[i] >= 0 ? u[first[i]] : 0;
    // see-through there: what the plan says goes next (N and up: a pixel of the legs' frame)
    if (!(c >>> 24) && then[i] >= 0) c = then[i] >= N ? l[then[i] - N] : u[then[i]];
    o[i] = c;
  }
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  cv.getContext('2d', IN_MEMORY)!.putImageData(out, 0, 0);
  frames.put(m, key, cv);
  return cv;
}

/** The artist's walk cycle (assets/sprites/cuerpo/caminar-N.png), each frame shown this long. */
const WALK_MS = 110;
/** Running (the default) plays the same frames faster, in step with RUN_SPEED. */
const RUN_MS = 68;
/** How long each in-between pose is shown. */
const TRANS_MS = 120;
/** Poses from standing to lying down, in order (the artist's sit and lie sequences). */
const LADDER: PoseName[] = ['stand', 'sitA', 'sitB', 'sit', 'kneel', 'lie'];
const STEP: Record<Anim, number> = { idle: 0, walk: 0, run: 0, sit: 3, lie: 5, skate: 0 };
/** In the air: one of the walk's frames (every garment has it drawn), a foot behind. */
const AIR_POSE: PoseName = 'walk3';
/** Pushing on the ice: one leg, glide, the other leg, glide (ms each). */
const SKATE_CYCLE: [PoseName, number][] = [['skate1', 180], ['stand', 220], ['skate2', 180], ['stand', 220]];
const SKATE_MS = SKATE_CYCLE.reduce((t, s) => t + s[1], 0);

/**
 * Plays the pose transitions: stand -> bend -> crouch -> sit -> kneel -> lie back, and the same in
 * reverse when getting up. The network only carries the stable state (idle/walk/sit/lie).
 */
export class Animator {
  anim: Anim;
  /** 1 = facing right (as drawn), -1 = facing left (mirrored). Kept while sitting or lying. */
  face: 1 | -1 = 1;
  private queue: PoseName[] = [];
  private stepStart = 0;

  constructor(anim: Anim = 'idle') { this.anim = anim; }

  set(next: Anim, now: number) {
    if (next === this.anim) return;
    const from = this.currentStep(now), to = STEP[next];
    const seq: PoseName[] = [];
    if (to > from) for (let s = from + 1; s < to; s++) seq.push(LADDER[s]);
    else for (let s = from - 1; s > to; s--) seq.push(LADDER[s]);
    this.queue = seq;
    this.stepStart = now;
    this.anim = next;
  }

  /** Ladder step shown right now (so a reversal mid-transition starts from where it is). */
  private currentStep(now: number) {
    const p = this.peek(now);
    return p ? LADDER.indexOf(p) : STEP[this.anim];
  }

  private peek(now: number): PoseName | null {
    while (this.queue.length && now - this.stepStart >= TRANS_MS) { this.queue.shift(); this.stepStart += TRANS_MS; }
    if (!this.queue.length) return null;
    return this.queue[0];
  }

  pose(now: number): PoseName {
    const p = this.peek(now);
    if (p) return p;
    if (this.air) return AIR_POSE;
    if (this.anim === 'walk' || this.anim === 'run')
      return `walk${Math.floor(now / (this.anim === 'run' ? RUN_MS : WALK_MS)) % WALK_FRAMES}` as PoseName;
    if (this.anim === 'skate') {
      let t = now % SKATE_MS;
      for (const [p, ms] of SKATE_CYCLE) { if (t < ms) return p; t -= ms; }
    }
    return LADDER[STEP[this.anim]];
  }

  /** Turns towards a horizontal movement (dx in world pixels). */
  turn(dx: number) {
    if (dx < -0.01) this.face = -1;
    else if (dx > 0.01) this.face = 1;
  }

  /** Flying: the legs hang, one bent, whatever it does. */
  air = false;
  /** True while a sit/lie/get-up animation is playing. */
  busy(now: number) { return this.peek(now) !== null; }
}

export const headTopOf = poseHeadTop;

/** A blink: open -> half -> closed -> half -> open, each frame this long (ms). */
const BLINK: [ms: number, eyes: 'half' | 'closed'][] = [[45, 'half'], [85, 'closed'], [65, 'half']];
const BLINK_MS = BLINK.reduce((t, [ms]) => t + ms, 0);

/**
 * Natural blinking: every 2.5–6 s (sometimes twice in a row), only while the eyes shown are open.
 * Each character has its own, so they never blink in step.
 */
export class Blinker {
  private start = performance.now() + 800 + Math.random() * 4000;

  /** The face to draw: the expression, with the blink on top. */
  face(app: Appearance, ex: Expression | null, now: number): FaceOverride {
    const f = expressionFace(ex);
    let t = now - this.start;
    if (t < 0) return f;
    if (t >= BLINK_MS) {
      this.start = now + (Math.random() < 0.15 ? 180 : 2500 + Math.random() * 3500);
      return f;
    }
    if (!eyesOpen(f.eyes ?? app.eyes.id)) return f;
    for (const [ms, eyes] of BLINK) {
      if (t < ms) return { ...f, eyes: BLINK_EYES[eyes], eyesL: undefined };
      t -= ms;
    }
    return f;
  }
}

/**
 * Gaze towards a point (dx, dy: world pixels from the middle of the head, y down), head-local:
 * one of 8 directions (45° sectors), or the center when the point is very close.
 * face and headFlip mirror the head on screen, so they mirror the direction too.
 */
export function gazeToward(dx: number, dy: number, face: 1 | -1, headFlip: boolean): number {
  if (Math.hypot(dx, dy) < 14) return 0;
  const lx = dx * face * (headFlip ? -1 : 1);
  const k = ((Math.round(Math.atan2(dy, lx) / (Math.PI / 4)) % 8) + 8) % 8; // 0 right, 1 down-right ... clockwise
  return [3, 4, 5, 6, 7, 8, 1, 2][k];
}
/** Middle of the head in world pixels relative to the feet, for the way the character faces. */
export function headCenterOf(pose: PoseName, face: 1 | -1): [number, number] {
  const [x, y] = poseHeadCenter(pose);
  return [x * face, y];
}

/** Leaning forward while flying: how many rows down from the neck move one more pixel back. */
const LEAN_ROWS = [0, 9, 5.5];
const leans = new WeakMap<HTMLCanvasElement, HTMLCanvasElement[]>();
/** The same frame leaning: its rows move whole, everything worn with them, so nothing loses its shape. */
function leaned(cv: HTMLCanvasElement, pose: PoseName, k: number): HTMLCanvasElement {
  if (!LEAN_ROWS[k]) return cv;
  let all = leans.get(cv);
  if (!all) leans.set(cv, (all = []));
  let o = all[k];
  if (!o) {
    o = all[k] = document.createElement('canvas');
    o.width = cv.width; o.height = cv.height;
    const g = o.getContext('2d', IN_MEMORY)!, neck = PAD_TOP + POSE_BITMAPS[pose].nk[1] + 2;
    g.drawImage(cv, 0, 0, cv.width, neck, 0, 0, cv.width, neck);
    for (let y = neck; y < cv.height; y++) g.drawImage(cv, 0, y, cv.width, 1, -Math.round((y - neck) / LEAN_ROWS[k]), y, cv.width, 1);
  }
  return o;
}
/** What is drawn for a look, from back to front: one frame, or flying, the wings (they beat on their own, so few pictures are needed) and the body. */
export function framesOf(app: Appearance, pose: PoseName, headFlip: boolean, gaze: number, look: FaceOverride): HTMLCanvasElement[] {
  if (look.fly === undefined) return [getFrame(app, pose, headFlip, gaze, look, true)];
  const { lean = 0, fly, ...rest } = look, legs = look.legs ?? pose;
  return [
    getFrame(app, legs, headFlip, 0, { fly, wings: true, noShadow: true }, true),
    leaned(getFrame(app, pose, headFlip, gaze, { ...rest, fly: -1 }, true), legs, lean),
  ];
}

/**
 * Draws the character with its feet at integer (x, y), `scale` device pixels per sprite pixel.
 * face = -1 mirrors the sprite around its feet (walking or resting towards the left).
 * headFlip turns only the head to the other side; gaze is where the pupils look.
 */
export function drawCharacter(ctx: CanvasRenderingContext2D, app: Appearance, pose: PoseName, x: number, y: number, scale = 1, face: 1 | -1 = 1, headFlip = false, gaze = 0, look: FaceOverride = {}) {
  for (const cv of framesOf(app, pose, headFlip, gaze, look)) drawFrame(ctx, cv, x, y, scale, face);
}
function drawFrame(ctx: CanvasRenderingContext2D, cv: HTMLCanvasElement, x: number, y: number, scale: number, face: 1 | -1) {
  const { im, x: fx, y: fy } = onSheet(cv);
  const top = Math.round(y - ANCHOR_Y * scale) - PAD_TOP * scale;
  if (face === 1) {
    ctx.drawImage(im, fx, fy, cv.width, cv.height, Math.round(x - ANCHOR_X * scale) - PAD_X * scale, top, cv.width * scale, cv.height * scale);
    return;
  }
  ctx.save();
  ctx.translate(Math.round(x + (ANCHOR_X + 1) * scale) + PAD_X * scale, top);
  ctx.scale(-1, 1);
  ctx.drawImage(im, fx, fy, cv.width, cv.height, 0, 0, cv.width * scale, cv.height * scale);
  ctx.restore();
}

/** A frame's silhouette grown by one pixel all around, in one color (made once per frame). */
const outlines = new WeakMap<HTMLCanvasElement, HTMLCanvasElement>();
function outlineOf(cv: HTMLCanvasElement, color: string) {
  let o = outlines.get(cv);
  if (o) return o;
  const w = cv.width, hh = cv.height;
  const src = cv.getContext('2d')!.getImageData(0, 0, w, hh).data;
  o = document.createElement('canvas');
  o.width = w + 2; o.height = hh + 2;
  const octx = o.getContext('2d', IN_MEMORY)!;
  octx.fillStyle = color;
  for (let y = 0; y < hh; y++)
    for (let x = 0; x < w; x++) if (src[(y * w + x) * 4 + 3] > 0) octx.fillRect(x, y, 3, 3);
  outlines.set(cv, o);
  return o;
}

/**
 * A thick outline around a character (the player you clicked): drawn just before it, with the same
 * arguments as drawCharacter.
 */
export function drawCharacterOutline(ctx: CanvasRenderingContext2D, app: Appearance, pose: PoseName, x: number, y: number, scale = 1, face: 1 | -1 = 1, headFlip = false, gaze = 0, look: FaceOverride = {}) {
  for (const cv of framesOf(app, pose, headFlip, gaze, look)) drawOutline(ctx, outlineOf(cv, '#fff'), x, y, scale, face);
}
function drawOutline(ctx: CanvasRenderingContext2D, o: HTMLCanvasElement, x: number, y: number, scale: number, face: 1 | -1) {
  const top = Math.round(y - ANCHOR_Y * scale) - (PAD_TOP + 1) * scale;
  if (face === 1) {
    ctx.drawImage(o, Math.round(x - ANCHOR_X * scale) - (PAD_X + 1) * scale, top, o.width * scale, o.height * scale);
    return;
  }
  ctx.save();
  ctx.translate(Math.round(x + (ANCHOR_X + 1) * scale) + (PAD_X + 1) * scale, top);
  ctx.scale(-1, 1);
  ctx.drawImage(o, 0, 0, o.width * scale, o.height * scale);
  ctx.restore();
}

/**
 * Makes a canvas crisp on HiDPI / Windows scaling: backing store in device pixels. Returns the device
 * pixel ratio used. Inside a part of the page shrunk with CSS zoom (the interface is at 90 % on
 * computers), the canvas shows smaller, so it gets fewer device pixels: still one per pixel.
 */
export function fitCanvas(cv: HTMLCanvasElement, cssW: number, cssH: number): number {
  const zoom = (cv as HTMLCanvasElement & { currentCSSZoom?: number }).currentCSSZoom ?? 1;
  const dpr = (window.devicePixelRatio || 1) * zoom;
  const w = Math.round(cssW * dpr), h = Math.round(cssH * dpr);
  if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
  cv.style.width = cssW + 'px';
  cv.style.height = cssH + 'px';
  return dpr;
}
