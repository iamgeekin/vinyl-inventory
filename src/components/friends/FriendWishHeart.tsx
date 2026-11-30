import { useState } from 'react';
import { matchWish } from '../../data/wishlist';
import { releaseOfShared, wishFromShared, type SharedWish } from '../../friends/payload';
import { useApp } from '../../state/AppContext';
import { ConfirmDialog } from '../ConfirmDialog';
import { HeartFillIcon, HeartIcon } from '../Icons';
import { useToast } from '../Toast';
import { useWishActions } from '../wishlist/WishActions';

interface Props {
  wish: SharedWish;
  /** The round heart of a list, or the wide button of a wish's own page. */
  variant?: 'round' | 'button';
}

/** Puts a friend's wish on your own wishlist, or asks to take it off again. Filled when it is already there. */
export function FriendWishHeart({ wish, variant = 'round' }: Props) {
  const { wishes, repo, settings } = useApp();
  const { edit, remove } = useWishActions();
  const toast = useToast();
  const [another, setAnother] = useState(false);
  const [saving, setSaving] = useState(false);
  const match = matchWish(wishes, releaseOfShared(wish));
  // Filled only for the very release that was saved.
  const saved = match?.fit === 'exact' ? match.record : undefined;

  const save = async () => {
    setAnother(false);
    setSaving(true);
    try {
      const { record, cover } = wishFromShared(wish, settings.currency);
      await repo.saveRecord(record, cover ?? undefined);
      toast('Added to your wishlist', { label: 'Set Price', run: () => edit(record.id) });
    } catch (e) {
      toast(`Could not save ${wish.title}: ${(e as Error).message}`);
    } finally {
      setSaving(false);
    }
  };

  const press = () => (saved ? remove(saved.id) : match ? setAnother(true) : void save());

  return (
    <>
      {variant === 'round' ? (
        <button
          type="button"
          className="round-button heart"
          disabled={saving}
          aria-pressed={Boolean(saved)}
          aria-label={saved ? `${wish.title} is on your wishlist` : `Add ${wish.title} to your wishlist`}
          onClick={press}
        >
          {saved ? <HeartFillIcon /> : <HeartIcon />}
        </button>
      ) : (
        <button type="button" className={saved ? 'button wide' : 'button primary wide'} disabled={saving} aria-pressed={Boolean(saved)} onClick={press}>
          {saved ? <><HeartFillIcon />On Your Wishlist</> : <><HeartIcon />Add to My Wishlist</>}
        </button>
      )}
      {another && match && (
        <ConfirmDialog title="Add this pressing too?" confirmLabel="Add" destructive={false} onCancel={() => setAnother(false)} onConfirm={save}>
          {match.record.title} by {match.record.artist} is already on your wishlist.
        </ConfirmDialog>
      )}
    </>
  );
}
