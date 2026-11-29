import { useSyncExternalStore } from 'react';
import { quickRecord } from '../../data/quickRecord';
import { newWish, withNote, type WishedRecord } from '../../data/wishlist';
import { loadRelease } from '../../lookup/lookup';
import type { Candidate } from '../../lookup/types';
import { findArtwork } from '../../scan/artwork';
import { useApp } from '../../state/AppContext';
import { candidateKey } from '../add/Candidates';
import { useWishActions } from '../wishlist/WishActions';

interface Status {
  busy?: boolean;
  /** The new record's ID, once it is saved. */
  added?: string;
  error?: string;
}

// Held outside the screen, so an add carries on, and cannot be started twice, if you leave it.
let statuses: Record<string, Status> = {};
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
const update = (key: string, status: Status) => {
  statuses = { ...statuses, [key]: status };
  listeners.forEach((listener) => listener());
};

/** Saves a search result to the collection or the wishlist in one step, with its artwork. */
export function useQuickAdd() {
  const { records, repo, settings } = useApp();
  const { takeOff } = useWishActions();
  const all = useSyncExternalStore(subscribe, () => statuses);
  const wishKey = (candidate: Candidate) => `${repo.key}/wish/${candidateKey(candidate)}`;

  /** A record deleted since it was added can be added again. */
  const status = (key: string): Status => {
    const found = all[`${repo.key}/${key}`] ?? {};
    return found.added && !records.some((r) => r.id === found.added) ? {} : found;
  };

  /** The result's full release and artwork, as a record ready to save. */
  const load = async (candidate: Candidate) => {
    const draft = await loadRelease(candidate, settings.discogsToken);
    const record = quickRecord(draft, candidate, settings.currency);
    // Without artwork the record is still saved, and shows the linked picture.
    const art = await findArtwork({ artist: record.artist, title: record.title, coverUrl: record.links.coverUrl }).catch(() => null);
    return {
      record: art ? { ...record, spineColor: art.spineColor, popColor: art.popColor } : record,
      cover: art?.dataUrl,
    };
  };

  /** Adds to the collection. `fulfils` is a wish this answers, which then leaves the wishlist. */
  const add = async (candidate: Candidate, fulfils?: WishedRecord) => {
    const key = `${repo.key}/${candidateKey(candidate)}`;
    if (statuses[key]?.busy) return;
    update(key, { busy: true });
    try {
      const { record, cover } = await load(candidate);
      await repo.saveRecord(fulfils ? { ...record, notes: withNote(record.notes, fulfils.wish.note) } : record, cover);
      update(key, { added: record.id });
      if (fulfils) await takeOff(fulfils);
    } catch (e) {
      update(key, { error: `Could not add ${candidate.title}: ${(e as Error).message}` });
    }
  };

  /** Adds to the wishlist and returns the new record's ID, or nothing if it is already on its way. */
  const wish = async (candidate: Candidate): Promise<string | undefined> => {
    const key = wishKey(candidate);
    if (statuses[key]?.busy) return;
    update(key, { busy: true });
    try {
      const { record, cover } = await load(candidate);
      await repo.saveRecord({ ...record, wish: newWish(candidateKey(candidate)) }, cover);
      return record.id;
    } finally {
      update(key, {});
    }
  };

  const wishing = (candidate: Candidate) => Boolean(all[wishKey(candidate)]?.busy);

  return { add, status, wish, wishing };
}
