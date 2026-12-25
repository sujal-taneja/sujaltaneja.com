import type { IncomingMessage, ServerResponse } from 'node:http';
import { configured, spotify } from './_spotify.js';

// What Sujal is listening to, for the card on /about.

type Track = {
  name: string;
  type?: string;
  explicit?: boolean;
  duration_ms: number;
  external_urls?: { spotify?: string };
  artists: { name: string }[];
  album: { images: { url: string; width: number | null }[] };
};

function card(track: Track) {
  // images come largest first, the smallest one over 150px is enough
  const image = track.album.images.filter((i) => (i.width ?? 300) >= 150).pop() ?? track.album.images[0];
  return {
    title: track.name,
    artist: track.artists.map((a) => a.name).join(', '),
    image: image?.url ?? null,
    url: track.external_urls?.spotify ?? null,
  };
}

async function nowPlaying() {
  const now = await spotify<{ is_playing: boolean; progress_ms: number | null; item: Track | null }>(
    'me/player/currently-playing'
  );
  // podcasts, local files without a Spotify page and explicit songs fall through to the last clean song
  if (now?.is_playing && now.item?.type === 'track' && !now.item.explicit && now.item.external_urls?.spotify) {
    return {
      playing: true,
      ...card(now.item),
      progress: now.progress_ms ?? 0,
      duration: now.item.duration_ms,
      at: Date.now(),
    };
  }
  const recent = await spotify<{ items: { track: Track; played_at: string }[] }>('me/player/recently-played?limit=20');
  const last = recent?.items.find((i) => !i.track.explicit);
  return last ? { playing: false, ...card(last.track), playedAt: Date.parse(last.played_at) } : null;
}

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  const send = (status: number, payload: unknown, cache = 'no-store') => {
    res.statusCode = status;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', cache);
    res.end(JSON.stringify(payload));
  };
  if (req.method && req.method !== 'GET') return send(405, { error: 'method not allowed' });

  if (!configured()) return send(200, { track: null });

  try {
    // shared cache, so many visitors still mean only a few calls to Spotify
    send(200, { track: await nowPlaying() }, 'public, max-age=0, s-maxage=15, stale-while-revalidate=30');
  } catch (err) {
    console.error('now-playing:', err instanceof Error ? err.message : err);
    send(200, { track: null }, 'public, max-age=0, s-maxage=60');
  }
}
