import { fetchJson } from './http';

export interface Market {
  /** The lowest asking price on Discogs, before shipping, in US dollars. Null when none is for sale. */
  lowestUsd: number | null;
  forSale: number;
}

interface Stats {
  lowest_price?: { value?: number } | null;
  num_for_sale?: number | null;
}

export function readStats(data: Stats): Market {
  const value = data.lowest_price?.value;
  return { lowestUsd: typeof value === 'number' ? value : null, forSale: data.num_for_sale ?? 0 };
}

/** Asked for in US dollars, because Discogs does not quote every currency, such as Singapore dollars. */
export async function discogsMarket(releaseId: number, token: string, signal?: AbortSignal): Promise<Market> {
  const data = await fetchJson<Stats>('Discogs', `https://api.discogs.com/marketplace/stats/${releaseId}?curr_abbr=USD`, {
    signal,
    headers: token ? { Authorization: `Discogs token=${token}` } : {},
  });
  return readStats(data);
}

/** What one US dollar is worth, or null if that cannot be found out just now. */
export async function usdRate(currency: string, signal?: AbortSignal): Promise<number | null> {
  if (currency === 'USD') return 1;
  try {
    const data = await fetchJson<{ rates?: Record<string, number> }>(
      'the exchange rate service',
      `https://api.frankfurter.dev/v1/latest?base=USD&symbols=${encodeURIComponent(currency)}`,
      { signal },
    );
    return data.rates?.[currency] ?? null;
  } catch {
    return null;
  }
}

/** Searches for an album's price in Singapore, to open in the browser. */
export function singaporeSearches(artist: string, title: string): { name: string; url: string }[] {
  const album = `${artist} ${title}`.trim();
  const vinyl = encodeURIComponent(`${album} vinyl`);
  const plain = encodeURIComponent(album);
  return [
    { name: 'Web search', url: `https://www.google.com/search?q=${vinyl}+price+Singapore&gl=sg` },
    { name: 'Carousell', url: `https://www.carousell.sg/search/${vinyl}` },
    { name: 'Shopee', url: `https://shopee.sg/search?keyword=${vinyl}` },
    { name: 'Swee Lee', url: `https://www.sweelee.com.sg/search?q=${plain}` },
    { name: 'The Panic Room', url: `https://thepanicroom.com.sg/search?q=${plain}` },
  ];
}
