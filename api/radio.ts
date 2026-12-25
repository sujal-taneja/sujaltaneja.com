import type { IncomingMessage, ServerResponse } from 'node:http';
import { configured, hasDatabase, kv, spotify } from './_spotify.js';

// The songs on /radio. "now" is a lineup put together by hand out of what gets played the most, in the order
// the radio plays it. scripts/radio-check.mjs sets it. The months before that come from the database.
// Spotify can't be asked about an old month, so every run saves today's top list under the current month.
// The last save of a month is the one that stays. A cron runs this once a day, visitors or not.
// Only songs that were looked at get shown, some titles and covers don't belong on a portfolio.

type Track = {
  id: string;
  name: string;
  external_urls?: { spotify?: string };
  artists: { name: string }[];
  album: { images: { url: string; width: number | null }[] };
};
type Song = { id: string; title: string; artist: string; image: string; large: string; url: string };
type Month = { id: string; songs: Song[] };

const MONTHS = 'radio:months';
const CHECKED = 'radio:ok';
const LINEUP = 'radio:lineup';
const SHOWN = 18;
const PER_SINGER = 2;
const SAVED = 50; // the most Spotify gives, so songs are looked at long before they reach the top

const plain = (text: string) => text.trim().toLowerCase();
// "Song (feat. X)" and "Song - Remastered 2011" are still that song
const base = (title: string) => plain(title).replace(/\s*(\(|\[| - ).*$/, '') || plain(title);

function song(track: Track): Song | null {
  const images = track.album?.images ?? [];
  const large = images[0]?.url;
  if (!track.id || !large) return null;
  return {
    id: track.id,
    title: track.name,
    artist: track.artists.map((a) => a.name).join(', '),
    image: (images.filter((i) => (i.width ?? 0) >= 200).pop() ?? images[0]).url,
    large,
    url: track.external_urls?.spotify ?? `https://open.spotify.com/track/${track.id}`,
  };
}

/** Only checked ones, never the same song twice, and nobody sings more than two */
function pick(songs: Song[], checked: Set<string> | null): Song[] {
  const seen = new Set<string>();
  const sung = new Map<string, number>();
  return songs
    .filter((s) => {
      if (checked && !checked.has(s.id)) return false;
      const singer = plain(s.artist.split(', ')[0]);
      const key = `${base(s.title)}|${singer}`;
      const count = sung.get(singer) ?? 0;
      if (seen.has(key) || count >= PER_SINGER) return false;
      seen.add(key);
      sung.set(singer, count + 1);
      return true;
    })
    .slice(0, SHOWN);
}

async function saved(): Promise<Month[]> {
  const flat = (await kv<string[]>(['HGETALL', MONTHS])) ?? [];
  const months: Month[] = [];
  for (let i = 0; i < flat.length; i += 2) {
    try {
      months.push({ id: flat[i], songs: JSON.parse(flat[i + 1]) });
    } catch {
      // one broken month shouldn't take the others down
    }
  }
  return months.sort((a, b) => b.id.localeCompare(a.id));
}

async function lastFourWeeks(month: string): Promise<Song[]> {
  const top = await spotify<{ items: Track[] }>(`top/tracks?time_range=short_term&limit=${SAVED}`);
  const songs = (top?.items ?? []).map(song).filter((s) => s !== null);
  if (songs.length) await kv(['HSET', MONTHS, month, JSON.stringify(songs)]);
  return songs;
}

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  const send = (status: number, payload: unknown, cache = 'no-store') => {
    res.statusCode = status;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', cache);
    res.end(JSON.stringify(payload));
  };
  if (req.method && req.method !== 'GET') return send(405, { error: 'method not allowed' });

  // en-CA writes dates as 2026-12-31
  const month = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }).slice(0, 7);
  let live: Song[] = [];
  try {
    if (configured()) live = await lastFourWeeks(month);
  } catch (err) {
    console.error('radio:', err instanceof Error ? err.message : err);
  }

  const months = await saved();
  // no database is only the case on my laptop, there everything may show
  const checked = hasDatabase() ? new Set(await kv<string[]>(['SMEMBERS', CHECKED])) : null;
  const lineup: Song[] = JSON.parse((await kv<string>(['GET', LINEUP])) ?? '[]');
  // without a lineup it's the top list, and when Spotify is down the last saved one is still right
  const now = lineup.length ? lineup : pick(live.length ? live : (months[0]?.songs ?? []), checked);
  const past = months.filter((m) => m.id < month).slice(0, 11);
  // a month with only a few songs left isn't much of a station
  const list = [{ id: 'now', songs: now }, ...past.map((m) => ({ id: m.id, songs: pick(m.songs, checked) }))].filter((m) => m.songs.length >= (m.id === 'now' ? 1 : 5));
  send(200, { months: list }, (lineup.length || live.length) && list.length ? 'public, max-age=0, s-maxage=3600, stale-while-revalidate=86400' : 'public, max-age=0, s-maxage=60');
}
