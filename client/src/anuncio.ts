/**
 * The news panel (assets/novedades/anuncio.md, made ready with `npm run anuncio`). Each player sees
 * each announcement once: on entering, if they haven't seen it. "changelog" at the bottom left of
 * the menu opens it again.
 */
import { h, modal } from './dom.ts';
import { ANUNCIO } from './anuncio.gen.ts';
import { lang } from './idioma.ts';

const MEDIA = import.meta.glob('../../assets/novedades/*.{png,gif,jpg,jpeg,webp,mp4,webm}', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const media = (file: string) => MEDIA['../../assets/novedades/' + file] ?? '';
const SEEN = 'mochii.anuncio';

function block(b: any): HTMLElement {
  const withHtml = (el: HTMLElement) => { el.innerHTML = b.html; return el; };
  switch (b.t) {
    case 'h1': case 'h2': case 'h3': return withHtml(h(b.t, {}));
    case 'p': return withHtml(h('p', {}));
    case 'hr': return h('hr', {});
    case 'ul': return h('ul', {}, ...b.items.map((it: string) => { const li = h('li', {}); li.innerHTML = it; return li; }));
    case 'img': return h('img.nmedia', { src: b.file ? media(b.file) : b.src, alt: b.alt ?? '', loading: 'lazy' });
    case 'video': {
      // nothing is downloaded until they press play: meanwhile, its first picture (npm run anuncio makes it)
      const poster = b.file ? media(b.file + '.jpg') : '';
      const v = h('video.nmedia', { loop: true, playsinline: true, controls: true, preload: poster ? 'none' : 'metadata' }) as HTMLVideoElement;
      v.muted = true;
      if (poster) v.poster = poster;
      v.src = b.file ? media(b.file) : b.src;
      return v;
    }
    case 'youtube': return h('div.nyt', {}, h('iframe', { src: b.src, allow: 'autoplay; encrypted-media; picture-in-picture', allowfullscreen: true, frameborder: '0' }));
    default: return h('div', {});
  }
}

export function openAnuncio() {
  if (!ANUNCIO.id) return;
  localStorage.setItem(SEEN, ANUNCIO.id);
  const say = ANUNCIO.idiomas?.[lang] ?? ANUNCIO; // without a translation, in Spanish
  const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
  const close = modal((shut) => h('div.modal.news', { role: 'dialog' },
    h('div.ahead', {}, h('h2.nt', {}, say.titulo), h('button.aclose', { title: 'Cerrar', onclick: shut }, '✕')),
    h('div.nbody', {}, ...say.bloques.map(block)),
  ), () => window.removeEventListener('keydown', esc));
  window.addEventListener('keydown', esc);
}

/** On entering: the panel, if this announcement wasn't seen here yet. */
export function maybeShowAnuncio() {
  if (ANUNCIO.id && localStorage.getItem(SEEN) !== ANUNCIO.id && !document.querySelector('.modal.news')) openAnuncio();
}

/** The bottom-left corner of the menu: the version and "changelog". */
export function versionFoot() {
  if (!ANUNCIO.version) return null;
  return h('div.verfoot', {},
    h('div', {}, 'versión ', h('b', {}, ANUNCIO.version)),
    ANUNCIO.id ? h('a', { href: '#', onclick: (e: Event) => { e.preventDefault(); openAnuncio(); } }, 'changelog') : null,
  );
}
