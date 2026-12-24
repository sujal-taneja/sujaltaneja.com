import crypto from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';

// What Sujal is listening to, for the card on /about.
// Needs SPOTIFY_CLIENT_ID, SPOTIFY_CLIENT_SECRET and SPOTIFY_REFRESH_TOKEN.
// Spotify logins last 6 months: run `node scripts/spotify-login.mjs` again after that.

type Track = {
  name: string;
  type?: string;
  explicit?: boolean;
  duration_ms: number;
  external_urls?: { spotify?: string };
  artists: { name: string }[];
  album: { images: { url: string; width: number | null }[] };
};

let access: { token: string; until: number } | null = null;
let rotated: string | null = null;

async function kv(cmd: string[]): Promise<string | null> {
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return null;
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(cmd),
    });
    const data = res.ok ? ((await res.json()) as { result?: unknown }) : null;
    return typeof data?.result === 'string' ? data.result : null;
  } catch {
    return null;
  }
}

async function accessToken(id: string, secret: string, refresh: string): Promise<string> {
  if (access && Date.now() < access.until) return access.token;

  // Spotify may swap the refresh token for a new one. The key depends on the token
  // in the environment, so a fresh login always wins over an old swapped one.
  const key = `spotify:refresh:${crypto.createHash('sha256').update(refresh).digest('hex').slice(0, 16)}`;
  const current = rotated ?? (await kv(['GET', key])) ?? refresh;
  const res = await fetch('https://accounts.spotify.com/api/token', {
    method: 'POST',
    headers: {
      Authorization: `Basic ${Buffer.from(`${id}:${secret}`).toString('base64')}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: current }),
  });
  const data = (await res.json().catch(() => ({}))) as {
    access_token?: string;
    expires_in?: number;
    refresh_token?: string;
    error?: string;
  };
  if (!res.ok || !data.access_token) throw new Error(`token ${res.status} ${data.error ?? ''}`);
  if (data.refresh_token && data.refresh_token !== current) {
    rotated = data.refresh_token;
    await kv(['SET', key, rotated]);
  }
  access = { token: data.access_token, until: Date.now() + ((data.expires_in ?? 3600) - 60) * 1000 };
  return access.token;
}

async function spotify<T>(path: string, token: string): Promise<T | null> {
  const res = await fetch(`https://api.spotify.com/v1/me/player/${path}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (res.status === 204) return null;
  if (res.status === 401) access = null;
  if (!res.ok) throw new Error(`${path} ${res.status}`);
  return (await res.json()) as T;
}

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

async function nowPlaying(id: string, secret: string, refresh: string) {
  const token = await accessToken(id, secret, refresh);
  const now = await spotify<{ is_playing: boolean; progress_ms: number | null; item: Track | null }>(
    'currently-playing',
    token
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
  const recent = await spotify<{ items: { track: Track; played_at: string }[] }>('recently-played?limit=20', token);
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

  const { SPOTIFY_CLIENT_ID: id, SPOTIFY_CLIENT_SECRET: secret, SPOTIFY_REFRESH_TOKEN: refresh } = process.env;
  if (!id || !secret || !refresh) return send(200, { track: null });

  try {
    // shared cache, so many visitors still mean only a few calls to Spotify
    send(200, { track: await nowPlaying(id, secret, refresh) }, 'public, max-age=0, s-maxage=15, stale-while-revalidate=30');
  } catch (err) {
    console.error('now-playing:', err instanceof Error ? err.message : err);
    send(200, { track: null }, 'public, max-age=0, s-maxage=60');
  }
}
