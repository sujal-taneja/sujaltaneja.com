// Log in to Spotify once and save the refresh token to .env.local.
// Usage: node scripts/spotify-login.mjs   (again every 6 months, that is how long a login lasts)
// The app in the Spotify dashboard needs this redirect URI: http://127.0.0.1:8888/callback
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';

const FILE = new URL('../.env.local', import.meta.url);
const REDIRECT = 'http://127.0.0.1:8888/callback';
const env = fs.existsSync(FILE) ? fs.readFileSync(FILE, 'utf8') : '';
const read = (key) => process.env[key] || env.match(new RegExp(`^${key}="?([^"\\n]*)"?$`, 'm'))?.[1];

const id = read('SPOTIFY_CLIENT_ID');
const secret = read('SPOTIFY_CLIENT_SECRET');
if (!id || !secret) {
  console.error('Add SPOTIFY_CLIENT_ID and SPOTIFY_CLIENT_SECRET to .env.local first.');
  process.exit(1);
}

const state = crypto.randomBytes(16).toString('hex');
const login = `https://accounts.spotify.com/authorize?${new URLSearchParams({
  response_type: 'code',
  client_id: id,
  // the first two are for the card on /about, the third one for /radio, the last one for the radio's playlist
  scope: 'user-read-currently-playing user-read-recently-played user-top-read playlist-modify-public',
  redirect_uri: REDIRECT,
  state,
})}`;

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, REDIRECT);
  if (url.pathname !== '/callback') return res.writeHead(404).end();
  const done = (text, code) => {
    res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8', Connection: 'close' }).end(text);
    console.log(text);
    server.close();
    process.exitCode = code;
  };
  if (url.searchParams.get('state') !== state) return res.writeHead(400).end('wrong state');
  const code = url.searchParams.get('code');
  if (!code) return done(`Spotify said no: ${url.searchParams.get('error')}`, 1);

  const token = await fetch('https://accounts.spotify.com/api/token', {
    method: 'POST',
    headers: {
      Authorization: `Basic ${Buffer.from(`${id}:${secret}`).toString('base64')}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams({ grant_type: 'authorization_code', code, redirect_uri: REDIRECT }),
  }).then((r) => r.json());
  if (!token.refresh_token) return done(`Login failed: ${token.error} ${token.error_description ?? ''}`, 1);

  const kept = (fs.existsSync(FILE) ? fs.readFileSync(FILE, 'utf8') : '')
    .split('\n')
    .filter((line) => line && !line.startsWith('SPOTIFY_REFRESH_TOKEN='));
  fs.writeFileSync(FILE, [...kept, `SPOTIFY_REFRESH_TOKEN="${token.refresh_token}"`, ''].join('\n'), { mode: 0o600 });
  done('Done, you can close this tab. The login is saved in .env.local.', 0);
});
server.listen(8888, '127.0.0.1', () => console.log(`Open this and press Agree:\n${login}`));
