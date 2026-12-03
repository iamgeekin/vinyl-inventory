import { useCallback, useEffect, useRef } from 'react';
import { PULL_MS, REEL_COUNT, REEL_MS, isBlurred, reelOffset, stripShift } from './model';

export interface Pull {
  /** How many sleeves each reel travels. */
  targets: number[];
  /** How many records each reel is made of. */
  lengths: number[];
  /** A reel has stopped, counting from 0. */
  onStop: (reel: number) => void;
  onDone: () => void;
}

/**
 * Turns the three reels. They are moved straight on their elements, a frame at a time, rather
 * than through React: it only hears when a reel stops and when all of them have.
 */
export function useReels(reduced: boolean) {
  const reels = useRef<(HTMLElement | null)[]>([]);
  const frame = useRef(0);
  const timer = useRef(0);

  /** Puts a reel `offset` sleeves along its loop of `length` records. */
  const place = useCallback((reel: number, offset: number, length: number, target: number) => {
    const element = reels.current[reel];
    const strip = element?.firstElementChild as HTMLElement | null | undefined;
    if (!element || !strip) return;
    // The loop is drawn twice, one after the other, so that it wraps round without a seam. The
    // window shows the second copy at rest, and the reel rolls downwards from there. Measured in
    // sleeves of the same size the sleeves are drawn at, so that a stopped reel sits exactly.
    strip.style.transform = `translateY(calc(var(--tile) * ${stripShift(offset, length) - length}))`;
    element.toggleAttribute('data-fast', isBlurred(offset, target));
  }, []);

  const cancel = useCallback(() => {
    cancelAnimationFrame(frame.current);
    clearTimeout(timer.current);
  }, []);

  /** Sets every reel back to the start of its loop. */
  const rest = useCallback(
    (lengths: number[]) => {
      cancel();
      lengths.forEach((length, reel) => place(reel, 0, length, 0));
    },
    [cancel, place],
  );

  const run = useCallback(
    ({ targets, lengths, onStop, onDone }: Pull) => {
      cancel();
      if (reduced) {
        // No spinning: the reels simply come up showing the record.
        targets.forEach((target, reel) => {
          place(reel, target, lengths[reel], target);
          onStop(reel);
        });
        timer.current = window.setTimeout(onDone, 250);
        return;
      }
      const start = performance.now();
      const stopped = Array<boolean>(REEL_COUNT).fill(false);
      const tick = (now: number) => {
        const elapsed = now - start;
        for (let reel = 0; reel < REEL_COUNT; reel++) {
          place(reel, reelOffset(elapsed, REEL_MS[reel], targets[reel]), lengths[reel], targets[reel]);
          if (!stopped[reel] && elapsed >= REEL_MS[reel]) {
            stopped[reel] = true;
            onStop(reel);
          }
        }
        if (elapsed < PULL_MS) frame.current = requestAnimationFrame(tick);
        else onDone();
      };
      frame.current = requestAnimationFrame(tick);
    },
    [cancel, place, reduced],
  );

  useEffect(() => cancel, [cancel]);

  /** A ref for the element of one reel. Its first child is the strip of sleeves that moves. */
  const ref = useCallback((reel: number) => (element: HTMLElement | null) => {
    reels.current[reel] = element;
  }, []);

  return { ref, rest, run };
}
