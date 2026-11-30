import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { useSwipeDown } from '../gestures/useSwipeDown';
import { ConfirmDialog } from './ConfirmDialog';

interface Props {
  title: string;
  /** The action at the top right. Leave it out for a sheet that is only closed, or whose action is in its body. */
  confirmLabel?: string;
  /** Cancel by default. An empty string leaves the button out. */
  cancelLabel?: string;
  /** Dims the action until the sheet has what it needs. */
  confirmDisabled?: boolean;
  /** Whether anything has been changed, which closing the sheet would lose. */
  changed: boolean;
  onSubmit: () => void;
  onClose: () => void;
  children: ReactNode;
}

/** A short form that comes up from below, with Cancel and its action at the top. */
export function Sheet({ title, confirmLabel, cancelLabel = 'Cancel', confirmDisabled = false, changed, onSubmit, onClose, children }: Props) {
  const ref = useRef<HTMLDialogElement | null>(null);
  const [discarding, setDiscarding] = useState(false);
  const titleId = useId();
  const cancel = () => (changed ? setDiscarding(true) : onClose());
  const swipe = useSwipeDown(cancel);
  const attach = useCallback(
    (node: HTMLDialogElement | null) => {
      ref.current = node;
      return swipe(node);
    },
    [swipe],
  );

  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    // The sheet itself, so that no button looks picked out as it arrives.
    dialog?.focus();
    return () => dialog?.close();
  }, []);

  return (
    <dialog
      ref={attach}
      className="sheet"
      tabIndex={-1}
      aria-labelledby={titleId}
      // An alert opened from the sheet passes its own events up, which are not the sheet's.
      onCancel={(e) => {
        if (e.target !== e.currentTarget) return;
        e.preventDefault();
        cancel();
      }}
      // The phone can close a dialog whatever the app says, as with Escape pressed twice.
      onClose={(e) => {
        const dialog = e.currentTarget;
        if (e.target === dialog && dialog.isConnected && !dialog.open) onClose();
      }}
      // A press on the dimmed page above the sheet puts it away.
      onPointerDown={(e) => e.target === e.currentTarget && e.clientY < e.currentTarget.getBoundingClientRect().top && cancel()}
    >
      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit();
        }}
      >
        <div className="sheet-head">
          <div className="grabber" aria-hidden="true" />
          <header className="sheet-bar">
            {cancelLabel ? <button type="button" className="button" onClick={cancel}>{cancelLabel}</button> : <span />}
            <h2 id={titleId}>{title}</h2>
            {confirmLabel ? <button type="submit" className="button primary" disabled={confirmDisabled}>{confirmLabel}</button> : <span />}
          </header>
        </div>
        <div className="sheet-body">{children}</div>
      </form>
      {discarding && (
        <ConfirmDialog title="Discard changes?" confirmLabel="Discard" cancelLabel="Keep editing" onCancel={() => setDiscarding(false)} onConfirm={onClose}>
          What you changed here has not been saved.
        </ConfirmDialog>
      )}
    </dialog>
  );
}
