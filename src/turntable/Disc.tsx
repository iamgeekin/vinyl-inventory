import type { CSSProperties, Ref } from 'react';
import { discColor, grooves, readableOn } from '../components/colors';
import type { VinylRecord } from '../data/types';

interface Props {
  record: Pick<VinylRecord, 'edition' | 'popColor'>;
  /** Radii of the rings between tracks, on a disc of radius 50. */
  rings: number[];
  /** The part that turns, for the one on the platter. */
  spinRef?: Ref<HTMLElement>;
  /** How far it has already turned when drawn. */
  angle?: number;
  /** The letter of the side that is up, printed on the label. */
  mark?: string;
}

/** A record seen from above: grooves in the colour of the pressing, a ring where each track begins, and its label. */
export function Disc({ record, rings, spinRef, angle = 0, mark = '' }: Props) {
  return (
    <span className="tt-disc" style={{ '--label': record.popColor, '--ink': readableOn(record.popColor) } as CSSProperties} aria-hidden="true">
      <i ref={spinRef} style={{ background: grooves(discColor(record.edition.color)), transform: angle ? `rotate(${angle}deg)` : undefined }}>
        <svg className="tt-rings" viewBox="-50 -50 100 100">
          <circle r="49.2" className="tt-rim" />
          {rings.map((r) => <circle key={r} r={r} className="tt-ring" />)}
        </svg>
        {mark && (
          <svg className="tt-mark" viewBox="-50 -50 100 100">
            <text y="-6.500" textAnchor="middle">{mark}</text>
          </svg>
        )}
      </i>
    </span>
  );
}
