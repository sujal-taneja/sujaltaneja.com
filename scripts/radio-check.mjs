// Songs for /radio only show up after someone looked at them.
//   node scripts/radio-check.mjs               lists the new ones, with their covers
//   node scripts/radio-check.mjs ok <id> ...   shows these
//   node scripts/radio-check.mjs no <id> ...   never shows these
//   node scripts/radio-check.mjs lineup             lists what's on now, in order
//   node scripts/radio-check.mjs lineup <id> ...    puts these on, in this order
// A changed lineup also goes into the playlist on Spotify, the one in src/content/site.json.
// Needs UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN, from the environment or .env.local.
// Changing the lineup also needs the three SPOTIFY_ values that scripts/spotify-login.mjs uses and saves.
import fs from 'node:fs';
import { accessToken } from '../api/_spotify.ts';

const FILE = new URL('../.env.local', import.meta.url);
const env = fs.existsSync(FILE) ? fs.readFileSync(FILE, 'utf8') : '';
const read = (key) => process.env[key] || env.match(new RegExp(`^${key}="?([^"\\n]*)"?$`, 'm'))?.[1];
const url = read('UPSTASH_REDIS_REST_URL');
const token = read('UPSTASH_REDIS_REST_TOKEN');
if (!url || !token) {
  console.error('Add UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN to .env.local first.');
  process.exit(1);
}
for (const key of ['SPOTIFY_CLIENT_ID', 'SPOTIFY_CLIENT_SECRET', 'SPOTIFY_REFRESH_TOKEN']) process.env[key] = read(key) ?? '';
Object.assign(process.env, { UPSTASH_REDIS_REST_URL: url, UPSTASH_REDIS_REST_TOKEN: token });

async function kv(...cmd) {
  const res = await fetch(url, { method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: JSON.stringify(cmd) });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error ?? res.status);
  return data.result;
}

// the same shape api/radio.ts saves
async function details(ids) {
  const access = await accessToken();
  return Promise.all(
    ids.map(async (id) => {
      const res = await fetch(`https://api.spotify.com/v1/tracks/${id}`, { headers: { Authorization: `Bearer ${access}` } });
      if (!res.ok) throw new Error(`spotify says ${res.status} for ${id}`);
      const track = await res.json();
      const [large, image = large] = track.album.images;
      return { id, title: track.name, artist: track.artists.map((a) => a.name).join(', '), image: image.url, large: large.url, url: track.external_urls.spotify };
    })
  );
}

/** Saves the songs for the radio and puts the same ones into the playlist */
async function air(songs) {
  await kv('SET', 'radio:lineup', JSON.stringify(songs));
  const { playlist } = JSON.parse(fs.readFileSync(new URL('../src/content/site.json', import.meta.url), 'utf8'));
  const res = await fetch(`https://api.spotify.com/v1/playlists/${playlist.split('/').pop()}/items`, {
    method: 'PUT',
    headers: { Authorization: `Bearer ${await accessToken()}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ uris: songs.map((s) => `spotify:track:${s.id}`) }),
  });
  if (!res.ok) throw new Error(`the radio is up to date, but the playlist isn't: spotify says ${res.status}`);
}

const lineup = async () => JSON.parse((await kv('GET', 'radio:lineup')) ?? '[]');
const [answer, ...ids] = process.argv.slice(2);
if (answer === 'lineup' && !ids.length) {
  for (const s of await lineup()) console.log(`${s.id}  ${s.title} · ${s.artist}`);
} else if (answer) {
  if (!['ok', 'no', 'lineup'].includes(answer) || !ids.length) {
    console.error('Usage: node scripts/radio-check.mjs [ok|no|lineup <id> ...]');
    process.exit(1);
  }
  const no = answer === 'no';
  await kv('SREM', no ? 'radio:ok' : 'radio:no', ...ids);
  await kv('SADD', no ? 'radio:no' : 'radio:ok', ...ids);
  if (answer === 'lineup') await air(await details(ids));
  const now = no ? await lineup() : [];
  if (now.some((s) => ids.includes(s.id))) await air(now.filter((s) => !ids.includes(s.id)));
  console.log(`${answer}: ${ids.length}`);
} else {
  const seen = new Set([...(await kv('SMEMBERS', 'radio:ok')), ...(await kv('SMEMBERS', 'radio:no'))]);
  const months = await kv('HGETALL', 'radio:months');
  const fresh = new Map();
  for (let i = 0; i < months.length; i += 2) {
    for (const song of JSON.parse(months[i + 1])) if (!seen.has(song.id)) fresh.set(song.id, song);
  }
  for (const s of fresh.values()) console.log(`${s.id}  ${s.title} · ${s.artist}\n  ${s.image}`);
  console.log(`${fresh.size} to look at`);
}
