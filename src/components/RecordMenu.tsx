import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import type { VinylRecord } from '../data/types';
import { useApp } from '../state/AppContext';
import { ActionMenu } from './ActionMenu';
import { ConfirmDialog } from './ConfirmDialog';

interface Actions {
  /** The menu that a long press on a record opens. */
  openMenu: (record: VinylRecord) => void;
  /** Asks before deleting. */
  askDelete: (record: VinylRecord) => void;
}

const RecordActions = createContext<Actions | null>(null);

export function useRecordActions(): Actions {
  const actions = useContext(RecordActions);
  if (!actions) throw new Error('useRecordActions must be used inside RecordMenuProvider');
  return actions;
}

export function RecordMenuProvider({ children }: { children: ReactNode }) {
  const { repo } = useApp();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [open, setOpen] = useState<{ kind: 'menu' | 'delete'; record: VinylRecord } | null>(null);
  // Going back with the phone's own swipe leaves nothing open behind.
  useEffect(() => setOpen(null), [pathname]);

  const actions = useMemo<Actions>(
    () => ({
      openMenu: (record) => setOpen({ kind: 'menu', record }),
      askDelete: (record) => setOpen({ kind: 'delete', record }),
    }),
    [],
  );
  const close = () => setOpen(null);
  const go = (to: string) => {
    close();
    navigate(to);
  };

  return (
    <RecordActions.Provider value={actions}>
      {children}
      {open?.kind === 'menu' && (
        <ActionMenu
          record={open.record}
          subtitle={[open.record.artist, open.record.year].filter(Boolean).join(' · ')}
          onClose={close}
          items={[
            { label: 'Open', onSelect: () => go(`/record/${open.record.id}`) },
            { label: 'Edit', onSelect: () => go(`/record/${open.record.id}/edit`) },
            { label: 'Delete', onSelect: () => actions.askDelete(open.record), destructive: true },
          ]}
        />
      )}
      {open?.kind === 'delete' && (
        <ConfirmDialog
          title="Delete this record?"
          confirmLabel="Delete"
          onCancel={close}
          onConfirm={() => { close(); repo.deleteRecord(open.record.id); }}
        >
          “{open.record.title}” by {open.record.artist} will be permanently removed from your collection.
        </ConfirmDialog>
      )}
    </RecordActions.Provider>
  );
}
