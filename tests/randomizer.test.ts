import { describe, expect, it } from 'vitest';
import { emptyRecord, type VinylRecord } from '../src/data/types';
import {
  PULL_MS, REEL_COUNT, REEL_MS, SETTLE, STRIP_SIZE, deal, firstShown, isBlurred, pickWinner, reelOffset, shuffle, stripShift, visibleIndex,
} from '../src/randomizer/model';

const record = (id: string): VinylRecord => ({ ...emptyRecord(), id, title: id, artist: 'Someone' });
const pool = (n: number) => Array.from({ length: n }, (_, i) => record(`r${i}`));

/** A repeatable stand-in for Math.random. */
function seeded(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe('picking a record', () => {
  it('can pick any record in the pool', () => {
    const records = pool(5);
    const random = seeded(1);
    const seen = new Set(Array.from({ length: 200 }, () => pickWinner(records, undefined, random)!.id));
    expect(seen.size).toBe(5);
  });

  it('never gives back the record picked last time', () => {
    const records = pool(4);
    const random = seeded(2);
    for (let i = 0; i < 300; i++) expect(pickWinner(records, 'r2', random)!.id).not.toBe('r2');
  });

  it('still picks the others evenly', () => {
    const records = pool(4);
    const random = seeded(3);
    const counts: Record<string, number> = {};
    for (let i = 0; i < 3000; i++) {
      const id = pickWinner(records, 'r0', random)!.id;
      counts[id] = (counts[id] ?? 0) + 1;
    }
    for (const id of ['r1', 'r2', 'r3']) expect(counts[id]).toBeGreaterThan(850);
  });

  it('gives the only record there is, even when it was the last one', () => {
    expect(pickWinner(pool(1), 'r0')!.id).toBe('r0');
  });

  it('has nothing to pick from an empty pool', () => {
    expect(pickWinner([], undefined)).toBeUndefined();
  });

  it('copes with a random number at the very end of its range', () => {
    expect(pickWinner(pool(3), undefined, () => 0.999999)!.id).toBe('r2');
    expect(pickWinner(pool(3), undefined, () => 1)!.id).toBe('r2');
  });
});

describe('shuffling', () => {
  it('keeps every item and leaves the original alone', () => {
    const items = [1, 2, 3, 4, 5, 6];
    const out = shuffle(items, seeded(4));
    expect([...out].sort()).toEqual(items);
    expect(items).toEqual([1, 2, 3, 4, 5, 6]);
  });
});

describe('what the reels show at first', () => {
  it('puts a different record on each reel when there are enough', () => {
    const shown = firstShown(pool(10), seeded(5));
    expect(shown).toHaveLength(REEL_COUNT);
    expect(new Set(shown.map((r) => r.id)).size).toBe(REEL_COUNT);
  });

  it('repeats records when there are fewer than reels', () => {
    expect(firstShown(pool(2), seeded(6))).toHaveLength(REEL_COUNT);
    expect(firstShown(pool(1), seeded(6)).map((r) => r.id)).toEqual(['r0', 'r0', 'r0']);
  });
});

describe('dealing the reels', () => {
  const winnerFor = (records: VinylRecord[], i: number) => records[i];

  it('has every reel stop on the winner', () => {
    for (const size of [1, 2, 3, 4, 8, 9, 40, 300]) {
      const records = pool(size);
      const random = seeded(size);
      for (let round = 0; round < 25; round++) {
        const shown = firstShown(records, random);
        const winner = winnerFor(records, Math.floor(random() * size));
        const { strips, targets } = deal(records, shown, winner, random);
        expect(strips).toHaveLength(REEL_COUNT);
        for (let r = 0; r < REEL_COUNT; r++) {
          expect(strips[r][visibleIndex(targets[r], strips[r].length)].id).toBe(winner.id);
        }
      }
    }
  });

  it('starts each reel on the record it is showing, so nothing moves before it turns', () => {
    const records = pool(20);
    const random = seeded(7);
    const shown = firstShown(records, random);
    const { strips } = deal(records, shown, records[11], random);
    strips.forEach((strip, r) => expect(strip[0].id).toBe(shown[r].id));
    expect(visibleIndex(0, strips[0].length)).toBe(0);
  });

  it('makes each reel a short loop of different records from the pool', () => {
    const records = pool(100);
    const random = seeded(8);
    const { strips } = deal(records, firstShown(records, random), records[42], random);
    for (const strip of strips) {
      expect(strip.length).toBeLessThanOrEqual(STRIP_SIZE);
      expect(strip.length).toBeGreaterThan(2);
      expect(new Set(strip.map((r) => r.id)).size).toBe(strip.length);
      for (const r of strip) expect(records).toContain(r);
    }
  });

  it('puts the reels in different orders', () => {
    const records = pool(100);
    const random = seeded(9);
    const { strips } = deal(records, Array(3).fill(records[0]), records[1], random);
    const orders = new Set(strips.map((s) => s.map((r) => r.id).join()));
    expect(orders.size).toBeGreaterThan(1);
  });

  it('keeps a reel on the same record when the winner is already showing', () => {
    const records = pool(10);
    const { strips, targets } = deal(records, Array(3).fill(records[3]), records[3], seeded(10));
    strips.forEach((strip, r) => {
      expect(strip[0].id).toBe('r3');
      expect(visibleIndex(targets[r], strip.length)).toBe(0);
    });
  });

  it('still works for a record that is no longer in the pool, such as after the genre changes', () => {
    const records = pool(6);
    const stray = record('gone');
    const { strips, targets } = deal(records, [stray, stray, stray], records[2], seeded(11));
    strips.forEach((strip, r) => {
      expect(strip[0].id).toBe('gone');
      expect(strip[visibleIndex(targets[r], strip.length)].id).toBe('r2');
    });
  });

  it('turns every reel a good way before stopping, the later ones further', () => {
    const records = pool(30);
    const { targets } = deal(records, firstShown(records, seeded(12)), records[5], seeded(12));
    for (const t of targets) expect(t).toBeGreaterThanOrEqual(14);
    expect(targets[0]).toBeLessThan(targets[2]);
  });

  it('works for a pool of one', () => {
    const records = pool(1);
    const { strips, targets } = deal(records, [records[0], records[0], records[0]], records[0], seeded(13));
    strips.forEach((strip, r) => {
      expect(strip).toHaveLength(1);
      expect(targets[r]).toBeGreaterThan(0);
      expect(visibleIndex(targets[r], 1)).toBe(0);
    });
  });
});

describe('how a reel moves', () => {
  const target = 25;
  const duration = 3000;

  it('starts at rest and ends exactly on its stop', () => {
    expect(reelOffset(0, duration, target)).toBe(0);
    expect(reelOffset(duration, duration, target)).toBe(target);
    expect(reelOffset(duration * 3, duration, target)).toBe(target);
  });

  it('only ever turns forwards, apart from the settle at the end', () => {
    let last = 0;
    for (let t = 0; t <= duration * 0.88; t += 5) {
      const offset = reelOffset(t, duration, target);
      expect(offset).toBeGreaterThanOrEqual(last);
      last = offset;
    }
  });

  it('speeds up gently rather than starting at full speed', () => {
    const first = reelOffset(16, duration, target);
    const later = reelOffset(250, duration, target) - reelOffset(234, duration, target);
    expect(first).toBeLessThan(later);
  });

  it('rolls a little past its stop, never more than the settle, then comes back', () => {
    let most = 0;
    for (let t = 0; t <= duration; t += 5) most = Math.max(most, reelOffset(t, duration, target) - target);
    expect(most).toBeGreaterThan(0);
    expect(most).toBeLessThanOrEqual(SETTLE + 1e-9);
  });

  it('does not roll past its stop at all when asked not to', () => {
    for (let t = 0; t <= duration; t += 5) expect(reelOffset(t, duration, target, false)).toBeLessThanOrEqual(target);
  });

  it('draws a reel blurred until it is close to its stop', () => {
    expect(isBlurred(0, target)).toBe(true);
    expect(isBlurred(target - 5, target)).toBe(true);
    expect(isBlurred(target - 0.5, target)).toBe(false);
    expect(isBlurred(target + SETTLE, target)).toBe(false);
  });

  it('stops the reels one after another, left to right', () => {
    expect([...REEL_MS]).toEqual([...REEL_MS].sort((a, b) => a - b));
    expect(new Set(REEL_MS).size).toBe(REEL_COUNT);
    expect(PULL_MS).toBe(REEL_MS[REEL_COUNT - 1]);
  });
});

describe('where a reel is in its loop', () => {
  it('wraps round the length of the loop', () => {
    expect(stripShift(0, 8)).toBe(0);
    expect(stripShift(8, 8)).toBe(0);
    expect(stripShift(11.25, 8)).toBeCloseTo(3.25, 9);
    expect(stripShift(-0.5, 8)).toBeCloseTo(7.5, 9);
  });

  it('shows the loop last to first as the reel rolls down', () => {
    expect([0, 1, 2, 3, 4].map((n) => visibleIndex(n, 4))).toEqual([0, 3, 2, 1, 0]);
    expect(visibleIndex(1.05, 4)).toBe(3);
    expect(visibleIndex(7, 1)).toBe(0);
  });
});
