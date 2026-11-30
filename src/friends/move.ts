import { withTimeout } from '../sync/backend';
import type { Friend, FriendsStore } from './store';

/** Everyone in a store, once. */
export function listFriends(store: FriendsStore): Promise<Friend[]> {
  return withTimeout(
    new Promise<Friend[]>((resolve, reject) => {
      let stop: (() => void) | undefined;
      let done = false;
      const finish = (run: () => void) => {
        done = true;
        stop?.();
        run();
      };
      stop = store.subscribe(
        (friends) => !done && finish(() => resolve(friends)),
        (error) => !done && finish(() => reject(error)),
      );
      if (done) stop();
    }),
  );
}

/**
 * Copies friends from one store to another and returns how many were new there. Someone already
 * there, under the same code, is not added twice. `keep` leaves the originals where they were.
 */
export async function copyFriends(from: FriendsStore, to: FriendsStore, keep: boolean): Promise<number> {
  const mine = await listFriends(from);
  if (!mine.length) return 0;
  const there = new Set((await listFriends(to)).map((f) => f.code));
  let added = 0;
  for (const friend of mine) {
    if (!there.has(friend.code)) {
      await withTimeout(to.save(friend));
      added += 1;
    }
    // Taken off this device only once the other store has them.
    if (!keep) await from.remove(friend.id);
  }
  return added;
}
