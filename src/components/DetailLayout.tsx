import type { ReactNode } from 'react';
import { PHONE_LANDSCAPE, useMediaQuery } from '../theme/useMediaQuery';

interface Props {
  /** Back and Edit. */
  bar: ReactNode;
  art: ReactNode;
  heading: ReactNode;
  children: ReactNode;
}

/** A record's page: the cover above everything else, or beside it on a phone held sideways. */
export function DetailLayout({ bar, art, heading, children }: Props) {
  const sideways = useMediaQuery(PHONE_LANDSCAPE);
  return (
    <div className={sideways ? 'screen detail sideways' : 'screen detail'}>
      {sideways ? (
        // A phone held sideways has little height, so the record stays on the left and the rest scrolls beside it.
        <>
          <aside className="detail-side">
            {bar}
            <div className="hero">{art}</div>
            <div className="detail-heading">{heading}</div>
          </aside>
          <div className="detail-body">{children}</div>
        </>
      ) : (
        <>
          <div className="hero">
            {art}
            {bar}
          </div>
          <div className="detail-body">
            {heading}
            {children}
          </div>
        </>
      )}
    </div>
  );
}
