import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { emptyRecord } from '../../data/types';
import { useFriends } from '../../friends/FriendsContext';
import { sharedRecord } from '../../friends/payload';
import { explain } from '../../friends/problems';
import { ago } from '../../friends/text';
import { ActionMenu } from '../ActionMenu';
import { ConfirmDialog } from '../ConfirmDialog';
import { useToast } from '../Toast';
import { AddFriendSheet } from './AddFriendSheet';
import { RenameSheet } from './RenameSheet';
import { ShareSheet } from './ShareSheet';

interface Actions {
  /** Sharing your own wishlist: the sheet with its code. */
  openShare: () => void;
  /** Adding a friend's wishlist, with a code or link already filled in if there is one. */
  openAdd: (code?: string) => void;
  /** A friend made a new code: the sheet that takes it. */
  enterNewCode: (id: string) => void;
  /** The menu that a long press on a friend opens. */
  openMenu: (id: string) => void;
  rename: (id: string) => void;
  /** Asks before taking a friend's wishlist off this device. */
  askRemove: (id: string) => void;
}

type Open =
  | { kind: 'share' }
  | { kind: 'add'; code?: string; replace?: string }
  | { kind: 'menu' | 'rename' | 'remove'; id: string };

const FriendContext = createContext<Actions | null>(null);

export function useFriendActions(): Actions {
  const actions = useContext(FriendContext);
  if (!actions) throw new Error('useFriendActions must be used inside FriendActionsProvider');
  return actions;
}

export function FriendActionsProvider({ children }: { children: ReactNode }) {
  const { friends, lists, rename, remove, restore } = useFriends();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const toast = useToast();
  const [open, setOpen] = useState<Open | null>(null);
  // Going back with the phone's own swipe leaves nothing open behind.
  useEffect(() => setOpen(null), [pathname]);
  const close = () => setOpen(null);
  // Looked up each time, so that what is open follows changes made on another device.
  const friend = open && 'id' in open ? friends.find((f) => f.id === open.id) : undefined;

  const actions = useMemo<Actions>(
    () => ({
      openShare: () => setOpen({ kind: 'share' }),
      openAdd: (code) => setOpen({ kind: 'add', code }),
      enterNewCode: (id) => setOpen({ kind: 'add', replace: id }),
      openMenu: (id) => setOpen({ kind: 'menu', id }),
      rename: (id) => setOpen({ kind: 'rename', id }),
      askRemove: (id) => setOpen({ kind: 'remove', id }),
    }),
    [],
  );

  const removed = async () => {
    if (!friend) return;
    const gone = friend;
    close();
    // Its page has nothing to show once it is gone.
    if (pathname.startsWith(`/friend/${gone.id}`)) navigate('/wishlist?view=friends', { replace: true });
    try {
      await remove(gone.id);
      toast(`${gone.name}’s wishlist removed`, {
        label: 'Undo',
        run: () => restore(gone).catch((e: Error) => toast(`Could not undo: ${explain(e)}`)),
      });
    } catch (e) {
      toast(`Could not remove it: ${explain(e)}`);
    }
  };

  const cached = friend ? lists[friend.id]?.cached : undefined;
  const first = cached?.list?.wishes[0];

  return (
    <FriendContext.Provider value={actions}>
      {children}
      {open?.kind === 'share' && <ShareSheet onClose={close} />}
      {open?.kind === 'add' && <AddFriendSheet initialCode={open.code} replaceId={open.replace} onClose={close} />}
      {open && friend && (
        <>
          {open.kind === 'menu' && (
            <ActionMenu
              // The friend's top wish stands for them, under their name.
              record={first ? { ...sharedRecord(first), title: friend.name, artist: '' } : { ...emptyRecord(), title: friend.name }}
              label={`${friend.name}’s wishlist`}
              subtitle={cached?.state === 'stopped' ? 'Stopped sharing' : cached ? `${cached.list?.wishes.length ?? 0} wishes · Updated ${ago(cached.fetchedAt)}` : ''}
              onClose={close}
              items={[
                ...(cached?.state === 'stopped' ? [] : [{ label: 'Open', onSelect: () => { close(); navigate(`/friend/${friend.id}`); } }]),
                { label: 'Rename', onSelect: () => actions.rename(friend.id) },
                { label: 'Remove Wishlist', onSelect: () => actions.askRemove(friend.id), destructive: true },
              ]}
            />
          )}
          {open.kind === 'rename' && (
            <RenameSheet
              key={friend.id}
              friend={friend}
              onClose={close}
              onSave={(name) => {
                close();
                rename(friend.id, name).catch((e: Error) => toast(`Could not save: ${explain(e)}`));
              }}
            />
          )}
          {open.kind === 'remove' && (
            <ConfirmDialog title={`Remove ${friend.name}’s wishlist?`} confirmLabel="Remove" onCancel={close} onConfirm={removed}>
              Their list is taken off this device. You can add it again with their code, if they still share it.
            </ConfirmDialog>
          )}
        </>
      )}
    </FriendContext.Provider>
  );
}
