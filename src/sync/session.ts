// Loaded only when syncing is used, so the database library is not part of the first download.
import type { Repository } from '../data/repository';
import { createSyncedFriends, createSyncedShareConfig, type FriendsStore, type ShareConfigStore } from '../friends/store';
import { SyncError } from './backend';
import { generateCode, normalizeCode } from './code';
import { deriveVault, type Vault } from './crypto';
import { createBackend, type Backend } from './firestoreBackend';
import { moveToSynced } from './move';
import { createSyncRepo } from './syncRepo';

let shared: Backend | undefined;
const backend = () => (shared ??= createBackend());

/** The database, for what does not need a synced collection, such as looking at a friend's wishlist. */
export const sharedBackend = backend;

export interface Session {
  code: string;
  repo: Repository;
  /** The wishlists you follow, kept with the collection so that every device has the same ones. */
  friends: FriendsStore;
  /** Your own sharing settings, kept with the collection so that every device can publish. */
  shareConfig: ShareConfigStore;
  /** Names the collection. Sharing a wishlist proves its maker holds a sync code with it. */
  vaultId: string;
  backend: Backend;
  /** Moves records saved only on this device into the collection. */
  moveFrom: (local: Repository, onProgress?: (done: number, total: number) => void) => Promise<number>;
}

function session(code: string, vault: Vault): Session {
  const repo = createSyncRepo(backend(), vault);
  return {
    code,
    repo,
    friends: createSyncedFriends(backend(), vault),
    shareConfig: createSyncedShareConfig(backend(), vault),
    vaultId: vault.id,
    backend: backend(),
    moveFrom: (local, onProgress) => moveToSynced(local, repo, backend(), vault, onProgress),
  };
}

/** Opens a collection already linked to this device. Works offline. */
export const openSession = async (code: string) => session(code, await deriveVault(code));

export async function createCollection(invite: string): Promise<Session> {
  if (!navigator.onLine) throw new SyncError('offline');
  const code = generateCode();
  const vault = await deriveVault(code);
  await backend().createVault(vault.id, invite.trim());
  return session(code, vault);
}

export async function joinCollection(input: string): Promise<Session> {
  const code = normalizeCode(input);
  if (!code) throw new SyncError('bad-code');
  if (!navigator.onLine) throw new SyncError('offline');
  const vault = await deriveVault(code);
  if (!(await backend().vaultExists(vault.id))) throw new SyncError('not-found');
  return session(code, vault);
}
