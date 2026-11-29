import { useState } from 'react';
import { PRIORITIES, type Wish } from '../../data/types';
import { parsePrice, pressingName, PRIORITY_LABELS, type WishedRecord } from '../../data/wishlist';
import { Sheet } from '../Sheet';
import { Switch } from '../Switch';
import { SheetRecord } from './SheetRecord';

interface Props {
  record: WishedRecord;
  onSave: (wish: Wish) => void;
  onRemove: () => void;
  onClose: () => void;
}

/** What is wanted of a wish: how much, at what price, which pressing. */
export function EditWishSheet({ record, onSave, onRemove, onClose }: Props) {
  const [initial] = useState(() => ({
    ...record.wish,
    max: record.wish.maxPrice === null ? '' : String(record.wish.maxPrice),
  }));
  const [priority, setPriority] = useState(initial.priority);
  const [max, setMax] = useState(initial.max);
  const [anyPressing, setAnyPressing] = useState(initial.anyPressing);
  const [note, setNote] = useState(initial.note);
  const [error, setError] = useState('');

  const submit = () => {
    const maxPrice = parsePrice(max);
    if (maxPrice === undefined) return setError('Enter the max price as a number, such as 32.50.');
    onSave({ ...record.wish, priority, maxPrice, anyPressing, note: note.trim() });
  };

  return (
    <Sheet
      title="Edit Wish"
      confirmLabel="Save"
      changed={priority !== initial.priority || max !== initial.max || anyPressing !== initial.anyPressing || note !== initial.note}
      onSubmit={submit}
      onClose={onClose}
    >
      <SheetRecord record={record} />
      {error && <p className="error small" role="alert">{error}</p>}
      <div className="segmented full" role="group" aria-label="Priority">
        {PRIORITIES.map((p) => (
          <button key={p} type="button" aria-pressed={p === priority} onClick={() => setPriority(p)}>
            {PRIORITY_LABELS[p]}
          </button>
        ))}
      </div>
      <fieldset>
        <legend className="sr-only">Wish</legend>
        <label className="field">
          <span>Max price ({record.purchase.currency})</span>
          <input inputMode="decimal" autoComplete="off" placeholder="No limit" value={max} onChange={(e) => { setMax(e.target.value); setError(''); }} />
        </label>
        <label className="check">
          <span>Any pressing will do</span>
          <Switch checked={anyPressing} onChange={(e) => setAnyPressing(e.target.checked)} />
        </label>
        <label className="field">
          <span>Note</span>
          <textarea rows={3} placeholder="Where you saw it, what to check" value={note} onChange={(e) => setNote(e.target.value)} />
        </label>
      </fieldset>
      <p className="footnote">
        {anyPressing ? 'Turn the switch off to hold out for: ' : 'Holding out for: '}
        {pressingName(record)}.
      </p>
      <button type="button" className="button danger wide" onClick={onRemove}>Remove from Wishlist</button>
    </Sheet>
  );
}
