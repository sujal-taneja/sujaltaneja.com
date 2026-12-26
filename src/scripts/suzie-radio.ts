// What the radio (/radio) and its strip on the homepage share.

export type Song = { id: string; title: string; artist: string; image: string; large: string; url: string; ms?: number };
export type Playback = { playingURI?: string; isPaused: boolean; duration: number; position: number };
export type Player = {
  addListener(name: 'playback_update', run: (e: { data: Playback }) => void): void;
  addListener(name: 'ready', run: () => void): void;
  loadEntity(uri: string): void;
  play(): void;
  pause(): void;
  resume(): void;
  seek(seconds: number): void;
  destroy(): void;
};
export type SpotifyApi = {
  createController(el: HTMLElement, options: Record<string, unknown>, ready: (player: Player) => void): void;
};

/** Where the radio goes on when someone comes back to it. It lasts until the site is loaded again */
export const visit = {
  song: '',
  still: false, // it was paused
};

// Spotify calls this once per visit, and people can leave the page and come back
let api: Promise<SpotifyApi> | null = null;
export const loadApi = () =>
  (api ??= new Promise((done, fail) => {
    Object.assign(window, { onSpotifyIframeApiReady: done });
    const script = document.createElement('script');
    script.src = 'https://open.spotify.com/embed/iframe-api/v1';
    script.async = true;
    script.onerror = () => {
      api = null;
      script.remove();
      fail(new Error('spotify player did not load'));
    };
    document.head.append(script);
  }));

let warmed = false;
/**
 * Spotify's player is about a megabyte, and without this it only starts to load when its script is there.
 * So a silent copy without a song goes ahead, and the real player finds its files in the browser's cache.
 */
export function warm() {
  if (warmed) return;
  warmed = true;
  loadApi().catch(() => {});
  const frame = document.createElement('iframe');
  frame.src = 'https://open.spotify.com/embed/track/3zBdVzYsuqVPyMk1YFiPcg?theme=0&utm_source=iframe-api';
  frame.tabIndex = -1;
  frame.ariaHidden = 'true';
  frame.style.cssText = 'position:fixed;bottom:0;left:0;width:1px;height:1px;border:0;opacity:0;pointer-events:none';
  const gone = () => {
    removeEventListener('message', heard);
    clearTimeout(timer);
    frame.remove();
  };
  const heard = (e: MessageEvent) => e.source === frame.contentWindow && e.data?.type === 'ready' && gone();
  const timer = setTimeout(gone, 30_000);
  addEventListener('message', heard);
  document.body.append(frame);
}

export const SONGS = 7; // on the strip. Five are visible, the outer two wait for their turn

/** The songs around the first one, which is in the middle */
export function around<T>(songs: T[]): T[] {
  if (songs.length < SONGS) return [];
  return Array.from({ length: SONGS }, (_, i) => songs.at((i - Math.floor(SONGS / 2)) % songs.length)!);
}
