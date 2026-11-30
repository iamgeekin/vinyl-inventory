import { Link, useParams } from 'react-router-dom';
import { Cover } from '../components/Cover';
import { DetailLayout } from '../components/DetailLayout';
import { FriendWishHeart } from '../components/friends/FriendWishHeart';
import { PeopleIcon } from '../components/Icons';
import { BackButton } from '../components/NavBar';
import { ShareButton } from '../components/ShareButton';
import { Tracklist } from '../components/Tracklist';
import { formatMoney } from '../data/stats';
import { lookingFor, PRIORITY_LABELS } from '../data/wishlist';
import { useFriends } from '../friends/FriendsContext';
import { sharedRecord } from '../friends/payload';
import { discogsUrl } from '../share/share';
import { useCoverTheme } from '../theme/ThemeContext';
import { useRecordColors } from '../theme/useRecordColors';

/** One wish from a friend's list. Read-only: the only thing to do with it is keep it, or listen first. */
export function FriendWish() {
  const { id, wishId } = useParams();
  const { friends, lists, ready } = useFriends();
  const friend = friends.find((f) => f.id === id);
  const list = id ? lists[id]?.cached?.list : null;
  const shared = list?.wishes.find((w) => w.id === wishId);
  const record = shared ? sharedRecord(shared) : undefined;
  useCoverTheme(useRecordColors(record));
  const back = `/friend/${id}`;

  if (!friend || !list || !shared || !record) {
    return (
      <div className="screen">
        <div className="empty">
          <p className="muted">{!ready || (friend && !lists[friend.id]) ? 'Loading…' : 'That wish is not on their list any more.'}</p>
          <Link className="button" to={friend ? back : '/wishlist?view=friends'}>Back</Link>
        </div>
      </div>
    );
  }

  const { wish, format, purchase } = record;
  const details: [string, string][] = [
    ['Label', [record.label, record.catalogNumber].filter(Boolean).join(' · ')],
    ['Format', [format.size, format.speed && `${format.speed} rpm`, format.discs > 1 && `${format.discs} discs`].filter(Boolean).join(', ')],
    ['Edition', [record.edition.name, record.edition.color].filter(Boolean).join(' · ')],
    ['Country', record.country],
    ['Barcode', record.barcode],
    ['Looking for', lookingFor(record as never)],
  ];
  const copies = record.links.discogsId ? `https://www.discogs.com/sell/release/${record.links.discogsId}` : discogsUrl(record);

  return (
    <DetailLayout
      bar={
        <div className="hero-bar">
          <BackButton parent={back} />
          <div className="hero-actions">
            <ShareButton record={record} />
          </div>
        </div>
      }
      art={
        <>
          {/* Only an outline where the disc would be: it is not yours. */}
          <div className="disc is-wanted" aria-hidden="true" />
          <Cover record={record} />
        </>
      }
      heading={
        <>
          <div className="title-block">
            <h1>{record.title}</h1>
            <p className="muted">{[record.artist, record.year, format.size].filter(Boolean).join(' · ')}</p>
          </div>
          <p className="edition">
            <PeopleIcon />
            <span>{friend.name} wants this</span>
          </p>
        </>
      }
    >
      <FriendWishHeart wish={shared} variant="button" />

      <dl className="tiles">
        <div><dt>Priority</dt><dd>{PRIORITY_LABELS[wish!.priority]}</dd></div>
        {list.limits && <div><dt>Max price</dt><dd>{wish!.maxPrice === null ? 'No limit' : formatMoney(wish!.maxPrice, purchase.currency)}</dd></div>}
        <div><dt>Added</dt><dd>{new Date(wish!.addedAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}</dd></div>
      </dl>

      {list.notes && wish!.note && (
        <section className="side">
          <h2>{friend.name}’s note</h2>
          <p className="notes">{wish!.note}</p>
        </section>
      )}

      {record.tracklist.length > 0 ? <Tracklist key={record.id} record={record} /> : <p className="muted">No tracklist for this release.</p>}

      <section className="side">
        <h2>Details</h2>
        <dl className="details">
          {details.filter(([, value]) => value).map(([key, value]) => (
            <div key={key}><dt className="muted">{key}</dt><dd>{value}</dd></div>
          ))}
        </dl>
      </section>

      <div className="actions in-card">
        <a className="button" href={copies} target="_blank" rel="noreferrer">Find copies on Discogs</a>
      </div>
    </DetailLayout>
  );
}
