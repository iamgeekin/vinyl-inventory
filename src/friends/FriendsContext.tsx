import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useToast } from '../components/Toast';
import { cloudEnabled } from '../config';
import { newId } from '../data/types';
import { useApp } from '../state/AppContext';
import { SyncError } from '../sync/backend';
import type { ShareBackend } from './backend';
import { forgetCached, readCached, writeCached, type CachedList } from './cache';
import { buildSharedList, cleanName, type SharedList, type ShareOptions } from './payload';
import { explain } from './problems';
import { lookUp, publish, startShare, stopShare, type Looked } from './service';
import type { Friend, ShareConfig } from './store';
import { shareThumbs } from './thumbs';

/** What this device holds of one friend's wishlist, and what it is doing about it. */
export interface ListState {
  /** The last copy fetched, or null before the first. */
  cached: CachedList | null;
  loading: boolean;
  /** Why the last fetch failed, or '' when it did not. */
  error: string;
  /** Whether it failed for want of a connection, which is worth saying more plainly than any other failure. */
  offline: boolean;
}

export interface Sharing {
  /** Sharing needs a synced collection, because that is where the keys to change the shared copy are kept. */
  available: boolean;
  config: ShareConfig | null;
  ready: boolean;
  busy: boolean;
  /** What publishing did last: `lost` when the shared copy is no longer there. */
  status: { kind: 'idle' | 'sending' | 'sent' | 'lost' | 'error'; message: string };
  start: (options: ShareOptions) => Promise<void>;
  change: (patch: Partial<ShareOptions>) => Promise<void>;
  stop: () => Promise<void>;
  newCode: () => Promise<void>;
}

interface FriendsState {
  /** False when this copy of the app was built without a database, so that nothing can be shared or followed. */
  available: boolean;
  friends: Friend[];
  /** True once the friends are known, or once finding out has failed, so that nothing waits for ever. */
  ready: boolean;
  /** Why the friends could not be read, or '' when they could. Said where friends are shown, never as an alert at launch. */
  problem: string;
  /** Tries to read the friends again. */
  retry: () => void;
  lists: Record<string, ListState | undefined>;
  /** Fetches a friend's wishlist again. */
  refresh: (id: string) => Promise<void>;
  /** Looks at a wishlist by its code, before it is added. */
  look: (code: string) => Promise<Looked>;
  /** Adds a wishlist that `look` found, taking its name unless one is given. */
  add: (code: string, name: string, list: SharedList) => Promise<Friend>;
  rename: (id: string, name: string) => Promise<void>;
  remove: (id: string) => Promise<void>;
  restore: (friend: Friend) => Promise<void>;
  /** Replaces the code of a friend who made a new one, keeping the name and the place in the list. */
  recode: (id: string, code: string, list: SharedList) => Promise<void>;
  /** Notes that what was fetched has now been looked at, so that it is no longer new. */
  markSeen: (id: string) => void;
  sharing: Sharing;
}

const FriendsContext = createContext<FriendsState | null>(null);

export function useFriends(): FriendsState {
  const state = useContext(FriendsContext);
  if (!state) throw new Error('useFriends must be used inside FriendsProvider');
  return state;
}

/** The database, loaded only when it is wanted. */
const loadBackend = async (): Promise<ShareBackend> => (await import('../sync/session')).sharedBackend();

const DELAY = 1500;

export function FriendsProvider({ children }: { children: ReactNode }) {
  const { friendsStore, session, wishes, repo, ready: recordsReady } = useApp();
  const toast = useToast();
  const [friends, setFriends] = useState<Friend[]>([]);
  const [ready, setReady] = useState(false);
  const [problem, setProblem] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [lists, setLists] = useState<Record<string, ListState | undefined>>({});
  const loaded = useRef(new Set<string>());
  const fetching = useRef(new Set<string>());
  const latest = useRef<Friend[]>([]);
  // The newest lists, for what runs when a page is left, which would otherwise see the ones it was opened with.
  const listsRef = useRef(lists);
  listsRef.current = lists;

  useEffect(() => {
    setReady(false);
    setProblem('');
    return friendsStore.subscribe(
      (next) => {
        latest.current = next;
        setFriends([...next].sort((a, b) => a.addedAt - b.addedAt));
        setProblem('');
        setReady(true);
      },
      // Friends are read at every launch, whether or not any are followed, so a failure is no alert: it
      // is said on the Friends side, and until then there are simply none.
      (e) => {
        latest.current = [];
        setFriends([]);
        setProblem(explain(e));
        setReady(true);
      },
    );
  }, [friendsStore, attempt]);

  // What each friend's list was when this device last fetched it, for showing at once and offline.
  useEffect(() => {
    const ids = new Set(friends.map((f) => f.id));
    for (const f of friends) {
      if (loaded.current.has(f.id)) continue;
      loaded.current.add(f.id);
      readCached(f.id).then(
        (cached) => setLists((all) => ({ ...all, [f.id]: { cached, loading: false, error: '', offline: false, ...all[f.id] } })),
        () => {},
      );
    }
    setLists((all) => (Object.keys(all).some((id) => !ids.has(id)) ? Object.fromEntries(Object.entries(all).filter(([id]) => ids.has(id))) : all));
  }, [friends]);

  const refresh = useCallback(async (id: string) => {
    const friend = latest.current.find((f) => f.id === id);
    if (!friend || fetching.current.has(id)) return;
    fetching.current.add(id);
    setLists((all) => ({ ...all, [id]: { cached: all[id]?.cached ?? null, loading: true, error: '', offline: false } }));
    try {
      const looked = await lookUp(await loadBackend(), friend.code);
      // A friend who stopped sharing leaves nothing of the list on this device.
      const cached: CachedList = looked.state === 'ok' ? { fetchedAt: Date.now(), state: 'ok', list: looked.list } : { fetchedAt: Date.now(), state: 'stopped', list: null };
      await writeCached(id, cached).catch(() => {});
      setLists((all) => ({ ...all, [id]: { cached, loading: false, error: '', offline: false } }));
    } catch (e) {
      setLists((all) => ({ ...all, [id]: { cached: all[id]?.cached ?? null, loading: false, error: explain(e), offline: e instanceof SyncError && e.problem === 'offline' } }));
    } finally {
      fetching.current.delete(id);
    }
  }, []);

  const look = useCallback(async (code: string) => lookUp(await loadBackend(), code), []);

  const add = useCallback(
    async (code: string, name: string, list: SharedList) => {
      const friend: Friend = { id: newId(), name: cleanName(name) || list.name, code, addedAt: Date.now(), lastSeen: null, seen: null };
      const cached: CachedList = { fetchedAt: Date.now(), state: 'ok', list };
      await writeCached(friend.id, cached).catch(() => {});
      loaded.current.add(friend.id);
      setLists((all) => ({ ...all, [friend.id]: { cached, loading: false, error: '', offline: false } }));
      await friendsStore.save(friend);
      return friend;
    },
    [friendsStore],
  );

  const rename = useCallback(
    async (id: string, name: string) => {
      const friend = latest.current.find((f) => f.id === id);
      if (friend && cleanName(name)) await friendsStore.save({ ...friend, name: cleanName(name) });
    },
    [friendsStore],
  );

  const remove = useCallback(
    async (id: string) => {
      await friendsStore.remove(id);
      loaded.current.delete(id);
      await forgetCached(id).catch(() => {});
    },
    [friendsStore],
  );

  const restore = useCallback((friend: Friend) => friendsStore.save(friend), [friendsStore]);

  const recode = useCallback(
    async (id: string, code: string, list: SharedList) => {
      const friend = latest.current.find((f) => f.id === id);
      if (!friend) return;
      const cached: CachedList = { fetchedAt: Date.now(), state: 'ok', list };
      await writeCached(id, cached).catch(() => {});
      setLists((all) => ({ ...all, [id]: { cached, loading: false, error: '', offline: false } }));
      await friendsStore.save({ ...friend, code, lastSeen: null, seen: null });
    },
    [friendsStore],
  );

  const markSeen = useCallback(
    (id: string) => {
      const friend = latest.current.find((f) => f.id === id);
      const cached = listsRef.current[id]?.cached;
      if (!friend || cached?.state !== 'ok' || !cached.list) return;
      // What this look showed, so that the next one can tell what has arrived since.
      friendsStore.save({ ...friend, lastSeen: cached.fetchedAt, seen: cached.list.wishes.map((w) => w.id) }).catch(() => {});
    },
    [friendsStore],
  );

  /* ---------- Your own wishlist, shared ---------- */

  const [config, setConfig] = useState<ShareConfig | null>(null);
  const [configReady, setConfigReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<Sharing['status']>({ kind: 'idle', message: '' });

  useEffect(() => {
    setConfig(null);
    setConfigReady(!session);
    if (!session) return;
    return session.shareConfig.subscribe(
      (next) => {
        setConfig(next);
        setConfigReady(true);
      },
      (e) => {
        // Said where sharing is, not at launch.
        setStatus({ kind: 'error', message: explain(e) });
        setConfigReady(true);
      },
    );
  }, [session]);

  // What the shared copy would say, which changes only when something friends see changes.
  const signature = useMemo(
    () => (config ? JSON.stringify([buildSharedList(wishes, config, new Map(), 0), wishes.map((w) => w.coverVersion)]) : ''),
    [wishes, config],
  );

  // Keep the shared copy in step with the wishlist, a moment after the last change.
  useEffect(() => {
    if (!config || !session || !recordsReady || !signature) return;
    let live = true;
    const timer = setTimeout(async () => {
      setStatus({ kind: 'sending', message: '' });
      try {
        const list = buildSharedList(wishes, config, await shareThumbs(wishes, repo));
        const result = await publish(session.backend, config, list);
        if (live) setStatus(result === 'missing' ? { kind: 'lost', message: 'The shared copy is gone. Make a new code to share again.' } : { kind: 'sent', message: '' });
      } catch (e) {
        if (live) setStatus({ kind: 'error', message: explain(e) });
      }
    }, DELAY);
    return () => {
      live = false;
      clearTimeout(timer);
    };
    // `signature` stands for `wishes` and `config`, which change much more often than what is shared does.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature, session, recordsReady]);

  const sharing = useMemo<Sharing>(() => {
    const guard = <T,>(run: () => Promise<T>) => async () => {
      setBusy(true);
      try {
        await run();
      } finally {
        setBusy(false);
      }
    };
    const make = async (options: ShareOptions) => {
      if (!session) throw new Error('Sharing needs your collection to be synced.');
      const list = buildSharedList(wishes, options, await shareThumbs(wishes, repo));
      const created = await startShare(session.backend, session.vaultId, { ...options, name: cleanName(options.name) }, list);
      await session.shareConfig.save(created);
      return created;
    };
    return {
      available: cloudEnabled && Boolean(session),
      config,
      ready: configReady,
      busy,
      status,
      start: (options) => guard(async () => void (await make(options)))(),
      change: async (patch) => {
        if (!session || !config) return;
        const next = { ...config, ...patch, name: patch.name === undefined ? config.name : cleanName(patch.name) || config.name };
        await session.shareConfig.save(next);
      },
      stop: guard(async () => {
        if (!session || !config) return;
        await stopShare(session.backend, config);
        await session.shareConfig.clear();
        setStatus({ kind: 'idle', message: '' });
      }),
      newCode: guard(async () => {
        if (!config) return;
        const old = config;
        await make(config);
        // The old code is closed once the new one is safely kept. Failing to close it is worth saying.
        await stopShare(session!.backend, old).catch((e: Error) => toast(`The old code could not be closed: ${explain(e)}`));
      }),
    };
  }, [session, config, configReady, busy, status, wishes, repo, toast]);

  const value: FriendsState = {
    available: cloudEnabled,
    friends,
    ready,
    problem,
    retry: () => setAttempt((n) => n + 1),
    lists,
    refresh,
    look,
    add,
    rename,
    remove,
    restore,
    recode,
    markSeen,
    sharing,
  };

  return <FriendsContext.Provider value={value}>{children}</FriendsContext.Provider>;
}
