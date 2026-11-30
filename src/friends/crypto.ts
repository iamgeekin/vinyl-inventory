import { seal, unseal, type Sealed } from '../sync/crypto';

/**
 * A shared wishlist is encrypted on the device with a key made from its code, so the database
 * only ever sees a fingerprint of the code and scrambled bytes, as with a synced collection.
 */
export interface Share {
  /** Names the shared copy in the database. The code cannot be worked out from it. */
  id: string;
  key: CryptoKey;
}

const encoder = new TextEncoder();
const hex = (bytes: ArrayBuffer) => [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, '0')).join('');

export async function deriveShare(code: string): Promise<Share> {
  const digest = await crypto.subtle.digest('SHA-256', encoder.encode(`vinyl-inventory share id v1:${code}`));
  const material = await crypto.subtle.importKey('raw', encoder.encode(code), 'HKDF', false, ['deriveKey']);
  const key = await crypto.subtle.deriveKey(
    { name: 'HKDF', hash: 'SHA-256', salt: encoder.encode('vinyl-inventory'), info: encoder.encode('shared wishlist v1') },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
  return { id: hex(digest), key };
}

/** The label ties the copy to its place, so that it cannot be swapped for another share's. */
const label = (share: Share) => `shares/${share.id}`;
export const sealShared = (share: Share, value: unknown): Promise<Sealed> => seal(share.key, label(share), value);
export const unsealShared = (share: Share, sealed: Sealed): Promise<unknown> => unseal(share.key, label(share), sealed);

/*
 * Only the owner may change a shared copy, and there are no accounts to say who that is. Instead
 * the copy holds the SHA-256 of the key for its next change (the anchor). A change has to present
 * that key, and names the anchor for the one after. The database rules check this; see
 * firestore.rules. A key is stored in the copy only once it has been used, when it opens nothing.
 * The keys come from a secret that stays in the owner's synced collection.
 */

export const newWriteSecret = (): Uint8Array<ArrayBuffer> => crypto.getRandomValues(new Uint8Array(32));

/** The key for change number `n`, which only someone holding the secret can make. */
export async function writeKey(secret: Uint8Array<ArrayBuffer>, n: number): Promise<Uint8Array<ArrayBuffer>> {
  const hmac = await crypto.subtle.importKey('raw', secret, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const message = new Uint8Array(4 + 'share write v1'.length);
  new DataView(message.buffer).setUint32(0, n);
  message.set(encoder.encode('share write v1'), 4);
  return new Uint8Array(await crypto.subtle.sign('HMAC', hmac, message));
}

export const anchorOf = async (key: Uint8Array<ArrayBuffer>): Promise<Uint8Array<ArrayBuffer>> =>
  new Uint8Array(await crypto.subtle.digest('SHA-256', key));

/** An anchor nobody holds the key for, which closes a share for good. */
export const lockedAnchor = (): Promise<Uint8Array<ArrayBuffer>> => anchorOf(crypto.getRandomValues(new Uint8Array(32)));

export const toBase64 = (bytes: Uint8Array): string => btoa(String.fromCharCode(...bytes));
export const fromBase64 = (text: string): Uint8Array<ArrayBuffer> => Uint8Array.from(atob(text), (c) => c.charCodeAt(0));
