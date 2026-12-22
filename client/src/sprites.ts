import { renderCharacter, PAD_X, PAD_TOP, ANCHOR_X, ANCHOR_Y, poseHeadTop, poseHeadCenter, expressionFace, eyesOpen, BLINK_EYES, type Anim, type Appearance, type Expression, type FaceOverride, type PoseName } from '../../shared/src/character.ts';
import { WALK_FRAMES } from '../../shared/src/poses.gen.ts';

const cache = new WeakMap<Appearance, Map<string, HTMLCanvasElement>>();

/**
 * headFlip: the head turned to the other side (H key). gaze: where the pupils look (0 = center).
 * face: eyes, brows or mouth shown instead of the character's own (an expression or a blink).
 * full: with the room around the 80x80 frame (PAD_X, PAD_TOP) for hair and tails that stick out of it; without
 * it, just the 80x80 frame (thumbnails crop it).
 */
export function getFrame(app: Appearance, pose: PoseName, headFlip = false, gaze = 0, face: FaceOverride = {}, full = false): HTMLCanvasElement {
  let m = cache.get(app);
  if (!m) cache.set(app, (m = new Map()));
  // every field separated: "walk1" + gaze 2 must not read as "walk12" with the eyes centered
  const key = `${pose}/${headFlip ? 1 : 0}/${gaze}/${face.eyes ?? ""},${face.eyesL ?? ""},${face.brows ?? ""},${face.mouth ?? ""},${face.look ?? ""},${face.lookL ?? ""}${face.noShadow ? '/ns' : ''}${face.item ? '/' + face.item : ''}${face.head ? '/h' + face.head : ''}${face.tears !== undefined ? '/t' + face.tears : ''}${full ? '/full' : ''}`;
  let cv = m.get(key);
  if (!cv) {
    const fr = renderCharacter(app, pose, headFlip, gaze, face, false, full);
    cv = document.createElement('canvas');
    cv.width = fr.width; cv.height = fr.height;
    cv.getContext('2d')!.putImageData(new ImageData(fr.data, fr.width, fr.height), 0, 0);
    m.set(key, cv);
  }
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

/**
 * Draws the character with its feet at integer (x, y), `scale` device pixels per sprite pixel.
 * face = -1 mirrors the sprite around its feet (walking or resting towards the left).
 * headFlip turns only the head to the other side; gaze is where the pupils look.
 */
export function drawCharacter(ctx: CanvasRenderingContext2D, app: Appearance, pose: PoseName, x: number, y: number, scale = 1, face: 1 | -1 = 1, headFlip = false, gaze = 0, look: FaceOverride = {}) {
  const cv = getFrame(app, pose, headFlip, gaze, look, true);
  const top = Math.round(y - ANCHOR_Y * scale) - PAD_TOP * scale;
  if (face === 1) {
    ctx.drawImage(cv, Math.round(x - ANCHOR_X * scale) - PAD_X * scale, top, cv.width * scale, cv.height * scale);
    return;
  }
  ctx.save();
  ctx.translate(Math.round(x + (ANCHOR_X + 1) * scale) + PAD_X * scale, top);
  ctx.scale(-1, 1);
  ctx.drawImage(cv, 0, 0, cv.width * scale, cv.height * scale);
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
  const octx = o.getContext('2d')!;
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
  const o = outlineOf(getFrame(app, pose, headFlip, gaze, look, true), '#fff');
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
