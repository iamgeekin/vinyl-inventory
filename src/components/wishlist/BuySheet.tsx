import { useState } from 'react';
import { formatMoney } from '../../data/stats';
import { GRADES, type Grade } from '../../data/types';
import { parsePrice, type Bought, type WishedRecord } from '../../data/wishlist';
import { Sheet } from '../Sheet';
import { SheetRecord } from './SheetRecord';

/** Today where the phone is, as a date field holds it. */
function today(): string {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
}

interface Props {
  record: WishedRecord;
  onBuy: (bought: Bought) => void;
  onClose: () => void;
}

/** Asks what was paid, and moves a wish onto the shelf. */
export function BuySheet({ record, onBuy, onClose }: Props) {
  const [first] = useState(today);
  const [price, setPrice] = useState('');
  const [date, setDate] = useState(first);
  const [store, setStore] = useState('');
  const [media, setMedia] = useState<Grade>('');
  const [sleeve, setSleeve] = useState<Grade>('');
  const [error, setError] = useState('');

  const { maxPrice } = record.wish;
  const { currency } = record.purchase;
  const paid = parsePrice(price);
  const limit =
    maxPrice === null
      ? ''
      : typeof paid === 'number' && paid > maxPrice
        ? `${formatMoney(Math.round((paid - maxPrice) * 100) / 100, currency)} over your limit of ${formatMoney(maxPrice, currency)}.`
        : `Your limit was ${formatMoney(maxPrice, currency)}.`;

  const submit = () => {
    if (paid === undefined) return setError('Enter the price as a number, such as 32.50.');
    onBuy({ price: paid, date, store, media, sleeve });
  };

  const grade = (label: string, value: Grade, set: (g: Grade) => void) => (
    <label className="field">
      <span>{label}</span>
      <select value={value} onChange={(e) => set(e.target.value as Grade)}>
        {GRADES.map((g) => <option key={g} value={g}>{g || 'Not graded'}</option>)}
      </select>
    </label>
  );

  return (
    <Sheet
      title="Add to Collection"
      confirmLabel="Add"
      changed={Boolean(price || store || media || sleeve) || date !== first}
      onSubmit={submit}
      onClose={onClose}
    >
      <SheetRecord record={record} />
      {error && <p className="error small" role="alert">{error}</p>}
      <fieldset>
        <legend className="sr-only">Purchase</legend>
        <label className="field">
          <span>Price paid</span>
          <input inputMode="decimal" autoComplete="off" placeholder={`0.00 ${currency}`} value={price} onChange={(e) => { setPrice(e.target.value); setError(''); }} />
        </label>
        <label className="field">
          <span>Bought</span>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </label>
        <label className="field">
          <span>Store</span>
          <input autoCapitalize="words" autoComplete="off" placeholder="Optional" value={store} onChange={(e) => setStore(e.target.value)} />
        </label>
      </fieldset>
      <p className="footnote" role="status">{limit}</p>
      <fieldset>
        <legend className="sr-only">Condition</legend>
        {grade('Media', media, setMedia)}
        {grade('Sleeve', sleeve, setSleeve)}
      </fieldset>
      <p className="footnote">Artwork, tracklist, pressing details and your note come with it. It leaves your wishlist.</p>
    </Sheet>
  );
}
