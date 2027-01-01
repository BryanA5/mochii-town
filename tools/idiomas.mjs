// npm run idiomas: toma assets/idiomas/textos.txt y escribe client/src/idiomas/{en,ru,id}.json (también se hace solo al compilar y con npm run dev).
// Después dice qué textos del juego todavía no están en la lista. Con --solo no los busca.
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const at = (p) => fileURLToPath(new URL('../' + p, import.meta.url));
const LANGS = ['en', 'ru', 'id'], out = { en: {}, ru: {}, id: {} }, bad = [], keys = new Set();
fs.readFileSync(at('assets/idiomas/textos.txt'), 'utf8').replace(/^\uFEFF/, '').split(/\r?\n/).forEach((line, i) => {
  if (!line.trim() || line.startsWith('#')) return;
  const [es, ...t] = line.split('¦').map((x) => x.trim());
  if (t.length !== 3 || !es || t.some((x) => !x)) return bad.push(`línea ${i + 1}: faltan idiomas → ${line.slice(0, 80)}`);
  const need = [...es.matchAll(/\{(\d)[*#]?\}/g)].map((m) => m[1]).sort().join();
  if (keys.has(es)) bad.push(`línea ${i + 1}: «${es}» está repetida`);
  keys.add(es);
  t.forEach((x, k) => { if ([...x.matchAll(/\{(\d)\}/g)].map((m) => m[1]).sort().join() !== need) bad.push(`línea ${i + 1}: en ${LANGS[k]} no coinciden los {0} {1}`); out[LANGS[k]][es] = x; });
});
if (bad.length) console.log('Hay que arreglar en assets/idiomas/textos.txt (lo demás sí se usa):\n  - ' + bad.join('\n  - '));
fs.mkdirSync(at('client/src/idiomas'), { recursive: true });
for (const l of LANGS) {
  const file = at(`client/src/idiomas/${l}.json`), text = JSON.stringify(out[l], null, 0).replace(/","/g, '",\n"') + '\n';
  if (!fs.existsSync(file) || fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n') !== text) fs.writeFileSync(file, text);
}
console.log(`Idiomas: ${keys.size} textos en ${LANGS.length} idiomas.`);
if (process.argv.includes('--solo')) process.exit(0);

// ---------------- what the code shows and nobody translated
const ts = createRequire(import.meta.url)('typescript'), found = new Map();
const isText = (n) => ts.isStringLiteral(n) || n.kind === ts.SyntaxKind.NoSubstitutionTemplateLiteral;
const isSum = (n) => ts.isBinaryExpression(n) && n.operatorToken.kind === ts.SyntaxKind.PlusToken;
const shape = (n) => (ts.isParenthesizedExpression(n) ? shape(n.expression) : isText(n) ? n.text : ts.isTemplateExpression(n) ? n.head.text + n.templateSpans.map((s) => '\0' + s.literal.text).join('') : isSum(n) ? shape(n.left) + shape(n.right) : '\0');
const norm = (s) => s.trim().replace(/\{\d[*#]?\}|\0/g, '{}'), have = new Set([...keys].flatMap((k) => [norm(k), norm(k.replace(/^(una?|unos|unas) /, ''))]));
// pieces of a phrase that is already there whole
const PARTS = new Set(['día', 'fghjklñ', ', y dejarán de ser amigos', 'Aún no hay nadie.', 'Hay {} esperando.', '¿Quieres unirte a la carrera de {}? {}', '¿Bloquear a {}? No se verán ni podrán hablarse{}.', 'Guardar guitarra']);
const flip = (s) => [s, s.charAt(0).toLowerCase() + s.slice(1), s.charAt(0).toUpperCase() + s.slice(1)];
for (const f of fs.readdirSync(at('client/src'))) {
  if (!f.endsWith('.ts') || f === 'pixelfont.ts' || /\.gen\.|\.d\.|^idioma\.ts/.test(f)) continue;
  const src = ts.createSourceFile(f, fs.readFileSync(at('client/src/' + f), 'utf8'), 99, true);
  const visit = (n, done = false) => {
    if (ts.isImportDeclaration(n)) return;
    if (isText(n) || ts.isTemplateExpression(n) || isSum(n)) {
      const t = norm(shape(n)), known = flip(t).some((x) => have.has(x));
      // only what is surely Spanish: an accent, or several words that start with a capital letter
      if (!done && !PARTS.has(t) && (/[áéíóúñ¿¡]/i.test(t) || /^[A-ZÁÉÍÓÚ][a-záéíóúñ]+ [a-záéíóúñ]{2,}/.test(t)) && !known && !/[<>]|;$|:[^ ].*;/.test(t)) found.set(t, `${f}:${src.getLineAndCharacterOfPosition(n.pos).line + 1}`);
      if (isText(n)) return;
      return void ts.forEachChild(n, (k) => visit(k, (done || known) && (isText(k) || isSum(k))));
    }
    ts.forEachChild(n, (k) => visit(k));
  };
  visit(src);
}
if (found.size) console.log(`\nSin traducir (se ven en español; agrega una línea por cada uno):\n` + [...found].map(([t, w]) => `  ${t.replace(/\n/g, ' ')}   (${w})`).join('\n'));
else console.log('No falta ningún texto.');
