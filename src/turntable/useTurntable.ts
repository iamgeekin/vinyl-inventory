import { useCallback, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent as ReactPointer } from 'react';
import { flushSync } from 'react-dom';
import {
  ARM_MAX, ARM_MIN, RECORD_RADIUS, SPIN_SPEED, SPINDLE, angleAtProgress, armAngleToward, needleAt, onRecord, progressAt, trackAt,
  type Side,
} from './model';

/**
 * What the turntable asks of the sound. `start` is called straight from the finger's
 * lifting, which is how a phone agrees to play it, and again when the needle crosses
 * into the next track. `speed` is how fast the side is being played.
 */
export interface Sound {
  start: (track: number, speed: number) => void;
  stop: () => void;
}

/** Where the disc is: in its sleeve, in your hand or on its way, or on the spindle. */
export type Placement = 'sleeve' | 'carried' | 'platter';
/** The arm: at rest, in your hand, with the needle down, or swinging back to rest. */
export type ArmMode = 'rest' | 'held' | 'down' | 'home';

export interface View {
  placement: Placement;
  mode: ArmMode;
  /** Whether the needle, in your hand, is over the grooves. */
  over: boolean;
  /** Whole seconds into the side. */
  elapsed: number;
  /** The side has played to its end. */
  done: boolean;
  speed: 1 | 30;
  /** What a disc in the air is drawn at: its width, and how far it has turned. */
  flyWidth: number;
  flyAngle: number;
  ripple: { id: number; x: number; y: number } | null;
  notice: string;
  /** Which side of the record is up. */
  sideIndex: number;
  /** The record is being turned over. */
  flipping: boolean;
}

const clamp = (v: number, low: number, high: number) => Math.max(low, Math.min(high, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const vibrate = (ms: number) => {
  if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.(ms);
};

interface Flyer { x: number; y: number; s: number; d: number }
const flyerCss = (f: Flyer) => `translate(${f.x - f.d / 2}px, ${f.y - f.d / 2}px) scale(${f.s})`;

/**
 * Everything that moves on the turntable. The things that must run smoothly (the disc in
 * your hand, the arm, the spin) are set straight on their elements; only what the words
 * on the screen depend on goes through React.
 */
export function useTurntable(sides: Side[], reduced: boolean, sound: Sound) {
  const deckRef = useRef<HTMLDivElement>(null);
  const sleeveDiscRef = useRef<HTMLDivElement>(null);
  const platterRef = useRef<HTMLDivElement>(null);
  const spinRef = useRef<HTMLElement>(null);
  const armRef = useRef<HTMLDivElement>(null);
  const armShadowRef = useRef<HTMLDivElement>(null);
  const flyerRef = useRef<HTMLDivElement>(null);
  const barRef = useRef<HTMLSpanElement>(null);

  const [view, setView] = useState<View>({
    placement: 'sleeve', mode: 'rest', over: false, elapsed: 0, done: false, speed: 1, flyWidth: 0, flyAngle: 0, ripple: null, notice: '',
    sideIndex: 0, flipping: false,
  });
  const side = sides[view.sideIndex] ?? sides[0];
  const m = useRef({ ...view, angle: 0, omega: 0, p: 0, arm: 0, track: -1 });
  const flyer = useRef<Flyer>({ x: 0, y: 0, s: 1, d: 1 });
  const latest = useRef({ side, sides, reduced, sound });
  latest.current = { side, sides, reduced, sound };
  const trackAtTime = (seconds: number) => trackAt(latest.current.side, seconds)?.index ?? -1;
  const timers = useRef({ glide: 0, home: 0, notice: 0, ripple: 0 });
  const alive = useRef(true);

  const set = useCallback((patch: Partial<View>) => {
    Object.assign(m.current, patch);
    setView((v) => ({ ...v, ...patch }));
  }, []);

  /* ---------- The disc in the air ---------- */
  const paintFlyer = () => {
    if (flyerRef.current) flyerRef.current.style.transform = flyerCss(flyer.current);
  };
  // The disc is drawn as soon as it exists.
  useLayoutEffect(paintFlyer, [view.placement, view.flyWidth]);

  async function fly(to: Partial<Flyer>, ms = 320, { fade = false, easing = 'cubic-bezier(.2,.9,.25,1.12)' } = {}) {
    const el = flyerRef.current;
    if (!el) return;
    const from = { ...flyer.current };
    const end = { ...from, ...to };
    const a = el.animate(
      [{ transform: flyerCss(from), opacity: 1 }, { transform: flyerCss(end), opacity: fade ? 0 : 1 }],
      { duration: latest.current.reduced ? 0 : ms, easing, fill: 'forwards' },
    );
    try {
      await a.finished;
    } catch {
      return;
    }
    flyer.current = end;
    paintFlyer();
    a.cancel();
  }

  const deckClass = (name: string, on: boolean) => deckRef.current?.classList.toggle(name, on);
  const platter = () => {
    const r = deckRef.current!.getBoundingClientRect();
    return { x: r.left + (r.width * SPINDLE[0]) / 100, y: r.top + (r.height * SPINDLE[1]) / 100, d: (r.width * RECORD_RADIUS * 2) / 100 };
  };
  const sleeveDisc = () => {
    const b = sleeveDiscRef.current!.getBoundingClientRect();
    return { x: b.left + b.width / 2, y: b.top + b.height / 2, d: b.width };
  };
  const setBar = (p: number) => barRef.current?.style.setProperty('--p', p.toFixed(4));

  /* ---------- The arm ---------- */
  const setArm = (angle: number) => {
    m.current.arm = angle;
    if (armRef.current) armRef.current.style.rotate = `${angle}deg`;
  };
  const currentArm = () => parseFloat(getComputedStyle(armRef.current!).rotate) || 0;
  const lifted = (on: boolean) => {
    armRef.current?.classList.toggle('is-lifted', on);
    armShadowRef.current?.classList.toggle('is-lifted', on);
  };
  function glide(angle: number, ms: number) {
    const arm = armRef.current!;
    clearTimeout(timers.current.glide);
    arm.style.setProperty('--glide', `${ms}ms`);
    arm.classList.add('is-gliding');
    setArm(angle);
    timers.current.glide = window.setTimeout(() => arm.classList.remove('is-gliding'), ms + 60);
  }
  function stopGlide() {
    clearTimeout(timers.current.glide);
    clearTimeout(timers.current.home);
    const now = currentArm();
    armRef.current?.classList.remove('is-gliding');
    setArm(now);
  }
  const tell = (text: string) => {
    clearTimeout(timers.current.notice);
    set({ notice: text });
    timers.current.notice = window.setTimeout(() => alive.current && set({ notice: '' }), 2400);
  };

  /** Lifts the needle and carries the arm back to its rest. */
  function home(ms = 900) {
    latest.current.sound.stop();
    set({ mode: 'home' });
    lifted(true);
    glide(0, ms);
    clearTimeout(timers.current.home);
    timers.current.home = window.setTimeout(() => {
      armRef.current?.classList.remove('is-gliding');
      if (!alive.current || m.current.mode !== 'home') return;
      lifted(false);
      set({ mode: 'rest' });
    }, ms + 40);
  }

  function drop() {
    const [x, y] = needleAt(m.current.arm);
    lifted(false);
    set({ mode: 'down', done: false, ripple: { id: Date.now(), x, y } });
    // The track under the needle, from the moment it lands.
    m.current.track = trackAtTime(m.current.p * latest.current.side.seconds);
    if (m.current.track >= 0) latest.current.sound.start(m.current.track, m.current.speed);
    clearTimeout(timers.current.ripple);
    timers.current.ripple = window.setTimeout(() => alive.current && set({ ripple: null }), 900);
    if (!latest.current.reduced) platterRef.current?.animate([{ transform: 'scale(1)' }, { transform: 'scale(.992)' }, { transform: 'scale(1)' }], { duration: 280 });
    vibrate(10);
  }

  function finish() {
    m.current.p = 1;
    setBar(1);
    set({ done: true, elapsed: latest.current.side.seconds });
    home(1500);
  }

  const pointerAngle = (e: { clientX: number; clientY: number }) => {
    const r = deckRef.current!.getBoundingClientRect();
    return armAngleToward(((e.clientX - r.left) / r.width) * 100, ((e.clientY - r.top) / r.height) * 100);
  };

  const grabArm = (e: ReactPointer<HTMLElement>) => {
    if (e.button || m.current.flipping || !(e.target as Element).closest('.tt-grab')) return;
    e.preventDefault();
    stopGlide();
    latest.current.sound.stop();
    const deck = deckRef.current!;
    const own = { id: e.pointerId, offset: m.current.arm - pointerAngle(e) };
    set({ mode: 'held', over: false });
    lifted(true);
    deckClass('is-holding', true);
    deck.setPointerCapture(e.pointerId);
    const move = (ev: PointerEvent) => {
      if (ev.pointerId !== own.id) return;
      setArm(clamp(pointerAngle(ev) + own.offset, ARM_MIN, ARM_MAX));
      const over = m.current.placement === 'platter' && onRecord(m.current.arm);
      if (!over) return m.current.over && set({ over: false });
      const p = progressAt(m.current.arm);
      m.current.p = p;
      setBar(p);
      const elapsed = Math.floor(p * latest.current.side.seconds);
      if (!m.current.over || elapsed !== m.current.elapsed) set({ over: true, elapsed });
    };
    const end = (ev: PointerEvent) => {
      if (ev.pointerId !== own.id) return;
      deck.removeEventListener('pointermove', move);
      deck.removeEventListener('pointerup', end);
      deck.removeEventListener('pointercancel', end);
      deckClass('is-holding', false);
      const placed = ev.type === 'pointerup' && m.current.over;
      if (placed) drop();
      else {
        if (ev.type === 'pointerup' && m.current.arm > 3 && m.current.placement !== 'platter') tell('Put the record on the turntable first');
        if (m.current.arm > 0.5) home(m.current.arm > 6 ? 800 : 400);
        else {
          lifted(false);
          set({ mode: 'rest' });
        }
      }
      set({ over: false });
    };
    deck.addEventListener('pointermove', move);
    deck.addEventListener('pointerup', end);
    deck.addEventListener('pointercancel', end);
  };

  /** From the keyboard: Enter drops the needle at the start of the side, or lifts it. Left and right move along it. */
  const armKey = (e: KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (m.current.mode === 'down') home(900);
      else if (m.current.mode === 'rest' && m.current.placement === 'platter') {
        stopGlide();
        m.current.p = 0;
        setBar(0);
        set({ mode: 'held', elapsed: 0 });
        lifted(true);
        glide(angleAtProgress(0), 700);
        window.setTimeout(() => alive.current && m.current.mode === 'held' && drop(), 720);
      } else if (m.current.placement !== 'platter') tell('Put the record on the turntable first');
    } else if (m.current.mode === 'down' && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
      e.preventDefault();
      const p = clamp(m.current.p + (e.key === 'ArrowRight' ? 0.05 : -0.05), 0, 0.985);
      m.current.p = p;
      setBar(p);
      setArm(angleAtProgress(p));
    }
  };

  /* ---------- Moving the disc ---------- */
  async function land() {
    const p = platter();
    await fly({ x: p.x, y: p.y, s: p.d / flyer.current.d }, 300);
    if (!alive.current) return;
    Object.assign(m.current, { p: 0, angle: 0, omega: 0 });
    setBar(0);
    set({ placement: 'platter', mode: 'rest', over: false, elapsed: 0, done: false });
    deckClass('is-aiming', false);
    deckClass('is-over', false);
    if (!latest.current.reduced) platterRef.current?.animate([{ transform: 'scale(1.035)' }, { transform: 'scale(.994)', offset: 0.55 }, { transform: 'scale(1)' }], { duration: 300, easing: 'ease-out' });
    vibrate(8);
  }

  async function backToSleeve() {
    const b = sleeveDisc();
    await fly({ x: b.x, y: b.y, s: b.d / flyer.current.d }, 320);
    if (alive.current) set({ placement: 'sleeve' });
  }

  /** Picks the disc up and carries it to the platter for you. */
  async function placeByHand() {
    if (m.current.placement !== 'sleeve') return;
    const b = sleeveDisc();
    flyer.current = { x: b.x, y: b.y, s: 1, d: b.d };
    flushSync(() => set({ placement: 'carried', flyWidth: b.d, flyAngle: 0 }));
    await fly({ y: flyer.current.y - 10, s: 1.07 }, 140, { easing: 'ease-out' });
    await land();
  }

  /** Takes the record off the spindle and slides it back into its sleeve. */
  async function putBack() {
    if (m.current.placement !== 'platter' || m.current.flipping) return;
    if (m.current.mode !== 'rest') home(900);
    const p = platter();
    flyer.current = { x: p.x, y: p.y, s: 1, d: p.d };
    const angle = m.current.angle;
    Object.assign(m.current, { p: 0, omega: 0 });
    setBar(0);
    flushSync(() => set({ placement: 'carried', flyWidth: p.d, flyAngle: angle, elapsed: 0, done: false, over: false }));
    const b = sleeveDisc();
    await fly({ x: b.x, y: b.y, s: b.d / p.d }, 380);
    if (alive.current) set({ placement: 'sleeve' });
  }

  /**
   * Turns the record over to the next side: the needle lifts, and the disc tips up on its edge, changes
   * sides while it is edge-on, and tips back down. After the last side comes the first again.
   */
  async function flip() {
    const s = m.current;
    const { sides: all } = latest.current;
    if (s.placement !== 'platter' || s.mode === 'held' || s.flipping || all.length < 2) return;
    set({ flipping: true });
    if (s.mode !== 'rest') home(900);
    const next = (s.sideIndex + 1) % all.length;
    const el = platterRef.current!;
    const tipped = (turn: number) => `perspective(900px) rotateY(${turn}deg) scale(${turn ? 1.07 : 1})`;
    const ms = latest.current.reduced ? 0 : 260;
    const up = el.animate([{ transform: tipped(0) }, { transform: tipped(90) }], { duration: ms, easing: 'ease-in', fill: 'forwards' });
    try {
      await up.finished;
    } catch {
      return;
    }
    if (!alive.current) return;
    Object.assign(s, { p: 0, track: -1 });
    setBar(0);
    flushSync(() => set({ sideIndex: next, elapsed: 0, done: false, over: false }));
    const down = el.animate([{ transform: tipped(-90) }, { transform: tipped(0) }], { duration: ms, easing: 'ease-out' });
    up.cancel();
    await down.finished.catch(() => undefined);
    if (alive.current) set({ flipping: false });
    vibrate(8);
  }

  /** Dragging the disc: a tap carries it over by itself. */
  const grabDisc = (e: ReactPointer<HTMLElement>) => {
    if (e.button || m.current.placement !== 'sleeve') return;
    e.stopPropagation();
    const target = e.currentTarget;
    target.setPointerCapture(e.pointerId);
    const b = sleeveDisc();
    const own = { x: e.clientX, y: e.clientY, dx: e.clientX - b.x, dy: e.clientY - b.y, moved: false, over: false };
    const move = (ev: PointerEvent) => {
      if (!own.moved) {
        if (Math.hypot(ev.clientX - own.x, ev.clientY - own.y) < 7) return;
        own.moved = true;
        flyer.current = { x: b.x, y: b.y, s: 1, d: b.d };
        flushSync(() => set({ placement: 'carried', flyWidth: b.d, flyAngle: 0 }));
        deckClass('is-aiming', true);
      }
      // The nearer your finger comes, the bigger the disc grows, until it is the size it will be on the platter.
      // The way you gripped it fades too, so that it ends up centred under your finger.
      const p = platter();
      const near = Math.hypot(ev.clientX - p.x, ev.clientY - p.y);
      const t = clamp(1 - (near - p.d * 0.3) / (p.d * 1.5), 0, 1);
      const eased = t * t * (3 - 2 * t);
      flyer.current = { ...flyer.current, x: ev.clientX - own.dx * (1 - eased), y: ev.clientY - own.dy * (1 - eased), s: lerp(1.06, p.d / b.d, eased) };
      paintFlyer();
      own.over = near < p.d * 0.4;
      deckClass('is-over', own.over);
    };
    const end = async (ev: PointerEvent) => {
      target.removeEventListener('pointermove', move);
      target.removeEventListener('pointerup', end);
      target.removeEventListener('pointercancel', end);
      if (!own.moved) return ev.type === 'pointerup' ? placeByHand() : undefined;
      if (ev.type === 'pointerup' && own.over) return land();
      deckClass('is-aiming', false);
      deckClass('is-over', false);
      return backToSleeve();
    };
    target.addEventListener('pointermove', move);
    target.addEventListener('pointerup', end);
    target.addEventListener('pointercancel', end);
  };

  /* ---------- The clock: spinning, tracking, finishing ---------- */
  useEffect(() => {
    alive.current = true;
    let last = 0;
    let frame = 0;
    let motor = false;
    const tick = (now: number) => {
      const dt = Math.min(64, now - (last || now));
      last = now;
      const s = m.current;
      const wanted = s.placement === 'platter' && (s.mode === 'down' || (s.mode === 'held' && s.arm > 3));
      if (wanted !== motor) {
        motor = wanted;
        deckClass('is-motor', wanted);
      }
      const target = wanted && !latest.current.reduced ? SPIN_SPEED : 0;
      // A platter takes about a second to get up to speed, and coasts for a few to stop.
      s.omega += (target - s.omega) * (1 - Math.exp(-dt / (target > s.omega ? 520 : 1500)));
      if (!target && s.omega < 0.4) s.omega = 0;
      if (s.omega && spinRef.current) {
        s.angle = (s.angle + (s.omega * dt) / 1000) % 360;
        spinRef.current.style.transform = `rotate(${s.angle}deg)`;
      }
      if (s.mode === 'down') {
        const { side: current } = latest.current;
        s.p += (dt / 1000) * (s.speed / current.seconds);
        if (s.p >= 1) finish();
        else {
          setArm(angleAtProgress(s.p));
          setBar(s.p);
          const elapsed = Math.floor(s.p * current.seconds);
          if (elapsed !== s.elapsed) {
            set({ elapsed });
            const track = trackAtTime(elapsed);
            if (track !== s.track) {
              s.track = track;
              if (track >= 0) latest.current.sound.start(track, s.speed);
            }
          }
        }
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    const pending = timers.current;
    return () => {
      alive.current = false;
      cancelAnimationFrame(frame);
      Object.values(pending).forEach(clearTimeout);
    };
    // The loop reads everything it needs from refs, so it starts once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** The sound only keeps pace at the real speed, so it stops when the side is sped up and returns with it. */
  const toggleSpeed = () => {
    const speed = m.current.speed === 1 ? 30 : 1;
    set({ speed });
    if (m.current.mode !== 'down') return;
    if (speed === 1 && m.current.track >= 0) latest.current.sound.start(m.current.track, speed);
    else latest.current.sound.stop();
  };

  return {
    view,
    /** The side that is up. */
    side,
    refs: { deckRef, sleeveDiscRef, platterRef, spinRef, armRef, armShadowRef, flyerRef, barRef },
    actions: { grabDisc, grabArm, armKey, placeByHand, putBack, flip, toggleSpeed },
  };
}
