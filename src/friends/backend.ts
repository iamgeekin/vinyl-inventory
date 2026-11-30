import type { Sealed } from '../sync/crypto';

/** A shared copy as stored. */
export interface SharedCopy {
  /** How many times it has been changed. A change names the next number. */
  n: number;
  /** Null once sharing has stopped, when nothing of the list is kept. */
  sealed: Sealed | null;
  stopped: boolean;
}

/** What shared wishlists need from a database. Firestore provides it; tests use a stand-in. */
export interface ShareBackend {
  /** Makes the share and its first copy together. `vault` proves the maker holds a sync code. */
  createShare(share: string, vault: string, anchor: Uint8Array, sealed: Sealed): Promise<void>;
  /** Null when there is no such share. `from: 'cache'` never asks the server, and gives null when it holds nothing. */
  readShare(share: string, from: 'cache' | 'server'): Promise<SharedCopy | null>;
  /**
   * Replaces the copy with change number `n`, presenting `key`, the one the copy's anchor names, and
   * naming `anchor` for the next change. A null `sealed` stops sharing. The database refuses it
   * when the key is wrong, which is how anyone but the owner is kept out.
   */
  updateShare(share: string, n: number, key: Uint8Array, anchor: Uint8Array, sealed: Sealed | null): Promise<void>;
}
