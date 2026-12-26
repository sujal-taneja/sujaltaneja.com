import { useEffect, useRef, useState } from 'react';

// The still, and a short clip of the same drawing being made. It plays when the row comes into view, and again on
// hovering it. The clip ends on the still, and is only downloaded when it's needed. Reduced motion keeps the still.
export default function DrawingPreview({ still, clip, alt }: { still: string; clip: string; alt: string }) {
  const video = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    const v = video.current;
    const row = v?.closest('li');
    if (!v || !row) return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const play = () => {
      if (!v.paused && !v.ended) return; // already drawing, let it finish
      v.currentTime = 0;
      v.play().catch(() => {});
    };
    const hover = (e: PointerEvent) => e.pointerType === 'mouse' && play();
    // all of it on screen, and not only at the very bottom, where nobody is looking yet
    const seen = new IntersectionObserver(
      ([picture]) => {
        if (picture.isIntersecting) return play();
        v.pause();
        setPlaying(false);
      },
      { threshold: 0.95, rootMargin: '0px 0px -18% 0px' }
    );
    seen.observe(v);
    row.addEventListener('pointerenter', hover);
    return () => {
      seen.disconnect();
      row.removeEventListener('pointerenter', hover);
    };
  }, []);

  return (
    <div className="relative h-full w-full transition-transform duration-200 group-hover:scale-[1.03]">
      <img src={still} alt={alt} className="h-full w-full object-cover object-[50%_36%]" loading="lazy" />
      <video
        ref={video}
        src={clip}
        muted
        playsInline
        preload="none"
        aria-hidden="true"
        tabIndex={-1}
        onPlaying={() => setPlaying(true)}
        className="absolute inset-0 h-full w-full object-cover object-[50%_36%] transition-opacity duration-200"
        style={{ opacity: playing ? 1 : 0 }}
      />
    </div>
  );
}
