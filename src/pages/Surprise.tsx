import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CoverImage, loadCover } from '../components/Cover';
import { CloseIcon, PlayIcon, ShuffleIcon } from '../components/Icons';
import { allGenres, filterRecords } from '../data/sort';
import type { VinylRecord } from '../data/types';
import { REEL_COUNT, deal, firstShown, pickWinner } from '../randomizer/model';
import { useReels } from '../randomizer/useReels';
import { useApp } from '../state/AppContext';
import { useCoverTheme } from '../theme/ThemeContext';
import { useMediaQuery } from '../theme/useMediaQuery';
import { useRecordColors } from '../theme/useRecordColors';

type Phase = 'idle' | 'spin' | 'done';
const NONE = Array<boolean>(REEL_COUNT).fill(false);

/** Resolves once a picture can be drawn, or has failed to load: either way, the reels need not wait longer. */
function drawn(src: string): Promise<void> {
  if (!src) return Promise.resolve();
  const image = new Image();
  image.referrerPolicy = 'no-referrer';
  image.src = src;
  return image.decode().catch(() => undefined);
}

/** Waits for `work`, but no longer than `ms`. */
const within = (ms: number, work: Promise<unknown>) => Promise.race([work, new Promise((done) => setTimeout(done, ms))]);

/** One reel: a loop of sleeves of which the window shows a third of the width. */
function Reel({ index, strip, srcs, stopped, reelRef }: {
  index: number;
  strip: VinylRecord[];
  srcs: Record<string, string>;
  stopped: boolean;
  reelRef: (element: HTMLElement | null) => void;
}) {
  return (
    <div className="reel" ref={reelRef} data-stopped={stopped || undefined}>
      <div className="reel-strip">
        {/* Drawn twice, so that the loop can wrap round without a seam. */}
        {[...strip, ...strip].map((record, i) => (
          <div className="reel-tile" key={i}>
            <div className="reel-art" style={{ marginLeft: `${-index * 100}%` }}>
              <CoverImage src={srcs[record.id] ?? ''} title={record.title} artist={record.artist} color={record.spineColor} alt="" eager />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Three reels that each show a slice of a cover. When they stop, the slices line up into the record to play. */
export function Surprise() {
  const { records, ready, repo } = useApp();
  const navigate = useNavigate();
  const reduced = useMediaQuery('(prefers-reduced-motion: reduce)');
  const reels = useReels(reduced);

  const [genre, setGenre] = useState('');
  const genres = useMemo(() => allGenres(records), [records]);
  const genreCounts = useMemo(() => new Map(genres.map((g) => [g, records.filter((r) => r.genres.includes(g)).length])), [genres, records]);
  const pool = useMemo(() => filterRecords(records, { genre, specialOnly: false }), [records, genre]);

  const [phase, setPhase] = useState<Phase>('idle');
  /** What each reel is made of, and what each is showing now. */
  const [strips, setStrips] = useState<VinylRecord[][]>([]);
  const [shown, setShown] = useState<VinylRecord[]>([]);
  const [winner, setWinner] = useState<VinylRecord>();
  const [stopped, setStopped] = useState(NONE);
  const [pulled, setPulled] = useState(false);
  const [pull, setPull] = useState<{ targets: number[] }>();
  const [srcs, setSrcs] = useState<Record<string, string>>({});

  const alive = useRef(true);
  const chosen = useRef<VinylRecord | undefined>(undefined);
  const last = useRef<string | undefined>(undefined);
  const covers = useRef(new Map<string, Promise<string>>());

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  /** Fetches the pictures and has them ready to draw, so that no reel spins past a blank sleeve. */
  const fetchCovers = useCallback(
    (list: VinylRecord[]) =>
      Promise.all(
        list.map((record) => {
          let job = covers.current.get(record.id);
          if (!job) {
            job = loadCover(repo, record).then(async (src) => {
              await drawn(src);
              return src;
            });
            covers.current.set(record.id, job);
          }
          return job.then((src) => [record.id, src] as const);
        }),
      ).then((found) => {
        if (alive.current) setSrcs((current) => ({ ...current, ...Object.fromEntries(found) }));
      }),
    [repo],
  );

  /** Lays the reels out afresh, each on a different record from the pool. */
  const lay = useCallback((from: VinylRecord[]) => {
    const start = firstShown(from);
    setShown(start);
    setStrips(start.map((record) => [record]));
    setWinner(undefined);
    setStopped(NONE);
    setPull(undefined);
    setPhase('idle');
  }, []);

  useEffect(() => {
    if (ready && shown.length === 0 && pool.length > 0) lay(pool);
  }, [ready, shown.length, pool, lay]);

  useEffect(() => {
    void fetchCovers(strips.flat());
  }, [strips, fetchCovers]);

  // Whenever the reels are rebuilt, each goes back to the start of its loop.
  useLayoutEffect(() => {
    reels.rest(strips.map((strip) => strip.length));
  }, [strips, reels.rest]);

  // The pull itself, once the reels hold what they will stop on.
  useLayoutEffect(() => {
    if (!pull) return;
    reels.run({
      targets: pull.targets,
      lengths: strips.map((strip) => strip.length),
      onStop: (reel) => setStopped((current) => current.map((on, i) => on || i === reel)),
      onDone: () => {
        const picked = chosen.current;
        if (!picked) return;
        setShown(Array(REEL_COUNT).fill(picked));
        setWinner(picked);
        setPhase('done');
      },
    });
    // Only a new pull starts the reels; the strips are what that pull was dealt.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pull]);

  const spin = async () => {
    if (phase === 'spin' || pool.length === 0) return;
    const next = pickWinner(pool, last.current);
    if (!next) return;
    last.current = next.id;
    const dealt = deal(pool, shown, next);
    setPhase('spin');
    setStopped(NONE);
    setPulled(true);
    setTimeout(() => alive.current && setPulled(false), 320);
    await within(1500, fetchCovers(dealt.strips.flat()));
    if (!alive.current) return;
    chosen.current = next;
    setStrips(dealt.strips);
    setPull({ targets: dealt.targets });
  };

  const close = () => (history.state?.idx > 0 ? navigate(-1) : navigate('/', { replace: true }));

  // The page keeps to the neutral colours while the reels turn, then takes on the record's own.
  const colors = useRecordColors(phase === 'done' ? winner : undefined);
  useCoverTheme(phase === 'done' ? colors : null);

  const head = (
    <header className="surprise-head">
      <button type="button" className="round-button" aria-label="Close" onClick={close}>
        <CloseIcon />
      </button>
      <h1>Surprise me</h1>
      <div className="end">
        {genres.length > 0 && (
          <select
            className="chip"
            aria-label="Pick from"
            value={genre}
            disabled={phase === 'spin'}
            onChange={(e) => {
              setGenre(e.target.value);
              lay(filterRecords(records, { genre: e.target.value, specialOnly: false }));
            }}
          >
            <option value="">All records ({records.length})</option>
            {genres.map((g) => (
              <option key={g} value={g}>{g} ({genreCounts.get(g)})</option>
            ))}
          </select>
        )}
      </div>
    </header>
  );

  if (!ready) {
    return (
      <div className="screen">
        <p className="empty muted" role="status">Loading your shelf…</p>
      </div>
    );
  }
  if (records.length === 0) {
    return (
      <div className="screen surprise">
        {head}
        <div className="empty">
          <h2>Nothing to pick from yet</h2>
          <p className="muted">Add a few records, then come back for a surprise.</p>
          <Link className="button primary" to="/add">Add a record</Link>
        </div>
      </div>
    );
  }

  const landed = phase === 'done' && winner;
  const kind = [winner?.genres[0], winner?.edition.isSpecial && winner.edition.name].filter(Boolean).join(' · ');
  const status = landed ? `Landed on ${winner.title} by ${winner.artist}` : phase === 'spin' ? 'Spinning the reels' : '';

  return (
    <div className="screen surprise" data-state={phase}>
      <svg width="0" height="0" aria-hidden="true" style={{ position: 'absolute' }}>
        <filter id="reel-blur" x="0" y="-20%" width="100%" height="140%">
          <feGaussianBlur stdDeviation="0 8" />
        </filter>
      </svg>
      {head}

      <div className="machine-wrap" data-pulled={pulled || undefined}>
        <div className="machine">
          <div className="lamps" aria-hidden="true">
            {stopped.map((on, i) => (
              <span key={i} className={`lamp${on ? ' is-on' : ''}`} />
            ))}
          </div>
          <div className="reels">
            {strips.map((strip, i) => (
              <Reel key={i} index={i} strip={strip} srcs={srcs} stopped={stopped[i]} reelRef={reels.ref(i)} />
            ))}
          </div>
        </div>
        {/* The lever is for the fingers; the button below does the same for everyone else. */}
        <button type="button" className="lever" tabIndex={-1} aria-hidden="true" disabled={phase === 'spin'} onClick={spin}>
          <span className="lever-knob" />
        </button>
      </div>

      <div className={`surprise-text${landed ? ' is-result' : ''}`}>
        {landed ? (
          <>
            <p className="eyebrow">Tonight's record</p>
            <h2>{winner.title}</h2>
            <p>{[winner.artist, winner.year].filter(Boolean).join(' · ')}</p>
            {kind && <p className="muted small">{kind}</p>}
          </>
        ) : (
          <p className="muted">
            {phase === 'spin'
              ? 'The reels are rolling…'
              : pool.length === 1
                ? 'Only one record to pick from. Pull the lever anyway.'
                : 'Three reels, one record. Pull the lever to line it up.'}
          </p>
        )}
      </div>

      <div className="surprise-actions">
        {landed ? (
          <>
            <button type="button" className="button" onClick={spin}>Pull again</button>
            <Link className="button primary" to={`/record/${winner.id}/play`}>
              <PlayIcon /> Play it
            </Link>
          </>
        ) : (
          <button type="button" className="button primary wide" disabled={phase === 'spin'} onClick={spin}>
            <ShuffleIcon /> {phase === 'spin' ? 'Rolling…' : 'Pull the lever'}
          </button>
        )}
      </div>
      <p className="sr-only" role="status">{status}</p>
    </div>
  );
}
