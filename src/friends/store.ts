import { createStore, del, entries, set } from 'idb-keyval';
import type { SyncBackend } from '../sync/backend';
import { seal, unseal, type Vault } from '../sync/crypto';
import { cleanName, type SharedList } from './payload';
import { normalizeShareCode } from './code';

/** A wishlist you follow. What it holds is fetched each time it is opened, and is not stored here. */
export interface Friend {
  id: string;
  /** What you call them. It starts as the name they chose and is yours to change. */
  name: string;
  /** The wishlist code, in its stored form. */
  code: string;
  addedAt: number;
  /** When you last looked. Null before the first look. */
  lastSeen: number | null;
  /**
   * The wishes you saw on that look, so that anything else is new. Remembered by id rather than by
   * date, which the clocks of two phones and the wait before a change is published would blur.
   */
  seen: string[] | null;
}

/** Your own sharing: the code you gave out, the secret only your devices hold, and what friends see. */
export interface ShareConfig {
  code: string;
  /** Base64. Makes the keys that only you can change the shared copy with. */
  secret: string;
  name: string;
  limits: boolean;
  notes: boolean;
  createdAt: number;
}

/** Wishes that were not on the list at the last look. Nothing is new before the first look. */
export function newWishes(friend: Friend, list: SharedList) {
  if (!friend.seen) return [];
  const seen = new Set(friend.seen);
  return list.wishes.filter((w) => !seen.has(w.id));
}

export interface Subscribable<T> {
  subscribe(onChange: (value: T) => void, onError: (e: Error) => void): () => void;
}

export interface FriendsStore extends Subscribable<Friend[]> {
  save(friend: Friend): Promise<void>;
  remove(id: string): Promise<void>;
}

export interface ShareConfigStore extends Subscribable<ShareConfig | null> {
  save(config: ShareConfig): Promise<void>;
  clear(): Promise<void>;
}

const str = (v: unknown) => (typeof v === 'string' ? v : '');
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const obj = (v: unknown): Record<string, unknown> => (v !== null && typeof v === 'object' ? (v as Record<string, unknown>) : {});

/** Turns stored or synced data of unknown shape into a friend, or null when it is not one. */
export function normalizeFriend(input: unknown, id = ''): Friend | null {
  const f = obj(input);
  const code = normalizeShareCode(str(f.code));
  const name = cleanName(str(f.name));
  if (!code || !(str(f.id) || id)) return null;
  const seen = Array.isArray(f.seen) ? f.seen.filter((x): x is string => typeof x === 'string').slice(0, 400) : null;
  return { id: str(f.id) || id, name: name || 'A friend', code, addedAt: num(f.addedAt) ?? 0, lastSeen: num(f.lastSeen), seen };
}

export function normalizeShareConfig(input: unknown): ShareConfig | null {
  const c = obj(input);
  const code = normalizeShareCode(str(c.code));
  if (!code || !str(c.secret)) return null;
  return { code, secret: str(c.secret), name: cleanName(str(c.name)), limits: c.limits !== false, notes: c.notes !== false, createdAt: num(c.createdAt) ?? 0 };
}

/* ---------- Friends kept in the synced collection, so that every device has the same ones ---------- */

const friendLabel = (id: string) => `friends/${id}`;
const SHARE_ID = 'mine';
const shareLabel = `share/${SHARE_ID}`;

export function createSyncedFriends(backend: SyncBackend, vault: Vault): FriendsStore {
  return {
    subscribe(onChange, onError) {
      let latest = 0;
      let live = true;
      const stop = backend.watch(
        vault.id,
        'friends',
        async (items) => {
          const turn = ++latest;
          const friends = await Promise.all(
            items.map(async (item) => {
              try {
                return normalizeFriend(await unseal(vault.key, friendLabel(item.id), item.sealed), item.id);
              } catch {
                return null;
              }
            }),
          );
          if (live && turn === latest) onChange(friends.filter((f): f is Friend => f !== null));
        },
        onError,
      );
      return () => {
        live = false;
        stop();
      };
    },
    async save(friend) {
      await backend.write(vault.id, [{ kind: 'friends', id: friend.id, sealed: await seal(vault.key, friendLabel(friend.id), friend) }]);
    },
    remove: (id) => backend.write(vault.id, [{ kind: 'friends', id, sealed: null }]),
  };
}

export function createSyncedShareConfig(backend: SyncBackend, vault: Vault): ShareConfigStore {
  return {
    subscribe(onChange, onError) {
      let latest = 0;
      let live = true;
      const stop = backend.watch(
        vault.id,
        'share',
        async (items) => {
          const turn = ++latest;
          const mine = items.find((item) => item.id === SHARE_ID);
          let config: ShareConfig | null = null;
          try {
            config = mine ? normalizeShareConfig(await unseal(vault.key, shareLabel, mine.sealed)) : null;
          } catch {
            config = null;
          }
          if (live && turn === latest) onChange(config);
        },
        onError,
      );
      return () => {
        live = false;
        stop();
      };
    },
    async save(config) {
      await backend.write(vault.id, [{ kind: 'share', id: SHARE_ID, sealed: await seal(vault.key, shareLabel, config) }]);
    },
    clear: () => backend.write(vault.id, [{ kind: 'share', id: SHARE_ID, sealed: null }]),
  };
}

/* ---------- Friends kept on this device, for when nothing is synced ---------- */

/** Like the rest of what is kept in the browser: in IndexedDB, and gone if the browser's data is cleared. */
export function createLocalFriends(): FriendsStore {
  const store = createStore('vinyl-friends', 'friends');
  const listeners = new Set<() => void>();
  const changed = () => listeners.forEach((emit) => emit());
  return {
    subscribe(onChange, onError) {
      const emit = () => {
        entries(store)
          .then((all) => onChange(all.flatMap(([id, value]) => normalizeFriend(value, String(id)) ?? [])))
          .catch(onError);
      };
      listeners.add(emit);
      emit();
      return () => listeners.delete(emit);
    },
    async save(friend) {
      await set(friend.id, friend, store);
      changed();
    },
    async remove(id) {
      await del(id, store);
      changed();
    },
  };
}
