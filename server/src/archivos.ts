/**
 * The built game's files. Next to each one the build leaves a lighter copy (tools/comprimir.mjs):
 * .br for text, .webp for pictures. Whoever can read it gets that one. Videos and sounds can be asked
 * for in parts (Range), which Safari needs to play them.
 */
import type { IncomingMessage, ServerResponse } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const DIST = normalize(fileURLToPath(new URL('../../client/dist/', import.meta.url)));
const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.gif': 'image/gif',
  '.svg': 'image/svg+xml', '.json': 'application/json', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.webp': 'image/webp',
  '.mp4': 'video/mp4', '.webm': 'video/webm', '.mp3': 'audio/mpeg', '.wav': 'audio/wav',
};
const isFile = (f: string) => stat(f).then((st) => st.isFile(), () => false);

export async function sendFile(req: IncomingMessage, res: ServerResponse, path: string) {
  // only files inside client/dist; anything else (or a missing file) gets the page itself
  let file = normalize(join(DIST, path));
  if (!file.startsWith(DIST) || !(await isFile(file))) file = join(DIST, 'index.html');
  const ext = extname(file);
  const head: Record<string, string | number> = {
    'content-type': TYPES[ext] ?? 'application/octet-stream',
    'cache-control': file.includes(`${sep}assets${sep}`) ? 'public, max-age=31536000, immutable' : 'no-cache',
  };
  try {
    if (ext === '.png') {
      head.vary = 'Accept';
      if (/image\/webp/.test(req.headers.accept ?? '') && await isFile(file + '.webp')) { file += '.webp'; head['content-type'] = 'image/webp'; }
    } else if (await isFile(file + '.br')) {
      head.vary = 'Accept-Encoding';
      if (/\bbr\b/.test(String(req.headers['accept-encoding'] ?? ''))) { file += '.br'; head['content-encoding'] = 'br'; }
    }
    let body = await readFile(file), code = 200;
    if (/^(video|audio)/.test(String(head['content-type']))) {
      head['accept-ranges'] = 'bytes';
      const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range ?? '');
      if (m && (m[1] || m[2])) {
        const size = body.length;
        const from = m[1] ? Number(m[1]) : Math.max(0, size - Number(m[2]));
        const to = m[1] && m[2] ? Math.min(Number(m[2]), size - 1) : size - 1;
        if (from > to) { res.writeHead(416, { 'content-range': `bytes */${size}` }); res.end(); return; }
        head['content-range'] = `bytes ${from}-${to}/${size}`;
        body = body.subarray(from, to + 1);
        code = 206;
      }
    }
    head['content-length'] = body.length;
    res.writeHead(code, head);
    res.end(req.method === 'HEAD' ? undefined : body);
  } catch {
    res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
    res.end('Falta compilar el juego: npm run build');
  }
}
