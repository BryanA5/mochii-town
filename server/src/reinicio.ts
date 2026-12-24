/**
 * The notice before an update restarts the game. An update starts when a new commit reaches GitHub: Render
 * builds it (about a minute) and then changes this server for the new one, almost at once. So, while someone
 * plays, this server looks at the branch it was made from; a commit that is not its own means that the
 * restart is on its way, and everybody is told, with a countdown. The build may take longer: at zero the
 * notice says "unos segundos" until it happens (and goes away if it never does: a build that failed).
 * If the new version is ready sooner, SIGTERM still waits for the end of the count, 25 s at most (Render
 * gives 30). Only on Render (its RENDER_GIT_* variables): on localhost it restarts at once.
 */
const env = process.env, MINE = env.RENDER_GIT_COMMIT, SLUG = env.RENDER_GIT_REPO_SLUG, BRANCH = env.RENDER_GIT_BRANCH ?? 'main';
const REFS = env.REINICIO_REFS ?? `https://github.com/${SLUG}.git/info/refs?service=git-upload-pack`;
const ON = !!(MINE && SLUG);
const LEFT_MS = 50_000, CHECK_MS = 6000, SHORT_MS = 20_000, LONGEST_MS = 25_000, GIVE_UP_MS = 8 * 60_000;

/** When it restarts, once it is known; and the commit that brings it. */
let at = 0, coming = '';
/** ms left before the restart (0: none coming; 1: any moment now). */
export const restartIn = () => (at ? Math.max(1, at - Date.now()) : 0);

/** The last commit of the branch, as GitHub tells git (or null). */
async function lastCommit(): Promise<string | null> {
  const r = await fetch(REFS, { signal: AbortSignal.timeout(CHECK_MS - 500), headers: { 'user-agent': 'git/2.40' } });
  if (!r.ok) return null;
  const line = (await r.text()).split('\n').find((l) => l.split('\0')[0].trimEnd().endsWith(` refs/heads/${BRANCH}`));
  return line?.match(/([0-9a-f]{40}) refs\//)?.[1] ?? null;
}

/** tell: says it to everyone playing (0: it is not coming after all). playing: how many there are. */
export function watchRestart(tell: (ms: number) => void, playing: () => number) {
  const warn = (ms: number) => { at = Date.now() + ms; console.log(`reinicio: aviso de ${ms / 1000} s a ${playing()} jugadores`); tell(ms); };
  if (ON) {
    console.log(`reinicio: vigilando ${SLUG} (${BRANCH})`);
    /** A commit whose build never came: not told again. */
    let failed = '';
    setInterval(async () => {
      if (at && Date.now() - at > GIVE_UP_MS) { failed = coming; at = 0; tell(0); }
      if (at || !playing()) return;
      const last = await lastCommit().catch(() => null);
      if (!at && last && last !== MINE && last !== failed) { coming = last; warn(LEFT_MS); }
    }, CHECK_MS).unref();
  }
  /** Asked to stop: waits for the end of the countdown (a short one, if nobody was told yet). */
  return async () => {
    if (!ON || !playing()) return;
    if (!at) warn(SHORT_MS);
    await new Promise((done) => setTimeout(done, Math.min(LONGEST_MS, Math.max(0, at - Date.now()))));
  };
}
