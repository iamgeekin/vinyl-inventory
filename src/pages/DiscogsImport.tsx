import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { BackButton, NavBar } from '../components/NavBar';
import { discogsCollection, type CollectionFields, type CollectionItem } from '../discogs/collection';
import { importMissing, planImport, type ImportContext, type ImportItem } from '../discogs/import';
import { useApp } from '../state/AppContext';

interface Account {
  name: string;
  items: CollectionItem[];
  folders: Map<number, string>;
  fields: CollectionFields;
  /** What could not be read, and so is left out of the records. */
  unread: string[];
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;
const releaseUrl = (id: number) => `https://www.discogs.com/release/${id}`;
const PAUSED = 'Discogs asked the app to slow down. Continuing in a minute…';

export function DiscogsImport() {
  const { records, ready, repo, settings, settingsReady } = useApp();
  const token = settings.discogsToken;
  const [account, setAccount] = useState<Account | null>(null);
  // What the user ticked or unticked. Anything else follows the suggestion.
  const [ticked, setTicked] = useState<ReadonlyMap<number, boolean>>(new Map());
  const [busy, setBusy] = useState<'' | 'reading' | 'importing' | 'stopping'>('');
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const abort = useRef<AbortController | null>(null);
  // Leaving the screen stops the work after the record being saved.
  useEffect(() => () => abort.current?.abort(), []);

  const context = useMemo<ImportContext | null>(
    () => (account ? { currency: settings.currency, folders: account.folders, fields: account.fields } : null),
    [account, settings.currency],
  );
  const plan = useMemo(
    () => (account && context ? planImport(account.items, records, context) : null),
    [account, context, records],
  );

  // A record that may already be here under another name starts unticked.
  const isOn = (item: ImportItem) => ticked.get(item.releaseId) ?? !item.similar;
  const chosen = plan?.toImport.filter(isOn) ?? [];
  const copies = chosen.reduce((n, item) => n + item.copies.length, 0);
  const importing = busy === 'importing' || busy === 'stopping';

  const begin = (kind: 'reading' | 'importing') => {
    const controller = (abort.current = new AbortController());
    setBusy(kind);
    setError('');
    return controller.signal;
  };

  const read = async () => {
    const signal = begin('reading');
    setAccount(null);
    setTicked(new Map());
    setStatus('Connecting to Discogs…');
    try {
      const discogs = discogsCollection(token, { onPause: () => setStatus(PAUSED) });
      const name = await discogs.username(signal);
      const items = await discogs.items(name, signal, (page, pages) =>
        setStatus(`Reading your Discogs collection, page ${page} of ${pages}…`),
      );
      setStatus('Reading your folders…');
      // Folders and conditions are extras: without them the records still come across.
      const unread: string[] = [];
      const extra = <T,>(what: string, fallback: T) => (e: unknown) => {
        if (signal.aborted) throw e;
        unread.push(what);
        return fallback;
      };
      const folders = await discogs.folders(name, signal).catch(extra('folder names', new Map<number, string>()));
      const fields = await discogs.fields(name, signal).catch(extra('conditions and notes', {} as CollectionFields));
      setAccount({ name, items, folders, fields, unread });
      setStatus('');
    } catch (e) {
      if (signal.aborted) return;
      setStatus('');
      setError((e as Error).message);
    }
    setBusy('');
  };

  const run = async () => {
    if (!context) return;
    const signal = begin('importing');
    const total = copies;
    setStatus(`Importing 1 of ${total}…`);
    const result = await importMissing(
      chosen,
      context,
      (record) => repo.saveRecord(record, undefined),
      signal,
      (saved) => saved < total && setStatus(`Importing ${saved + 1} of ${total}…`),
    );
    const summary = `Imported ${plural(result.saved, 'record')} from Discogs.`;
    setStatus(signal.aborted ? `Stopped. ${summary}` : summary);
    setError(result.problem);
    setBusy('');
  };

  const stop = () => {
    setBusy('stopping');
    abort.current?.abort();
  };

  const toggle = (item: ImportItem) => setTicked(new Map(ticked).set(item.releaseId, !isOn(item)));
  const tickAll = (on: boolean) => plan && setTicked(new Map(plan.toImport.map((item) => [item.releaseId, on])));

  return (
    <div className="screen">
      <NavBar title="Import from Discogs" leading={<BackButton parent="/settings" />} />
      <div className="page-body">
        <section className="card">
          <p className="muted small">
            Copies the records in your Discogs collection into this app. Nothing on Discogs is changed. Each record comes
            with its artist, title, year, label, catalogue number, format, genres, cover, rating, condition and notes, and
            is tagged with its Discogs folder. Tracklists, countries and barcodes are not part of a Discogs collection
            listing, so they start empty: afterwards, use <Link to="/discogs/refresh">Fill in details</Link> to add them.
            Discogs keeps no price or purchase date.
          </p>
          {repo.kind === 'synced' && (
            <p className="muted small">This collection is synced, so everyone who shares it gets the records you import.</p>
          )}
          {!settingsReady || token ? (
            <button type="button" className="button primary" disabled={!token || !ready || busy !== ''} onClick={read}>
              {account ? 'Read again' : 'Read my Discogs collection'}
            </button>
          ) : (
            <p>Add your Discogs token in <Link to="/settings">Settings</Link> first.</p>
          )}
        </section>

        <p className="status" role="status">{status}</p>
        {error && <p className="error" role="alert">{error}</p>}

        {account && plan && (
          <section className="card">
            <h2>Ready to import</h2>
            <p className="muted small">
              Discogs account: <strong>{account.name}</strong>. {plural(plan.alreadyThere, 'record')} already here.
            </p>
            {account.unread.length > 0 && (
              <p className="muted small">Could not read your {account.unread.join(' or ')}, so those are left out.</p>
            )}
            {plan.notRecords > 0 && (
              <p className="muted small">
                Left out: {plural(plan.notRecords, 'item')} that {plan.notRecords === 1 ? 'is' : 'are'} not vinyl, such as
                CDs and cassettes.
              </p>
            )}
            {plan.toImport.length > 0 ? (
              <>
                <div className="row">
                  <button type="button" className="link" disabled={importing} onClick={() => tickAll(true)}>Select all</button>
                  <button type="button" className="link" disabled={importing} onClick={() => tickAll(false)}>Select none</button>
                </div>
                <ul className="picks">
                  {plan.toImport.map((item) => (
                    <li key={item.releaseId}>
                      <label className="check">
                        <input type="checkbox" checked={isOn(item)} disabled={importing} onChange={() => toggle(item)} />
                        <span>
                          <strong>{item.record.title}</strong>
                          <span className="muted small">
                            {[
                              item.record.artist,
                              item.record.year,
                              item.record.label,
                              item.record.catalogNumber,
                              item.copies.length > 1 && `${item.copies.length} copies`,
                            ]
                              .filter(Boolean)
                              .join(' · ')}
                          </span>
                          {item.similar && (
                            <span className="muted small">Looks like “{item.similar.title}”, already in your collection.</span>
                          )}
                        </span>
                      </label>
                      <a className="small" href={releaseUrl(item.releaseId)} target="_blank" rel="noreferrer" aria-label={`View ${item.record.title} on Discogs`}>View</a>
                    </li>
                  ))}
                </ul>
                {importing ? (
                  <>
                    <button type="button" className="button wide" disabled={busy === 'stopping'} onClick={stop}>
                      {busy === 'stopping' ? 'Stopping…' : 'Stop'}
                    </button>
                    <p className="muted small">Keep this screen open until it finishes.</p>
                  </>
                ) : (
                  <button type="button" className="button primary wide" disabled={!copies || busy !== ''} onClick={run}>
                    {copies ? `Import ${plural(copies, 'record')}` : 'Nothing selected'}
                  </button>
                )}
              </>
            ) : (
              <p>Nothing to import. Every vinyl record in your Discogs collection is already here.</p>
            )}
          </section>
        )}
      </div>
    </div>
  );
}
