// Whether a manhwa is still running, for the list on /library. manhwas-status.json is from AniList and MangaUpdates,
// looked up in December 2026. A title that isn't in there yet is looked up on AniList while the site is built.
import known from '../content/manhwas-status.json';

const WORDS: Record<string, string> = { FINISHED: 'finished', RELEASING: 'ongoing', HIATUS: 'on a break', CANCELLED: 'cancelled' };

export async function statusOf({ title, anilist }: { title: string; anilist?: number }): Promise<string> {
  const status = (known as Record<string, string>)[title];
  if (status || !anilist) return status ?? '';
  try {
    const res = await fetch('https://graphql.anilist.co', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: 'query ($id: Int) { Media(id: $id, type: MANGA) { status } }', variables: { id: anilist } }),
      signal: AbortSignal.timeout(10_000),
    });
    return WORDS[(await res.json()).data.Media.status] ?? '';
  } catch {
    return ''; // an empty cell is no reason to stop a build
  }
}
