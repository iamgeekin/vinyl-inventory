import { useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { renderSVG } from 'uqr';
import { formatShareCode, shareLink as linkTo } from '../../friends/code';
import { useFriends } from '../../friends/FriendsContext';
import { explain } from '../../friends/problems';
import { shareLink } from '../../share/share';
import { useApp } from '../../state/AppContext';
import { ConfirmDialog } from '../ConfirmDialog';
import { ShareIcon } from '../Icons';
import { Sheet } from '../Sheet';
import { Switch } from '../Switch';
import { useToast } from '../Toast';

const appAddress = () => `${location.origin}${import.meta.env.BASE_URL}`;

/** What friends see, as switches. Always shared: cover, title, artist, year, pressing and priority. */
function WhatFriendsSee({ limits, notes, onChange }: { limits: boolean; notes: boolean; onChange: (patch: { limits?: boolean; notes?: boolean }) => void }) {
  return (
    <>
      <fieldset>
        <legend>What friends see</legend>
        <label className="check">
          <span>Price limits</span>
          <Switch checked={limits} onChange={(e) => onChange({ limits: e.target.checked })} />
        </label>
        <label className="check">
          <span>Notes</span>
          <Switch checked={notes} onChange={(e) => onChange({ notes: e.target.checked })} />
        </label>
      </fieldset>
    </>
  );
}

/** Shares the wishlist with friends, and says how. */
export function ShareSheet({ onClose }: { onClose: () => void }) {
  const { sharing } = useFriends();
  const { wishes } = useApp();
  const toast = useToast();
  const { config } = sharing;
  const [name, setName] = useState(config?.name ?? '');
  const [options, setOptions] = useState({ limits: true, notes: true });
  const [error, setError] = useState('');
  const [asking, setAsking] = useState<'stop' | 'new' | null>(null);

  const link = config ? linkTo(config.code, appAddress()) : '';
  // A data address keeps the drawing out of the page markup.
  const qr = useMemo(() => (link ? `data:image/svg+xml,${encodeURIComponent(renderSVG(link, { border: 3 }))}` : ''), [link]);
  const count = `${wishes.length} ${wishes.length === 1 ? 'wish' : 'wishes'}`;

  const attempt = async (run: () => Promise<void>, failure: string) => {
    setError('');
    try {
      await run();
    } catch (e) {
      setError(`${failure}: ${explain(e)}`);
    }
  };

  const copy = (text: string, done: string) =>
    navigator.clipboard.writeText(text).then(
      () => toast(done),
      () => toast('Could not copy. Select the code and copy it yourself.'),
    );

  const create = (e?: FormEvent) => {
    e?.preventDefault();
    if (!name.trim()) return setError('Enter the name your friends will see.');
    void attempt(() => sharing.start({ name, ...options }), 'Could not start sharing');
  };

  if (!sharing.available) {
    return (
      <Sheet title="Share Wishlist" cancelLabel="" confirmLabel="Done" changed={false} onSubmit={onClose} onClose={onClose}>
        <div className="share-intro">
          <span className="empty-sleeve" aria-hidden="true"><ShareIcon /></span>
          <p>Sharing keeps its keys with your synced collection, so that every device of yours can keep your shared list up to date.</p>
          <Link className="button primary" to="/settings" onClick={onClose}>Set Up Syncing</Link>
        </div>
      </Sheet>
    );
  }

  if (!config) {
    return (
      <Sheet title="Share Wishlist" changed={false} onSubmit={() => create()} onClose={onClose}>
        <div className="share-intro">
          <span className="empty-sleeve" aria-hidden="true"><ShareIcon /></span>
          <p>Let a friend see what you are looking for. They get a code or a link, and your list stays up to date as you change it.</p>
        </div>
        {error && <p className="error small" role="alert">{error}</p>}
        <fieldset>
          <legend className="sr-only">Name</legend>
          <label className="field">
            <span>Your name</span>
            <input value={name} maxLength={40} autoComplete="off" placeholder="What friends call you" onChange={(e) => { setName(e.target.value); setError(''); }} />
          </label>
        </fieldset>
        <p className="footnote">Friends see this above your list.</p>
        <WhatFriendsSee {...options} onChange={(patch) => setOptions((o) => ({ ...o, ...patch }))} />
        <p className="footnote">
          Always shared: cover, title, artist, year, pressing and priority. Friends can look but never change anything, and they never see your collection.
        </p>
        <button type="button" className="button primary wide" disabled={sharing.busy} onClick={() => create()}>
          {sharing.busy ? 'Creating…' : 'Create Share Link'}
        </button>
        <p className="footnote">Your list is encrypted on this device with a key made from the code before it is stored. Stopping later deletes it.</p>
      </Sheet>
    );
  }

  return (
    <Sheet title="Share Wishlist" cancelLabel="" confirmLabel="Done" changed={false} onSubmit={onClose} onClose={onClose}>
      {error && <p className="error small" role="alert">{error}</p>}
      <section className="card sync-code">
        <p className="muted small">Anyone with this code or link can see your wishlist.</p>
        <img src={qr} alt="QR code for your wishlist link" width="200" height="200" />
        <p className="sync-code-text">{formatShareCode(config.code)}</p>
      </section>
      <button
        type="button"
        className="button primary wide"
        onClick={async () => {
          const outcome = await shareLink({ title: `${config.name}’s wishlist`, url: link });
          if (outcome === 'copied') toast('Link copied');
          else if (outcome === 'failed') toast('The link could not be shared.');
        }}
      >
        <ShareIcon />Share Link…
      </button>
      <div className="row two">
        <button type="button" className="button flex" onClick={() => copy(formatShareCode(config.code), 'Code copied')}>Copy Code</button>
        <button type="button" className="button flex" onClick={() => copy(link, 'Link copied')}>Copy Link</button>
      </div>
      <WhatFriendsSee
        limits={config.limits}
        notes={config.notes}
        onChange={(patch) => void attempt(() => sharing.change(patch), 'Could not save')}
      />
      <p className="footnote" role="status">
        {sharing.status.kind === 'sending'
          ? `${count}. Updating your shared list…`
          : sharing.status.kind === 'error' || sharing.status.kind === 'lost'
            ? sharing.status.message
            : `${count}. Friends see your changes the next time they open your list.`}
      </p>
      <fieldset>
        <legend className="sr-only">Name</legend>
        <label className="field">
          <span>Your name</span>
          <input
            value={name}
            maxLength={40}
            autoComplete="off"
            onChange={(e) => setName(e.target.value)}
            onBlur={() => name.trim() && name.trim() !== config.name && void attempt(() => sharing.change({ name }), 'Could not save')}
          />
        </label>
      </fieldset>
      <div className="actions in-card">
        <button type="button" className="button" disabled={sharing.busy} onClick={() => setAsking('new')}>Make a New Code…</button>
        <button type="button" className="button danger" disabled={sharing.busy} onClick={() => setAsking('stop')}>Stop Sharing…</button>
      </div>
      <p className="footnote">You cannot see who has the code. To cut someone off, make a new code and send it to the friends you still want.</p>

      {asking === 'stop' && (
        <ConfirmDialog
          title="Stop sharing your wishlist?"
          confirmLabel="Stop Sharing"
          onCancel={() => setAsking(null)}
          onConfirm={() => {
            setAsking(null);
            void attempt(() => sharing.stop(), 'Could not stop sharing').then(() => toast('Sharing stopped'));
          }}
        >
          The shared copy is deleted, and the code stops working for everyone who has it. Your wishlist stays on this device.
        </ConfirmDialog>
      )}
      {asking === 'new' && (
        <ConfirmDialog
          title="Make a new code?"
          confirmLabel="Make New Code"
          destructive={false}
          onCancel={() => setAsking(null)}
          onConfirm={() => {
            setAsking(null);
            void attempt(() => sharing.newCode(), 'Could not make a new code').then(() => toast('New code made. The old one no longer works'));
          }}
        >
          Friends with the old code lose access. Send the new code to the friends you still want to share with.
        </ConfirmDialog>
      )}
    </Sheet>
  );
}
