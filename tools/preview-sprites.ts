// Renders a sprite sheet preview to tools/out/preview.png  (node tools/preview-sprites.ts [scale])
import { writeFileSync, mkdirSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { renderCharacter, DEFAULT_APPEARANCE, FRAME_W, FRAME_H, type Appearance, type PoseName, POSE_NAMES } from '../shared/src/character.ts';

const SCALE = Number(process.argv[2] ?? 4);

const base = DEFAULT_APPEARANCE;
const hair = (id: number, c = '#987a68') => ({ hairFront: { id, c: [c] } });
const looks: Appearance[] = [
  base,
  { ...base, ...hair(1) },
  { ...base, ...hair(2) },
  { ...base, ...hair(3) },
  { ...base, ...hair(4) },
  { ...base, ...hair(2, '#2b2233'), eyes: { ...base.eyes, iris: '#1971c2' }, top: { id: 1, c: ['#f1f3f5', '#4dabf7'] }, bottom: { id: 3, c: ['#f06595', '#ffffff'] }, shoes: { id: 1, c: ['#f8f9fa', '#adb5bd'] }, socks: { id: 1, c: ['#ffffff', '#ff6b6b'] }, head: { id: 3, c: ['#f06595', '#c2255c'] } },
  { ...base, ...hair(3, '#e8590c'), skin: '#c68654', top: { id: 6, c: ['#da77f2', '#9c36b5'] }, shoes: { id: 3, c: ['#c0895e', '#8b5a3c'] } },
];
const cells: readonly PoseName[] = POSE_NAMES;

const W = cells.length * FRAME_W * SCALE, H = looks.length * FRAME_H * SCALE;
const img = new Uint8Array(W * H * 4);
for (let i = 0; i < W * H; i++) img.set([130, 184, 148, 255], i * 4); // 90ee90 background
looks.forEach((look, row) =>
  cells.forEach((pose, col) => {
    const fr = renderCharacter(look, pose);
    for (let y = 0; y < FRAME_H; y++)
      for (let x = 0; x < FRAME_W; x++) {
        const s = (y * FRAME_W + x) * 4, al = fr.data[s + 3] / 255;
        if (!al) continue;
        for (let sy = 0; sy < SCALE; sy++)
          for (let sx = 0; sx < SCALE; sx++) {
            const d = (((row * FRAME_H + y) * SCALE + sy) * W + (col * FRAME_W + x) * SCALE + sx) * 4;
            for (let k = 0; k < 3; k++) img[d + k] = img[d + k] * (1 - al) + fr.data[s + k] * al;
          }
      }
  }),
);

function png(w: number, h: number, rgba: Uint8Array) {
  const crcT = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc = (b: Buffer) => { let c = 0xffffffff; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const chunk = (type: string, data: Buffer) => {
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
    const td = Buffer.concat([Buffer.from(type), data]);
    const c = Buffer.alloc(4); c.writeUInt32BE(crc(td));
    return Buffer.concat([len, td, c]);
  };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6;
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) Buffer.from(rgba.buffer, y * w * 4, w * 4).copy(raw, y * (w * 4 + 1) + 1);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

mkdirSync(new URL('./out/', import.meta.url), { recursive: true });
writeFileSync(new URL('./out/preview.png', import.meta.url), png(W, H, img));
console.log(`preview.png ${W}x${H}`);
