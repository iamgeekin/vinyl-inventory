import type { VinylRecord } from '../data/types';

/** Three reels, side by side: each shows a third of the cover, and only a match lines them up. */
export const REEL_COUNT = 3;
/** How long each reel keeps turning, in milliseconds. They stop one after another, left to right. */
export const REEL_MS = [2400, 3400, 4600] as const;
/** About how many sleeves each reel runs past before it stops. */
export const REEL_TRAVEL = [18, 27, 36] as const;
/** The most records a reel is made of. A reel is a short loop, so no more than this is ever loaded. */
export const STRIP_SIZE = 8;
/** How far, in sleeves, a reel rolls past its stop before it settles back. */
export const SETTLE = 0.07;
/** A reel moving more slowly than this, in sleeves from its stop, is drawn sharp. */
export const SHARP_WITHIN = 1.2;

export type Random = () => number;

const clamp = (v: number, low: number, high: number) => Math.max(low, Math.min(high, v));

export function shuffle<T>(items: readonly T[], random: Random = Math.random): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/**
 * The record to play. Every record in the pool is as likely as any other, except the one
 * picked last time: asking again and getting the same record back would feel like a
 * mistake, not a surprise.
 */
export function pickWinner(pool: readonly VinylRecord[], lastId: string | undefined, random: Random = Math.random): VinylRecord | undefined {
  const choices = pool.length > 1 ? pool.filter((r) => r.id !== lastId) : pool;
  return choices[Math.min(choices.length - 1, Math.floor(random() * choices.length))];
}

/** What the three reels show before the first pull: a different record on each where there are enough. */
export function firstShown(pool: readonly VinylRecord[], random: Random = Math.random): VinylRecord[] {
  const order = shuffle(pool, random);
  return Array.from({ length: REEL_COUNT }, (_, r) => order[r % order.length]);
}

export interface Deal {
  /** What each reel is made of. The first record is what the reel is showing now. */
  strips: VinylRecord[][];
  /** How many sleeves each reel travels, counted from the start, to stop on the winner. */
  targets: number[];
}

/**
 * Lays out the three reels for one pull. Each starts on the record it shows now, so
 * nothing changes on screen as it begins to turn, and holds the winner somewhere else
 * in its loop, along with a few records picked at random from the pool. Every reel is in a
 * different order. `targets` says how far each one must turn to stop on the winner.
 */
export function deal(pool: readonly VinylRecord[], shown: readonly VinylRecord[], winner: VinylRecord, random: Random = Math.random): Deal {
  const strips: VinylRecord[][] = [];
  const targets: number[] = [];
  for (let r = 0; r < REEL_COUNT; r++) {
    const current = shown[r];
    const others = shuffle(pool.filter((x) => x.id !== current.id && x.id !== winner.id), random);
    let strip: VinylRecord[];
    let at: number;
    if (current.id === winner.id) {
      strip = [current, ...others.slice(0, STRIP_SIZE - 1)];
      at = 0;
    } else {
      const fillers = others.slice(0, STRIP_SIZE - 2);
      at = 1 + Math.min(fillers.length, Math.floor(random() * (fillers.length + 1)));
      strip = [current, ...fillers.slice(0, at - 1), winner, ...fillers.slice(at - 1)];
    }
    const length = strip.length;
    const laps = Math.max(2, Math.round(REEL_TRAVEL[r] / length));
    strips.push(strip);
    // The reel rolls downwards, so it passes the loop's records last to first.
    targets.push(laps * length + ((length - at) % length));
  }
  return { strips, targets };
}

/**
 * How far a reel has turned, in sleeves, `elapsed` milliseconds after the pull. It speeds
 * up for an instant, slows steadily, rolls a little past its stop and settles back onto it.
 */
export function reelOffset(elapsed: number, duration: number, target: number, settle = true): number {
  const t = clamp(elapsed / duration, 0, 1);
  const start = clamp(t / 0.08, 0, 1);
  const spinUp = start * start * (3 - 2 * start);
  const travel = target * (1 - (1 - t) ** 3) * spinUp;
  const u = clamp((t - 0.88) / 0.12, 0, 1);
  return travel + (settle ? SETTLE * Math.sin(Math.PI * u) : 0);
}

/** How long the whole pull takes. */
export const PULL_MS = Math.max(...REEL_MS);

/** Where in its loop of `length` records the reel has got to, as a number from 0 up to `length`. */
export const stripShift = (offset: number, length: number) => ((offset % length) + length) % length;

/** The record in the window once the reel has turned `offset` sleeves: the loop is passed last to first. */
export const visibleIndex = (offset: number, length: number) => (((-Math.round(offset)) % length) + length) % length;

/** Whether the reel is still moving too fast to be drawn sharp. */
export const isBlurred = (offset: number, target: number) => target - offset > SHARP_WITHIN;
