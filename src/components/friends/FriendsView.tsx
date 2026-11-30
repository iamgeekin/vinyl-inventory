import { Link } from 'react-router-dom';
import { useFriends } from '../../friends/FriendsContext';
import { ago } from '../../friends/text';
import type { Friend } from '../../friends/store';
import { useApp } from '../../state/AppContext';
import { useHold } from '../../gestures/useHold';
import { LockIcon, PeopleIcon, ShareIcon } from '../Icons';
import { SwipeRow } from '../SwipeRow';
import { CoverStack } from './CoverStack';
import { useFriendActions } from './FriendActions';

const plural = (n: number) => `${n} ${n === 1 ? 'wish' : 'wishes'}`;

/** Whether your own wishlist is shared, and the way to change that. */
function ShareCard() {
  const { sharing } = useFriends();
  const { wishes } = useApp();
  const { openShare } = useFriendActions();
  const { config, status } = sharing;
  const problem = config && (status.kind === 'error' || status.kind === 'lost') ? status.message : '';
  return (
    <section className="card share-card" aria-label={config ? 'Your shared wishlist' : 'Share your wishlist'}>
      <div className="row grow">
        <span className="share-badge" aria-hidden="true"><ShareIcon /></span>
        <div className="share-words">
          <p className="result-title">{config ? 'Your wishlist is shared' : 'Share your wishlist'}</p>
          <p className="muted small">
            {config
              ? `As ${config.name} · ${plural(wishes.length)}`
              : sharing.available
                ? 'Friends get a code or link, and see what you want.'
                : 'Needs your collection to be synced first.'}
          </p>
        </div>
        {config && <button type="button" className="button" onClick={openShare}>Manage</button>}
      </div>
      {problem && <p className="error small" role="alert">{problem}</p>}
      {!config && <button type="button" className="button primary wide" onClick={openShare}>Share Wishlist</button>}
    </section>
  );
}

function FriendRow({ friend }: { friend: Friend }) {
  const { lists } = useFriends();
  const { openMenu, rename, askRemove } = useFriendActions();
  const hold = useHold();
  const state = lists[friend.id];
  const cached = state?.cached;
  const stopped = cached?.state === 'stopped';
  return (
    <SwipeRow edit={() => rename(friend.id)} editLabel="Rename" removeLabel="Remove" onRemove={() => askRemove(friend.id)}>
      <div className="wish friend">
        <Link className="wish-open" to={`/friend/${friend.id}`} draggable={false} {...hold(() => openMenu(friend.id))}>
          <CoverStack wishes={cached?.list?.wishes ?? []} empty={stopped ? <LockIcon /> : null} />
          <span className="wish-words">
            <span className="result-title">{friend.name}</span>
            <span className="muted small">
              {stopped ? (
                <span className="error">Stopped sharing</span>
              ) : cached?.list ? (
                `${plural(cached.list.wishes.length)} · Updated ${ago(cached.fetchedAt)}`
              ) : state?.loading ? (
                'Updating…'
              ) : (
                'Open to fetch their list'
              )}
            </span>
          </span>
        </Link>
      </div>
    </SwipeRow>
  );
}

/** What the Friends side of the Wishlist shows: your own sharing, then the lists you follow. */
export function FriendsView() {
  const { friends, ready, problem, retry } = useFriends();
  const { openAdd } = useFriendActions();
  // Nothing is said while finding out: with none followed, which is how it starts, there is nothing to wait for.
  if (!ready) return null;
  if (problem) {
    return (
      <div className="wish-list">
        <section className="card" role="alert">
          <h2>Friends are not available yet</h2>
          <p className="muted small">{problem}</p>
          <button type="button" className="button" onClick={retry}>Try Again</button>
        </section>
      </div>
    );
  }
  return (
    <>
      <div className="wish-list">
        <ShareCard />
        {friends.length > 0 && (
          <>
            <section className="group">
              <h2 className="section-label">Friends’ wishlists</h2>
              <div className="rows">
                {friends.map((f) => <FriendRow key={f.id} friend={f} />)}
              </div>
            </section>
            <p className="summary">Each list updates when you open it.</p>
          </>
        )}
      </div>
      {!friends.length && (
        <div className="empty">
          <span className="empty-sleeve" aria-hidden="true"><PeopleIcon /></span>
          <h2>No friends yet</h2>
          <p className="muted">Add a friend’s wishlist code to see what they are hunting for, or share yours.</p>
          <button type="button" className="button primary" onClick={() => openAdd()}>Add a Friend’s Wishlist</button>
        </div>
      )}
    </>
  );
}
