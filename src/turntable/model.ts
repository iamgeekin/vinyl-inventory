import { groupBySide } from '../data/trackText';
import type { VinylRecord } from '../data/types';

/*
 * The turntable is drawn in hundredths of its own width, so that it scales to any
 * screen. The arm is drawn straight down from its pivot and turned about it: an
 * angle of 0 is the arm at rest, and a larger one swings the needle in over the record.
 */
export const SPINDLE = [46, 50] as const;
export const PIVOT = [90, 16] as const;
/** From the pivot to the needle. */
export const ARM_LENGTH = 60;
/** The record's edge, its first groove and its last groove, as distances from the spindle. */
export const RECORD_RADIUS = 38;
export const FIRST_GROOVE = 36.5;
export const LAST_GROOVE = 15.5;
/** Thirty-three and a third turns a minute, in degrees a second. */
export const SPIN_SPEED = 200;

const rad = (degrees: number) => (degrees * Math.PI) / 180;
const deg = (radians: number) => (radians * 180) / Math.PI;
const clamp = (v: number, low: number, high: number) => Math.max(low, Math.min(high, v));

const ARM_TO_SPINDLE = Math.hypot(PIVOT[0] - SPINDLE[0], PIVOT[1] - SPINDLE[1]);
/** The arm angle that points straight at the spindle. */
const ARM_AT_SPINDLE = deg(Math.atan2(PIVOT[0] - SPINDLE[0], SPINDLE[1] - PIVOT[1]));

/** Where the needle is when the arm is turned `angle` degrees. */
export function needleAt(angle: number): [number, number] {
  return [PIVOT[0] - ARM_LENGTH * Math.sin(rad(angle)), PIVOT[1] + ARM_LENGTH * Math.cos(rad(angle))];
}

/** How far from the spindle the needle is. */
export function radiusAt(angle: number): number {
  const [x, y] = needleAt(angle);
  return Math.hypot(x - SPINDLE[0], y - SPINDLE[1]);
}

/** The arm angle that puts the needle `radius` from the spindle. */
export function angleForRadius(radius: number): number {
  const cos = (ARM_LENGTH ** 2 + ARM_TO_SPINDLE ** 2 - radius ** 2) / (2 * ARM_LENGTH * ARM_TO_SPINDLE);
  return ARM_AT_SPINDLE - deg(Math.acos(clamp(cos, -1, 1)));
}

/** The furthest the arm turns in, and the furthest it turns back past its rest. */
export const ARM_MAX = angleForRadius(LAST_GROOVE - 0.4);
export const ARM_MIN = -4;

/** How far along the record's grooves the needle is, from 0 at the first to just under 1 at the last. */
export function progressAt(angle: number): number {
  return clamp((FIRST_GROOVE - radiusAt(angle)) / (FIRST_GROOVE - LAST_GROOVE), 0, 0.985);
}

/** The arm angle for a position along the grooves. */
export function angleAtProgress(progress: number): number {
  return angleForRadius(FIRST_GROOVE - progress * (FIRST_GROOVE - LAST_GROOVE));
}

/** Whether a needle at this arm angle would come down on the grooves, with a little to spare. */
export function onRecord(angle: number): boolean {
  const r = radiusAt(angle);
  return r <= RECORD_RADIUS + 1 && r >= LAST_GROOVE - 2;
}

/** The arm angle for a pointer at (x, y), in the same hundredths. */
export function armAngleToward(x: number, y: number): number {
  return deg(Math.atan2(PIVOT[0] - x, y - PIVOT[1]));
}

/* ---------- The side being played ---------- */

export interface SideTrack {
  /** Where the track is in the record's tracklist, which is how its preview is found. */
  index: number;
  title: string;
  /** Seconds from the start of the side. */
  start: number;
  end: number;
}

export interface Side {
  label: string;
  seconds: number;
  /** False when the length is a guess, because no track has a length. */
  known: boolean;
  tracks: SideTrack[];
}

const GUESSED_TRACK = 4 * 60;

/** "4:12" or "1:02:03" in seconds; 0 when there is no usable length. */
export function parseDuration(text: string): number {
  const parts = /^\s*(?:(\d+):)?(\d{1,3}):(\d{2})\s*$/.exec(text);
  if (!parts) return 0;
  return Number(parts[1] ?? 0) * 3600 + Number(parts[2]) * 60 + Number(parts[3]);
}

/** A side's length for a record with no tracklist: always the same for the same record. */
function guessedLength(id: string): number {
  let hash = 7;
  for (const ch of id) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return 17 * 60 + (hash % 360);
}

/** Every side of a record, with its tracks and how long each plays. A record with no tracklist has one guessed side. */
export function recordSides(record: Pick<VinylRecord, 'id' | 'tracklist'>): Side[] {
  const groups = groupBySide(record.tracklist);
  if (!groups.length) return [{ label: 'Side A', seconds: guessedLength(record.id), known: false, tracks: [] }];
  let before = 0;
  return groups.map((group) => {
    let start = 0;
    let known = false;
    const first = before;
    before += group.tracks.length;
    const tracks = group.tracks.map((track, i) => {
      const length = parseDuration(track.duration);
      if (length) known = true;
      // `index` counts from the start of the whole record, which is how a track's preview is found.
      const entry = { index: first + i, title: track.title, start, end: start + (length || GUESSED_TRACK) };
      start = entry.end;
      return entry;
    });
    return { label: group.side, seconds: Math.max(60, start), known, tracks };
  });
}

/** The letter on a side's label: "A" for "Side A", and nothing for tracks that are not on sides. */
export function sideLetter(side: Pick<Side, 'label'>): string {
  return /^Side ([A-Z]{1,2})$/.exec(side.label)?.[1] ?? '';
}

/** The track playing `seconds` into the side. */
export function trackAt(side: Side, seconds: number): SideTrack | undefined {
  return [...side.tracks].reverse().find((track) => track.start <= seconds) ?? side.tracks[0];
}

/** Where each track after the first begins on the disc, as a radius from its spindle on a disc of radius 50. */
export function trackRings(side: Side): number[] {
  const scale = 50 / RECORD_RADIUS;
  const gaps = side.tracks.slice(1).map((t) => t.start / side.seconds);
  // With no tracklist the rings are only there to look like a record.
  const fractions = gaps.length ? gaps : side.tracks.length ? [] : [0.2, 0.45, 0.7];
  return fractions.map((f) => (FIRST_GROOVE - f * (FIRST_GROOVE - LAST_GROOVE)) * scale);
}

export function clock(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
