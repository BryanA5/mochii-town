import { h, modal, toast } from './dom.ts';
import './update.ts';
import { charBar } from './charbar.ts';
import { drawLogo, onlineCount, setFavicon } from './logo.ts';
setFavicon();
import { previewBox } from './preview.ts';
import {
  initAuth, loadCharacters, newCharacter, saveCharacter, session, supabase, getSelectedId, setSelectedId, MAX_CHARACTERS, type Character,
} from './store.ts';
import { openEditor } from './editor.ts';
import { maybeShowAnuncio, versionFoot } from './anuncio.ts';
import { startGame } from './game.ts';
import { langButton, loadLang } from './idioma.ts';

const app = document.getElementById('app')!;
let characters: Character[] = [];
let current: Character;
let stopScreen: (() => void) | null = null;
/** Set while a screen has something to lose (the editor's unsaved changes): asked before leaving it. */
let leaveGuard: (() => Promise<boolean>) | null = null;

function mount(...els: (HTMLElement | null)[]) {
  stopScreen?.();
  stopScreen = null;
  leaveGuard = null;
  app.replaceChildren(...els.filter((e): e is HTMLElement => !!e));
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
      h('div.small', {}, 'Conectado con ' + (session?.user.app_metadata?.provider === 'google' ? 'Google' : session?.user.app_metadata?.provider === 'discord' ? 'Discord' : session?.user.app_metadata?.provider === 'twitch' ? 'Twitch' : session?.user.app_metadata?.provider ?? '—')),
      h('div.small', {}, 'Personajes guardados: ' + characters.length + ' / ' + MAX_CHARACTERS),
      h('button.btn', { onclick: close }, 'Cerrar'),
    ),
  );
}

/** Sign-in providers. Google, Discord and Twitch (each must be enabled in Supabase). */
const PROVIDERS: { id: 'google' | 'discord' | 'twitch'; name: string; bg: string; icon: string; ready: boolean }[] = [
  { id: 'google', name: 'Google', bg: '#fff', ready: true, icon:
    '<path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.4h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.2-2.1 3.5-5.1 3.5-8.7z"/>' +
    '<path fill="#34A853" d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.1 0-5.8-2.1-6.7-5H1.3v3.1A12 12 0 0 0 12 24z"/>' +
    '<path fill="#FBBC05" d="M5.3 14.3a7.2 7.2 0 0 1 0-4.6V6.6H1.3a12 12 0 0 0 0 10.8z"/>' +
    '<path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A11.5 11.5 0 0 0 12 0 12 12 0 0 0 1.3 6.6l4 3.1c.9-2.8 3.6-4.9 6.7-4.9z"/>' },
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
    const list = PROVIDERS.map((p) => {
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

const DISCORD_URL = 'https://discord.gg/Q9uQ4dF4Vx';
/** The strip that takes to the game's Discord. */
function discordLink() {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.innerHTML = '<path d="M20.317 4.370a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.210.375-.444.864-.608 1.250a18.270 18.270 0 0 0-5.487 0 12.640 12.640 0 0 0-.617-1.250.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.370a.070.070 0 0 0-.032.027C.533 9.046-.319 13.580.099 18.058a.082.082 0 0 0 .031.056 19.900 19.900 0 0 0 5.993 3.030.078.078 0 0 0 .084-.028 14.090 14.090 0 0 0 1.226-1.994.076.076 0 0 0-.041-.106 13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128c.126-.094.252-.192.372-.291a.074.074 0 0 1 .077-.010c3.928 1.793 8.180 1.793 12.062 0a.074.074 0 0 1 .078.009c.120.099.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.360.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.030.077.077 0 0 0 .032-.054c.500-5.177-.838-9.674-3.549-13.660a.061.061 0 0 0-.031-.030zM8.020 15.330c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.210 0 2.176 1.096 2.157 2.420 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.210 0 2.176 1.096 2.157 2.420 0 1.333-.946 2.418-2.157 2.418z"/>';
  return h('a.discord', { href: DISCORD_URL, target: '_blank', rel: 'noopener' },
    svg as any, h('span.dtext', {}, h('b', {}, 'Nuestro servidor de Discord'), h('span', {}, ' · Noticias, novedades y comunidad')), h('span.dgo', {}, '›'));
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
          langButton(),
        ),
        h('div.wbottom', {}, '¿Eres nuevo aquí? ', h('a.accent', { href: '#', onclick: (e: Event) => { e.preventDefault(); authModal('signup'); } }, 'Crear una cuenta')),
      ),
      h('a.guest', { href: '#', onclick: (e: Event) => { e.preventDefault(); localStorage.setItem('ht.guest', '1'); showHome(); } }, 'o jugar como invitado'),
      discordLink(),
    ),
    versionFoot(),
  );
  maybeShowAnuncio();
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
        // (with a uniform on that is not saved: what is saved is their own clothes)
        const saved = await saveCharacter({ ...(characters.find((x) => x.id === oldId) ?? current), name: n });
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
    onNew: () => editCharacter(newCharacter('Mochi'), true),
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
        h('button.play', { onclick: () => play() }, h('b', {}, 'Jugar')),
        langButton(),
        onlineCount(),
      ),
      discordLink(),
    ),
    versionFoot(),
  );
  stopScreen = pv.stop;
  maybeShowAnuncio();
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
      if (!characters.length) characters.push(newCharacter('Mochi'));
      current = characters[0];
      setSelectedId(current.id);
    },
    onPlay: () => play(),
  }, characters.find((x) => x.id === c.id));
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
    /** Nothing changed here: whatever is on (also a uniform that is not saved) stays on. */
    const untouched = () => ed.current().id === playing().id && JSON.stringify(ed.current()) === JSON.stringify(playing());
    const tryClose = async () => {
      if (untouched()) return finish();
      if (!(await ed.canLeave())) return;
      // back to the saved clothes: also in the game
      const kept = ed.saved();
      if (kept.id === playing().id && JSON.stringify(kept.appearance) !== JSON.stringify(playing().appearance)) use(structuredClone(kept));
      finish();
    };
    const playNow = async () => {
      if (untouched()) return finish();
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
        if (!characters.length) characters.push(newCharacter('Mochi'));
      },
      onPlay: () => void playNow(),
      inGame: true,
    }, characters.find((x) => x.id === playing().id));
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
  // phones: full screen hides the browser's bars, so the game gets the whole screen
  if (matchMedia('(pointer: coarse)').matches && !document.fullscreenElement) void document.documentElement.requestFullscreen?.().catch(() => {});
  stopScreen?.();
  leaveGuard = null;
  app.replaceChildren();
  stopScreen = startGame(app, current, session?.access_token, {
    onExit: () => showHome(),
    onElsewhere: () => modal((close) => h('div.modal.ask', { role: 'dialog' },
      h('div', {}, 'Entraste al juego desde otra pestaña o dispositivo, así que aquí se cerró. Solo puedes tener un personaje a la vez.'),
      h('div.askbtns', {}, h('button.btn.ghost', { onclick: close }, 'Entendido'), h('button.btn.green', { onclick: () => { close(); play(); } }, 'Jugar aquí')))),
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
    characters = [newCharacter('Mochi')];
  }
  current = characters.find((c) => c.id === getSelectedId()) ?? characters[0];
  showHome();
}

app.textContent = 'Cargando…';
loadLang().then(() => initAuth(reload)).then(reload);
