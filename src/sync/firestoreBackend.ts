import { initializeApp, FirebaseError } from 'firebase/app';
import {
  Bytes, collection, connectFirestoreEmulator, doc, getDocFromCache, getDocFromServer, getDocsFromServer, initializeFirestore, limit,
  onSnapshot, persistentLocalCache, persistentMultipleTabManager, query, serverTimestamp, setDoc, writeBatch,
  type DocumentData, type Firestore,
} from 'firebase/firestore';
import { firebaseConfig } from '../config';
import type { ShareBackend } from '../friends/backend';
import { SyncError, withTimeout, type Kind, type SyncBackend } from './backend';
import type { Sealed } from './crypto';

const code = (error: unknown) => (error instanceof FirebaseError ? error.code : '');

const toDoc = (sealed: Sealed) => ({ v: 1, iv: Bytes.fromUint8Array(sealed.iv), data: Bytes.fromUint8Array(sealed.data) });

const fromDoc = (data: DocumentData | undefined): Sealed | null =>
  data?.iv instanceof Bytes && data.data instanceof Bytes
    ? { iv: new Uint8Array(data.iv.toUint8Array()), data: new Uint8Array(data.data.toUint8Array()) }
    : null;

export type Backend = SyncBackend & ShareBackend;

// One connection for everything, because a database can only be set up once.
let database: Firestore | undefined;
function connect(): Firestore {
  if (database) return database;
  database = initializeFirestore(initializeApp(firebaseConfig), {
    localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
  });
  // For trying the app against a local copy of the database, such as `VITE_FIRESTORE_EMULATOR=127.0.0.1:8080`.
  const emulator = import.meta.env.VITE_FIRESTORE_EMULATOR;
  if (emulator) connectFirestoreEmulator(database, emulator.split(':')[0], Number(emulator.split(':')[1]));
  return database;
}

/**
 * Vault layout: vaults/{id} holds the invite check; records, covers, friends and the sharing
 * settings sit beneath it. Shared wishlists: shares/{id} proves its maker held a sync code, and
 * shares/{id}/list/current is the copy that friends read.
 */
export function createBackend(): Backend {
  const db = connect();
  const items = (vault: string, kind: Kind) => collection(db, 'vaults', vault, kind);
  const item = (vault: string, kind: Kind, id: string) => doc(db, 'vaults', vault, kind, id);
  const copy = (share: string) => doc(db, 'shares', share, 'list', 'current');

  return {
    async createVault(vault, invite) {
      try {
        await withTimeout(setDoc(doc(db, 'vaults', vault), { invite, createdAt: serverTimestamp() }));
      } catch (e) {
        if (code(e) === 'permission-denied') throw new SyncError('bad-invite');
        throw e instanceof SyncError ? e : new SyncError('failed', code(e));
      }
    },
    async vaultExists(vault) {
      try {
        // The rules allow reading a vault's records only if the vault exists.
        await withTimeout(getDocsFromServer(query(items(vault, 'records'), limit(1))));
        return true;
      } catch (e) {
        if (code(e) === 'permission-denied') return false;
        if (code(e) === 'unavailable') throw new SyncError('offline');
        throw e instanceof SyncError ? e : new SyncError('failed', code(e));
      }
    },
    watch(vault, kind, onItems, onError) {
      return onSnapshot(
        items(vault, kind),
        (snapshot) =>
          onItems(
            snapshot.docs.flatMap((d) => {
              const sealed = fromDoc(d.data());
              return sealed ? [{ id: d.id, sealed }] : [];
            }),
          ),
        (e) => onError(new SyncError('failed', e.code)),
      );
    },
    async list(vault, kind) {
      const snapshot = await getDocsFromServer(items(vault, kind));
      return snapshot.docs.flatMap((d) => {
        const sealed = fromDoc(d.data());
        return sealed ? [{ id: d.id, sealed }] : [];
      });
    },
    async read(vault, kind, id, from) {
      const get = from === 'cache' ? getDocFromCache : getDocFromServer;
      return fromDoc((await get(item(vault, kind, id))).data());
    },
    write(vault, writes) {
      const batch = writeBatch(db);
      for (const w of writes) {
        if (w.sealed) batch.set(item(vault, w.kind, w.id), toDoc(w.sealed));
        else batch.delete(item(vault, w.kind, w.id));
      }
      return batch.commit();
    },

    async createShare(share, vault, anchor, sealed) {
      const batch = writeBatch(db);
      batch.set(doc(db, 'shares', share), { vault, createdAt: serverTimestamp() });
      batch.set(copy(share), { n: 0, anchor: Bytes.fromUint8Array(anchor), ...toDoc(sealed) });
      try {
        await withTimeout(batch.commit());
      } catch (e) {
        throw e instanceof SyncError ? e : new SyncError('failed', code(e));
      }
    },
    async readShare(share, from) {
      let data: DocumentData | undefined;
      try {
        const snapshot = await withTimeout((from === 'cache' ? getDocFromCache : getDocFromServer)(copy(share)));
        data = snapshot.data();
      } catch (e) {
        // Nothing kept on the device is not an error; being unable to ask the server is.
        if (from === 'cache') return null;
        if (code(e) === 'unavailable') throw new SyncError('offline');
        throw e instanceof SyncError ? e : new SyncError('failed', code(e));
      }
      if (!data) return null;
      const stopped = data.stopped === true;
      return { n: typeof data.n === 'number' ? data.n : 0, stopped, sealed: stopped ? null : fromDoc(data) };
    },
    async updateShare(share, n, key, anchor, sealed) {
      const change = { v: 1, n, key: Bytes.fromUint8Array(key), anchor: Bytes.fromUint8Array(anchor) };
      try {
        await withTimeout(setDoc(copy(share), sealed ? { ...change, ...toDoc(sealed) } : { ...change, stopped: true }));
      } catch (e) {
        throw e instanceof SyncError ? e : new SyncError('failed', code(e));
      }
    },
  };
}
