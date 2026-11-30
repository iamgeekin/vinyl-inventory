import { useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { Cover } from '../components/Cover';
import { useFriendActions } from '../components/friends/FriendActions';
import { FriendWishHeart } from '../components/friends/FriendWishHeart';
import { LockIcon, MoreIcon, OfflineIcon, RefreshIcon } from '../components/Icons';
import { BackButton, NavBar } from '../components/NavBar';
import { budget, groupWishes, lookingFor, priceLimit, WISH_SORT_LABELS, WISH_SORTS, type WishedRecord } from '../data/wishlist';
import { useFriends } from '../friends/FriendsContext';
import { sharedRecord } from '../friends/payload';
import { newWishes } from '../friends/store';
import { ago } from '../friends/text';
import { useCoverTheme } from '../theme/ThemeContext';
import { useRecordColors } from '../theme/useRecordColors';

const shortDate = (time: number) => new Date(time).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
const BACK = '/wishlist?view=friends';

/** A friend's wishlist: fetched again each time it is opened, and read-only. */
export function FriendWishlist() {
  const { id } = useParams();
  const { friends, lists, ready, refresh, markSeen } = useFriends();
  const { openMenu, enterNewCode, askRemove } = useFriendActions();
  const [params, setParams] = useSearchParams();
  const friend = friends.find((f) => f.id === id);
  const state = id ? lists[id] : undefined;
  const cached = state?.cached;
  const list = cached?.state === 'ok' ? cached.list : null;
  const present = Boolean(friend);
  // Until the fetch this visit has asked for is under way, the list is still the last visit's, and says so.
  const [asked, setAsked] = useState<string>();

  // Opening the page fetches the list again, and leaving it notes what has been seen.
  useEffect(() => {
    if (!id || !present) return;
    void refresh(id);
    setAsked(id);
    return () => markSeen(id);
  }, [id, present, refresh, markSeen]);
  const loading = Boolean(state?.loading) || asked !== id;

  const records = useMemo(() => (list ? list.wishes.map((w) => ({ shared: w, record: sharedRecord(w) })) : []), [list]);
  useCoverTheme(useRecordColors(records[0]?.record));

  if (!ready || (friend && !state)) {
    return <Shell title="Wishlist"><p className="empty muted">Loading…</p></Shell>;
  }
  if (!friend) {
    return (
      <Shell title="Wishlist">
        <div className="empty">
          <p className="muted">That wishlist is not on your list.</p>
          <Link className="button primary" to={BACK}>Back to friends</Link>
        </div>
      </Shell>
    );
  }

  const title = `${friend.name}’s Wishlist`;
  const more = (
    <button type="button" className="round-button" aria-label={`More about ${friend.name}’s wishlist`} onClick={() => openMenu(friend.id)}>
      <MoreIcon />
    </button>
  );

  if (cached?.state === 'stopped') {
    return (
      <Shell title={title} trailing={more}>
        <div className="empty">
          <span className="empty-sleeve" aria-hidden="true"><LockIcon /></span>
          <h2>{friend.name} stopped sharing</h2>
          <p className="muted">Their code no longer works, and their list has been taken off this device. They may have made a new code. Ask them, then enter it here.</p>
          <button type="button" className="button primary" onClick={() => enterNewCode(friend.id)}>Enter a New Code</button>
          <button type="button" className="button danger" onClick={() => askRemove(friend.id)}>Remove {friend.name}</button>
        </div>
      </Shell>
    );
  }

  if (!list) {
    return (
      <Shell title={title} trailing={more}>
        {state?.error ? (
          <div className="empty">
            <p className="error" role="alert">{state.error}</p>
            <button type="button" className="button primary" onClick={() => refresh(friend.id)}>Try Again</button>
          </div>
        ) : (
          <p className="sync-line empty" role="status"><span><span className="spin" aria-hidden="true" />Updating…</span></p>
        )}
      </Shell>
    );
  }

  const sorts = list.limits ? WISH_SORTS : WISH_SORTS.filter((s) => s !== 'price');
  const sort = sorts.find((s) => s === params.get('sort')) ?? 'priority';
  const fresh = new Set(newWishes(friend, list).map((w) => w.id));
  const byId = new Map(records.map((r) => [r.record.id, r.shared]));
  const all: WishedRecord[] = records.map((r) => r.record);
  // What arrived since the last visit leads, under its own heading, while the sort is by priority.
  const groups =
    sort === 'priority' && fresh.size
      ? [
          { label: friend.lastSeen ? `New since ${shortDate(friend.lastSeen)}` : 'New since your last visit', wishes: all.filter((r) => fresh.has(r.id)) },
          ...groupWishes(all.filter((r) => !fresh.has(r.id)), sort),
        ]
      : groupWishes(all, sort);

  return (
    <Shell title={title} trailing={more}>
      <div className="friend-controls">
        <div className="segmented full" role="group" aria-label="Sort by">
          {sorts.map((s) => (
            <button key={s} type="button" aria-pressed={s === sort} onClick={() => setParams(s === 'priority' ? {} : { sort: s }, { replace: true })}>
              {WISH_SORT_LABELS[s]}
            </button>
          ))}
        </div>
      </div>
      <div className="wish-list">
        {state?.error && cached && (
          <div className="notice" role="status">
            <OfflineIcon />
            <span>
              {state.offline ? 'You are offline.' : `Could not update: ${state.error}`} This is {friend.name}’s wishlist as it was {ago(cached.fetchedAt)}.
            </span>
          </div>
        )}
        {loading ? (
          <p className="sync-line" role="status"><span><span className="spin" aria-hidden="true" />Updating…</span></p>
        ) : (
          <div className="sync-line" role="status">
            <span>
              {state?.error ? 'Not updated' : `Updated ${ago(cached!.fetchedAt)}`}
              {fresh.size > 0 && ` · ${fresh.size} new`}
            </span>
            <button type="button" className="link" aria-label={`Refresh ${friend.name}’s wishlist`} onClick={() => refresh(friend.id)}>
              <RefreshIcon />Refresh
            </button>
          </div>
        )}
        {list.limits && all.length > 0 && <p className="summary">{budget(all)}</p>}
        {!all.length && <p className="muted">{friend.name} has not added anything yet.</p>}
        {groups.map((group) => (
          <section key={group.label} className="group">
            <h2 className="section-label">{group.label}</h2>
            <div className="rows">
              {group.wishes.map((r) => (
                <div key={r.id} className="wish">
                  <Link className="wish-open" to={`/friend/${friend.id}/wish/${encodeURIComponent(r.id)}`} draggable={false}>
                    <Cover record={r} alt="" />
                    <span className="wish-words">
                      <span className="result-title">
                        {r.title}
                        {fresh.has(r.id) && <span className="new-tag">New</span>}
                      </span>
                      <span className="muted small">{[r.artist, r.year].filter(Boolean).join(' · ')}</span>
                      {list.limits && <span className="wish-price">{priceLimit(r as WishedRecord)}</span>}
                      <span className="muted small">{lookingFor(r)}</span>
                    </span>
                  </Link>
                  <FriendWishHeart wish={byId.get(r.id)!} />
                </div>
              ))}
            </div>
          </section>
        ))}
      </div>
    </Shell>
  );
}

function Shell({ title, trailing, children }: { title: string; trailing?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="screen friend-page">
      <NavBar title={title} leading={<BackButton parent={BACK} />} trailing={trailing} />
      {children}
    </div>
  );
}
