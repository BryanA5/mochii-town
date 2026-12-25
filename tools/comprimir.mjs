/**
 * Al final de `npm run build`: deja en client/dist, junto a cada archivo, una copia más liviana que
 * el servidor envía en su lugar (server/src/archivos.ts), para gastar menos tráfico:
 *   .js .css .html .json .svg -> .br     .png -> .webp (sin pérdida: los mismos píxeles)
 * Los originales de assets/ no se tocan.
 */
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { brotliCompress, constants } from 'node:zlib';

const br = promisify(brotliCompress);
const DIST = fileURLToPath(new URL('../client/dist/', import.meta.url));
const sharp = await import('sharp').then((m) => m.default, () => null);
if (!sharp) console.warn('comprimir: falta "sharp"; las imágenes van como PNG');

let before = 0, after = 0;
async function one(file) {
  const png = file.endsWith('.png');
  if (png ? !sharp : !/\.(js|css|html|json|svg)$/.test(file)) return;
  const raw = await readFile(file);
  const small = png
    ? await sharp(raw).webp({ lossless: true, effort: 4 }).toBuffer()
    : await br(raw, { params: { [constants.BROTLI_PARAM_QUALITY]: 11, [constants.BROTLI_PARAM_SIZE_HINT]: raw.length } });
  before += raw.length;
  after += Math.min(raw.length, small.length);
  if (small.length < raw.length) await writeFile(file + (png ? '.webp' : '.br'), small);
}
const files = (await readdir(DIST, { recursive: true, withFileTypes: true })).filter((f) => f.isFile()).map((f) => join(f.parentPath, f.name));
const next = files.values();
await Promise.all(Array.from({ length: 4 }, async () => { for (const f of next) await one(f); }));
console.log(`comprimir: ${(before / 1e6).toFixed(1)} MB -> ${(after / 1e6).toFixed(1)} MB`);
