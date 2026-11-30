import { useEffect, useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Cover } from '../components/Cover';
import { FriendsView } from '../components/friends/FriendsView';
import { useFriendActions } from '../components/friends/FriendActions';
import { HeartIcon, PersonAddIcon, PlusIcon, ShareIcon } from '../components/Icons';
import { ModeButton } from '../components/ModeButton';
import { LargeTitle } from '../components/NavBar';
import { SwipeRow } from '../components/SwipeRow';
import { useWishActions } from '../components/wishlist/WishActions';
import { budget, groupWishes, lookingFor, priceLimit, WISH_SORT_LABELS, WISH_SORTS } from '../data/wishlist';
import { useFriends } from '../friends/FriendsContext';
import { sharedRecord } from '../friends/payload';
import { useHold } from '../gestures/useHold';
import { useApp } from '../state/AppContext';
import { useCoverTheme } from '../theme/ThemeContext';
import { useRecordColors } from '../theme/useRecordColors';

export function Wishlist() {
  const { wishes, ready } = useApp();
  const { openMenu, edit, buy, remove } = useWishActions();
  const { available, friends, lists } = useFriends();
  const { openShare, openAdd } = useFriendActions();
  const hold = useHold();
  const [params, setParams] = useSearchParams();
  // Friends are a side of the wishlist, but only where there is a database to fetch them from.
  const view = available && params.get('view') === 'friends' ? 'friends' : 'mine';
  const sort = WISH_SORTS.find((s) => s === params.get('sort')) ?? 'priority';
  const groups = groupWishes(wishes, sort);

  // A friend's link arrives as ?add=CODE, and opens the sheet that adds it.
  const add = params.get('add');
  useEffect(() => {
    if (!add) return;
    if (available) openAdd(add);
    setParams((p) => { const next = new URLSearchParams(p); next.delete('add'); return next; }, { replace: true });
  }, [add, available, openAdd, setParams]);

  // The page takes the colours of the first record listed, on whichever side.
  const friendFocus = useMemo(() => {
    for (const f of friends) {
      const first = lists[f.id]?.cached?.list?.wishes[0];
      if (first) return sharedRecord(first);
    }
    return undefined;
  }, [friends, lists]);
  useCoverTheme(useRecordColors(view === 'friends' ? friendFocus : groups[0]?.wishes[0]));

  const sortControl = (full: boolean) => (
    <div className={full ? 'segmented full' : 'segmented'} role="group" aria-label="Sort by">
      {WISH_SORTS.map((s) => (
        <button key={s} type="button" aria-pressed={s === sort} onClick={() => setParams(s === 'priority' ? {} : { sort: s }, { replace: true })}>
          {WISH_SORT_LABELS[s]}
        </button>
      ))}
    </div>
  );

  return (
    <div className="screen">
      <LargeTitle
        title={<>Wishlist <span className="muted">{view === 'friends' ? friends.length : ready ? wishes.length : ''}</span></>}
        actions={
          <>
            <ModeButton />
            {view === 'friends' ? (
              <button type="button" className="round-button" aria-label="Add a friend’s wishlist" onClick={() => openAdd()}>
                <PersonAddIcon />
              </button>
            ) : (
              <>
                {available && (
                  <button type="button" className="round-button" aria-label="Share your wishlist" onClick={openShare}>
                    <ShareIcon />
                  </button>
                )}
                <Link className="round-button" to="/search?in=discogs" aria-label="Add a wish">
                  <PlusIcon />
                </Link>
              </>
            )}
          </>
        }
      >
        {available && (
          <div className="segmented full" role="group" aria-label="Whose wishlist">
            <button type="button" aria-pressed={view === 'mine'} onClick={() => setParams({}, { replace: true })}>Mine</button>
            <button type="button" aria-pressed={view === 'friends'} onClick={() => setParams({ view: 'friends' }, { replace: true })}>Friends</button>
          </div>
        )}
        {!available && wishes.length > 0 && sortControl(true)}
      </LargeTitle>

      {view === 'friends' ? (
        <FriendsView />
      ) : !ready ? (
        <p className="empty muted">Loading your wishlist…</p>
      ) : !wishes.length ? (
        <div className="empty">
          <span className="empty-sleeve" aria-hidden="true"><HeartIcon /></span>
          <h2>No wishes yet</h2>
          <p className="muted">Tap the heart on any search result to save a record you are hunting for.</p>
          <Link className="button primary" to="/search?in=discogs">Search Discogs</Link>
          <Link className="button" to="/add?mode=barcode">Scan a barcode</Link>
        </div>
      ) : (
        <>
          {available && <div className="chips">{sortControl(false)}</div>}
          <div className="wish-list">
            <p className="summary">{budget(wishes)}</p>
            {groups.map((group) => (
              <section key={group.label}>
                <h2 className="section-label">{group.label}</h2>
                <div className="rows">
                  {group.wishes.map((r) => (
                    <SwipeRow key={r.id} edit={() => edit(r.id)} removeLabel="Remove" onRemove={() => remove(r.id)}>
                      <div className="wish">
                        <Link className="wish-open" to={`/wish/${r.id}`} draggable={false} {...hold(() => openMenu(r.id))}>
                          <Cover record={r} alt="" />
                          <span className="wish-words">
                            <span className="result-title">{r.title}</span>
                            <span className="muted small">{[r.artist, r.year].filter(Boolean).join(' · ')}</span>
                            <span className="wish-price">{priceLimit(r)}</span>
                            <span className="muted small">{lookingFor(r)}</span>
                          </span>
                        </Link>
                        <button type="button" className="button" aria-label={`Mark ${r.title} as bought`} onClick={() => buy(r.id)}>
                          Bought
                        </button>
                      </div>
                    </SwipeRow>
                  ))}
                </div>
              </section>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
