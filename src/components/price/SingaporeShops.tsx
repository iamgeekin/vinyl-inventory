import { useEffect, useState } from 'react';
import { formatMoney } from '../../data/stats';
import { SHOPS, singaporePrices, type ShopPrices } from '../../lookup/sgShops';

const SHOWN = 6;

interface Props {
  artist: string;
  title: string;
  limit?: { max: number; currency: string };
}

/** What the Singapore shops that can be read are asking for this album. */
export function SingaporeShops({ artist, title, limit }: Props) {
  const [prices, setPrices] = useState<ShopPrices | null>(null);

  useEffect(() => {
    let left = false;
    setPrices(null);
    singaporePrices(artist, title).then((found) => {
      if (!left) setPrices(found);
    });
    return () => {
      left = true;
    };
  }, [artist, title]);

  const none = prices && !prices.offers.length && prices.failed.length < SHOPS.length;

  return (
    <>
      <p className="small">Singapore shops</p>
      <div role="status">
        {!prices && <p className="muted small">Checking {SHOPS.length} shops…</p>}
        {none && <p className="muted small">No vinyl listing found at {SHOPS.map((s) => s.name).filter((n) => !prices.failed.includes(n)).join(', ')}.</p>}
        {prices && prices.failed.length > 0 && <p className="muted small">Could not reach {prices.failed.join(', ')}.</p>}
      </div>
      {prices && prices.offers.length > 0 && (
        <ul className="price-offers">
          {prices.offers.slice(0, SHOWN).map((o) => (
            <li key={`${o.url}`}>
              <a href={o.url} target="_blank" rel="noreferrer">
                <span>
                  <span className="small">{o.title}</span>
                  <br />
                  <span className="muted small">
                    {o.shop}
                    {!o.available && ' · Sold out'}
                    {o.available && limit?.currency === 'SGD' && o.price <= limit.max && ' · Within your limit'}
                  </span>
                </span>
                <strong>{formatMoney(o.price, 'SGD')}</strong>
              </a>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
