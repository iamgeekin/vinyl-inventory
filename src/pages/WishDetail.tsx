import { Link, useParams } from 'react-router-dom';
import { Cover } from '../components/Cover';
import { DetailLayout } from '../components/DetailLayout';
import { WantedBySection } from '../components/friends/WantedBy';
import { HeartFillIcon } from '../components/Icons';
import { BackButton } from '../components/NavBar';
import { PriceCheck } from '../components/price/PriceCheck';
import { ShareButton } from '../components/ShareButton';
import { Tracklist } from '../components/Tracklist';
import { useWishActions } from '../components/wishlist/WishActions';
import { formatMoney } from '../data/stats';
import { lookingFor, PRIORITY_LABELS } from '../data/wishlist';
import { releaseOfRecord } from '../friends/wanted';
import { discogsUrl } from '../share/share';
import { useApp } from '../state/AppContext';
import { useCoverTheme } from '../theme/ThemeContext';
import { useRecordColors } from '../theme/useRecordColors';

/** The page of a record on the wishlist. */
export function WishDetail() {
  const { id } = useParams();
  const { wishes, records, ready } = useApp();
  const { edit, buy, remove } = useWishActions();
  const record = wishes.find((r) => r.id === id);
  useCoverTheme(useRecordColors(record));

  if (!record) {
    const owned = records.find((r) => r.id === id);
    return (
      <div className="screen">
        <div className="empty">
          <p className="muted">{!ready ? 'Loading…' : owned ? 'That record is on your shelf now.' : 'That record is not on your wishlist.'}</p>
          {owned && <Link className="button primary" to={`/record/${owned.id}`}>View record</Link>}
          <Link className="button" to="/wishlist">Back to wishlist</Link>
        </div>
      </div>
    );
  }

  const { wish, format, purchase } = record;
  const details: [string, string][] = [
    ['Label', [record.label, record.catalogNumber].filter(Boolean).join(' · ')],
    ['Format', [format.size, format.speed && `${format.speed} rpm`, format.discs > 1 && `${format.discs} discs`].filter(Boolean).join(', ')],
    ['Edition', [record.edition.name, record.edition.color].filter(Boolean).join(' · ')],
    ['Pressing', format.text],
    ['Country', record.country],
    ['Barcode', record.barcode],
    ['Looking for', lookingFor(record)],
  ];
  // The copies for sale of the saved pressing, or else a search for the album.
  const copies = record.links.discogsId ? `https://www.discogs.com/sell/release/${record.links.discogsId}` : discogsUrl(record);

  return (
    <DetailLayout
      bar={
        <div className="hero-bar">
          <BackButton parent="/wishlist" />
          <div className="hero-actions">
            <ShareButton record={record} />
            <button type="button" className="button" onClick={() => edit(record.id)}>Edit</button>
          </div>
        </div>
      }
      art={
        <>
          {/* Only an outline where the disc would be: it is not yours yet. */}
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
            <HeartFillIcon />
            <span>On your wishlist, not on your shelf yet</span>
          </p>
        </>
      }
    >
      <button type="button" className="button primary wide" onClick={() => buy(record.id)}>Mark as Bought</button>

      <dl className="tiles">
        <div><dt>Max price</dt><dd>{wish.maxPrice === null ? 'No limit' : formatMoney(wish.maxPrice, purchase.currency)}</dd></div>
        <div><dt>Priority</dt><dd>{PRIORITY_LABELS[wish.priority]}</dd></div>
        <div><dt>Added</dt><dd>{new Date(wish.addedAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}</dd></div>
      </dl>

      <section className="side">
        <h2>Price check</h2>
        <PriceCheck
          key={record.id}
          artist={record.artist}
          title={record.title}
          releaseId={record.links.discogsId}
          limit={wish.maxPrice === null ? undefined : { max: wish.maxPrice, currency: purchase.currency }}
        />
      </section>

      <WantedBySection release={releaseOfRecord(record)} />

      {wish.note && (
        <section className="side">
          <h2>Note</h2>
          <p className="notes">{wish.note}</p>
        </section>
      )}

      {record.tracklist.length > 0 ? (
        <Tracklist key={record.id} record={record} />
      ) : (
        <p className="muted">No tracklist for this release.</p>
      )}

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
      <button type="button" className="button danger wide" onClick={() => remove(record.id)}>Remove from Wishlist</button>
    </DetailLayout>
  );
}
