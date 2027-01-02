/** The songs: what is credited (data/tracks.json) and where each plays (data/music.json). */
import music from '../../data/music.json';
import tracks from '../../data/tracks.json';
import type { Place } from './jukebox';

export interface Song {
  id: string;
  /** Path under the game's base URL. */
  file: string;
  title: string;
  author: string;
  source: string;
  license: string;
  licenseUrl: string;
  changes: string;
}

export type TrackId = 'menu' | 'play' | 'boss';

export const SONGS: readonly Song[] = tracks;

export const PLACES = music.places as unknown as Record<TrackId, Place>;

export function songFiles(base: string): Record<string, string> {
  return Object.fromEntries(SONGS.map((song) => [song.id, base + song.file]));
}
