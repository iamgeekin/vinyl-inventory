import { SyncError } from '../sync/backend';
import type { ShareBackend } from './backend';
import { generateShareCode } from './code';
import { anchorOf, deriveShare, fromBase64, lockedAnchor, newWriteSecret, sealShared, toBase64, unsealShared, writeKey } from './crypto';
import { parseSharedList, sameList, type SharedList } from './payload';
import type { ShareConfig } from './store';

/* ---------- Looking at a friend's wishlist ---------- */

export type Looked =
  | { state: 'ok'; list: SharedList }
  /** The friend stopped sharing, or made a new code. */
  | { state: 'stopped' }
  /** No wishlist has this code. */
  | { state: 'missing' };

/** Fetches a wishlist from its code. Throws a SyncError when there is no connection or the copy is unreadable. */
export async function lookUp(backend: ShareBackend, code: string): Promise<Looked> {
  const share = await deriveShare(code);
  const copy = await backend.readShare(share.id, 'server');
  if (!copy) return { state: 'missing' };
  if (copy.stopped) return { state: 'stopped' };
  // The key is made from the code, so a copy that will not open is damaged, not locked.
  const list = copy.sealed ? parseSharedList(await unsealShared(share, copy.sealed).catch(() => null)) : null;
  if (!list) throw new SyncError('failed', 'that wishlist could not be read');
  return { state: 'ok', list };
}

/* ---------- Sharing your own ---------- */

/** The most a copy may hold. The same limit is in firestore.rules. */
const MAX_SEALED = 900000;

async function sealChecked(share: Awaited<ReturnType<typeof deriveShare>>, list: SharedList) {
  const sealed = await sealShared(share, list);
  if (sealed.data.length > MAX_SEALED) throw new Error('Your wishlist is too big to share. Remove some wishes and try again.');
  return sealed;
}

export type Published = 'sent' | 'same' | 'missing';

/** A new share: a code, a secret for its keys, and the first copy. The caller keeps the settings it returns. */
export async function startShare(
  backend: ShareBackend,
  vaultId: string,
  options: { name: string; limits: boolean; notes: boolean },
  list: SharedList,
  now = Date.now(),
): Promise<ShareConfig> {
  // Only the three settings are taken. Passing a whole old ShareConfig must not bring its code and secret along.
  const config: ShareConfig = {
    code: generateShareCode(),
    secret: toBase64(newWriteSecret()),
    name: options.name,
    limits: options.limits,
    notes: options.notes,
    createdAt: now,
  };
  const share = await deriveShare(config.code);
  const anchor = await anchorOf(await writeKey(fromBase64(config.secret), 0));
  await backend.createShare(share.id, vaultId, anchor, await sealChecked(share, list));
  return config;
}

/**
 * Brings the shared copy up to date, unless it already says the same. Reads the copy first because
 * another of your devices may have changed it, and a change has to follow the one before.
 */
export async function publish(backend: ShareBackend, config: ShareConfig, list: SharedList): Promise<Published> {
  const share = await deriveShare(config.code);
  const secret = fromBase64(config.secret);
  for (let attempt = 0; ; attempt += 1) {
    const copy = await backend.readShare(share.id, 'server');
    if (!copy || copy.stopped) return 'missing';
    const current = copy.sealed ? parseSharedList(await unsealShared(share, copy.sealed).catch(() => null)) : null;
    if (current && sameList(current, list)) return 'same';
    try {
      const key = await writeKey(secret, copy.n);
      const anchor = await anchorOf(await writeKey(secret, copy.n + 1));
      await backend.updateShare(share.id, copy.n + 1, key, anchor, await sealChecked(share, list));
      return 'sent';
    } catch (e) {
      // Most likely another device got in first. Look again once before giving up.
      if (attempt >= 1) throw e;
    }
  }
}

/** Ends a share. What it held is replaced by a note, so friends are told, and nothing of the list stays. */
export async function stopShare(backend: ShareBackend, config: ShareConfig): Promise<void> {
  const share = await deriveShare(config.code);
  const copy = await backend.readShare(share.id, 'server');
  if (!copy || copy.stopped) return;
  const key = await writeKey(fromBase64(config.secret), copy.n);
  await backend.updateShare(share.id, copy.n + 1, key, await lockedAnchor(), null);
}
