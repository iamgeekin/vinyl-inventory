import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Link, useParams } from 'react-router-dom';
import { Cover } from '../components/Cover';
import { FlipIcon, PlayIcon, SpeakerIcon, SpeakerOffIcon } from '../components/Icons';
import { BackButton } from '../components/NavBar';
import type { VinylRecord } from '../data/types';
import type { Song } from '../preview/match';
import { albumPreviews } from '../preview/previews';
import { usePlayer } from '../preview/usePlayer';
import { useApp } from '../state/AppContext';
import { useCoverTheme } from '../theme/ThemeContext';
import { PHONE_LANDSCAPE, useMediaQuery } from '../theme/useMediaQuery';
import { useRecordColors } from '../theme/useRecordColors';
import { Disc } from '../turntable/Disc';
import { clock, recordSides, sideLetter, trackAt, trackRings, type Side } from '../turntable/model';
import { soundNote } from '../turntable/sound';
import { useTurntable, type Sound, type View } from '../turntable/useTurntable';

const clamp = (v: number, low: number, high: number) => Math.max(low, Math.min(high, v));

/** The line under the title that says what to do next, or what is playing. */
function hintFor(view: View, side: Side, sides: Side[], record: VinylRecord): ReactNode {
  if (view.notice) return view.notice;
  if (view.placement !== 'platter') return 'Drag the disc onto the turntable';
  if (view.mode === 'held') return view.over ? `Let go to play from ${clock(view.elapsed)}` : 'Swing the needle over the record';
  if (view.mode === 'down') {
    return (
      <>
        <span className="tt-playing"><PlayIcon /></span>
        {trackAt(side, view.elapsed)?.title ?? record.title}
      </>
    );
  }
  if (view.done) {
    return sides.length > 1
      ? `End of ${side.label}. Turn it over`
      : 'End of side. Drag the needle to replay';
  }
  return 'Now drag the needle onto the record';
}

function Player({ record }: { record: VinylRecord }) {
  const sideways = useMediaQuery(PHONE_LANDSCAPE);
  const reduced = useMediaQuery('(prefers-reduced-motion: reduce)');
  const sides = useMemo(() => recordSides(record), [record]);
  const player = usePlayer();
  const [muted, setMuted] = useState(false);
  // The previews are looked up while the disc is being placed, so that they are ready for the needle.
  const [lookup, setLookup] = useState<{ state: 'loading' | 'done' | 'failed'; songs: (Song | null)[] }>({ state: 'loading', songs: [] });
  useEffect(() => {
    let live = true;
    albumPreviews(record).then(
      (found) => live && setLookup({ state: 'done', songs: found.songs }),
      () => live && setLookup({ state: 'failed', songs: [] }),
    );
    return () => {
      live = false;
    };
  }, [record]);

  // The turntable calls these straight from a finger lifting, which is when a phone allows sound to start.
  const now = useRef({ lookup, muted, player });
  const sound = useMemo<Sound>(() => ({
    start(track, speed) {
      const { lookup: found, muted: off, player: p } = now.current;
      const url = found.songs[track]?.previewUrl;
      if (speed !== 1 || off || !url) p.stop();
      else p.start(track, url);
    },
    stop: () => now.current.player.stop(),
  }), []);
  const { view, side, refs, actions } = useTurntable(sides, reduced, sound);
  now.current = { lookup, muted, player };
  const rings = useMemo(() => trackRings(side), [side]);
  const mark = sideLetter(side);
  const another = sides[(view.sideIndex + 1) % sides.length];

  // Previews that arrive after the needle came down start then.
  useEffect(() => {
    if (lookup.state !== 'done' || view.mode !== 'down' || view.speed !== 1 || muted || player.index !== null) return;
    const track = trackAt(side, view.elapsed);
    if (track) sound.start(track.index, 1);
    // Only when the search finishes; the clock moves on without it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lookup.state]);

  const stageRef = useRef<HTMLDivElement>(null);
  const zoneRef = useRef<HTMLDivElement>(null);
  const [pulled, setPulled] = useState(false);

  // The disc slides out of the sleeve once the page is up.
  useEffect(() => {
    const frame = requestAnimationFrame(() => setPulled(true));
    return () => cancelAnimationFrame(frame);
  }, []);

  // The turntable is as big as the screen allows, and the sleeve takes what is left beside or above it.
  useLayoutEffect(() => {
    const stage = stageRef.current;
    const zone = zoneRef.current;
    if (!stage || !zone) return;
    const fit = () => {
      const w = stage.clientWidth;
      const h = stage.clientHeight;
      // Upright on a short phone the turntable gives up a little, so that the sleeve is still big enough to see.
      const deck = sideways ? Math.min(h, w * 0.58) : Math.min(w, h * (h < 640 ? 0.48 : 0.52));
      stage.style.setProperty('--d', `${Math.round(clamp(deck, 170, 420))}px`);
      stage.style.setProperty('--s', `${Math.round(clamp(Math.min(zone.clientHeight - 26, zone.clientWidth / 1.55), 88, 200))}px`);
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(stage);
    observer.observe(zone);
    return () => observer.disconnect();
  }, [sideways]);

  const { placement, mode } = view;
  // At the end of a side the obvious next thing is to turn the record over.
  const flipFirst = placement === 'platter' && sides.length > 1 && view.done;
  const underNeedle = trackAt(side, view.elapsed);
  const note = mode !== 'down' ? '' : soundNote({
    speed: view.speed,
    muted,
    hasTracks: side.tracks.length > 0,
    lookup: lookup.state,
    hasPreview: !!(underNeedle && lookup.songs[underNeedle.index]),
    clip: underNeedle && player.index === underNeedle.index && player.status !== 'idle' ? player.status : 'none',
    online: navigator.onLine,
  });

  /** The speaker: sound off and on, and a way to start a clip that the phone would not start by itself. */
  const toggleSound = () => {
    const track = underNeedle?.index;
    if (!muted && mode === 'down' && player.status === 'paused' && track !== undefined) return sound.start(track, view.speed);
    if (!muted) {
      setMuted(true);
      return player.stop();
    }
    setMuted(false);
    const url = track === undefined ? undefined : lookup.songs[track]?.previewUrl;
    if (mode === 'down' && view.speed === 1 && track !== undefined && url) player.start(track, url);
  };
  const phase = placement !== 'platter' ? 'place' : mode === 'down' ? 'playing' : view.done ? 'done' : 'needle';
  const where = [record.artist, record.year].filter(Boolean).join(' · ');
  const editionLine = [record.edition.name, record.edition.color].filter(Boolean).join(' · ');
  const time = placement === 'platter' ? `${side.label} · ${clock(view.elapsed)} / ${side.known ? '' : '~'}${clock(side.seconds)}` : '';
  const announcement = mode === 'down' ? `Playing ${underNeedle?.title ?? record.title}. ${note}` : placement === 'platter' ? `The record is on the turntable, ${side.label} up` : '';

  const flyer = placement === 'carried' && createPortal(
    <div ref={refs.flyerRef} className="tt-flyer" style={{ width: view.flyWidth, height: view.flyWidth }}>
      <Disc record={record} rings={rings} angle={view.flyAngle} mark={mark} />
    </div>,
    document.body,
  );

  return (
    <div className={sideways ? 'screen tt sideways' : 'screen tt'}>
      <header className="tt-head">
        <BackButton parent={`/record/${record.id}`} />
        <h2>Turntable</h2>
        <button type="button" className="round-button" aria-label="Sound" aria-pressed={!muted} onClick={toggleSound}>
          {muted ? <SpeakerOffIcon /> : <SpeakerIcon />}
        </button>
        <button type="button" className="button tt-speed" aria-pressed={view.speed !== 1} onClick={actions.toggleSpeed}
          title="Plays the side faster, so that you can watch the arm travel. Sound is off at that speed.">
          Speed {view.speed}×
        </button>
      </header>

      <div className="tt-stage" ref={stageRef} data-phase={phase}>
        <section className="tt-picker">
          <div className="tt-zone" ref={zoneRef}>
            <div className="tt-sleeve-wrap">
              <div className="tt-sleeve">
                <div className={`tt-sleeve-disc${pulled ? ' is-out' : ''}${placement === 'sleeve' ? '' : ' is-away'}`}
                  ref={refs.sleeveDiscRef} onPointerDown={actions.grabDisc}>
                  <Disc record={record} rings={rings} mark={mark} />
                </div>
                <div className="tt-cover">
                  <Cover record={record} />
                  {placement !== 'sleeve' && <span className="tt-badge">On the turntable</span>}
                </div>
              </div>
            </div>
          </div>

          <div className="tt-info">
            <h1>{record.title}</h1>
            <p className="muted tt-where">{where}{editionLine && <> · <span className="accent">{editionLine}</span></>}</p>
            <div className="tt-hint"><span>{hintFor(view, side, sides, record)}</span><span>{time}</span></div>
            <span className="tt-bar"><i ref={refs.barRef} /></span>
            <p className="tt-sound muted small">{note}</p>
          </div>
          <div className="tt-actions">
            {placement === 'platter' && sides.length > 1 && (
              <button type="button" className={flipFirst ? 'button primary' : 'button'} onClick={actions.flip} disabled={view.flipping || mode === 'held'}>
                <FlipIcon />
                Flip to {another.label}
              </button>
            )}
            <button type="button" className={flipFirst ? 'button' : 'button primary'} onClick={placement === 'platter' ? actions.putBack : actions.placeByHand} disabled={placement === 'carried' || view.flipping}>
              {placement === 'platter' ? 'Put back in sleeve' : 'Place on turntable'}
            </button>
          </div>
        </section>

        <section className="tt-deck" ref={refs.deckRef} aria-label="Turntable">
          <div className="tt-plinth" />
          <div className="tt-platter" />
          <div className="tt-mat"><span>Place<br />record</span></div>
          <div className="tt-target" />
          <div className="tt-onplatter" ref={refs.platterRef} onClick={() => mode === 'rest' && actions.putBack()}>
            {placement === 'platter' && <Disc record={record} rings={rings} spinRef={refs.spinRef} mark={mark} />}
          </div>
          <div className="tt-spindle" />
          <div className="tt-rest" />
          <div className="tt-led"><i />33⅓</div>
          <div className="tt-knob" />
          {view.ripple && <div key={view.ripple.id} className="tt-ripple" style={{ left: `${view.ripple.x}%`, top: `${view.ripple.y}%` }} />}
          <div className="tt-arm-shadow" ref={refs.armShadowRef}>
            <div className="tt-arm" ref={refs.armRef} onPointerDown={actions.grabArm}>
              <svg viewBox="0 0 100 100">
                <defs>
                  <linearGradient id="tt-tube" x1="0" x2="1"><stop offset="0" stopColor="#9ea1a8" /><stop offset=".45" stopColor="#f1f2f4" /><stop offset="1" stopColor="#7d8088" /></linearGradient>
                  <linearGradient id="tt-weight" x1="0" x2="1"><stop offset="0" stopColor="#3a3c42" /><stop offset=".4" stopColor="#8d9098" /><stop offset="1" stopColor="#2c2e33" /></linearGradient>
                </defs>
                <rect x="86.2" y="1.4" width="7.6" height="11" rx="2" fill="url(#tt-weight)" />
                <rect x="89" y="11" width="2" height="6" fill="#80838b" />
                <rect x="88.9" y="14" width="2.2" height="52" rx="1.1" fill="url(#tt-tube)" />
                <path d="M86.4 64.5h7.2l-.8 8.5-2.8 4.2-2.8-4.2z" fill="url(#tt-tube)" stroke="#6c6f77" strokeWidth=".35" />
                <path d="M93.4 67.5q4.2 1.2 3.6 5.6" fill="none" stroke="#b9bcc3" strokeWidth="1.1" strokeLinecap="round" />
                <rect x="87.5" y="71" width="5" height="5.2" rx="1" fill="#25262b" />
                <circle cx="90" cy="76" r=".85" fill="#f0c36a" />
                <circle className="tt-pulse" cx="90" cy="76" r="8" />
                <g tabIndex={0} role="button" aria-label="Tonearm. Drag it onto the record, or press Enter to drop or lift the needle." onKeyDown={actions.armKey}>
                  <path className="tt-grab" d="M90 18V70" strokeWidth="9" strokeLinecap="round" />
                  <circle className="tt-grab" cx="90" cy="71" r="9.5" />
                  <circle className="tt-focus-ring" cx="90" cy="71" r="10.5" />
                </g>
              </svg>
            </div>
          </div>
          <svg className="tt-hub" viewBox="0 0 100 100" aria-hidden="true">
            <circle cx="90" cy="16" r="7.4" fill="url(#tt-weight)" stroke="#9a9da4" strokeWidth=".5" />
            <circle cx="90" cy="16" r="4.2" fill="#d9dbe0" stroke="#6e717a" strokeWidth=".35" />
            <circle cx="90" cy="16" r="1.5" fill="#2c2e33" />
          </svg>
        </section>
      </div>

      <p className="sr-only" role="status">{announcement}</p>
      {flyer}
    </div>
  );
}

/** The record page's turntable: one record, its disc, and a needle to drop. */
export function Turntable() {
  const { id } = useParams();
  const { records, ready } = useApp();
  const record = records.find((r) => r.id === id);
  useCoverTheme(useRecordColors(record));

  if (!record) {
    return (
      <div className="screen">
        <div className="empty">
          <p className="muted">{ready ? 'That record is not in your collection.' : 'Loading…'}</p>
          <Link className="button" to="/">Back to shelf</Link>
        </div>
      </div>
    );
  }
  return <Player key={record.id} record={record} />;
}
