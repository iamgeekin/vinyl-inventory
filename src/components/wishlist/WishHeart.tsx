import { useState } from 'react';
import { ownedMatch, ownedNote } from '../../data/owned';
import { matchWish, releaseOf, wishNote } from '../../data/wishlist';
import type { Candidate } from '../../lookup/types';
import { useApp } from '../../state/AppContext';
import { ConfirmDialog } from '../ConfirmDialog';
import { HeartFillIcon, HeartIcon } from '../Icons';
import { useQuickAdd } from '../search/useQuickAdd';
import { useToast } from '../Toast';
import { useWishActions } from './WishActions';

/** Puts a search result on the wishlist, or asks to take it off again. */
export function WishHeart({ candidate }: { candidate: Candidate }) {
  const { wishes } = useApp();
  const { edit, remove } = useWishActions();
  const { wish, wishing } = useQuickAdd();
  const toast = useToast();
  const [another, setAnother] = useState(false);
  const match = matchWish(wishes, releaseOf(candidate));
  // Filled only for the very release that was saved.
  const saved = match?.fit === 'exact' ? match.record : undefined;

  const save = async () => {
    setAnother(false);
    try {
      const id = await wish(candidate);
      if (id) toast('Added to your wishlist', { label: 'Set Price', run: () => edit(id) });
    } catch (e) {
      toast(`Could not save ${candidate.title}: ${(e as Error).message}`);
    }
  };

  return (
    <>
      <button
        type="button"
        className="round-button heart"
        disabled={wishing(candidate)}
        aria-pressed={Boolean(saved)}
        aria-label={`Wishlist: ${[candidate.title, candidate.year].filter(Boolean).join(', ')}`}
        onClick={() => (saved ? remove(saved.id) : match ? setAnother(true) : save())}
      >
        {saved ? <HeartFillIcon /> : <HeartIcon />}
      </button>
      {another && match && (
        <ConfirmDialog title="Add this pressing too?" confirmLabel="Add" destructive={false} onCancel={() => setAnother(false)} onConfirm={save}>
          {match.record.title} by {match.record.artist} is already on your wishlist.
        </ConfirmDialog>
      )}
    </>
  );
}

/** What search results on the Add screen say about the shelf and wishlist, and offer to do. */
export function useWishResults() {
  const { records, wishes } = useApp();
  return {
    note: (c: Candidate) => [ownedNote(ownedMatch(records, c)), wishNote(wishes, c)].filter(Boolean).join(' · '),
    action: (c: Candidate) => (
      <span className="result-actions">
        <WishHeart candidate={c} />
      </span>
    ),
  };
}
