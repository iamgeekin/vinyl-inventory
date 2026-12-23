import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { formatMoney } from '../../data/stats';
import { discogsMarket, singaporeSearches, usdRate, type Market } from '../../lookup/market';
import { useApp } from '../../state/AppContext';
import { SingaporeShops } from './SingaporeShops';

interface Props {
  artist: string;
  title: string;
  /** Null when the release is not linked to Discogs, which leaves only the searches. */
  releaseId: number | null;
  /** The most you will pay, to compare with. */
  limit?: { max: number; currency: string };
  /** Check at once, without waiting to be asked. */
  auto?: boolean;
}

interface Result {
  market: Market;
  rate: number | null;
}

/** The lowest asking price on Discogs, and what Singapore shops charge. */
export function PriceCheck({ artist, title, releaseId, limit, auto = false }: Props) {
  const { settings } = useApp();
  const currency = limit?.currency ?? settings.currency;
  const [open, setOpen] = useState(auto);
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState('');
  const abort = useRef<AbortController | null>(null);

  const load = useCallback(async () => {
    abort.current?.abort();
    const controller = (abort.current = new AbortController());
    setResult(null);
    setError('');
    // Discogs gives prices only to someone with a token.
    if (!releaseId || !settings.discogsToken) return;
    try {
      const [market, rate] = await Promise.all([
        discogsMarket(releaseId, settings.discogsToken, controller.signal),
        usdRate(currency, controller.signal),
      ]);
      if (!controller.signal.aborted) setResult({ market, rate });
    } catch (e) {
      if (!controller.signal.aborted) setError((e as Error).message);
    }
  }, [releaseId, currency, settings.discogsToken]);

  useEffect(() => {
    if (open) load();
    return () => abort.current?.abort();
  }, [open, load]);

  if (!open) {
    return (
      <button type="button" className="button wide" onClick={() => setOpen(true)}>Check price</button>
    );
  }

  const usd = result?.market.lowestUsd ?? null;
  const local = usd !== null && result?.rate ? usd * result.rate : null;

  return (
    <div className="price-check">
      <div role="status">
        {!releaseId ? (
          <p className="muted small">Not linked to a Discogs release, so there is no Discogs price.</p>
        ) : !settings.discogsToken ? (
          <p className="muted small">Discogs shows prices only with a token. <Link to="/settings">Add a free one in Settings</Link>.</p>
        ) : error ? (
          <p className="error small">{error}</p>
        ) : !result ? (
          <p className="muted small">Checking Discogs…</p>
        ) : usd === null ? (
          <p className="muted small">No copies are for sale on Discogs.</p>
        ) : (
          <>
            <p className="match-price">
              From {local === null ? formatMoney(usd, 'USD') : formatMoney(local, currency)}
            </p>
            <p className="muted small">
              Lowest asking price on Discogs, before shipping · {result.market.forSale} for sale
              {local !== null && currency !== 'USD' && ` · ${formatMoney(usd, 'USD')} converted`}
            </p>
            {limit && local !== null && (
              <p className="accent small">
                {local <= limit.max ? 'Within' : 'Above'} your limit of {formatMoney(limit.max, limit.currency)}
              </p>
            )}
          </>
        )}
      </div>
      {error && <button type="button" className="button" onClick={load}>Try again</button>}
      <SingaporeShops artist={artist} title={title} limit={limit} />
      <p className="small">Search elsewhere in Singapore</p>
      <div className="price-links">
        {singaporeSearches(artist, title).map((s) => (
          <a key={s.name} className="chip" href={s.url} target="_blank" rel="noreferrer">{s.name}</a>
        ))}
      </div>
    </div>
  );
}
