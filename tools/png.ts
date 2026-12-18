// Minimal PNG reader/writer (8-bit gray, RGB, palette, gray+alpha, RGBA; no interlace). No dependencies.
import { deflateSync, inflateSync } from 'node:zlib';

export interface Image { width: number; height: number; data: Uint8Array } // RGBA

const CRC = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc = (b: Uint8Array) => {
  let c = 0xffffffff;
  for (const x of b) c = CRC[(c ^ x) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};

export function encodePng({ width: w, height: h, data }: Image): Buffer {
  const chunk = (type: string, body: Buffer) => {
    const len = Buffer.alloc(4); len.writeUInt32BE(body.length);
    const td = Buffer.concat([Buffer.from(type), body]);
    const c = Buffer.alloc(4); c.writeUInt32BE(crc(td));
    return Buffer.concat([len, td, c]);
  };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6;
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) Buffer.from(data.buffer, data.byteOffset + y * w * 4, w * 4).copy(raw, y * (w * 4 + 1) + 1);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

export function decodePng(buf: Buffer): Image {
  if (buf.readUInt32BE(0) !== 0x89504e47) throw new Error('no es un PNG');
  let p = 8, w = 0, h = 0, depth = 0, type = 0, interlace = 0;
  let pal: number[][] = [], trns: number[] = [];
  const idat: Buffer[] = [];
  while (p < buf.length) {
    const len = buf.readUInt32BE(p), t = buf.toString('latin1', p + 4, p + 8), body = buf.subarray(p + 8, p + 8 + len);
    if (t === 'IHDR') { w = body.readUInt32BE(0); h = body.readUInt32BE(4); depth = body[8]; type = body[9]; interlace = body[12]; }
    else if (t === 'PLTE') for (let i = 0; i < len; i += 3) pal.push([body[i], body[i + 1], body[i + 2]]);
    else if (t === 'tRNS') trns = [...body];
    else if (t === 'IDAT') idat.push(body);
    p += 12 + len;
  }
  if (depth !== 8 || interlace) throw new Error('usa PNG de 8 bits sin entrelazado (exportación normal de Aseprite/LibreSprite/Piskel)');
  const ch = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[type];
  if (!ch) throw new Error('tipo de color PNG no soportado: ' + type);
  const raw = inflateSync(Buffer.concat(idat));
  const stride = w * ch, px = new Uint8Array(stride * h);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)], src = y * (stride + 1) + 1, dst = y * stride;
    for (let x = 0; x < stride; x++) {
      const a = x >= ch ? px[dst + x - ch] : 0, b = y ? px[dst - stride + x] : 0, c = x >= ch && y ? px[dst - stride + x - ch] : 0;
      let v = raw[src + x];
      if (f === 1) v += a; else if (f === 2) v += b; else if (f === 3) v += (a + b) >> 1;
      else if (f === 4) { const pp = a + b - c, pa = Math.abs(pp - a), pb = Math.abs(pp - b), pc = Math.abs(pp - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
      px[dst + x] = v & 255;
    }
  }
  const data = new Uint8Array(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    const s = i * ch;
    let rgba: number[];
    if (type === 0) rgba = [px[s], px[s], px[s], 255];
    else if (type === 2) rgba = [px[s], px[s + 1], px[s + 2], 255];
    else if (type === 3) rgba = [...(pal[px[s]] ?? [0, 0, 0]), trns[px[s]] ?? 255];
    else if (type === 4) rgba = [px[s], px[s], px[s], px[s + 1]];
    else rgba = [px[s], px[s + 1], px[s + 2], px[s + 3]];
    data.set(rgba, i * 4);
  }
  return { width: w, height: h, data };
}
