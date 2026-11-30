import { createStore, del, get, set } from 'idb-keyval';
import { parseSharedList, type SharedList } from './payload';

/** The last copy of a friend's wishlist that this device fetched, for when there is no connection. */
export interface CachedList {
  fetchedAt: number;
  /** `stopped`: the friend has stopped sharing, and nothing of their list is kept. */
  state: 'ok' | 'stopped';
  list: SharedList | null;
}

// Kept on the device only. Each device fetches for itself, so "updated" is true of this one.
let store: ReturnType<typeof createStore> | undefined;
const lists = () => (store ??= createStore('vinyl-friend-lists', 'lists'));

export async function readCached(friendId: string): Promise<CachedList | null> {
  const value = await get<Partial<CachedList>>(friendId, lists());
  if (!value || typeof value.fetchedAt !== 'number') return null;
  if (value.state === 'stopped') return { fetchedAt: value.fetchedAt, state: 'stopped', list: null };
  // Made safe again on the way out, in case an older version of the app stored it.
  const list = parseSharedList(value.list);
  return list ? { fetchedAt: value.fetchedAt, state: 'ok', list } : null;
}

export const writeCached = (friendId: string, cached: CachedList) => set(friendId, cached, lists());
export const forgetCached = (friendId: string) => del(friendId, lists());
