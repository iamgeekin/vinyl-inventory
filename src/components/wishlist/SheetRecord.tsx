import type { VinylRecord } from '../../data/types';
import { Cover } from '../Cover';

/** Which record a sheet is about. */
export function SheetRecord({ record }: { record: VinylRecord }) {
  return (
    <div className="sheet-item">
      <Cover record={record} alt="" />
      <div>
        <p className="result-title">{record.title}</p>
        <p className="muted small">{[record.artist, record.year].filter(Boolean).join(' · ')}</p>
      </div>
    </div>
  );
}
