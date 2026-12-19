// npm run publicar [-- "mensaje"]: revisa el código, guarda los cambios y los sube a GitHub (Render los publica solo).
// Muestra todo como texto normal: PowerShell pinta en rojo los avisos normales de git aunque no sean errores.
import { spawnSync } from 'node:child_process';

const run = (cmd, args) => {
  const r = cmd === 'npm' ? spawnSync(['npm', ...args].join(' '), { encoding: 'utf8', shell: true }) : spawnSync(cmd, args, { encoding: 'utf8' });
  return { ok: r.status === 0, out: `${r.stdout ?? ''}${r.stderr ?? ''}`.trim() };
};
const fail = (msg, out) => { console.log(`\n✗ ${msg}`); if (out) console.log(out); process.exit(1); };

console.log('1/3 Revisando el código…');
const tc = run('npm', ['run', 'typecheck']);
if (!tc.ok) fail('El código tiene errores; no se subió nada. Arréglalos (o pídeselo a Claude) y vuelve a intentar.', tc.out);

console.log('2/3 Guardando los cambios…');
run('git', ['add', '-A']);
if (!run('git', ['status', '--porcelain']).out) { console.log('\n✓ No hay cambios nuevos: la versión pública ya está al día.'); process.exit(0); }
const msg = process.argv.slice(2).join(' ') || `Actualizacion ${new Date().toLocaleString('es')}`;
const cm = run('git', ['commit', '-m', msg]);
if (!cm.ok) fail('No se pudieron guardar los cambios.', cm.out);

console.log('3/3 Subiendo a GitHub…');
const ps = run('git', ['push']);
if (!ps.ok) fail('No se pudo subir (¿sin internet?). Los cambios quedaron guardados: vuelve a correr npm run publicar.', ps.out);
console.log('\n✓ Listo. Render lo publica en mochii.town en unos 3 a 5 minutos.');
