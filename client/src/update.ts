/**
 * Always the latest version: the page compares its own script (assets/index-<hash>.js) with the one
 * the live index.html names, and reloads when they differ. It checks every minute, when the tab
 * comes back (a phone that left the browser in the background), and when the server connection
 * drops (a new version restarts the server). Only in the published build.
 */
const MINE = import.meta.env.PROD
  ? document.querySelector<HTMLScriptElement>('script[type="module"][src*="index-"]')?.src.match(/index-[\w-]+\.js/)?.[0]
  : undefined;
let busy = false;
/** While this says so (playing: the server tells when it restarts), a new version waits, but not forever. */
let hold: (() => boolean) | null = null, since = 0;
const HOLD_MS = 180_000;
export function holdUpdates(playing: (() => boolean) | null) { hold = playing; }

export async function checkForUpdate() {
  if (!MINE || busy) return;
  busy = true;
  try {
    const html = await (await fetch(`/?v=${Date.now()}`, { cache: 'no-store' })).text();
    const live = html.match(/index-[\w-]+\.js/)?.[0];
    if (live && live !== MINE) {
      since ||= Date.now();
      if (!hold?.() || Date.now() - since > HOLD_MS) location.reload();
    }
  } catch { /* offline or restarting: next time */ }
  busy = false;
}

if (MINE) {
  setInterval(checkForUpdate, 60_000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) void checkForUpdate(); });
  window.addEventListener('pageshow', () => void checkForUpdate());
  window.addEventListener('online', () => void checkForUpdate());
}
