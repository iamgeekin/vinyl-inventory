import type { SharedWish } from '../../friends/payload';
import { CoverImage } from '../Cover';

/** Up to three sleeves from a list, the first in front. Empty, it is a dashed outline. */
export function CoverStack({ wishes, empty }: { wishes: SharedWish[]; empty?: React.ReactNode }) {
  if (!wishes.length) return <span className="cover-stack is-empty" aria-hidden="true">{empty}</span>;
  const shown = wishes.slice(0, 3);
  return (
    <span className="cover-stack" aria-hidden="true">
      {/* Drawn from the back, so that the first ends up in front. */}
      {[...shown].reverse().map((w, i) => (
        <span key={w.id} className="stack-item" style={{ '--i': shown.length - 1 - i } as React.CSSProperties}>
          <CoverImage src={w.thumb || w.links.coverUrl} title={w.title} artist={w.artist} color={w.spineColor} alt="" />
        </span>
      ))}
    </span>
  );
}
