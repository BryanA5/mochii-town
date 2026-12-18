import { h, modal, toast } from './dom.ts';
import { charBar } from './charbar.ts';
import { drawLogo, onlineCount, setFavicon } from './logo.ts';
setFavicon();
import { previewBox } from './preview.ts';
import {
  initAuth, loadCharacters, newCharacter, saveCharacter, session, supabase, getSelectedId, setSelectedId, MAX_CHARACTERS, type Character,
} from './store.ts';
import { openEditor } from './editor.ts';
import { startGame } from './game.ts';

const app = document.getElementById('app')!;
let characters: Character[] = [];
let current: Character;
let stopScreen: (() => void) | null = null;
/** Set while a screen has something to lose (the editor's unsaved changes): asked before leaving it. */
let leaveGuard: (() => Promise<boolean>) | null = null;

function mount(...els: HTMLElement[]) {
  stopScreen?.();
  stopScreen = null;
  leaveGuard = null;
  app.replaceChildren(...els);
}
/** Goes to another screen, unless the current one has unsaved changes the player wants to keep. */
async function go(to: () => void) {
  if (leaveGuard && !(await leaveGuard())) return;
  to();
}

/** The top menu (home and editor): Inicio, Personajes, Ayuda, Acerca de and the account. */
/** The top menu's icons (on a phone only the icons show). */
const NAV_ICONS: Record<string, string> = {
  home: '<path d="M12 3 2 12h3v8h5v-5h4v5h5v-8h3z"/>',
  characters: '<circle cx="12" cy="7" r="4.5"/><path d="M3 21c0-4.6 4-7.5 9-7.5s9 2.9 9 7.5z"/>',
  help: '<path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm1 16h-2v-2h2zm2.1-7.7-.9.9c-.7.7-1.2 1.3-1.2 2.8h-2v-.5c0-1.1.5-2.1 1.2-2.8l1.2-1.3c.4-.4.6-.9.6-1.4a2 2 0 0 0-4 0H8a4 4 0 0 1 8 0c0 .9-.4 1.7-.9 2.3z"/>',
  about: '<path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm1 15h-2v-6h2zm0-8h-2V7h2z"/>',
  user: '<circle cx="12" cy="8" r="4.5"/><path d="M3 21c0-4.6 4-7.5 9-7.5s9 2.9 9 7.5z"/>',
};
export function navIcon(name: string) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 24 24');
  s.setAttribute('class', 'nico');
  s.innerHTML = NAV_ICONS[name];
  return s;
}

function nav(active: 'home' | 'characters') {
  const link = (key: string, label: string, fn: () => void) =>
    h('a' + (active === key ? '.active' : ''), { href: '#', title: label, onclick: (e: Event) => { e.preventDefault(); fn(); } }, navIcon(key), h('span.nl', {}, label));
  // outside the home page (where the big title is), a small title at the left goes back home
  const logo = active === 'home' ? null
    : h('a.navlogo', { href: '#', title: 'Inicio', onclick: (e: Event) => { e.preventDefault(); go(showHome); } }, drawLogo() as any);
  return h('div.nav', {},
    logo,
    link('home', 'Inicio', () => go(showHome)),
    link('characters', 'Personajes', () => { if (active !== 'characters') go(() => editCharacter(current, false)); }),
    link('help', 'Ayuda', helpModal),
    link('about', 'Acerca de', aboutModal),
    session ? accountMenu() : h('a.user', { href: '#', title: 'Iniciar sesión', onclick: (e: Event) => { e.preventDefault(); authModal('login'); } }, navIcon('user'), h('span.nl', {}, 'Iniciar sesión')),
  );
}

/** The account name; clicking it opens Ajustes and Cerrar sesión. */
function accountMenu() {
  const menu = h('div.umenu.hidden', {},
    h('button', { onclick: () => { hide(); settingsModal(); } }, '⚙ Ajustes'),
    h('button', { onclick: async () => { hide(); if (leaveGuard && !(await leaveGuard())) return; leaveGuard = null; await supabase.auth.signOut(); } }, '⎋ Cerrar sesión'),
  );
  const outside = (e: PointerEvent) => { if (!wrap.contains(e.target as Node)) hide(); };
  function hide() { menu.classList.add('hidden'); document.removeEventListener('pointerdown', outside); }
  const btn = h('a.user', { href: '#', onclick: (e: Event) => {
    e.preventDefault();
    if (!menu.classList.contains('hidden')) return hide();
    menu.classList.remove('hidden');
    document.addEventListener('pointerdown', outside);
  } }, navIcon('user'), h('span.nl', {}, accountName()), ' ▾');
  const wrap = h('div.uwrap', {}, btn, menu);
  return wrap;
}

function settingsModal() {
  modal((close) =>
    h('div.modal', {},
      h('h2', {}, 'Ajustes'),
      h('div.small', {}, 'Cuenta'),
      h('div', {}, session?.user.email ?? ''),
      h('div.small', {}, 'Conectado con ' + (session?.user.app_metadata?.provider === 'google' ? 'Google' : session?.user.app_metadata?.provider ?? '—')),
      h('div.small', {}, 'Personajes guardados: ' + characters.length + ' / ' + MAX_CHARACTERS),
      h('button.btn', { onclick: close }, 'Cerrar'),
    ),
  );
}

/** Sign-in providers. Only Google works for now; the others are shown as "Próximamente". */
const PROVIDERS: { id: 'google' | 'discord' | 'twitch' | 'facebook' | 'twitter'; name: string; bg: string; icon: string; ready: boolean }[] = [
  { id: 'google', name: 'Google', bg: '#fff', ready: true, icon:
    '<path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.4h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.2-2.1 3.5-5.1 3.5-8.7z"/>' +
    '<path fill="#34A853" d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.1 0-5.8-2.1-6.7-5H1.3v3.1A12 12 0 0 0 12 24z"/>' +
    '<path fill="#FBBC05" d="M5.3 14.3a7.2 7.2 0 0 1 0-4.6V6.6H1.3a12 12 0 0 0 0 10.8z"/>' +
    '<path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A11.5 11.5 0 0 0 12 0 12 12 0 0 0 1.3 6.6l4 3.1c.9-2.8 3.6-4.9 6.7-4.9z"/>' },
  { id: 'discord', name: 'Discord', bg: '#5865f2', ready: false, icon:
    '<path fill="#fff" d="M19.6 5.3A17 17 0 0 0 15.4 4l-.5 1a15 15 0 0 0-5.8 0l-.5-1a17 17 0 0 0-4.2 1.3C1.7 9.3 1 13.2 1.3 17a17 17 0 0 0 5.1 2.6l1.1-1.7a11 11 0 0 1-1.7-.8l.4-.3a12 12 0 0 0 11.6 0l.4.3c-.5.3-1.1.6-1.7.8l1.1 1.7a17 17 0 0 0 5.1-2.6c.4-4.4-.7-8.3-3.1-11.7zM8.7 14.7c-1 0-1.8-.9-1.8-2s.8-2 1.8-2 1.8.9 1.8 2-.8 2-1.8 2zm6.6 0c-1 0-1.8-.9-1.8-2s.8-2 1.8-2 1.8.9 1.8 2-.8 2-1.8 2z"/>' },
  { id: 'twitch', name: 'Twitch', bg: '#9146ff', ready: false, icon:
    '<path fill="#fff" d="M4 2 2.5 6v13h5v3h3l3-3h4l5-5V2zm16 11-3 3h-5l-3 3v-3H5V4h15zM15 7h2v5h-2zm-5 0h2v5h-2z"/>' },
  { id: 'facebook', name: 'Facebook', bg: '#3b5998', ready: false, icon:
    '<path fill="#fff" d="M14 8h3V4h-3c-2.8 0-4 1.8-4 4.3V10H7v4h3v8h4v-8h3l.5-4H14V8.6c0-.4.3-.6.6-.6z"/>' },
  { id: 'twitter', name: 'X (Twitter)', bg: '#111', ready: false, icon:
    '<path fill="#fff" d="M17.8 3h3.1l-6.8 7.7L22 21h-6.2l-4.9-6.4L5.3 21H2.2l7.2-8.3L2 3h6.4l4.4 5.8zm-1.1 16.2h1.7L7.4 4.7H5.5z"/>' },
];

/**
 * Sign in (or create an account) with a social account. Both do the same: the first time someone
 * comes in with Google, Supabase creates their account.
 */
function authModal(mode: 'login' | 'signup' = 'login') {
  modal((close) => {
    const err = h('div.err', {});
    const go = async (p: (typeof PROVIDERS)[number]) => {
      if (!p.ready) return;
      err.textContent = '';
      // back to this same page after the provider's screen
      const { error } = await supabase.auth.signInWithOAuth({ provider: p.id, options: { redirectTo: location.origin + location.pathname } });
      if (error) err.textContent = 'No se pudo abrir el inicio de sesión: ' + error.message;
    };
    const list = (mode === 'login' ? PROVIDERS : PROVIDERS.filter((p) => p.id !== 'facebook')).map((p) => {
      const ic = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      ic.setAttribute('viewBox', '0 0 24 24');
      ic.innerHTML = p.icon;
      return h('button.prov' + (p.ready ? '' : '.soon'), { onclick: () => go(p), disabled: !p.ready, title: p.ready ? '' : 'Próximamente' },
        h('span.picon', { style: `background:${p.bg}` }, ic),
        h('span.pname', {}, p.name, p.ready ? '' : h('small', {}, ' · próximamente')));
    });
    const swap = (to: 'login' | 'signup') => h('a', { href: '#', onclick: (e: Event) => { e.preventDefault(); close(); authModal(to); } },
      to === 'login' ? 'Iniciar sesión' : 'Crear una cuenta');
    return h('div.modal.auth', {},
      h('div.ahead', {}, h('h2', {}, mode === 'login' ? 'Iniciar sesión en Mochii Town' : 'Crear cuenta de Mochii Town'), h('button.aclose', { onclick: close, title: 'Cerrar' }, '✕')),
      h('div.abody', {},
        h('h3', {}, mode === 'login' ? 'Selecciona tu cuenta de red social para iniciar sesión' : 'Selecciona una cuenta de red social para conectar con Mochii Town'),
        ...list,
        err,
        h('div.aswap', {}, mode === 'login' ? '¿Deseas registrarte en su lugar? ' : '¿Ya tienes una cuenta? ', swap(mode === 'login' ? 'signup' : 'login')),
        h('div.small.alegal', {}, 'Solo usamos tu nombre, correo y foto de la cuenta para identificarte. No publicamos nada en tus redes.'),
      ),
      h('div.afoot', {}, h('button.btn.ghost', { onclick: close }, 'Cancelar')),
    );
  });
}

/** The first screen for someone without an account: the logo, a welcome, and sign in / create an account. */
function showWelcome() {
  mount(
    nav('home'),
    h('div.home', {},
      drawLogo() as any,
      h('div.welcome', {},
        h('div.wtop', {},
          h('h3', {}, '¡Bienvenido a Mochii Town!'),
          h('button.play.wide', { onclick: () => authModal('login') }, h('b', {}, 'Iniciar sesión')),
        ),
        h('div.wbottom', {}, '¿Eres nuevo aquí? ', h('a.accent', { href: '#', onclick: (e: Event) => { e.preventDefault(); authModal('signup'); } }, 'Crear una cuenta')),
      ),
      h('a.guest', { href: '#', onclick: (e: Event) => { e.preventDefault(); localStorage.setItem('ht.guest', '1'); showHome(); } }, 'o jugar como invitado'),
    ),
  );
}

/** The account's name: from Google (or the email before the @). */
const accountName = () => {
  const m = session?.user.user_metadata ?? {};
  return (m.full_name || m.name || session?.user.email?.split('@')[0] || '').split(' ')[0];
};

function helpModal() {
  modal(() =>
    h('div.modal', {},
      h('h2', {}, 'Controles'),
      h('div', {}, 'Moverse: WASD / flechas (corre) · con Shift camina'),
      h('div', {}, 'Chat: Enter · el botón de dos globos abre el chat de todos'),
      h('div', {}, 'Clic en alguien: su tarjeta (arriba a la izquierda) con susurrar, agregar a amigos, ocultar y bloquear'),
      h('div', {}, 'Sentarse: X  ·  Acostarse: X otra vez  ·  Levantarse: C (o moverse)'),
      h('div', {}, 'Girar la cabeza: H'),
      h('div', {}, 'Zoom: P acerca · O aleja'),
      h('div', {}, 'Mirar: doble clic hacia donde quieras (la mirada se queda ahí)'),
      h('div', {}, 'Expresiones: barra de abajo o teclas 1–0 · el lápiz crea nuevas (arrastra el ícono a la barra)'),
      h('div', {}, 'Volver a la cara normal y mirar al frente: escribe /e en el chat'),
    ),
  );
}
function aboutModal() {
  modal(() =>
    h('div.modal', {},
      h('h2', {}, 'Mochii Town'),
      h('div', {}, 'Juego social pixel-art para la comunidad latina. Crea tu personaje, pasea y conversa.'),
      h('div.small', {}, 'Versión de prueba 0.1'),
    ),
  );
}

export function showHome() {
  if (!characters.length) return;
  // someone new (no account, never chose to play as a guest) sees the welcome first
  if (!session && localStorage.getItem('ht.guest') !== '1') return showWelcome();
  const bar = charBar({
    list: () => characters,
    current: () => current,
    onName: () => {},
    // renaming from the home screen saves the character with its new name
    onNameDone: async (name) => {
      const n = name.trim();
      if (!n || n === current.name) return bar.setName(current.name);
      try {
        const oldId = current.id;
        const saved = await saveCharacter({ ...current, name: n });
        characters = characters.map((x) => (x.id === oldId ? saved : x));
        if (!characters.some((x) => x.id === saved.id)) characters.push(saved);
        current = saved;
        setSelectedId(saved.id);
        bar.setName(saved.name);
        toast('Nombre guardado');
      } catch (e: any) {
        toast('Error al guardar: ' + (e?.message ?? e));
        bar.setName(current.name);
      }
    },
    onNew: () => editCharacter(newCharacter('Nuevo'), true),
    onEdit: () => editCharacter(current, false),
    onPick: (c) => { current = c; setSelectedId(c.id); bar.setName(c.name); },
  });
  // the name is already in the bar above: the preview shows only the character, at 4x
  const pv = previewBox(() => ({ c: current, zoom: 4, bg: localStorage.getItem('ht.previewBg') ?? undefined }), false);
  mount(
    nav('home'),
    h('div.home', {},
      drawLogo() as any,
      h('div.col', {},
        !session && h('div.banner', {}, 'Juegas como invitado · inicia sesión para guardar en la nube'),
        bar.el,
        pv.el,
        h('button.play', { onclick: () => play() }, h('b', {}, 'Jugar'), ' en Servidor Latino'),
        onlineCount(),
      ),
    ),
  );
  stopScreen = pv.stop;
}

function editCharacter(c: Character, isNew: boolean) {
  const box = h('div', {});
  mount(nav('characters'), box);
  const ed = openEditor(box, c, isNew, {
    characters: () => characters,
    onSelect: (sel) => { current = sel; setSelectedId(sel.id); },
    onSaved: (saved, oldId) => {
      const i = characters.findIndex((x) => x.id === oldId);
      if (i >= 0) characters[i] = saved; else characters.push(saved);
      current = saved;
      setSelectedId(saved.id);
    },
    onDeleted: (id) => {
      characters = characters.filter((x) => x.id !== id);
      if (!characters.length) characters.push(newCharacter('Humano'));
      current = characters[0];
      setSelectedId(current.id);
    },
    onPlay: () => play(),
  });
  stopScreen = ed.stop;
  leaveGuard = ed.canLeave;
}

/**
 * The editor over the game (the pencil in the swap list). Guardar saves; if what was saved is the
 * character being played, the game shows it at once. Jugar (saving first if there are changes) puts
 * the character in the editor into the game, whichever it is. Cerrar asks about unsaved changes.
 */
function editInGame(playing: () => Character, use: (c: Character) => void): Promise<void> {
  return new Promise((done) => {
    const body = h('div.egbody', {});
    const bg = h('div.modal-bg.egbg', {});
    const finish = () => { ed.stop(); bg.remove(); document.removeEventListener('keydown', esc); done(); };
    const tryClose = async () => { if (await ed.canLeave()) finish(); };
    const playNow = async () => {
      if (ed.dirty() && !(await ed.save())) return;
      use(ed.current());
      finish();
    };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape' && !document.querySelector('.modal.unsaved')) void tryClose(); };
    const ed = openEditor(body, playing(), false, {
      characters: () => characters,
      onSelect: () => {},
      onSaved: (saved, oldId) => {
        const i = characters.findIndex((x) => x.id === oldId);
        if (i >= 0) characters[i] = saved; else characters.push(saved);
        if (oldId === playing().id) use(saved);
      },
      onDeleted: (id) => {
        characters = characters.filter((x) => x.id !== id);
        if (!characters.length) characters.push(newCharacter('Humano'));
      },
      onPlay: () => void playNow(),
      inGame: true,
    });
    bg.append(h('div.edgame', {},
      h('div.ahead', {}, h('h2', {}, 'Editar personaje'), h('button.aclose', { title: 'Cerrar', onclick: () => void tryClose() }, '✕')),
      body,
      h('div.egfoot', {},
        h('button.btn.ghost', { onclick: () => void tryClose() }, 'Cerrar'),
        h('button.btn.green', { onclick: () => void playNow() }, 'Jugar')),
    ));
    document.body.append(bg);
    document.addEventListener('keydown', esc);
  });
}

function play() {
  stopScreen?.();
  leaveGuard = null;
  app.replaceChildren();
  stopScreen = startGame(app, current, session?.access_token, {
    onExit: () => showHome(),
    characters: () => characters,
    onSwitch: (c) => { current = c; setSelectedId(c.id); },
    editInGame,
  });
}

async function reload() {
  try {
    characters = await loadCharacters();
  } catch (e) {
    console.error(e);
    characters = [newCharacter('Humano')];
  }
  current = characters.find((c) => c.id === getSelectedId()) ?? characters[0];
  showHome();
}

app.textContent = 'Cargando…';
initAuth(reload).then(reload);
