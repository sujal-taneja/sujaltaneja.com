import type { IncomingMessage, ServerResponse } from 'node:http';
import { configured, hasDatabase, kv, spotify } from './_spotify.js';

// The songs on /radio. "now" is my playlist on Spotify, in its order: whatever I change there is on the radio
// about ten minutes later. The months before that come from the database.
// Spotify can't be asked about an old month, so every run saves today's top list under the current month.
// The last save of a month is the one that stays. A cron runs this once a day, visitors or not.
// Of those only the songs that were looked at get shown, some titles and covers don't belong on a portfolio.

type Track = {
  id: string;
  name: string;
  duration_ms: number;
  external_urls?: { spotify?: string };
  artists: { name: string }[];
  album: { images: { url: string; width: number | null }[] };
};
type Song = { id: string; title: string; artist: string; image: string; large: string; url: string; ms: number };
type Month = { id: string; songs: Song[] };

const MONTHS = 'radio:months';
const CHECKED = 'radio:ok';
const LINEUP = 'radio:lineup'; // the playlist the last time Spotify answered
const PLAYLIST = '6vwCXOMz4OmlSxBgzRfjJO'; // the same one as in src/content/site.json
const SHOWN = 18;
const PER_SINGER = 2;
const SAVED = 50; // the most Spotify gives, so songs are looked at long before they reach the top

// Any ?x=1 gets past the cache in front of this, so the last answer also stays here for a minute
let recent: { months: Month[]; until: number } | null = null;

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
    ms: track.duration_ms,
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

async function playlist(): Promise<Song[]> {
  const list = await spotify<{ items: { item?: Track | null; is_local?: boolean }[] }>(`playlists/${PLAYLIST}/items?limit=100`);
  // podcasts and files from my laptop can be in there too, the player doesn't have those
  const tracks = (list?.items ?? []).flatMap(({ item, is_local }) => (item?.album && !is_local ? [item] : []));
  const songs = tracks.map(song).filter((s, i, all) => s !== null && all.findIndex((other) => other?.id === s.id) === i) as Song[];
  if (songs.length) {
    await kv(['SET', LINEUP, JSON.stringify(songs)]);
    await kv(['SADD', CHECKED, ...songs.map((s) => s.id)]); // I put them there, so they may show in later months too
  }
  return songs;
}

async function lastFourWeeks(month: string): Promise<Song[]> {
  const top = await spotify<{ items: Track[] }>(`me/top/tracks?time_range=short_term&limit=${SAVED}`);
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

  if (recent && Date.now() < recent.until) return send(200, { months: recent.months }, 'public, max-age=0, s-maxage=60');

  // en-CA writes dates as 2026-12-31
  const month = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }).slice(0, 7);
  // one of them failing shouldn't take the other one down
  const ask = (songs: Promise<Song[]>) =>
    songs.catch((err) => {
      console.error('radio:', err instanceof Error ? err.message : err);
      return [];
    });
  const mine = configured() ? await ask(playlist()) : [];
  const live = configured() ? await ask(lastFourWeeks(month)) : [];

  const months = await saved();
  // no database is only the case on my laptop, there everything may show
  const checked = hasDatabase() ? new Set(await kv<string[]>(['SMEMBERS', CHECKED])) : null;
  const lineup: Song[] = mine.length ? mine : JSON.parse((await kv<string>(['GET', LINEUP])) ?? '[]');
  // without a playlist it's the top list, and when Spotify is down the last saved one is still right
  const now = lineup.length ? lineup : pick(live.length ? live : (months[0]?.songs ?? []), checked);
  const past = months.filter((m) => m.id < month).slice(0, 11);
  // a month with only a few songs left isn't much of a station
  const list = [{ id: 'now', songs: now }, ...past.map((m) => ({ id: m.id, songs: pick(m.songs, checked) }))].filter((m) => m.songs.length >= (m.id === 'now' ? 1 : 5));
  if (list.length) recent = { months: list, until: Date.now() + 60_000 };
  send(200, { months: list }, (mine.length || live.length) && list.length ? 'public, max-age=0, s-maxage=600, stale-while-revalidate=86400' : 'public, max-age=0, s-maxage=60');
}
