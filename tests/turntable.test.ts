import { describe, expect, it } from 'vitest';
import {
  ARM_MAX, FIRST_GROOVE, LAST_GROOVE, RECORD_RADIUS, angleAtProgress, angleForRadius, armAngleToward, clock, recordSides, sideLetter,
  needleAt, onRecord, parseDuration, progressAt, radiusAt, trackAt, trackRings,
} from '../src/turntable/model';
import { soundNote, type SoundState } from '../src/turntable/sound';

const track = (position: string, title: string, duration = '') => ({ position, title, duration, artist: '' });

describe('turntable geometry', () => {
  it('rests the needle off the record, beside the platter', () => {
    expect(radiusAt(0)).toBeGreaterThan(RECORD_RADIUS + 5);
    expect(onRecord(0)).toBe(false);
  });

  it('finds the arm angle for a distance from the spindle, and back again', () => {
    for (const r of [36.5, 30, 22, 15.5]) expect(radiusAt(angleForRadius(r))).toBeCloseTo(r, 6);
  });

  it('turns the arm further in as the needle moves towards the middle', () => {
    expect(angleForRadius(FIRST_GROOVE)).toBeGreaterThan(0);
    expect(angleForRadius(LAST_GROOVE)).toBeGreaterThan(angleForRadius(FIRST_GROOVE));
    expect(ARM_MAX).toBeGreaterThan(angleForRadius(LAST_GROOVE));
  });

  it('puts the needle on the grooves between their first and last', () => {
    expect(onRecord(angleForRadius(FIRST_GROOVE))).toBe(true);
    expect(onRecord(angleForRadius(LAST_GROOVE))).toBe(true);
    // Over the label, and past the middle, is not a place to drop it.
    expect(onRecord(angleForRadius(8))).toBe(false);
  });

  it('maps the arm to how far along the side it is', () => {
    expect(progressAt(angleForRadius(FIRST_GROOVE))).toBeCloseTo(0, 6);
    expect(progressAt(angleForRadius((FIRST_GROOVE + LAST_GROOVE) / 2))).toBeCloseTo(0.5, 6);
    expect(progressAt(ARM_MAX)).toBeLessThan(1);
    expect(angleAtProgress(0)).toBeCloseTo(angleForRadius(FIRST_GROOVE), 9);
    expect(progressAt(angleAtProgress(0.3))).toBeCloseTo(0.3, 6);
  });

  it('turns the arm towards a pointer about its pivot', () => {
    const [x, y] = needleAt(0);
    expect(armAngleToward(x, y)).toBeCloseTo(0, 6);
    for (const angle of [5, 20, 38]) {
      const [nx, ny] = needleAt(angle);
      expect(armAngleToward(nx, ny)).toBeCloseTo(angle, 6);
    }
  });
});

describe('durations', () => {
  it('reads minutes and seconds, and hours when there are any', () => {
    expect(parseDuration('4:12')).toBe(252);
    expect(parseDuration(' 12:05 ')).toBe(725);
    expect(parseDuration('1:02:03')).toBe(3723);
  });

  it('gives 0 for anything that is not a length', () => {
    expect(parseDuration('')).toBe(0);
    expect(parseDuration('about four')).toBe(0);
    expect(parseDuration('4:7')).toBe(0);
  });

  it('writes a position in the side as minutes and seconds', () => {
    expect(clock(0)).toBe('0:00');
    expect(clock(65.9)).toBe('1:05');
    expect(clock(1245)).toBe('20:45');
    expect(clock(-3)).toBe('0:00');
  });
});

describe('the side that plays', () => {
  const record = {
    id: 'r1',
    tracklist: [
      track('A1', 'One', '3:00'), track('A2', 'Two', '4:30'), track('A3', 'Three', '2:30'),
      track('B1', 'Four', '5:00'),
    ],
  };

  it('plays the first side, with where each track starts', () => {
    const side = recordSides(record)[0];
    expect(side.label).toBe('Side A');
    expect(side.seconds).toBe(600);
    expect(side.known).toBe(true);
    expect(side.tracks.map((t) => [t.title, t.start, t.end])).toEqual([['One', 0, 180], ['Two', 180, 450], ['Three', 450, 600]]);
  });

  it('gives each track its place in the tracklist, which is where its preview is found', () => {
    expect(recordSides(record)[0].tracks.map((t) => t.index)).toEqual([0, 1, 2]);
  });

  it('names the track playing at a time, including its first second and the end of the side', () => {
    const side = recordSides(record)[0];
    expect(trackAt(side, 0)?.title).toBe('One');
    expect(trackAt(side, 179)?.title).toBe('One');
    expect(trackAt(side, 180)?.title).toBe('Two');
    expect(trackAt(side, 599)?.title).toBe('Three');
  });

  it('puts a ring on the disc where each later track begins', () => {
    const rings = trackRings(recordSides(record)[0]);
    expect(rings).toHaveLength(2);
    // The second track starts a third of the way in, so its ring is a third of the way from outer to inner.
    const scale = 50 / RECORD_RADIUS;
    expect(rings[0]).toBeCloseTo((FIRST_GROOVE - 0.3 * (FIRST_GROOVE - LAST_GROOVE)) * scale, 6);
    expect(rings[0]).toBeGreaterThan(rings[1]);
  });

  it('guesses a length for tracks that have none, and says it is a guess when none has one', () => {
    const side = recordSides({ id: 'x', tracklist: [track('A1', 'One'), track('A2', 'Two', '3:00')] })[0];
    expect(side.tracks[0].end - side.tracks[0].start).toBe(240);
    expect(side.known).toBe(true);
    expect(recordSides({ id: 'x', tracklist: [track('A1', 'One')] })[0].known).toBe(false);
  });

  it('plays a record with no tracklist for a steady 17 to 23 minutes, with decorative rings', () => {
    const side = recordSides({ id: 'night-tides', tracklist: [] })[0];
    expect(side.known).toBe(false);
    expect(side.tracks).toEqual([]);
    expect(side.seconds).toBeGreaterThanOrEqual(17 * 60);
    expect(side.seconds).toBeLessThan(23 * 60);
    expect(recordSides({ id: 'night-tides', tracklist: [] })[0].seconds).toBe(side.seconds);
    expect(trackRings(side).length).toBeGreaterThan(0);
    expect(trackAt(side, 100)).toBeUndefined();
  });

  it('keeps a record with positions that are not sides as one run of tracks', () => {
    const side = recordSides({ id: 'y', tracklist: [track('', 'One', '2:00'), track('', 'Two', '3:00')] })[0];
    expect(side.label).toBe('Tracks');
    expect(side.seconds).toBe(300);
  });
});

describe('the sides of a record', () => {
  const record = {
    id: 'r2',
    tracklist: [
      track('A1', 'One', '3:00'), track('A2', 'Two', '4:00'),
      track('B1', 'Three', '5:00'), track('B2', 'Four', '2:00'), track('B3', 'Five', '1:30'),
    ],
  };

  it('has every side, each timed from its own start', () => {
    const sides = recordSides(record);
    expect(sides.map((s) => [s.label, s.seconds])).toEqual([['Side A', 420], ['Side B', 510]]);
    expect(sides[1].tracks.map((t) => [t.title, t.start, t.end])).toEqual([['Three', 0, 300], ['Four', 300, 420], ['Five', 420, 510]]);
  });

  it('numbers tracks from the start of the record, so that their previews are found on the second side too', () => {
    const [a, b] = recordSides(record);
    expect(a.tracks.map((t) => t.index)).toEqual([0, 1]);
    expect(b.tracks.map((t) => t.index)).toEqual([2, 3, 4]);
    expect(trackAt(b, 310)?.index).toBe(3);
  });

  it('has a ring for each track after the first on the side that is up', () => {
    const [a, b] = recordSides(record);
    expect(trackRings(a)).toHaveLength(1);
    expect(trackRings(b)).toHaveLength(2);
  });

  it('keeps all four sides of a double album, in order', () => {
    const sides = recordSides({ id: 'd', tracklist: ['A1', 'B1', 'C1', 'D1'].map((p) => track(p, `Track ${p}`, '4:00')) });
    expect(sides.map((s) => s.label)).toEqual(['Side A', 'Side B', 'Side C', 'Side D']);
    expect(sides.map((s) => s.tracks[0].index)).toEqual([0, 1, 2, 3]);
  });

  it('has one side when there is nothing to flip to', () => {
    expect(recordSides({ id: 'x', tracklist: [] })).toHaveLength(1);
    expect(recordSides({ id: 'x', tracklist: [track('A1', 'One', '3:00'), track('A2', 'Two', '3:00')] })).toHaveLength(1);
    expect(recordSides({ id: 'x', tracklist: [track('', 'One', '3:00')] })).toHaveLength(1);
  });

  it('puts the side letter on the label', () => {
    const [a, b] = recordSides(record);
    expect([sideLetter(a), sideLetter(b)]).toEqual(['A', 'B']);
    expect(sideLetter({ label: 'Tracks' })).toBe('');
  });
});

describe('what the screen says about the sound', () => {
  const playing: SoundState = { speed: 1, muted: false, hasTracks: true, lookup: 'done', hasPreview: true, clip: 'playing', online: true };
  const say = (patch: Partial<SoundState>) => soundNote({ ...playing, ...patch });

  it('credits iTunes while a clip plays', () => {
    expect(say({})).toBe('30-second preview, courtesy of iTunes');
  });

  it('says so when the side is sped up or sound is off, before anything else', () => {
    expect(say({ speed: 30, lookup: 'loading' })).toMatch(/off at this speed/);
    expect(say({ muted: true, hasPreview: false })).toBe('Sound is off');
  });

  it('explains a record with nothing to play', () => {
    expect(say({ hasTracks: false })).toMatch(/No tracklist/);
    expect(say({ hasPreview: false })).toBe('No preview of this track');
    expect(say({ hasPreview: false, lookup: 'failed' })).toBe('Previews could not be loaded');
    expect(say({ hasPreview: false, lookup: 'failed', online: false })).toBe('Previews need a connection');
  });

  it('waits for the search', () => {
    expect(say({ lookup: 'loading', hasPreview: false })).toBe('Finding the preview…');
  });

  it('tells what the clip is doing', () => {
    expect(say({ clip: 'loading' })).toBe('Loading the preview…');
    expect(say({ clip: 'paused' })).toBe('Tap the speaker to hear it');
    expect(say({ clip: 'failed' })).toBe('That preview could not be played');
    expect(say({ clip: 'none' })).toMatch(/^Preview over/);
  });
});
