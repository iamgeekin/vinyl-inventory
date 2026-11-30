import { describe, expect, it } from 'vitest';
import type { SharedCopy, ShareBackend } from '../src/friends/backend';
import { checkShareCode, formatShareCode, generateShareCode, normalizeShareCode, shareLink } from '../src/friends/code';
import { anchorOf, deriveShare, fromBase64, newWriteSecret, sealShared, toBase64, unsealShared, writeKey } from '../src/friends/crypto';
import { copyFriends, listFriends } from '../src/friends/move';
import { buildSharedList, parseSharedList, releaseOfShared, sameList, sharedRecord, wishFromShared, type SharedList } from '../src/friends/payload';
import { lookUp, publish, startShare, stopShare } from '../src/friends/service';
import { createSyncedFriends, createSyncedShareConfig, newWishes, normalizeFriend, normalizeShareConfig, type Friend, type FriendsStore } from '../src/friends/store';
import { explain, isRefused } from '../src/friends/problems';
import { ago } from '../src/friends/text';
import { emptyRecord, type VinylRecord } from '../src/data/types';
import { matchWish, newWish, type WishedRecord } from '../src/data/wishlist';
import { generateCode } from '../src/sync/code';
import { deriveVault, type Sealed } from '../src/sync/crypto';
import { SyncError, type Kind, type StoredItem, type SyncBackend } from '../src/sync/backend';

const wished = (id: string, change: Partial<VinylRecord> = {}, wish = {}): WishedRecord => ({
  ...emptyRecord('USD'), id, artist: 'North Pier', title: id, ...change, wish: { ...newWish('', 1000), ...wish },
});
const options = { name: 'Alex', limits: true, notes: true };

describe('wishlist codes', () => {
  it('start with WISH, which a sync code never can', () => {
    const codes = Array.from({ length: 50 }, generateShareCode);
    expect(new Set(codes).size).toBe(50);
    for (const code of codes) expect(code).toMatch(/^WISH[0-9A-HJKMNP-TV-Z]{20}$/);
    // A sync code has no I, so it can never begin with WISH.
    for (let i = 0; i < 200; i += 1) expect(generateCode().startsWith('WISH')).toBe(false);
  });

  it('are shown in groups and come back from the text, a link, or loose typing', () => {
    const code = generateShareCode();
    const shown = formatShareCode(code);
    expect(shown).toMatch(/^WISH-\w{5}-\w{5}-\w{5}-\w{5}$/);
    expect(normalizeShareCode(shown)).toBe(code);
    expect(normalizeShareCode(` ${shown.toLowerCase()} `)).toBe(code);
    expect(normalizeShareCode(`Here is my list! ${shareLink(code, 'https://example.com/app/')} Enjoy`)).toBe(code);
    // A message with the code in it, spread over lines, after the word "wishlist".
    expect(normalizeShareCode(`My wishlist code:\n${shown.replaceAll('-', '\n')}\nthanks!`)).toBe(code);
    expect(normalizeShareCode(`wish you were here. ${shown}.`)).toBe(code);
    expect(shareLink(code, 'https://example.com/app/')).toBe(`https://example.com/app/#/follow/${shown}`);
  });

  it('forgive look-alike letters in the random part, but not in the prefix', () => {
    expect(normalizeShareCode('WISH-OOOOO-IIIII-LLLLL-00000')).toBe('WISH00000111111111100000');
    // The I in WISH is not turned into a 1, or the prefix would stop matching.
    expect(checkShareCode('W1SH00000000000000000000').kind).not.toBe('wishlist');
  });

  it('tell a sync code, partial typing and rubbish apart', () => {
    expect(checkShareCode('').kind).toBe('empty');
    expect(checkShareCode('WISH-7K2QM').kind).toBe('typing');
    expect(checkShareCode(generateCode()).kind).toBe('sync-code');
    expect(checkShareCode(`${generateCode().slice(0, 10)}`).kind).toBe('typing');
    expect(checkShareCode('WISH-UUUUU-UUUUU-UUUUU-UUUUU').kind).toBe('bad');
    expect(checkShareCode('WISH' + '0'.repeat(25)).kind).toBe('bad');
    expect(checkShareCode('x'.repeat(40)).kind).toBe('bad');
    // Characters stuck on the end of a code mean it was not copied whole.
    expect(checkShareCode(`${formatShareCode(generateShareCode())}EXTRA`).kind).toBe('bad');
  });
});

describe('the shared copy and its keys', () => {
  it('is sealed with a key made from the code, and cannot be moved to another share', async () => {
    const a = await deriveShare(generateShareCode());
    const b = await deriveShare(generateShareCode());
    expect(a.id).toMatch(/^[0-9a-f]{64}$/);
    expect((await deriveShare('WISH' + '0'.repeat(20))).id).toBe((await deriveShare('WISH' + '0'.repeat(20))).id);
    const sealed = await sealShared(a, { hello: 'world' });
    expect(await unsealShared(a, sealed)).toEqual({ hello: 'world' });
    await expect(unsealShared(b, sealed)).rejects.toThrow();
    // The same key under another share's name does not open it either.
    await expect(unsealShared({ id: b.id, key: a.key }, sealed)).rejects.toThrow();
  });

  it('is not the vault a sync code would open', async () => {
    const text = generateCode();
    expect((await deriveShare(text)).id).not.toBe((await deriveVault(text)).id);
  });

  it('has one write key per change, that only the secret makes, and an anchor that does not give it away', async () => {
    const secret = newWriteSecret();
    const keys = await Promise.all([0, 1, 2].map((n) => writeKey(secret, n)));
    expect(new Set(keys.map(toBase64)).size).toBe(3);
    expect(toBase64(await writeKey(secret, 1))).toBe(toBase64(keys[1]));
    expect(toBase64(await writeKey(newWriteSecret(), 1))).not.toBe(toBase64(keys[1]));
    const anchor = await anchorOf(keys[1]);
    expect(anchor).toHaveLength(32);
    expect(toBase64(anchor)).not.toBe(toBase64(keys[1]));
    expect(fromBase64(toBase64(secret))).toEqual(secret);
  });
});

describe('what a friend is sent', () => {
  const full = wished('a', {
    purchase: { price: 55, currency: 'GBP', date: '2026-01-01', store: 'Secret Shop' },
    condition: { media: 'NM', sleeve: 'VG' },
    notes: 'private notes about the record',
    rating: 5,
    tags: ['mine'],
    tracklist: [{ position: 'A1', title: 'One', duration: '3:00', artist: 'Someone' }],
    links: { discogsId: 12, mbid: '', coverUrl: 'https://i.discogs.com/x.jpg' },
  }, { maxPrice: 40, note: 'hold out for the blue one', priority: 'grail', anyPressing: false });

  it('is the release and what is wanted of it, and nothing about what was paid or owned', () => {
    const list = buildSharedList([full], options);
    const text = JSON.stringify(list);
    for (const secret of ['Secret Shop', 'private notes', '"price"', 'condition', '2026-01-01', 'rating', 'tags']) expect(text).not.toContain(secret);
    expect(list.wishes[0]).toMatchObject({ id: 'a', artist: 'North Pier', priority: 'grail', maxPrice: 40, currency: 'GBP', note: 'hold out for the blue one', anyPressing: false });
    expect(list.wishes[0].tracklist).toEqual([{ position: 'A1', title: 'One', duration: '3:00' }]);
  });

  it('leaves out price limits and notes when the owner keeps them private', () => {
    const list = buildSharedList([full], { name: 'Alex', limits: false, notes: false });
    expect(list.wishes[0].maxPrice).toBeNull();
    expect(list.wishes[0].note).toBe('');
    expect(JSON.stringify(list)).not.toContain('blue one');
    expect(list.limits).toBe(false);
  });

  it('is the same copy for the same wishlist, whatever the order, so nothing is sent for the time alone', () => {
    const b = wished('b', {}, { addedAt: 2000 });
    const a = wished('a', {}, { addedAt: 1000 });
    const one = buildSharedList([a, b], options, new Map(), 1);
    const two = buildSharedList([b, a], options, new Map(), 99999);
    expect(sameList(one, two)).toBe(true);
    expect(sameList(one, buildSharedList([a], options))).toBe(false);
    expect(sameList(one, buildSharedList([a, b], { ...options, name: 'Alexandra' }))).toBe(false);
  });

  it('names the owner, with a fallback, and keeps the name short', () => {
    expect(buildSharedList([], { ...options, name: '   ' }).name).toBe('A friend');
    expect(buildSharedList([], { ...options, name: ' Al   ex ' }).name).toBe('Al ex');
    expect(buildSharedList([], { ...options, name: 'x'.repeat(100) }).name).toHaveLength(40);
  });

  it('can carry a small picture for a cover that is only on the owner’s device', () => {
    const list = buildSharedList([full], options, new Map([['a', 'data:image/jpeg;base64,AAAA']]));
    expect(parseSharedList(list)!.wishes[0].thumb).toBe('data:image/jpeg;base64,AAAA');
  });
});

describe('what arrives from a friend is not trusted', () => {
  const good = (): SharedList => buildSharedList([wished('a', { links: { discogsId: 1, mbid: '', coverUrl: 'https://i.discogs.com/a.jpg' } }, { maxPrice: 10, note: 'n' })], options, new Map(), 5);

  it('round-trips a real copy untouched', () => {
    const list = good();
    expect(parseSharedList(JSON.parse(JSON.stringify(list)))).toEqual(list);
  });

  it('refuses what is not a copy', () => {
    for (const bad of [null, 'text', 3, {}, { v: 2, wishes: [] }, { v: 1 }, { v: 1, wishes: 'no' }]) expect(parseSharedList(bad)).toBeNull();
  });

  it('keeps only pictures from places the app already loads them from', () => {
    const copy = JSON.parse(JSON.stringify(good()));
    for (const [url, kept] of [
      ['https://i.discogs.com/a.jpg', true],
      ['https://is1-ssl.mzstatic.com/a.jpg', true],
      ['https://coverartarchive.org/release/1/front', true],
      ['https://tracker.example.com/pixel.gif', false],
      ['http://i.discogs.com/a.jpg', false],
      ['javascript:alert(1)', false],
      ['data:text/html,<script>alert(1)</script>', false],
    ] as const) {
      copy.wishes[0].links.coverUrl = url;
      expect(parseSharedList(copy)!.wishes[0].links.coverUrl).toBe(kept ? url : '');
    }
  });

  it('keeps only small JPEG pictures sent along', () => {
    const copy = JSON.parse(JSON.stringify(good()));
    for (const [thumb, kept] of [
      ['data:image/jpeg;base64,/9j/4AAQ', true],
      ['data:image/svg+xml;base64,PHN2Zz4=', false],
      ['data:image/jpeg;base64,' + 'A'.repeat(20000), false],
      ['https://example.com/a.jpg', false],
    ] as const) {
      copy.wishes[0].thumb = thumb;
      expect(parseSharedList(copy)!.wishes[0].thumb).toBe(kept ? thumb : '');
    }
  });

  it('shortens long text, drops colours that are not colours, and repeats', () => {
    const copy = JSON.parse(JSON.stringify(good()));
    copy.name = 'n'.repeat(500);
    copy.wishes[0].title = 't'.repeat(5000);
    copy.wishes[0].spineColor = 'url(javascript:1)';
    copy.wishes[0].tracklist = Array.from({ length: 500 }, () => ({ position: 'A', title: 'x', duration: '1' }));
    copy.wishes.push({ ...copy.wishes[0] });
    const parsed = parseSharedList(copy)!;
    expect(parsed.name).toHaveLength(40);
    expect(parsed.wishes).toHaveLength(1);
    expect(parsed.wishes[0].title).toHaveLength(300);
    expect(parsed.wishes[0].spineColor).toBe('');
    expect(parsed.wishes[0].tracklist).toHaveLength(60);
  });

  it('shows no limit or note that the owner said was private, even if one was sent', () => {
    const copy = JSON.parse(JSON.stringify(good()));
    copy.limits = false;
    copy.notes = false;
    const parsed = parseSharedList(copy)!;
    expect(parsed.wishes[0].maxPrice).toBeNull();
    expect(parsed.wishes[0].note).toBe('');
  });

  it('becomes a record that the wish screens can show, with nothing they should not', () => {
    const record = sharedRecord(good().wishes[0]);
    expect(record).toMatchObject({ id: 'a', artist: 'North Pier', coverVersion: 0, purchase: { price: null, currency: 'USD', store: '' } });
    expect(record.wish).toMatchObject({ priority: 'want', maxPrice: 10, note: 'n' });
    expect(record.links.coverUrl).toBe('https://i.discogs.com/a.jpg');
  });
});

/**
 * An in-memory database that follows the rules in firestore.rules for shared copies: a change has to
 * follow the one before it and present the key that the copy's anchor names. (The rules themselves
 * are tested against Firestore's own emulator; see scripts/check-rules.mjs.)
 */
function fakeShares() {
  const copies = new Map<string, { n: number; anchor: string; sealed: Sealed | null; stopped: boolean }>();
  const makers = new Set<string>();
  const hash = async (bytes: Uint8Array<ArrayBuffer>) => toBase64(await anchorOf(bytes));
  const refuse = () => { throw new Error('permission-denied'); };
  const backend: ShareBackend = {
    async createShare(share, vault, anchor, sealed) {
      if (!vault || copies.has(share)) refuse();
      makers.add(share);
      copies.set(share, { n: 0, anchor: toBase64(anchor), sealed, stopped: false });
    },
    async readShare(share): Promise<SharedCopy | null> {
      const c = copies.get(share);
      return c ? { n: c.n, sealed: c.sealed, stopped: c.stopped } : null;
    },
    async updateShare(share, n, key, anchor, sealed) {
      const c = copies.get(share);
      if (!c || n !== c.n + 1 || key.length !== 32 || (await hash(new Uint8Array(key))) !== c.anchor || toBase64(anchor) === c.anchor) refuse();
      copies.set(share, { n, anchor: toBase64(anchor), sealed, stopped: sealed === null });
    },
  };
  return { backend, copies };
}

describe('keeping a friend’s wish', () => {
  const theirs = buildSharedList([
    wished('a', { year: 2016, barcode: '5012345678900', links: { discogsId: 7, mbid: '', coverUrl: 'https://i.discogs.com/a.jpg' }, tracklist: [{ position: 'A1', title: 'One', duration: '3:00', artist: '' }] }, { priority: 'grail', maxPrice: 80, note: 'theirs', anyPressing: false }),
  ], options).wishes[0];

  it('makes a wish of your own that says what you want afresh, not what they did', () => {
    const { record, cover } = wishFromShared(theirs, 'GBP', 123);
    expect(record).toMatchObject({ artist: 'North Pier', title: 'a', year: 2016, barcode: '5012345678900', purchase: { currency: 'GBP', price: null } });
    expect(record.wish).toMatchObject({ priority: 'want', maxPrice: null, note: '', anyPressing: true, addedAt: 123 });
    expect(record.tracklist).toEqual([{ position: 'A1', title: 'One', duration: '3:00', artist: '' }]);
    expect(record.links.discogsId).toBe(7);
    expect(cover).toBeNull();
    expect(record.id).not.toBe('a');
  });

  it('saves a picture sent along as the cover, and keeps a linked one as a link', () => {
    expect(wishFromShared({ ...theirs, thumb: 'data:image/jpeg;base64,AAAA' }, 'USD').cover).toBe('data:image/jpeg;base64,AAAA');
    expect(wishFromShared(theirs, 'USD').record.links.coverUrl).toBe('https://i.discogs.com/a.jpg');
  });

  it('is found again even with no Discogs id or barcode, and on any friend’s list', () => {
    const plain = buildSharedList([wished('p', { year: 1999 })], options).wishes[0];
    const { record } = wishFromShared(plain, 'USD');
    const mine = { ...record, wish: record.wish! } as WishedRecord;
    expect(matchWish([mine], releaseOfShared(plain))?.fit).toBe('exact');
    // The same release on another friend's list, under that friend's own id for it.
    expect(matchWish([mine], releaseOfShared({ ...plain, id: 'someone-elses-id' }))?.fit).toBe('exact');
    // A different year is a different pressing.
    expect(matchWish([mine], releaseOfShared({ ...plain, year: 2005 }))?.fit).not.toBe('exact');
  });

  it('is found again on your wishlist, so that its heart is filled', () => {
    const { record } = wishFromShared(theirs, 'USD');
    const mine = { ...record, wish: record.wish! } as WishedRecord;
    expect(matchWish([mine], releaseOfShared(theirs))?.fit).toBe('exact');
    // Another pressing of the album is not the one saved.
    expect(matchWish([mine], releaseOfShared({ ...theirs, links: { ...theirs.links, discogsId: 99 } }))?.fit).not.toBe('exact');
    expect(matchWish([], releaseOfShared(theirs))).toBeUndefined();
  });
});

describe('sharing and following', () => {
  const list = (names: string[], now = 1) => buildSharedList(names.map((n) => wished(n)), options, new Map(), now);

  it('lets a friend with the code read what the owner shared', async () => {
    const { backend } = fakeShares();
    const config = await startShare(backend, 'vault', options, list(['a', 'b']));
    const looked = await lookUp(backend, config.code);
    expect(looked.state === 'ok' && looked.list.wishes.map((w) => w.id)).toEqual(['a', 'b']);
    expect(looked.state === 'ok' && looked.list.name).toBe('Alex');
  });

  it('finds nothing for a code nobody shared', async () => {
    const { backend } = fakeShares();
    expect((await lookUp(backend, generateShareCode())).state).toBe('missing');
  });

  it('sends changes, and nothing at all when there is nothing new to say', async () => {
    const { backend, copies } = fakeShares();
    const config = await startShare(backend, 'vault', options, list(['a']));
    expect(await publish(backend, config, list(['a'], 999))).toBe('same');
    expect(await publish(backend, config, list(['a', 'b']))).toBe('sent');
    expect([...copies.values()][0].n).toBe(1);
    const looked = await lookUp(backend, config.code);
    expect(looked.state === 'ok' && looked.list.wishes).toHaveLength(2);
    expect(await publish(backend, config, list(['a', 'b'], 5))).toBe('same');
    expect(await publish(backend, config, list(['b']))).toBe('sent');
    expect([...copies.values()][0].n).toBe(2);
  });

  it('keeps a friend from changing it, with the code and everything the copy itself shows', async () => {
    const { backend } = fakeShares();
    const config = await startShare(backend, 'vault', options, list(['a']));
    const share = await deriveShare(config.code);
    const key = await writeKey(newWriteSecret(), 0);
    const anchor = await anchorOf(await writeKey(newWriteSecret(), 1));
    // A guessed key, the wrong change number, and no key at all.
    await expect(backend.updateShare(share.id, 1, key, anchor, await sealShared(share, list(['x'])))).rejects.toThrow();
    await expect(backend.updateShare(share.id, 5, key, anchor, null)).rejects.toThrow();
    // Even a friend who made their own copy of the owner's settings but not the secret cannot publish.
    const stranger = { ...config, secret: toBase64(newWriteSecret()) };
    await expect(publish(backend, stranger, list(['x']))).rejects.toThrow();
    const looked = await lookUp(backend, config.code);
    expect(looked.state === 'ok' && looked.list.wishes.map((w) => w.id)).toEqual(['a']);
  });

  it('copes with another device getting in first', async () => {
    const { backend } = fakeShares();
    const config = await startShare(backend, 'vault', options, list(['a']));
    // This device reads, then the other device changes the copy before this one writes.
    let raced = false;
    const racing: ShareBackend = {
      ...backend,
      async readShare(share, from) {
        const copy = await backend.readShare(share, from);
        if (!raced) {
          raced = true;
          await publish(backend, config, list(['a', 'phone']));
        }
        return copy;
      },
    };
    expect(await publish(racing, config, list(['a', 'laptop']))).toBe('sent');
    const looked = await lookUp(backend, config.code);
    expect(looked.state === 'ok' && looked.list.wishes.map((w) => w.id)).toEqual(['a', 'laptop']);
  });

  it('tells friends when sharing stops, keeps nothing, and cannot be restarted by anyone', async () => {
    const { backend, copies } = fakeShares();
    const config = await startShare(backend, 'vault', options, list(['a']));
    await stopShare(backend, config);
    expect((await lookUp(backend, config.code)).state).toBe('stopped');
    expect([...copies.values()][0].sealed).toBeNull();
    expect(await publish(backend, config, list(['a', 'b']))).toBe('missing');
    // The owner's own key no longer opens it, since the anchor was locked.
    const share = await deriveShare(config.code);
    await expect(backend.updateShare(share.id, 2, await writeKey(fromBase64(config.secret), 1), await anchorOf(await writeKey(newWriteSecret(), 2)), await sealShared(share, list(['z'])))).rejects.toThrow();
    // Stopping twice is harmless.
    await stopShare(backend, config);
  });

  it('makes a new code from an old share’s settings, without carrying its code or secret over', async () => {
    const { backend } = fakeShares();
    const old = await startShare(backend, 'vault', options, list(['a']));
    // The settings of the old share are passed whole, as when someone makes a new code.
    const fresh = await startShare(backend, 'vault', old, list(['a']));
    expect(fresh.code).not.toBe(old.code);
    expect(fresh.secret).not.toBe(old.secret);
    expect(fresh).toMatchObject({ name: 'Alex', limits: true, notes: true });
    // Both shares exist; the old one can be closed on its own.
    await stopShare(backend, old);
    expect((await lookUp(backend, old.code)).state).toBe('stopped');
    expect((await lookUp(backend, fresh.code)).state).toBe('ok');
  });

  it('is a different share, with a different code, each time', async () => {
    const { backend } = fakeShares();
    const one = await startShare(backend, 'vault', options, list(['a']));
    const two = await startShare(backend, 'vault', options, list(['a']));
    expect(one.code).not.toBe(two.code);
    expect(one.secret).not.toBe(two.secret);
  });

  it('refuses a copy that will not open or is not a wishlist', async () => {
    const { backend, copies } = fakeShares();
    const config = await startShare(backend, 'vault', options, list(['a']));
    const key = [...copies.keys()][0];
    const share = await deriveShare(config.code);
    copies.get(key)!.sealed = await sealShared(share, { v: 1, nothing: true });
    await expect(lookUp(backend, config.code)).rejects.toThrow('could not be read');
    copies.get(key)!.sealed = await sealShared(await deriveShare(generateShareCode()), list(['a']));
    await expect(lookUp(backend, config.code)).rejects.toThrow('could not be read');
  });
});

/** The parts of an in-memory database that the synced stores use. */
function fakeVaultItems(): SyncBackend {
  const items = new Map<string, Sealed>();
  const watchers = new Set<() => void>();
  const now = (vault: string, kind: Kind): StoredItem[] =>
    [...items].filter(([p]) => p.startsWith(`${vault}/${kind}/`)).map(([p, sealed]) => ({ id: p.split('/')[2], sealed }));
  return {
    createVault: async () => {},
    vaultExists: async () => true,
    watch(vault, kind, onItems) {
      const emit = () => onItems(now(vault, kind));
      watchers.add(emit);
      queueMicrotask(emit);
      return () => watchers.delete(emit);
    },
    list: async (vault, kind) => now(vault, kind),
    read: async (vault, kind, id) => items.get(`${vault}/${kind}/${id}`) ?? null,
    async write(vault, writes) {
      for (const w of writes) {
        if (w.sealed) items.set(`${vault}/${w.kind}/${w.id}`, w.sealed);
        else items.delete(`${vault}/${w.kind}/${w.id}`);
      }
      watchers.forEach((emit) => emit());
    },
  };
}

const next = <T>(source: { subscribe: (on: (v: T) => void, err: (e: Error) => void) => () => void }, ready: (v: T) => boolean) =>
  new Promise<T>((resolve, reject) => {
    const stop = source.subscribe((v) => ready(v) && (queueMicrotask(() => stop()), resolve(v)), reject);
  });

describe('friends kept with the synced collection', () => {
  const friend = (id: string, change: Partial<Friend> = {}): Friend => ({ id, name: id, code: generateShareCode(), addedAt: 1, lastSeen: null, seen: null, ...change });

  it('follow you to another device: the same collection holds them, encrypted', async () => {
    const backend = fakeVaultItems();
    const code = generateCode();
    const phone = createSyncedFriends(backend, await deriveVault(code));
    const sam = friend('sam');
    await phone.save(sam);
    await phone.save(friend('priya', { lastSeen: 5 }));
    // A second device links the same collection with the same sync code.
    const laptop = createSyncedFriends(backend, await deriveVault(code));
    const seen = await next(laptop, (list) => list.length === 2);
    expect(seen.find((f) => f.id === 'sam')).toEqual(sam);
    expect(seen.find((f) => f.id === 'priya')?.lastSeen).toBe(5);
    // Removing one on the laptop removes it on the phone.
    await laptop.remove('sam');
    expect((await next(phone, (list) => list.length === 1))[0].id).toBe('priya');
  });

  it('are unreadable to anyone without the sync code', async () => {
    const backend = fakeVaultItems();
    const vault = await deriveVault(generateCode());
    await createSyncedFriends(backend, vault).save(friend('sam'));
    const stranger = createSyncedFriends(backend, await deriveVault(generateCode()));
    expect(await new Promise<Friend[]>((resolve) => { const stop = stranger.subscribe(resolve, () => {}); setTimeout(stop, 0); })).toEqual([]);
    const [item] = await backend.list(vault.id, 'friends');
    expect(new TextDecoder().decode(item.sealed.data)).not.toContain('sam');
  });

  it('are not mistaken for records by an app that only knows records', async () => {
    const backend = fakeVaultItems();
    const vault = await deriveVault(generateCode());
    await createSyncedFriends(backend, vault).save(friend('sam'));
    expect(await backend.list(vault.id, 'records')).toEqual([]);
  });

  it('keep your sharing settings with the collection too, so that every device can publish', async () => {
    const backend = fakeVaultItems();
    const vault = await deriveVault(generateCode());
    const store = createSyncedShareConfig(backend, vault);
    expect(await next(store, () => true)).toBeNull();
    const config = await startShare(fakeShares().backend, 'vault', options, buildSharedList([], options));
    await store.save(config);
    expect(await next(store, (c) => c !== null)).toEqual(config);
    await store.clear();
    expect(await next(store, (c) => c === null)).toBeNull();
  });

  it('are checked on the way in', () => {
    expect(normalizeFriend({ id: 'x', name: ' Sam ', code: formatShareCode(generateShareCode()), addedAt: 3, lastSeen: 'no' })).toMatchObject({ id: 'x', name: 'Sam', lastSeen: null });
    expect(normalizeFriend({ id: 'x', name: 'Sam', code: generateCode() })).toBeNull();
    expect(normalizeFriend({ name: 'Sam', code: generateShareCode() })).toBeNull();
    expect(normalizeFriend({ code: generateShareCode() }, 'from-id')?.id).toBe('from-id');
    expect(normalizeFriend({ id: 'x', code: generateShareCode(), name: '' })?.name).toBe('A friend');
    expect(normalizeShareConfig({ code: generateShareCode(), secret: 'abc', name: 'Al' })).toMatchObject({ limits: true, notes: true });
    expect(normalizeShareConfig({ code: generateShareCode() })).toBeNull();
    expect(normalizeShareConfig({ code: generateShareCode(), secret: 'abc', limits: false })?.limits).toBe(false);
  });
});

describe('what is new on a friend’s list', () => {
  const friend = (seen: string[] | null): Friend => ({ id: 'f', name: 'Sam', code: generateShareCode(), addedAt: 1, lastSeen: 100, seen });
  const list = (ids: string[], addedAt = 1) => buildSharedList(ids.map((id) => wished(id, {}, { addedAt })), options);

  it('is nothing before the first look', () => {
    expect(newWishes(friend(null), list(['a', 'b']))).toEqual([]);
  });

  it('is whatever was not on the list at the last look, however old its date', () => {
    // Added by the owner at time 1, long before the last look at time 100, but published only afterwards.
    expect(newWishes(friend(['a', 'b']), list(['a', 'b', 'c'], 1)).map((w) => w.id)).toEqual(['c']);
    expect(newWishes(friend(['a', 'b']), list(['a', 'b'])).map((w) => w.id)).toEqual([]);
    expect(newWishes(friend([]), list(['a'])).map((w) => w.id)).toEqual(['a']);
  });

  it('does not count a wish that has gone', () => {
    expect(newWishes(friend(['a', 'gone']), list(['a'])).map((w) => w.id)).toEqual([]);
  });

  it('is kept with the friend, and checked on the way in', () => {
    expect(normalizeFriend({ id: 'x', code: generateShareCode(), seen: ['a', 3, 'b'] })?.seen).toEqual(['a', 'b']);
    expect(normalizeFriend({ id: 'x', code: generateShareCode(), seen: 'a' })?.seen).toBeNull();
    expect(normalizeFriend({ id: 'x', code: generateShareCode() })?.seen).toBeNull();
    expect(normalizeFriend({ id: 'x', code: generateShareCode(), seen: Array.from({ length: 900 }, (_, i) => `w${i}`) })?.seen).toHaveLength(400);
  });
});

describe('saying what went wrong', () => {
  it('tells someone whose database rules are old what to do, not a code', () => {
    for (const refused of [new SyncError('failed', 'permission-denied'), Object.assign(new Error('Missing or insufficient permissions.'), { code: 'permission-denied' })]) {
      expect(isRefused(refused)).toBe(true);
      expect(explain(refused)).toMatch(/Publish the newest firestore\.rules/);
      expect(explain(refused)).not.toMatch(/permission-denied/);
    }
  });

  it('leaves every other problem in its own words', () => {
    const offline = new SyncError('offline');
    expect(isRefused(offline)).toBe(false);
    expect(explain(offline)).toBe(offline.message);
    expect(isRefused(new SyncError('failed', 'unavailable'))).toBe(false);
    expect(explain(new Error('plain'))).toBe('plain');
    expect(explain('text')).toBe('text');
    expect(isRefused(null)).toBe(false);
    expect(isRefused(undefined)).toBe(false);
  });
});

describe('how long ago', () => {
  const now = new Date(2026, 10, 30, 15, 0).getTime();
  const at = (ms: number) => ago(now - ms, now);
  const MIN = 60_000, HOUR = 60 * MIN, DAY = 24 * HOUR;

  it('is said in the words of a list', () => {
    expect(at(0)).toBe('just now');
    expect(at(30_000)).toBe('just now');
    expect(at(MIN)).toBe('1 minute ago');
    expect(at(5 * MIN)).toBe('5 minutes ago');
    expect(at(2 * HOUR)).toBe('2 hours ago');
    expect(at(26 * HOUR)).toBe('yesterday');
    expect(at(3 * DAY)).toBe('3 days ago');
    expect(at(15 * DAY)).toBe('2 weeks ago');
    expect(at(21 * DAY)).toBe('3 weeks ago');
  });

  it('counts calendar days, so that last night is yesterday', () => {
    const lateLastNight = new Date(2026, 10, 29, 23, 30).getTime();
    expect(ago(lateLastNight, new Date(2026, 10, 30, 8, 0).getTime())).toBe('8 hours ago');
    expect(ago(lateLastNight, new Date(2026, 10, 30, 23, 0).getTime())).toBe('yesterday');
  });

  it('gives the date once it is old, with the year only when it is a long time ago', () => {
    expect(at(60 * DAY)).toMatch(/^on \w+ \d+$|^on \d+ \w+$/);
    expect(at(400 * DAY)).toMatch(/2025/);
  });

  it('does not say the future', () => {
    expect(ago(now + 5 * MIN, now)).toBe('just now');
  });
});

describe('moving friends between this device and the collection', () => {
  const memory = (initial: Friend[]): FriendsStore => {
    const all = new Map(initial.map((f) => [f.id, f]));
    return {
      subscribe(onChange) {
        queueMicrotask(() => onChange([...all.values()]));
        return () => {};
      },
      save: async (f) => void all.set(f.id, f),
      remove: async (id) => void all.delete(id),
    };
  };
  const friend = (id: string, code = generateShareCode()): Friend => ({ id, name: id, code, addedAt: 1, lastSeen: null, seen: null });
  const ids = async (store: FriendsStore) => (await listFriends(store)).map((f) => f.id).sort();

  it('moves them, taking them off the device, and does not add one twice', async () => {
    const shared = generateShareCode();
    const device = memory([friend('a'), friend('b', shared)]);
    const synced = memory([friend('already', shared)]);
    expect(await copyFriends(device, synced, false)).toBe(1);
    expect(await ids(synced)).toEqual(['a', 'already']);
    expect(await ids(device)).toEqual([]);
  });

  it('copies them back and keeps them where they were', async () => {
    const synced = memory([friend('a'), friend('b')]);
    const device = memory([]);
    expect(await copyFriends(synced, device, true)).toBe(2);
    expect(await ids(device)).toEqual(['a', 'b']);
    expect(await ids(synced)).toEqual(['a', 'b']);
  });

  it('has nothing to do for nobody', async () => {
    expect(await copyFriends(memory([]), memory([friend('x')]), false)).toBe(0);
  });
});
