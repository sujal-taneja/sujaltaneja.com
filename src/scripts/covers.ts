// The cover of a manhwa in manhwas-read.json. An entry needs only its title and its AniList number: without a file in
// public/library/shelf the cover is asked for while the site is built, made small, and goes out with the site.
import { existsSync } from 'node:fs';
import { getImage } from 'astro:assets';

type Entry = { title: string; anilist?: number; image?: string };

export async function coverOf({ title, anilist, image }: Entry): Promise<string> {
  if (image && !image.startsWith('http')) return image;
  const file = `/library/shelf/${anilist}.webp`;
  if (!image && existsSync(`public${file}`)) return file;
  try {
    const src = image ?? (await fromAniList(anilist!));
    return (await getImage({ src, width: 300, height: 440, fit: 'cover', format: 'webp' })).src;
  } catch (err) {
    // better no build than a site with a hole in it
    throw new Error(`no cover for "${title}" in manhwas-read.json: ${err instanceof Error ? err.message : err}`);
  }
}

async function fromAniList(id: number): Promise<string> {
  const res = await fetch('https://graphql.anilist.co', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query: 'query ($id: Int) { Media(id: $id, type: MANGA) { coverImage { extraLarge } } }', variables: { id } }),
    signal: AbortSignal.timeout(10_000),
  });
  const cover = (await res.json())?.data?.Media?.coverImage?.extraLarge;
  if (!cover) throw new Error(`AniList has nothing for ${id}`);
  return cover;
}
