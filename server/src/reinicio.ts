/**
 * The notice before an update restarts the game. Render starts the new version beside this one, sends the
 * new visitors to it, and 60 s later stops this one (SIGTERM, and 30 s at most to leave). So, while someone
 * plays, this server asks its own public address who answers: when it is one that started later, this
 * one has a minute left, and everybody here is told. If that didn't work, SIGTERM still gives a shorter one.
 * Only on Render (RENDER_EXTERNAL_URL): on localhost it restarts at once.
 */
const PUBLIC = process.env.RENDER_EXTERNAL_URL?.replace(/\/+$/, '');
const LEFT_MS = 60_000, CHECK_MS = 4000, SHORT_MS = 20_000, LONGEST_MS = 25_000;
/** When this server started: /status tells it, so that the old one knows there is a newer one. */
export const STARTED = Date.now();

/** When it restarts, once it is known. */
let at = 0;
/** ms left before the restart (0: none coming). */
export const restartIn = () => (at ? Math.max(1, at - Date.now()) : 0);

/** tell: says it to everyone playing. playing: how many there are. */
export function watchRestart(tell: (ms: number) => void, playing: () => number) {
  const warn = (ms: number) => { at = Date.now() + ms; console.log(`reinicio: aviso de ${ms / 1000} s a ${playing()} jugadores`); tell(ms); };
  if (PUBLIC) {
    const timer = setInterval(async () => {
      if (at) return clearInterval(timer);
      if (!playing()) return;
      try {
        const r = await fetch(`${PUBLIC}/status?v=${Date.now()}`, { signal: AbortSignal.timeout(CHECK_MS - 500) });
        const s = await r.json() as { inicio?: number };
        if (!at && typeof s.inicio === 'number' && s.inicio > STARTED) warn(LEFT_MS);
      } catch { /* the next one */ }
    }, CHECK_MS);
    timer.unref();
  }
  /** Asked to stop: waits for the end of the countdown (a short one, if nobody was told yet). */
  return async () => {
    if (!PUBLIC || !playing()) return;
    if (!at) warn(SHORT_MS);
    await new Promise((done) => setTimeout(done, Math.min(LONGEST_MS, Math.max(0, at - Date.now()))));
  };
}
