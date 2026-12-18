import { h } from './dom.ts';
import { Animator, drawCharacter, drawCharacterOutline, fitCanvas } from './sprites.ts';
import { poseHeadTop, type Anim } from '../../shared/src/character.ts';
import type { Character } from './store.ts';

export interface PreviewState { c: Character; anim?: Anim; zoom?: number; bg?: string; paused?: boolean; headFlip?: boolean }

/** Animated character preview in a green box (home + editor). Pixel-perfect on any screen scaling. */
export function previewBox(get: () => PreviewState, showName = true) {
  const cv = h('canvas.pixel', {}) as HTMLCanvasElement;
  const tag = h('div.tag', {});
  const box = h('div.preview', {}, cv, showName ? tag : null);
  const ctx = cv.getContext('2d')!;
  let raf = 0;
  let frozen = 0;
  const animator = new Animator();
  const loop = (t: number) => {
    const { c, anim = 'idle', zoom = 5, bg, paused, headFlip = false } = get();
    const size = box.clientWidth || 375;
    const dpr = fitCanvas(cv, size, size);
    box.style.background = bg ?? '';
    if (!paused) frozen = t;
    animator.set(anim, frozen);
    // integer device pixels per sprite pixel => no blur, no shimmer
    const scale = Math.max(1, Math.round(zoom * dpr * (size / 375)));
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, cv.width, cv.height);
    // centered by the body's real height (head + a hat's worth above it), but the head stays under
    // the name tag and the feet inside the box
    const tall = poseHeadTop('stand') + 8;
    const groundY = Math.round(Math.min(cv.height - 4 * scale, Math.max(cv.height * 0.5 + (tall / 2) * scale, (showName ? 44 : 8) * dpr + (tall - 8) * scale)));
    drawCharacter(ctx, c.appearance, animator.pose(frozen), Math.round(cv.width / 2), groundY, scale, 1, headFlip);
    tag.textContent = c.name;
    raf = requestAnimationFrame(loop);
  };
  raf = requestAnimationFrame(loop);
  return { el: box, stop: () => cancelAnimationFrame(raf) };
}

/**
 * Phone editor: the character alone (no box), with a thin outline in the preview's color, floating at
 * the top center of the screen while the options scroll under it. show(): when it is visible.
 */
export function floatingFigure(get: () => PreviewState, show: () => boolean) {
  const cv = h('canvas.efloat.pixel.hidden', {}) as HTMLCanvasElement;
  const ctx = cv.getContext('2d')!;
  const tint = document.createElement('canvas');
  const tctx = tint.getContext('2d')!;
  const animator = new Animator();
  let raf = 0, frozen = 0;
  const SIZE = 132;
  const loop = (t: number) => {
    raf = requestAnimationFrame(loop);
    const on = show();
    cv.classList.toggle('hidden', !on);
    if (!on) return;
    const { c, anim = 'idle', bg = '#90ee90', paused, headFlip = false } = get();
    const dpr = fitCanvas(cv, SIZE, SIZE);
    if (!paused) frozen = t;
    animator.set(anim, frozen);
    const pose = animator.pose(frozen);
    const scale = Math.max(1, Math.round(2 * dpr));
    const x = Math.round(cv.width / 2), y = Math.round(cv.height - 6 * dpr);
    // the outline: the white one, turned into the preview's color
    if (tint.width !== cv.width || tint.height !== cv.height) { tint.width = cv.width; tint.height = cv.height; }
    tctx.globalCompositeOperation = 'source-over';
    tctx.clearRect(0, 0, tint.width, tint.height);
    tctx.imageSmoothingEnabled = false;
    drawCharacterOutline(tctx, c.appearance, pose, x, y, scale, 1, headFlip);
    tctx.globalCompositeOperation = 'source-in';
    tctx.fillStyle = bg;
    tctx.fillRect(0, 0, tint.width, tint.height);
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, cv.width, cv.height);
    ctx.drawImage(tint, 0, 0);
    drawCharacter(ctx, c.appearance, pose, x, y, scale, 1, headFlip);
  };
  raf = requestAnimationFrame(loop);
  return { el: cv, stop: () => cancelAnimationFrame(raf) };
}
