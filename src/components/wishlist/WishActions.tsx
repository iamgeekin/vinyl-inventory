import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import type { Wish } from '../../data/types';
import { boughtRecord, priceLimit, type Bought, type WishedRecord } from '../../data/wishlist';
import { useShare } from '../../share/useShare';
import { useApp } from '../../state/AppContext';
import { ActionMenu } from '../ActionMenu';
import { ConfirmDialog } from '../ConfirmDialog';
import { useToast } from '../Toast';
import { BuySheet } from './BuySheet';
import { EditWishSheet } from './EditWishSheet';

interface Actions {
  /** The menu that a long press on a wish opens. */
  openMenu: (id: string) => void;
  edit: (id: string) => void;
  /** Asks what was paid, then moves the record to the shelf. */
  buy: (id: string) => void;
  /** Asks before taking it off the list. */
  remove: (id: string) => void;
  /** Takes a wish off the list because the record was added another way, offering Undo. */
  takeOff: (record: WishedRecord) => Promise<void>;
}

const WishContext = createContext<Actions | null>(null);

export function useWishActions(): Actions {
  const actions = useContext(WishContext);
  if (!actions) throw new Error('useWishActions must be used inside WishActionsProvider');
  return actions;
}

export function WishActionsProvider({ children }: { children: ReactNode }) {
  const { repo, wishes } = useApp();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const toast = useToast();
  const share = useShare();
  const [open, setOpen] = useState<{ kind: 'menu' | 'edit' | 'buy' | 'remove'; id: string } | null>(null);
  // Going back with the phone's own swipe leaves nothing open behind.
  useEffect(() => setOpen(null), [pathname]);
  // Looked up each time, so that what is open follows changes made on another device.
  const record = wishes.find((r) => r.id === open?.id);
  const close = () => setOpen(null);

  const attempt = (task: Promise<unknown>, failure: string) =>
    task.then(
      () => true,
      (e: Error) => {
        toast(`${failure}: ${e.message}`);
        return false;
      },
    );

  /** Leaves a wish's own page, which has nothing to show once the wish is gone. */
  const leave = (id: string) => {
    if (pathname !== `/wish/${id}`) return;
    if (history.state?.idx > 0) navigate(-1);
    else navigate('/wishlist', { replace: true });
  };

  const bought = async (wished: WishedRecord, details: Bought) => {
    close();
    leave(wished.id);
    if (!(await attempt(repo.saveRecord(boughtRecord(wished, details), undefined), 'Could not save'))) return;
    toast(`${wished.title} is on your shelf`, {
      label: 'Undo',
      run: () => attempt(repo.saveRecord(wished, undefined), 'Could not undo'),
    });
  };

  const save = (wished: WishedRecord, wish: Wish) => {
    close();
    attempt(repo.saveRecord({ ...wished, wish }, undefined), 'Could not save');
  };

  const removed = (wished: WishedRecord) => {
    close();
    leave(wished.id);
    attempt(repo.deleteRecord(wished.id), 'Could not remove it');
  };

  const takeOff = async (wished: WishedRecord) => {
    // A saved picture goes with a deleted record, so it is kept for Undo.
    const cover = wished.coverVersion ? await repo.getCover(wished.id, wished.coverVersion).catch(() => null) : null;
    if (!(await attempt(repo.deleteRecord(wished.id), 'Could not take it off your wishlist'))) return;
    toast(`${wished.title} is off your wishlist`, {
      label: 'Undo',
      run: () => attempt(repo.putRecord(cover ? wished : { ...wished, coverVersion: 0 }, cover), 'Could not undo'),
    });
  };

  const actions: Actions = {
    openMenu: (id) => setOpen({ kind: 'menu', id }),
    edit: (id) => setOpen({ kind: 'edit', id }),
    buy: (id) => setOpen({ kind: 'buy', id }),
    remove: (id) => setOpen({ kind: 'remove', id }),
    takeOff,
  };

  return (
    <WishContext.Provider value={actions}>
      {children}
      {open && record && (
        <>
          {open.kind === 'menu' && (
            <ActionMenu
              record={record}
              subtitle={`${record.artist} · ${priceLimit(record)}`}
              onClose={close}
              items={[
                { label: 'Mark as Bought', onSelect: () => actions.buy(record.id) },
                { label: 'Edit', onSelect: () => actions.edit(record.id) },
                { label: 'Share', onSelect: () => { close(); share(record); } },
                { label: 'Remove from Wishlist', onSelect: () => actions.remove(record.id), destructive: true },
              ]}
            />
          )}
          {open.kind === 'edit' && (
            <EditWishSheet key={record.id} record={record} onClose={close} onRemove={() => actions.remove(record.id)} onSave={(wish) => save(record, wish)} />
          )}
          {open.kind === 'buy' && <BuySheet key={record.id} record={record} onClose={close} onBuy={(details) => bought(record, details)} />}
          {open.kind === 'remove' && (
            <ConfirmDialog title="Remove from wishlist?" confirmLabel="Remove" onCancel={close} onConfirm={() => removed(record)}>
              “{record.title}” by {record.artist}, with its price limit and note, will be removed.
            </ConfirmDialog>
          )}
        </>
      )}
    </WishContext.Provider>
  );
}
