import { useEffect, useRef } from 'react';
import type { VinylRecord } from '../data/types';
import { Cover } from './Cover';

interface Props {
  record: VinylRecord;
  /** A line under the title. */
  subtitle: string;
  /** What a screen reader calls the menu, when "title by artist" is not right. */
  label?: string;
  items: { label: string; onSelect: () => void; destructive?: boolean }[];
  onClose: () => void;
}

/** The menu a long press opens: the record, lifted above the page, and what can be done with it. */
export function ActionMenu({ record, subtitle, label, items, onClose }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    // The menu itself, so that no choice looks picked out before one is made.
    dialog?.focus();
    return () => dialog?.close();
  }, []);

  return (
    <dialog
      ref={ref}
      className="menu"
      tabIndex={-1}
      aria-label={label ?? `${record.title} by ${record.artist}`}
      onCancel={(e) => { e.preventDefault(); onClose(); }}
      // A press outside closes it. Pressing, not clicking: lifting the finger that
      // opened the menu would otherwise close it at once.
      onPointerDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="menu-preview">
        <Cover record={record} alt="" />
        <p className="menu-title">{record.title}</p>
        <p className="muted small">{subtitle}</p>
      </div>
      <div className="menu-list">
        {items.map((item) => (
          <button key={item.label} type="button" className={item.destructive ? 'destructive' : undefined} onClick={item.onSelect}>
            {item.label}
          </button>
        ))}
      </div>
    </dialog>
  );
}
