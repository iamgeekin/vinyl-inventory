import { fetchJson } from './http';
import { albumTitleKey, normalizeText } from './text';

/**
 * Singapore shops the app can read prices from: Shopify shops, whose storefront search a browser
 * may ask without a key. Other shops are only linked to.
 */
export const SHOPS = [
  { name: 'Swee Lee', host: 'www.sweelee.com.sg' },
  { name: 'The Panic Room', host: 'thepanicroom.com.sg' },
  { name: 'Tiger Vault', host: 'tigervaultrecords.com' },
];

export interface Offer {
  shop: string;
  title: string;
  url: string;
  /** In Singapore dollars: the cheapest of the listing's variants. */
  price: number;
  available: boolean;
}

export interface ShopPrices {
  offers: Offer[];
  /** Shops that could not be asked, so that silence is not read as "not stocked". */
  failed: string[];
}

interface Product {
  title?: string;
  productType?: string;
  availableForSale?: boolean;
  onlineStoreUrl?: string | null;
  priceRange?: { minVariantPrice?: { amount?: string; currencyCode?: string } };
}

const QUERY = `query ($q: String!) {
  search(query: $q, first: 20, types: PRODUCT) {
    nodes { ... on Product { title productType availableForSale onlineStoreUrl priceRange { minVariantPrice { amount currencyCode } } } }
  }
}`;

/** A shop's search also turns up other albums, CDs and merchandise: keeps this album on vinyl. */
export function offersFrom(shop: string, products: Product[], artist: string, title: string): Offer[] {
  const name = normalizeText(artist).replace(/^(the|a|an) /, '');
  const album = albumTitleKey(title);
  if (!name || !album) return [];
  return products.flatMap((p) => {
    const listed = ` ${normalizeText(p.title ?? '')} `;
    const type = normalizeText(p.productType ?? '');
    const price = p.priceRange?.minVariantPrice;
    const amount = Number(price?.amount);
    // A self-titled album is named twice, or the artist's every record would pass for it.
    const named = listed.includes(` ${name} `) && listed.replace(` ${name} `, ' ').includes(album === name ? ` ${name} ` : ` ${album} `);
    const vinyl = /\b(vinyl|\d?lps?)\b/.test(`${type}${listed}`) && !/\b(cds?|cassettes?)\b/.test(type);
    if (!named || !vinyl || !p.onlineStoreUrl?.startsWith('https://') || price?.currencyCode !== 'SGD' || !(amount > 0)) return [];
    return [{ shop, title: p.title!, url: p.onlineStoreUrl, price: amount, available: p.availableForSale === true }];
  });
}

/** What can be bought comes first, then the cheapest. */
export const byPrice = (a: Offer, b: Offer): number => Number(b.available) - Number(a.available) || a.price - b.price;

async function ask(host: string, q: string): Promise<Product[]> {
  const data = await fetchJson<{ data?: { search?: { nodes?: Product[] } } }>(
    host,
    `https://${host}/api/2026-10/graphql.json`,
    { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ query: QUERY, variables: { q } }) },
  );
  const nodes = data.data?.search?.nodes;
  if (!nodes) throw new Error(`${host} gave no results.`);
  return nodes;
}

// Several pressings of one album ask the same question, so it is asked once while the app is open.
const asked = new Map<string, Promise<ShopPrices>>();

export function singaporePrices(artist: string, title: string): Promise<ShopPrices> {
  const q = `${artist} ${title.replace(/\s*[([].*?[)\]]/g, '')}`.trim();
  const known = asked.get(q);
  if (known) return known;
  const found = Promise.allSettled(SHOPS.map((s) => ask(s.host, q))).then((replies) => {
    const failed = SHOPS.filter((_, i) => replies[i].status === 'rejected').map((s) => s.name);
    // A shop that could not be reached is asked again next time.
    if (failed.length) asked.delete(q);
    const offers = replies.flatMap((r, i) => (r.status === 'fulfilled' ? offersFrom(SHOPS[i].name, r.value, artist, title) : []));
    return { offers: offers.sort(byPrice), failed };
  });
  asked.set(q, found);
  return found;
}
