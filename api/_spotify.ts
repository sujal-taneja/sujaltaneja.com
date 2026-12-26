import crypto from 'node:crypto';

// Shared by now-playing and radio. The underscore keeps Vercel from making this a page of its own.
// Needs SPOTIFY_CLIENT_ID, SPOTIFY_CLIENT_SECRET and SPOTIFY_REFRESH_TOKEN.
// Spotify logins last 6 months: run `node scripts/spotify-login.mjs` again after that.

let access: { token: string; until: number } | null = null;
let rotated: string | null = null;

/** One Redis command, or null when there is no database or it is down */
export async function kv<T = string>(cmd: string[]): Promise<T | null> {
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return null;
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(cmd),
    });
    const data = res.ok ? ((await res.json()) as { result?: T }) : null;
    return data?.result ?? null;
  } catch {
    return null;
  }
}

export const hasDatabase = () => Boolean(process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL);

export function configured() {
  const { SPOTIFY_CLIENT_ID, SPOTIFY_CLIENT_SECRET, SPOTIFY_REFRESH_TOKEN } = process.env;
  return Boolean(SPOTIFY_CLIENT_ID && SPOTIFY_CLIENT_SECRET && SPOTIFY_REFRESH_TOKEN);
}

export async function accessToken(): Promise<string> {
  if (access && Date.now() < access.until) return access.token;
  const { SPOTIFY_CLIENT_ID: id, SPOTIFY_CLIENT_SECRET: secret, SPOTIFY_REFRESH_TOKEN: refresh = '' } = process.env;

  // Spotify may swap the refresh token for a new one. The key depends on the token
  // in the environment, so a fresh login always wins over an old swapped one.
  // The database comes first, because the other function may have swapped it since.
  const key = `spotify:refresh:${crypto.createHash('sha256').update(refresh).digest('hex').slice(0, 16)}`;
  const current = (await kv(['GET', key])) ?? rotated ?? refresh;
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

/** GET api.spotify.com/v1/<path>, null when Spotify has nothing to say */
export async function spotify<T>(path: string): Promise<T | null> {
  const res = await fetch(`https://api.spotify.com/v1/${path}`, {
    headers: { Authorization: `Bearer ${await accessToken()}` },
    signal: AbortSignal.timeout(6000), // not on the login above: a new refresh token could get lost on the way
  });
  if (res.status === 204) return null;
  if (res.status === 401) access = null;
  if (!res.ok) throw new Error(`${path} ${res.status}`);
  return (await res.json()) as T;
}
