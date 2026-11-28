export interface SoundState {
  /** The side is being played faster than real time, which sound cannot follow. */
  speed: number;
  muted: boolean;
  /** Whether the record has a tracklist, so that there is a track under the needle. */
  hasTracks: boolean;
  /** The search for previews. */
  lookup: 'loading' | 'done' | 'failed';
  /** Whether the track under the needle has a preview. */
  hasPreview: boolean;
  /** The clip held for this track: none when it has not started or has finished. */
  clip: 'none' | 'loading' | 'playing' | 'paused' | 'failed';
  online: boolean;
}

/**
 * What to say about the sound while the needle is down. A preview is 30 seconds of one
 * track, so once it ends the record goes on turning in silence until the next track.
 */
export function soundNote(s: SoundState): string {
  if (s.speed !== 1) return 'Sound is off at this speed';
  if (s.muted) return 'Sound is off';
  if (!s.hasTracks) return 'No tracklist, so nothing to play';
  if (s.lookup === 'loading') return 'Finding the preview…';
  if (!s.hasPreview) {
    if (s.lookup === 'failed') return s.online ? 'Previews could not be loaded' : 'Previews need a connection';
    return 'No preview of this track';
  }
  switch (s.clip) {
    case 'loading': return 'Loading the preview…';
    case 'paused': return 'Tap the speaker to hear it';
    case 'failed': return 'That preview could not be played';
    case 'none': return 'Preview over. The next track has its own';
    default: return '30-second preview, courtesy of iTunes';
  }
}
