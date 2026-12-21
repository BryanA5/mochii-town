/**
 * The world clock: day and night, the same for every player. The server sends its time (ms since
 * 1970) and everyone takes the phase of the cycle from it.
 *
 *   day 40 min → dusk 1.5 min → night 8.5 min → dawn 1.5 min
 */
const MIN = { day: 40, dusk: 1.5, night: 8.5, dawn: 1.5 };
const TOTAL = MIN.day + MIN.dusk + MIN.night + MIN.dawn;
export const DAY_CYCLE_MS = TOTAL * 60 * 1000;
const DAY = MIN.day / TOTAL, DUSK = MIN.dusk / TOTAL, NIGHT = MIN.night / TOTAL;
/** Where each part starts, as a fraction of the cycle. */
export const PHASES = { day: 0, dusk: DAY, night: DAY + DUSK, dawn: DAY + DUSK + NIGHT };

/** The cycle's phase (0..1) at a time in ms. */
export const phaseAt = (ms: number) => (((ms % DAY_CYCLE_MS) + DAY_CYCLE_MS) % DAY_CYCLE_MS) / DAY_CYCLE_MS;

const smooth = (t: number) => { const x = Math.min(1, Math.max(0, t)); return x * x * (3 - 2 * x); };

export interface Sky {
  /** 0 = full day, 1 = full night. */
  night: number;
  /** How much of the sunset tint (orange/pink) and of the sunrise tint (cold yellow), 0..1. */
  dusk: number;
  dawn: number;
}
/** The sky at a phase of the cycle. */
export function skyAt(p: number): Sky {
  if (p < PHASES.dusk) return { night: 0, dusk: 0, dawn: 0 };
  if (p < PHASES.night) {
    const t = (p - PHASES.dusk) / DUSK;
    return { night: smooth(t), dusk: Math.sin(Math.PI * t), dawn: 0 };
  }
  if (p < PHASES.dawn) return { night: 1, dusk: 0, dawn: 0 };
  const t = (p - PHASES.dawn) / (1 - PHASES.dawn);
  return { night: 1 - smooth(t), dusk: 0, dawn: Math.sin(Math.PI * t) };
}
