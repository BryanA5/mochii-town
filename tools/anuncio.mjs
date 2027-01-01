// npm run anuncio: toma assets/novedades/anuncio.md y lo deja listo para la próxima subida (npm run publicar).
// Escribe client/src/anuncio.gen.ts. Cada jugador lo ve una sola vez; si el anuncio cambia y vuelves a correr
// este comando, todos lo ven de nuevo con lo nuevo. Si no cambió nada, no se vuelve a mostrar.
// Con --sin-aviso conserva el id del que está publicado: quien ya lo vio no lo ve saltar otra vez (queda en "changelog").
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, '$1')), '..');
const DIR = path.join(ROOT, 'assets', 'novedades');
const SRC = path.join(DIR, 'anuncio.md');
const OUT = path.join(ROOT, 'client', 'src', 'anuncio.gen.ts');
const MEDIA = /\.(png|gif|jpe?g|webp|mp4|webm)$/i;

const fail = (msg) => { console.log(`\n✗ ${msg}`); process.exit(1); };
if (!fs.existsSync(SRC)) fail('No existe assets/novedades/anuncio.md');

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/** **negrita**, *cursiva*, ~~tachado~~, [texto](enlace) y {color}texto{/} */
const COLORS = { verde: '#69db7c', rojo: '#ff8787', azul: '#74c0fc', amarillo: '#ffd43b', morado: '#b197fc', rosado: '#f783ac', naranja: '#ffa94d', gris: '#adb5bd' };
const problems = [];
function inline(s) {
  let out = esc(s);
  out = out.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, t, u) => /^https?:\/\//.test(u) ? `<a href="${u}" target="_blank" rel="noopener">${t}</a>` : (problems.push(`El enlace "${u}" debe empezar con https://`), t));
  out = out.replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
  out = out.replace(/(^|[^*\w])\*(?!\s)(.+?)\*(?!\w)/g, '$1<i>$2</i>');
  out = out.replace(/~~(.+?)~~/g, '<s>$1</s>');
  out = out.replace(/\{(\w+)\}(.+?)\{\/\}/g, (_, c, t) => COLORS[c] ? `<span style="color:${COLORS[c]}">${t}</span>` : (problems.push(`El color {${c}} no existe (usa: ${Object.keys(COLORS).join(', ')})`), t));
  return out;
}
function youtube(u) {
  const m = u.match(/(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([\w-]{6,})/);
  return m ? `https://www.youtube.com/embed/${m[1]}` : null;
}

function leer(file) {
// quita los comentarios <!-- ... --> (pueden ocupar varias líneas)
const lines = fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '').replace(/<!--[\s\S]*?-->/g, '').split(/\r?\n/);
let version = '', titulo = '';
const bloques = [];
let para = null, list = null;
const flush = () => { para = null; list = null; };
// varias imágenes o videos en una misma línea (![texto](a.mp4) (b.png), o ![texto](a.mp4) ![otro](b.png)):
// cada uno a su línea, en el mismo orden (el primero arriba)
const split = (raw) => {
  const line = raw.trim();
  if (!/^!\[[^\]]*\]\([^)\s]+\)(\s*(!\[[^\]]*\])?\([^)\s]+\))+$/.test(line)) return [raw];
  let alt = '';
  return [...line.matchAll(/(?:!\[([^\]]*)\])?\(([^)\s]+)\)/g)].map((m) => `![${alt = m[1] ?? alt}](${m[2]})`);
};
for (const raw of lines.flatMap(split)) {
  const line = raw.trim();
  let m;
  if (!bloques.length && !para && (m = line.match(/^version:\s*(.+)$/i))) { version = m[1].trim(); continue; }
  if (!bloques.length && !para && (m = line.match(/^titulo:\s*(.+)$/i))) { titulo = m[1].trim(); continue; }
  if (!line) { flush(); continue; }
  if (/^(-{3,}|\*{3,}|_{3,})$/.test(line)) { flush(); bloques.push({ t: 'hr' }); continue; }
  if ((m = line.match(/^(#{1,3})\s+(.+)$/))) { flush(); bloques.push({ t: 'h' + m[1].length, html: inline(m[2]) }); continue; }
  if ((m = line.match(/^!\[([^\]]*)\]\(([^)\s]+)\)$/))) {
    flush();
    const [, alt, src] = m;
    const yt = /^https?:\/\//.test(src) ? youtube(src) : null;
    if (yt) bloques.push({ t: 'youtube', src: yt });
    else if (/^https?:\/\//.test(src)) bloques.push({ t: /\.(mp4|webm)$/i.test(src) ? 'video' : 'img', src, alt });
    else if (!MEDIA.test(src)) problems.push(`"${src}": usa .png, .gif, .jpg, .webp, .mp4 o .webm`);
    else if (!fs.existsSync(path.join(DIR, src))) problems.push(`No encuentro assets/novedades/${src}`);
    else bloques.push({ t: /\.(mp4|webm)$/i.test(src) ? 'video' : 'img', file: src, alt });
    continue;
  }
  if ((m = line.match(/^[-*•]\s+(.+)$/))) {
    para = null;
    if (!list) { list = { t: 'ul', items: [] }; bloques.push(list); }
    list.items.push(inline(m[1]));
    continue;
  }
  list = null;
  // un salto de línea dentro de un párrafo se respeta; una línea en blanco empieza otro párrafo
  if (para) para.html += '<br>' + inline(line);
  else { para = { t: 'p', html: inline(line) }; bloques.push(para); }
}
return { version, titulo, bloques };
}

let { version, titulo, bloques } = leer(SRC);
// el anuncio en otros idiomas: idiomas/anuncio.en.md, .ru.md, .id.md. Si uno es de otra versión, en ese idioma se ve en español
const idiomas = {}, viejos = [];
for (const l of ['en', 'ru', 'id']) {
  const f = path.join(DIR, 'idiomas', `anuncio.${l}.md`);
  if (!fs.existsSync(f)) continue;
  const t = leer(f);
  if (t.version === version && t.titulo && t.bloques.length) idiomas[l] = { titulo: t.titulo, bloques: t.bloques }; else viejos.push(l);
}
if (problems.length) fail('Hay que arreglar el anuncio (no se cambió nada):\n  - ' + problems.join('\n  - '));
if (!version) fail('Falta la línea "version: ..." al principio del anuncio.');
if (!bloques.length) fail('El anuncio está vacío.');
if (!titulo) titulo = `¡Bienvenido a la v${version}!`;

// el mismo anuncio que ya está publicado conserva su id: nadie lo vuelve a ver
let prev = null;
try { prev = JSON.parse(fs.readFileSync(OUT, 'utf8').match(/= (\{[\s\S]*\});/)[1]); } catch { /* primera vez */ }
const same = prev && prev.id && JSON.stringify([prev.version, prev.titulo, prev.bloques]) === JSON.stringify([version, titulo, bloques]) /* corregir una traducción no lo vuelve a mostrar */;
const quiet = process.argv.includes('--sin-aviso');
let pub = null;
if (quiet) {
  const g = spawnSync('git', ['show', 'HEAD:client/src/anuncio.gen.ts'], { cwd: ROOT, encoding: 'utf8' });
  try { pub = JSON.parse(g.stdout.replace(/\r/g, '').match(/= (\{[\s\S]*\});/)[1]).id; } catch { fail('No encuentro el anuncio publicado: corre npm run anuncio sin --sin-aviso.'); }
}
const id = pub ?? (same ? prev.id : new Date().toISOString());
const data = { id, version, titulo, bloques, idiomas };
fs.writeFileSync(OUT,
  '// Lo escribe `npm run anuncio` desde assets/novedades/anuncio.md. No lo edites a mano.\n' +
  `export const ANUNCIO: { id: string; version: string; titulo: string; bloques: any[]; idiomas?: Record<string, { titulo: string; bloques: any[] }> } = ${JSON.stringify(data, null, 2)};\n`);
// la primera imagen de cada video: es lo que se ve hasta darle play (así el video no se descarga antes)
for (const b of bloques) {
  if (b.t !== 'video' || !b.file) continue;
  const video = path.join(DIR, b.file), foto = video + '.jpg';
  if (fs.existsSync(foto) && fs.statSync(foto).mtimeMs >= fs.statSync(video).mtimeMs) continue;
  const r = spawnSync('ffmpeg', ['-v', 'error', '-y', '-ss', '1', '-i', video, '-frames:v', '1', '-vf', "scale='min(960,iw)':-2", '-q:v', '5', foto]);
  if (r.status !== 0 || !fs.existsSync(foto)) console.log(`  (sin foto previa para ${b.file}: se verá igual al darle play)`);
}
// con npm run dev abierto: que vuelva a mirar qué imágenes y videos hay en assets/novedades
const now = new Date();
fs.utimesSync(path.join(ROOT, 'client', 'src', 'anuncio.ts'), now, now);

const imgs = bloques.filter((b) => b.t === 'img' || b.t === 'video' || b.t === 'youtube').length;
console.log(`\n${pub ? '✓ Anuncio listo, sin aviso: no le salta a quien ya vio el anterior.' : same ? '= El anuncio no cambió: quien ya lo vio no lo verá de nuevo.' : '✓ Anuncio listo.'}`);
console.log(`  ${titulo}  (versión ${version}, ${bloques.length} bloques${imgs ? `, ${imgs} imagen/video` : ''})`);
if (Object.keys(idiomas).length) console.log(`  También en: ${Object.keys(idiomas).join(', ')}`);
if (viejos.length) console.log(`  (en ${viejos.join(', ')} se verá en español: su archivo de assets/novedades/idiomas es de otra versión)`);
console.log('  Para verlo en tu computadora: npm run dev');
console.log('  Para que lo vean los jugadores: npm run publicar');
