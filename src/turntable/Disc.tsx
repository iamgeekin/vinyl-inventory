import type { CSSProperties, Ref } from 'react';
import { discColor, grooves } from '../components/colors';
import type { VinylRecord } from '../data/types';

interface Props {
  record: Pick<VinylRecord, 'edition' | 'popColor'>;
  /** Radii of the rings between tracks, on a disc of radius 50. */
  rings: number[];
  /** The part that turns, for the one on the platter. */
  spinRef?: Ref<HTMLElement>;
  /** How far it has already turned when drawn. */
  angle?: number;
}

/** A record seen from above: grooves in the colour of the pressing, a ring where each track begins, and its label. */
export function Disc({ record, rings, spinRef, angle = 0 }: Props) {
  return (
    <span className="tt-disc" style={{ '--label': record.popColor } as CSSProperties} aria-hidden="true">
      <i ref={spinRef} style={{ background: grooves(discColor(record.edition.color)), transform: angle ? `rotate(${angle}deg)` : undefined }}>
        <svg className="tt-rings" viewBox="-50 -50 100 100">
          <circle r="49.2" className="tt-rim" />
          {rings.map((r) => <circle key={r} r={r} className="tt-ring" />)}
        </svg>
      </i>
    </span>
  );
}
