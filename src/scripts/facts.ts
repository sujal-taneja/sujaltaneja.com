// How many chapters a manhwa has and whether it is still running, for the table on /library.
// The numbers in manhwas-facts.json are from AniList and MangaUpdates, looked up in December 2026. A series that is still
// running shows its number with a plus, so it stays true. A title that isn't in there yet is looked up on AniList while
// the site is built. AniList only knows the number once a series is over, so until then that one stays empty.
import known from '../content/manhwas-facts.json';

type Facts = { chapters?: number; status?: string };
const STATUS: Record<string, string> = { FINISHED: 'finished', RELEASING: 'ongoing', HIATUS: 'on a break', CANCELLED: 'cancelled' };

export async function factsOf({ title, anilist }: { title: string; anilist?: number }): Promise<Facts> {
  const fact = (known as Record<string, Facts>)[title];
  if (fact || !anilist) return fact ?? {};
  try {
    const res = await fetch('https://graphql.anilist.co', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: 'query ($id: Int) { Media(id: $id, type: MANGA) { chapters status } }', variables: { id: anilist } }),
      signal: AbortSignal.timeout(10_000),
    });
    const media = (await res.json()).data.Media;
    return { chapters: media.chapters ?? undefined, status: STATUS[media.status] };
  } catch {
    return {}; // two empty cells are no reason to stop a build
  }
}
