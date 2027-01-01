/** The coat racks' window: how you would look in the uniform, what it replaces, and how to get your clothes back. */
import { h, modal, ownPresses } from './dom.ts';
import { getFrame } from './sprites.ts';
import { dress, partsOf, type Outfit } from '../../shared/src/atuendos.ts';
import type { Appearance } from '../../shared/src/character.ts';

const join = (l: string[]) => (l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' y ' + l[l.length - 1]);
/** Without what is around the character. */
function figure(a: Appearance) {
  const fr = getFrame(a, 'stand', false, 0, {}, true), w = 76, y0 = 12, hh = fr.height - y0;
  const cv = h('canvas.pixel', { width: w, height: hh }) as HTMLCanvasElement;
  cv.getContext('2d')!.drawImage(fr, 26, y0, w, hh, 0, 0, w, hh);
  return cv;
}
/** dressed: wearing something not saved, so the saved clothes can be put back from here too. */
export function rackWindow(o: Outfit, now: Appearance, dressed: boolean, wear: (a: Appearance) => void, back: () => void) {
  let v = 0;
  modal((close) => {
    const fig = h('div.pcfig', {}), parts = h('p', {}), tabs = h('div.pctabs', {});
    const paint = () => {
      fig.replaceChildren(figure(dress(now, o.versions[v].wear)));
      parts.replaceChildren('Reemplazará la ropa que llevas puesta: ', h('b', {}, join(partsOf(o.versions[v].wear))), '. Lo demás se queda como está.');
      if (o.versions.length > 1) tabs.replaceChildren(...o.versions.map((x, i) => h('button' + (i === v ? '.on' : ''), { onclick: () => { v = i; paint(); } }, x.name)));
    };
    paint();
    const el = h('div.modal.perchero', {},
      h('div.ahead', {}, h('h2', {}, o.name), h('button.aclose', { title: 'Cerrar', onclick: close }, '✕')),
      h('div.pcbody', {}, h('div.pcleft', {}, fig, tabs),
        h('div.pctext', {}, h('p.pcintro', {}, o.intro), parts,
          h('p.pcnote', {}, h('b', {}, 'Antes, guarda tu personaje con tu vestuario. '), 'El uniforme no se guarda solo: para quitártelo entra al editor (', h('b', {}, '⇄'), ' y el lápiz) y dale a ', h('b', {}, 'atrás ↶'), '. Si lo guardas con el uniforme puesto, se queda así.'))),
      h('div.pcfoot', {},
        dressed ? h('button.btn', { onclick: () => { close(); back(); } }, 'Volver a mi ropa') : null, h('span.grow', {}),
        h('button.btn.ghost', { onclick: close }, 'Cancelar'),
        h('button.btn.green', { onclick: () => { close(); wear(dress(now, o.versions[v].wear)); } }, 'Ponérmelo')));
    ownPresses(el);
    return el;
  });
}
