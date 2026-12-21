import { useEffect, useId, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';

interface NoteReactionProps {
  slug: string;
}

const MAX_CLICKS = 16;

interface FloatBurst {
  id: number;
  x: number;
}

export default function NoteReaction({ slug }: NoteReactionProps) {
  const clipId = useId();
  const reducedMotion = useReducedMotion();
  const [total, setTotal] = useState<number>(0);
  const [mine, setMine] = useState<number>(0);
  const [loaded, setLoaded] = useState(false);
  const [bursts, setBursts] = useState<FloatBurst[]>([]);

  const mineRef = useRef(0);
  const pendingDeltaRef = useRef(0);
  const flushTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const burstIdRef = useRef(0);

  const flush = (keepalive = false) => {
    const delta = pendingDeltaRef.current;
    if (delta <= 0) return;
    pendingDeltaRef.current = 0;
    fetch('/api/reactions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ slug, delta }),
      keepalive,
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!keepalive && data && typeof data.count === 'number') {
          setTotal((curr) => Math.max(curr, data.count));
        }
      })
      .catch(() => {});
  };

  useEffect(() => {
    const storageKey = `note-reactions:${slug}`;
    let localMine = 0;
    try {
      const saved = parseInt(localStorage.getItem(storageKey) || '0', 10);
      if (Number.isFinite(saved) && saved > 0) {
        localMine = Math.min(MAX_CLICKS, saved);
        mineRef.current = localMine;
        setMine(localMine);
        setTotal(localMine);
      }
    } catch {}

    let cancelled = false;
    fetch(`/api/reactions?slug=${encodeURIComponent(slug)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled) return;
        if (data && typeof data.count === 'number') {
          setTotal(Math.max(data.count, mineRef.current));
        }
        setLoaded(true);
      })
      .catch(() => {
        if (!cancelled) setLoaded(true);
      });

    const onPageHide = () => flush(true);
    window.addEventListener('pagehide', onPageHide);

    return () => {
      cancelled = true;
      window.removeEventListener('pagehide', onPageHide);
      if (flushTimerRef.current) {
        clearTimeout(flushTimerRef.current);
        flushTimerRef.current = null;
      }
      flush(true);
    };
  }, [slug]);

  const handleClick = () => {
    if (mineRef.current >= MAX_CLICKS) return;

    const nextMine = mineRef.current + 1;
    mineRef.current = nextMine;
    setMine(nextMine);
    setTotal((t) => t + 1);

    try {
      localStorage.setItem(`note-reactions:${slug}`, String(nextMine));
    } catch {}

    if (!reducedMotion) {
      const id = ++burstIdRef.current;
      const x = (Math.random() - 0.5) * 26;
      setBursts((prev) => [...prev.slice(-6), { id, x }]);
      setTimeout(() => {
        setBursts((prev) => prev.filter((b) => b.id !== id));
      }, 720);
    }

    pendingDeltaRef.current += 1;
    if (flushTimerRef.current) clearTimeout(flushTimerRef.current);
    flushTimerRef.current = setTimeout(() => flush(false), 420);
  };

  const fillPct = Math.min(1, mine / MAX_CLICKS);
  const fillY = 24 - fillPct * 24;
  const maxed = mine >= MAX_CLICKS;

  return (
    <div
      className="mt-14 flex flex-wrap items-center justify-between gap-x-4 gap-y-3 border-t pt-7"
      style={{ borderColor: 'var(--line)' }}
    >
      <div className="flex items-center gap-3.5">
        <div className="relative">
          <AnimatePresence>
            {bursts.map((b) => (
              <motion.span
                key={b.id}
                aria-hidden="true"
                initial={{ opacity: 0.95, y: 0, x: b.x, scale: 0.85 }}
                animate={{ opacity: 0, y: -30, x: b.x * 1.25, scale: 1.05 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
                className="pointer-events-none absolute -top-3 left-1/2 -translate-x-1/2 text-[11.5px] font-medium tabular-nums select-none"
                style={{ color: 'var(--accent)' }}
              >
                +1
              </motion.span>
            ))}
          </AnimatePresence>

          <motion.button
            type="button"
            onClick={handleClick}
            aria-disabled={maxed || undefined}
            whileTap={reducedMotion || maxed ? undefined : { scale: 0.88 }}
            whileHover={reducedMotion || maxed ? undefined : { scale: 1.05 }}
            transition={{ type: 'spring', stiffness: 500, damping: 24 }}
            aria-label={
              maxed
                ? `Maximum ${MAX_CLICKS} likes reached. Total likes: ${total}`
                : `Like this note (${mine} of ${MAX_CLICKS} used, ${total} total)`
            }
            title={maxed ? 'maxed out <3' : `tap up to ${MAX_CLICKS} times`}
            className={`cta-secondary inline-flex items-center gap-2 rounded-full px-3.5 py-2 select-none ${maxed ? 'cursor-default' : 'cursor-pointer'}`}
            style={{
              borderColor: mine > 0 ? 'color-mix(in srgb, var(--accent) 55%, var(--line-strong))' : undefined,
            }}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <defs>
                <clipPath id={clipId}>
                  <path d="M12 20.6C12 20.6 3.5 15.2 3.5 9.1C3.5 6.2 5.7 4 8.4 4C10 4 11.4 4.8 12 6.1C12.6 4.8 14 4 15.6 4C18.3 4 20.5 6.2 20.5 9.1C20.5 15.2 12 20.6 12 20.6Z" />
                </clipPath>
              </defs>
              <g clipPath={`url(#${clipId})`}>
                <motion.rect
                  x="0"
                  width="24"
                  height="24"
                  initial={false}
                  animate={{ y: fillY }}
                  transition={
                    reducedMotion
                      ? { duration: 0 }
                      : { type: 'spring', stiffness: 320, damping: 26 }
                  }
                  fill="var(--accent)"
                />
              </g>
              <path
                d="M12 20.6C12 20.6 3.5 15.2 3.5 9.1C3.5 6.2 5.7 4 8.4 4C10 4 11.4 4.8 12 6.1C12.6 4.8 14 4 15.6 4C18.3 4 20.5 6.2 20.5 9.1C20.5 15.2 12 20.6 12 20.6Z"
                stroke={mine > 0 ? 'var(--accent)' : 'var(--faint)'}
                strokeWidth="1.7"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>

            <span
              className="text-[13px] tabular-nums"
              style={{ color: mine > 0 ? 'var(--ink)' : 'var(--sec)' }}
            >
              {loaded ? total : '·'}
            </span>
          </motion.button>
        </div>

        <span className="text-[13px]" style={{ color: 'var(--faint)' }} aria-live="polite">
          {maxed
            ? 'thanks for reading <3'
            : mine >= 6
              ? 'glad you liked it :)'
              : mine >= 1
                ? 'thanks!'
                : 'enjoyed this?'}
        </span>
      </div>

      <a
        href="/notes"
        className="u-link shrink-0 whitespace-nowrap text-[13px]"
        style={{ color: 'var(--faint)' }}
      >
        ← all notes
      </a>
    </div>
  );
}
