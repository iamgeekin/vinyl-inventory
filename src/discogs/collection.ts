import { fetchJson, LookupError } from '../lookup/http';
import type { DiscogsFormat, DiscogsRelease } from '../lookup/mapRelease';

// Reads and adds to the token owner's own Discogs collection.

const API = 'https://api.discogs.com';
/** Discogs allows about 60 requests a minute with a token. */
const SPACING = 1100;
const COOL_DOWN = 60_000;
const RETRIES = 2;
/** New releases go to "Uncategorized". Folder 0 lists everything and cannot be added to. */
const ADD_FOLDER = 1;

export type Wait = (ms: number, signal?: AbortSignal) => Promise<void>;

export const sleep: Wait = (ms, signal) =>
  new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(signal.reason);
    const stop = () => {
      clearTimeout(timer);
      reject(signal!.reason);
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', stop);
      resolve();
    }, ms);
    signal?.addEventListener('abort', stop, { once: true });
  });

// One request at a time across the app, so a new check never overtakes an add still on its way.
let queue: Promise<unknown> = Promise.resolve();
let lastRequest = 0;

interface Options {
  wait?: Wait;
  /** Called when Discogs asks the app to slow down and it is about to pause. */
  onPause?: () => void;
}

/** One copy of a release in the collection, as Discogs lists it. */
export interface CollectionItem {
  /** The release's ID. */
  id?: number;
  instance_id?: number;
  folder_id?: number;
  date_added?: string;
  rating?: number;
  /** The values of the collection's custom fields, such as the condition. */
  notes?: { field_id?: number; value?: string }[];
  basic_information?: {
    id?: number;
    title?: string;
    year?: number;
    artists?: DiscogsRelease['artists'];
    labels?: DiscogsRelease['labels'];
    formats?: DiscogsFormat[];
    genres?: string[];
    styles?: string[];
    thumb?: string;
    cover_image?: string;
  };
}

/** The IDs of the custom fields that hold what the app also keeps. They differ between accounts. */
export interface CollectionFields {
  media?: number;
  sleeve?: number;
  notes?: number;
}

interface CollectionPage {
  pagination?: { pages?: number };
  releases?: CollectionItem[];
}

export function discogsCollection(token: string, { wait = sleep, onPause }: Options = {}) {
  const headers = { Authorization: `Discogs token=${token}` };

  /** `signal` ends any waiting. It only cuts off a request already sent if `init` carries it too. */
  function request<T>(url: string, init: RequestInit, signal?: AbortSignal): Promise<T> {
    const run = async () => {
      for (let attempt = 0; ; attempt++) {
        const gap = lastRequest + SPACING - Date.now();
        if (gap > 0) await wait(gap, signal);
        signal?.throwIfAborted();
        lastRequest = Date.now();
        try {
          return await fetchJson<T>('Discogs', url, { ...init, headers });
        } catch (e) {
          // Only a refusal for being too fast is certain to have changed nothing.
          if (!(e instanceof LookupError) || e.status !== 429 || attempt >= RETRIES) throw e;
          onPause?.();
          await wait(COOL_DOWN, signal);
        }
      }
    };
    const result = queue.then(run);
    queue = result.catch(() => {});
    return result;
  }

  // The browser must not answer from its cache, or a release just added would look missing.
  const read = <T>(url: string, signal?: AbortSignal) => request<T>(url, { signal, cache: 'no-store' }, signal);

  const user = (username: string) => `${API}/users/${encodeURIComponent(username)}/collection`;

  /** Every copy in the collection, across all folders. */
  async function items(
    username: string,
    signal?: AbortSignal,
    onPage?: (page: number, pages: number) => void,
  ): Promise<CollectionItem[]> {
    const all: CollectionItem[] = [];
    const base = `${user(username)}/folders/0/releases?per_page=100`;
    for (let page = 1, pages = 1; page <= pages; page++) {
      const data = await read<CollectionPage>(`${base}&page=${page}`, signal);
      // A reply of the wrong shape must not pass for an empty collection.
      if (!Array.isArray(data.releases)) throw new LookupError('Discogs sent an unexpected reply. Try again.');
      pages = data.pagination?.pages ?? 1;
      all.push(...data.releases);
      onPage?.(page, pages);
    }
    return all;
  }

  return {
    async username(signal?: AbortSignal): Promise<string> {
      const me = await read<{ username?: string }>(`${API}/oauth/identity`, signal);
      if (!me.username) throw new LookupError('Discogs did not say whose token this is.');
      return me.username;
    },

    items,

    /** How many copies of each release the collection holds, across all folders. */
    async ownedCopies(
      username: string,
      signal?: AbortSignal,
      onPage?: (page: number, pages: number) => void,
    ): Promise<Map<number, number>> {
      const owned = new Map<number, number>();
      for (const item of await items(username, signal, onPage)) {
        const id = item.basic_information?.id ?? item.id;
        if (id) owned.set(id, (owned.get(id) ?? 0) + 1);
      }
      return owned;
    },

    /** The names of the collection's folders, by ID. */
    async folders(username: string, signal?: AbortSignal): Promise<Map<number, string>> {
      const data = await read<{ folders?: { id?: number; name?: string }[] }>(`${user(username)}/folders`, signal);
      const names = new Map<number, string>();
      for (const folder of data.folders ?? []) {
        if (typeof folder.id === 'number' && folder.name) names.set(folder.id, folder.name);
      }
      return names;
    },

    /** Which custom fields hold the condition of the record and its sleeve, and the notes. */
    async fields(username: string, signal?: AbortSignal): Promise<CollectionFields> {
      const data = await read<{ fields?: { id?: number; name?: string }[] }>(`${user(username)}/fields`, signal);
      const found: CollectionFields = {};
      for (const { id, name } of data.fields ?? []) {
        if (typeof id !== 'number' || !name) continue;
        if (/^media\b/i.test(name)) found.media ??= id;
        else if (/^sleeve\b/i.test(name)) found.sleeve ??= id;
        else if (/^notes?$/i.test(name)) found.notes ??= id;
      }
      return found;
    },

    /** A whole release, with the tracklist, country and barcode that a collection listing leaves out. */
    async release(id: number, signal?: AbortSignal): Promise<DiscogsRelease> {
      const data = await read<DiscogsRelease>(`${API}/releases/${id}`, signal);
      // A reply of the wrong shape must not pass for a release with nothing to add.
      if (typeof data?.id !== 'number') throw new LookupError('Discogs sent an unexpected reply. Try again.');
      return data;
    },

    /** Adds one copy. Once sent, the request is left to finish even if `signal` is aborted. */
    async add(username: string, releaseId: number, signal?: AbortSignal): Promise<void> {
      const url = `${API}/users/${encodeURIComponent(username)}/collection/folders/${ADD_FOLDER}/releases/${releaseId}`;
      await request(url, { method: 'POST' }, signal);
    },
  };
}
