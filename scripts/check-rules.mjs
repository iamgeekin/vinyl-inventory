// Tests firestore.rules against the real Firestore emulator, as the app uses them: no sign-in,
// vaults made with an invite phrase, and shared wishlists changed with one-time keys.
//
// This needs Java and the Firebase emulator, so it is not part of `npm test`. To run it:
//   npm install --no-save --legacy-peer-deps firebase-tools @firebase/rules-unit-testing
//   npx firebase emulators:exec --only firestore --project demo-vinyl "node scripts/check-rules.mjs"
// Run it again whenever firestore.rules changes.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createHash, randomBytes } from 'node:crypto';
import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { Bytes, collection, doc, getDoc, getDocs, setDoc, deleteDoc, writeBatch, serverTimestamp } from 'firebase/firestore';

const env = await initializeTestEnvironment({
  projectId: 'demo-vinyl',
  firestore: {
    rules: readFileSync(fileURLToPath(new URL('../firestore.rules', import.meta.url)), 'utf8'),
    host: (process.env.FIRESTORE_EMULATOR_HOST ?? '127.0.0.1:8080').split(':')[0],
    port: Number((process.env.FIRESTORE_EMULATOR_HOST ?? '127.0.0.1:8080').split(':')[1]),
  },
});
await env.clearFirestore();
await env.withSecurityRulesDisabled(async (ctx) => setDoc(doc(ctx.firestore(), 'config', 'access'), { invite: 'a long secret invite phrase' }));

const hex = () => randomBytes(32).toString('hex');
const sha = (b) => createHash('sha256').update(b).digest();
const bytes = (n) => Bytes.fromUint8Array(new Uint8Array(randomBytes(n)));
const raw = (b) => b.toUint8Array();
let pass = 0, fail = 0;
const t = async (name, run) => { try { await run(); pass++; console.log('PASS ', name); } catch (e) { fail++; console.log('FAIL ', name, '\n      ', String(e.message).split('\n')[0]); } };

const db = env.unauthenticatedContext().firestore(); // anyone: no accounts
const vault = hex();

/* ---------- Vaults, as before ---------- */
await t('a vault is made with the invite phrase', () => assertSucceeds(setDoc(doc(db, 'vaults', vault), { invite: 'a long secret invite phrase', createdAt: serverTimestamp() })));
await t('a vault is refused with the wrong phrase', () => assertFails(setDoc(doc(db, 'vaults', hex()), { invite: 'not the right phrase at all', createdAt: serverTimestamp() })));
for (const kind of ['records', 'covers', 'friends', 'share']) {
  await t(`items of kind “${kind}” can be written and read in a vault`, async () => {
    await assertSucceeds(setDoc(doc(db, 'vaults', vault, kind, 'x'), { v: 1, iv: bytes(12), data: bytes(40) }));
    await assertSucceeds(getDoc(doc(db, 'vaults', vault, kind, 'x')));
    await assertSucceeds(deleteDoc(doc(db, 'vaults', vault, kind, 'x')));
  });
}
await t('an unknown kind is refused', () => assertFails(setDoc(doc(db, 'vaults', vault, 'secrets', 'x'), { v: 1, iv: bytes(12), data: bytes(40) })));
await t('extra fields in a vault item are refused', () => assertFails(setDoc(doc(db, 'vaults', vault, 'friends', 'x'), { v: 1, iv: bytes(12), data: bytes(40), extra: 1 })));
await t('nothing can be written to a vault that does not exist', () => assertFails(setDoc(doc(db, 'vaults', hex(), 'friends', 'x'), { v: 1, iv: bytes(12), data: bytes(40) })));

/* ---------- A shared wishlist ---------- */
// What the owner's device holds: a write key per change, derived from a secret only it has.
const keys = Array.from({ length: 6 }, () => new Uint8Array(randomBytes(32)));
const share = hex();
const parent = () => doc(db, 'shares', share);
const content = () => doc(db, 'shares', share, 'list', 'current');
const first = { v: 1, n: 0, anchor: Bytes.fromUint8Array(new Uint8Array(sha(keys[0]))), iv: bytes(12), data: bytes(200) };

await t('sharing needs a vault that exists', async () => {
  const b = writeBatch(db);
  b.set(doc(db, 'shares', hex()), { vault: hex(), createdAt: serverTimestamp() });
  await assertFails(b.commit());
});
await t('a share and its first copy are made together, by someone holding a vault', async () => {
  const b = writeBatch(db);
  b.set(parent(), { vault, createdAt: serverTimestamp() });
  b.set(content(), first);
  await assertSucceeds(b.commit());
});
await t('a share cannot be made twice, or over', () => assertFails(setDoc(parent(), { vault, createdAt: serverTimestamp() })));
await t('the first copy cannot be made without its share', async () => {
  const b = writeBatch(db);
  b.set(doc(db, 'shares', hex(), 'list', 'current'), first);
  await assertFails(b.commit());
});

await t('anyone with the code can read the copy', () => assertSucceeds(getDoc(content())));
await t('the share itself cannot be read', () => assertFails(getDoc(parent())));
await t('shares cannot be listed', async () => {
  await assertFails(getDocs(collection(db, 'shares')));
  await assertFails(getDocs(collection(db, 'shares', share, 'list')));
});
await t('a document other than “current” cannot be read or made', async () => {
  await assertFails(getDoc(doc(db, 'shares', share, 'list', 'other')));
  await assertFails(setDoc(doc(db, 'shares', share, 'list', 'other'), first));
});

const next = (n, key, nextKey, extra = {}) => ({ v: 1, n, key: Bytes.fromUint8Array(key), anchor: Bytes.fromUint8Array(new Uint8Array(sha(nextKey))), iv: bytes(12), data: bytes(300), ...extra });

await t('a friend cannot change the copy: no key', () => assertFails(setDoc(content(), { v: 1, n: 1, anchor: first.anchor, iv: bytes(12), data: bytes(10) })));
await t('a friend cannot change it with a guessed key', () => assertFails(setDoc(content(), next(1, new Uint8Array(randomBytes(32)), keys[1]))));
await t('a friend cannot use the anchor itself as the key', () => assertFails(setDoc(content(), next(1, new Uint8Array(sha(keys[0])), keys[1]))));
await t('a friend cannot delete it', () => assertFails(deleteDoc(content())));
await t('a friend cannot delete the share', () => assertFails(deleteDoc(parent())));
await t('the owner’s key changes the copy once…', () => assertSucceeds(setDoc(content(), next(1, keys[0], keys[1]))));
await t('…and then that key, which is now in the stored copy, opens nothing', async () => {
  const stored = (await getDoc(content())).data();
  await assertFails(setDoc(content(), next(2, raw(stored.key), keys[2])));
});
await t('the counter must go up by one', () => assertFails(setDoc(content(), next(5, keys[1], keys[2]))));
await t('the anchor must change: the key just used cannot be left in charge', () => assertFails(setDoc(content(), next(2, keys[1], keys[1]))));
await t('the anchor must be 32 bytes', () => assertFails(setDoc(content(), { ...next(2, keys[1], keys[2]), anchor: bytes(31) })));
await t('extra fields are refused', () => assertFails(setDoc(content(), next(2, keys[1], keys[2], { extra: true }))));
await t('a copy that is too big is refused', () => assertFails(setDoc(content(), { ...next(2, keys[1], keys[2]), data: bytes(900001) })));
await t('the owner changes it again with the next key', () => assertSucceeds(setDoc(content(), next(2, keys[1], keys[2]))));
await t('a new copy without data is refused unless sharing has stopped', () => assertFails(setDoc(content(), { v: 1, n: 3, key: Bytes.fromUint8Array(keys[2]), anchor: Bytes.fromUint8Array(new Uint8Array(sha(keys[3]))) })));
await t('stopping replaces the copy with a note, using the key', () => assertSucceeds(setDoc(content(), { v: 1, n: 3, key: Bytes.fromUint8Array(keys[2]), anchor: Bytes.fromUint8Array(new Uint8Array(sha(randomBytes(32)))), stopped: true })));
await t('a stopped share can be read, and holds nothing of the list', async () => {
  const d = (await getDoc(content())).data();
  if (d.stopped !== true || d.data !== undefined || d.iv !== undefined) throw new Error('still holds the copy');
});
await t('a stopped share is frozen: not even the next key changes it', () => assertFails(setDoc(content(), next(4, keys[3], keys[4]))));

console.log(`\n${pass} passed, ${fail} failed`);
await env.cleanup();
process.exit(fail ? 1 : 0);
