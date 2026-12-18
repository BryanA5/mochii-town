// The game's title: the logo picture (assets/logo/logo.png, cut out of assets/logotipo_titulo_game.png),
// and its star as the browser tab's icon.
import logoUrl from '../../assets/logo/logo.png?url';
import starUrl from '../../assets/logo/estrella.png?url';

export function drawLogo(): HTMLImageElement {
  const im = document.createElement('img');
  im.src = logoUrl;
  im.alt = 'Mochii Town';
  im.className = 'logo';
  im.draggable = false;
  return im;
}

/** The star as the tab's icon. */
export function setFavicon() {
  let link = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
  if (!link) { link = document.createElement('link'); link.rel = 'icon'; document.head.append(link); }
  link.type = 'image/png';
  link.href = starUrl;
}

/**
 * "online (N)": how many are in the game right now (the server's /status), refreshed every few
 * seconds while it is on the page.
 */
export function onlineCount(): HTMLElement {
  const el = document.createElement('div');
  el.className = 'online';
  el.textContent = 'online (…)';
  const env = import.meta.env.VITE_SERVER_URL as string | undefined;
  const url = env ? env.replace(/^ws/, 'http') + '/status'
    : import.meta.env.DEV ? `${location.protocol}//${location.hostname}:2567/status` : '/status';
  const tick = async () => {
    if (!el.isConnected && started) return;
    try {
      const r = await fetch(url, { cache: 'no-store' });
      const d = await r.json();
      el.textContent = `online (${Number(d.players) || 0})`;
    } catch { el.textContent = 'online (?)'; }
    setTimeout(tick, 5000);
  };
  let started = false;
  // first read once it is on the page
  requestAnimationFrame(() => { started = true; void tick(); });
  return el;
}
