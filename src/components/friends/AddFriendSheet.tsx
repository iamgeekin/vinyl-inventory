import { lazy, Suspense, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { checkShareCode, formatShareCode } from '../../friends/code';
import { useFriends } from '../../friends/FriendsContext';
import type { SharedList } from '../../friends/payload';
import { cleanName } from '../../friends/payload';
import { explain } from '../../friends/problems';
import { Sheet } from '../Sheet';
import { CheckIcon, PasteIcon, ScanIcon } from '../Icons';
import { useToast } from '../Toast';
import { CoverStack } from './CoverStack';

const ShareCodeScanner = lazy(() => import('../../scan/ShareCodeScanner'));

const MESSAGES = {
  bad: 'That is not a wishlist code. It starts with WISH and has 20 more letters and numbers.',
  'sync-code': 'That is a sync code, which opens a whole collection. Keep it private. A wishlist code starts with WISH.',
  missing: 'No wishlist has that code. Check it with your friend: they may have stopped sharing or made a new one.',
};

type Lookup =
  | { code: string; status: 'looking' }
  | { code: string; status: 'found'; list: SharedList }
  | { code: string; status: 'missing' }
  | { code: string; status: 'failed'; message: string };

interface Props {
  /** A code or link that came with the page, such as from a friend's link. */
  initialCode?: string;
  /** A friend who made a new code: it takes the place of their old one. */
  replaceId?: string;
  onClose: () => void;
}

/** Adds a friend's wishlist from its code, a link, or a scan of its QR code. */
export function AddFriendSheet({ initialCode = '', replaceId, onClose }: Props) {
  const { friends, look, add, recode } = useFriends();
  const navigate = useNavigate();
  const toast = useToast();
  const replacing = friends.find((f) => f.id === replaceId);
  const [text, setText] = useState(initialCode);
  const [scanning, setScanning] = useState(false);
  const [lookup, setLookup] = useState<Lookup>();
  const [typedName, setTypedName] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [saving, setSaving] = useState(false);
  const fromLink = Boolean(initialCode) && !replaceId;

  const check = checkShareCode(text);
  const code = check.kind === 'wishlist' ? check.code : '';
  const have = code ? friends.find((f) => f.code === code && f.id !== replaceId) : undefined;

  // Looks the code up as soon as it is whole.
  useEffect(() => {
    if (!code || have) {
      setLookup(undefined);
      return;
    }
    let live = true;
    setLookup({ code, status: 'looking' });
    look(code).then(
      (looked) => live && setLookup(looked.state === 'ok' ? { code, status: 'found', list: looked.list } : { code, status: 'missing' }),
      (e: Error) => live && setLookup({ code, status: 'failed', message: explain(e) }),
    );
    return () => {
      live = false;
    };
  }, [code, have, look, attempt]);

  const found = lookup?.code === code && lookup.status === 'found' ? lookup : undefined;
  const name = typedName ?? replacing?.name ?? found?.list.name ?? '';

  const paste = async () => {
    try {
      setText(await navigator.clipboard.readText());
    } catch {
      toast('Could not read the clipboard. Press and hold in the field to paste.');
    }
  };

  const submit = async () => {
    if (!found || saving) return;
    setSaving(true);
    try {
      if (replacing) {
        await recode(replacing.id, found.code, found.list);
        toast(`${replacing.name}’s new code is saved`);
        onClose();
      } else {
        const friend = await add(found.code, name, found.list);
        onClose();
        navigate(`/friend/${friend.id}`);
      }
    } catch (e) {
      toast(`Could not add it: ${explain(e)}`);
      setSaving(false);
    }
  };

  const problem = have
    ? null
    : check.kind === 'bad' || check.kind === 'sync-code'
      ? MESSAGES[check.kind]
      : lookup?.status === 'missing'
        ? MESSAGES.missing
        : lookup?.status === 'failed'
          ? lookup.message
          : null;

  // A link that found its list needs nothing typed.
  const showEntry = !(fromLink && found);

  return (
    <Sheet
      title={replacing ? 'New Code' : fromLink && found ? 'Add Wishlist' : 'Add Friend’s Wishlist'}
      cancelLabel={fromLink && found ? 'Not Now' : 'Cancel'}
      confirmLabel="Add"
      confirmDisabled={!found || saving}
      changed={false}
      onSubmit={submit}
      onClose={onClose}
    >
      {showEntry && (
        <>
          <p className="small muted">
            {replacing
              ? `${replacing.name} may have made a new code. Paste it, or scan the QR code on their screen.`
              : 'Paste the code or link your friend sent you, or scan their QR code.'}
          </p>
          {scanning ? (
            <>
              <Suspense fallback={<p className="muted">Loading the scanner…</p>}>
                <ShareCodeScanner onFound={(found) => { setText(formatShareCode(found)); setScanning(false); }} />
              </Suspense>
              <button type="button" className="button" onClick={() => setScanning(false)}>Stop camera</button>
            </>
          ) : (
            <>
              <fieldset>
                <legend className="sr-only">Wishlist code</legend>
                <label className="field">
                  <span>Code or link</span>
                  <textarea
                    rows={2}
                    placeholder="WISH-…"
                    value={text}
                    autoComplete="off"
                    autoCapitalize="characters"
                    spellCheck={false}
                    onChange={(e) => setText(e.target.value)}
                  />
                </label>
              </fieldset>
              <div className="row two">
                <button type="button" className="button flex" onClick={paste}><PasteIcon />Paste</button>
                <button type="button" className="button flex" onClick={() => setScanning(true)}><ScanIcon />Scan QR Code</button>
              </div>
            </>
          )}
        </>
      )}

      <div className="lookup" aria-live="polite">
        {lookup?.status === 'looking' && (
          <p className="sync-line" role="status"><span><span className="spin" aria-hidden="true" />Looking for that wishlist…</span></p>
        )}
        {problem && <p className="error" role="alert">{problem}</p>}
        {lookup?.status === 'failed' && (
          <button type="button" className="button wide" onClick={() => setAttempt((n) => n + 1)}>Try Again</button>
        )}
        {have && (
          <>
            <p className="error" role="alert">You already have {have.name}’s wishlist.</p>
            <button type="button" className="button wide" onClick={() => { onClose(); navigate(`/friend/${have.id}`); }}>Open {have.name}’s Wishlist</button>
          </>
        )}
        {found && (
          <>
            <section className="card found" aria-label="Wishlist found">
              <p className="match-flag" role="status">
                <CheckIcon />
                <span>{fromLink ? `${found.list.name} shared a wishlist with you` : 'Wishlist found'}</span>
              </p>
              <div className="match-row">
                <CoverStack wishes={found.list.wishes} />
                <div>
                  <p className="result-title">{found.list.name}’s wishlist</p>
                  <p className="muted small">{found.list.wishes.length} {found.list.wishes.length === 1 ? 'wish' : 'wishes'}</p>
                </div>
              </div>
            </section>
            {!replacing && (
              <>
                <fieldset>
                  <legend className="sr-only">Name</legend>
                  <label className="field">
                    <span>Name</span>
                    <input value={name} maxLength={40} autoComplete="off" onChange={(e) => setTypedName(e.target.value)} />
                  </label>
                </fieldset>
                <p className="footnote">
                  Only you see this name. {cleanName(found.list.name)}’s list is read-only and updates each time you open it.
                </p>
              </>
            )}
          </>
        )}
      </div>

      {showEntry && !scanning && (
        <p className="footnote">A link opens in Safari, even if you use the app from your Home Screen. If it does, copy the link and paste it here.</p>
      )}
    </Sheet>
  );
}
