import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { BackButton, NavBar } from '../components/NavBar';
import type { VinylRecord } from '../data/types';
import { discogsCollection } from '../discogs/collection';
import { planRefresh, refreshRecords, type RefreshResult } from '../discogs/refresh';
import { isSample } from '../sync/move';
import { useApp } from '../state/AppContext';

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;
const releaseUrl = (id: number) => `https://www.discogs.com/release/${id}`;
const PAUSED = 'Discogs asked the app to slow down. Continuing in a minute…';
/** Discogs allows about one request a second, and each release is one request. */
const SECONDS_EACH = 1.1;

export function DiscogsRefresh() {
  const { records, ready, repo, settings, settingsReady } = useApp();
  const token = settings.discogsToken;
  const [everything, setEverything] = useState(false);
  const [busy, setBusy] = useState<'' | 'running' | 'stopping'>('');
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [failed, setFailed] = useState<RefreshResult['failed']>([]);
  const abort = useRef<AbortController | null>(null);
  // Leaving the screen stops the work after the record being saved.
  useEffect(() => () => abort.current?.abort(), []);

  // What each record is now, so that a change made while this runs is kept.
  const latest = useRef(new Map<string, VinylRecord>());
  useEffect(() => {
    latest.current = new Map(records.map((r) => [r.id, r]));
  }, [records]);

  const plan = useMemo(() => planRefresh(records, everything), [records, everything]);
  const unlinked = useMemo(
    () => records.filter((r) => !r.links.discogsId && !isSample(r) && !r.tracklist.length).length,
    [records],
  );
  const running = busy !== '';
  const minutes = Math.max(1, Math.ceil((plan.toRefresh.length * SECONDS_EACH) / 60));

  const run = async () => {
    const items = plan.toRefresh;
    const total = items.length;
    const controller = (abort.current = new AbortController());
    const { signal } = controller;
    setBusy('running');
    setError('');
    setFailed([]);
    setStatus(`Reading release 1 of ${total}…`);
    const discogs = discogsCollection(token, { onPause: () => setStatus(PAUSED) });
    const result = await refreshRecords(
      items,
      (releaseId) => discogs.release(releaseId, signal),
      (id) => latest.current.get(id),
      (record) => repo.saveRecord(record, undefined),
      signal,
      (done) => done < total && setStatus(`Reading release ${done + 1} of ${total}…`),
    );
    const summary = [
      `Filled in ${plural(result.updated, 'record')}.`,
      result.nothingNew > 0 && `${plural(result.nothingNew, 'record')} had nothing to add on Discogs.`,
    ]
      .filter(Boolean)
      .join(' ');
    setStatus(signal.aborted ? `Stopped. ${summary}` : summary);
    setError(result.problem && `${result.problem} Records already filled in are kept, so running it again carries on.`);
    setFailed(result.failed);
    setBusy('');
  };

  const stop = () => {
    setBusy('stopping');
    abort.current?.abort();
  };

  return (
    <div className="screen">
      <NavBar title="Fill in details" leading={<BackButton parent="/settings" />} />
      <div className="page-body">
        <section className="card">
          <p className="muted small">
            Reads each record's full release from Discogs and adds what the record is missing: the tracklist, and a missing
            country, barcode, label, genre or cover picture. Nothing you entered is replaced or removed, and nothing on
            Discogs is changed.
          </p>
          {repo.kind === 'synced' && (
            <p className="muted small">This collection is synced, so everyone who shares it gets the details.</p>
          )}
          <label className="check">
            <input type="checkbox" checked={everything} disabled={running} onChange={(e) => setEverything(e.target.checked)} />
            <span>Also check records that already have a tracklist</span>
          </label>
          <p className="muted small">That also fills in a missing country, barcode or cover, and reads every linked record again.</p>
        </section>

        {!settingsReady || token ? (
          <section className="card">
            {ready && (
              <>
                <p>
                  {plan.records > 0
                    ? `${plural(plan.records, 'record')} ${everything ? 'linked to Discogs' : 'linked to Discogs without a tracklist'}.`
                    : everything
                      ? 'No records are linked to Discogs.'
                      : 'Every record linked to Discogs already has a tracklist.'}
                </p>
                {plan.records > 0 && !running && (
                  <p className="muted small">
                    {plural(plan.toRefresh.length, 'release')} to read, about {plural(minutes, 'minute')} at the Discogs speed limit.
                    You can stop at any time and carry on later.
                  </p>
                )}
                {unlinked > 0 && !running && (
                  <p className="muted small">
                    {plural(unlinked, 'record')} without a tracklist {unlinked === 1 ? 'has' : 'have'} no Discogs link, so{' '}
                    {unlinked === 1 ? 'it' : 'they'} cannot be filled in here. Link {unlinked === 1 ? 'it' : 'them'} under{' '}
                    <Link to="/discogs">Send to Discogs</Link>.
                  </p>
                )}
              </>
            )}
            {running ? (
              <>
                <button type="button" className="button wide" disabled={busy === 'stopping'} onClick={stop}>
                  {busy === 'stopping' ? 'Stopping…' : 'Stop'}
                </button>
                <p className="muted small">Keep this screen open until it finishes.</p>
              </>
            ) : (
              <button type="button" className="button primary wide" disabled={!ready || plan.records === 0} onClick={run}>
                {plan.records > 0 ? `Fill in ${plural(plan.records, 'record')}` : 'Nothing to fill in'}
              </button>
            )}
          </section>
        ) : (
          <section className="card">
            <p>Add your Discogs token in <Link to="/settings">Settings</Link> first.</p>
          </section>
        )}

        <p className="status" role="status">{status}</p>
        {error && <p className="error" role="alert">{error}</p>}
        {failed.length > 0 && (
          <ul className="stack">
            {failed.map(({ item, message }) => (
              <li key={item.releaseId} className="error small">
                Not filled in: <a href={releaseUrl(item.releaseId)} target="_blank" rel="noreferrer">{item.records[0].title}</a>. {message}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
