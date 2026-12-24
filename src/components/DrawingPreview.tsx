import { useEffect, useRef, useState } from 'react';

// The still, and on hovering the row, a short clip of the same drawing being made. The clip ends on the still, and is
// only downloaded on the first hover. Touch screens and reduced motion keep the still.
export default function DrawingPreview({ still, clip, alt }: { still: string; clip: string; alt: string }) {
  const video = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    const v = video.current;
    const row = v?.closest('li');
    if (!v || !row) return;
    const start = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      v.currentTime = 0;
      v.play().catch(() => {});
    };
    const stop = () => {
      v.pause();
      setPlaying(false);
    };
    row.addEventListener('pointerenter', start);
    row.addEventListener('pointerleave', stop);
    return () => {
      row.removeEventListener('pointerenter', start);
      row.removeEventListener('pointerleave', stop);
    };
  }, []);

  return (
    <div className="relative h-full w-full transition-transform duration-200 group-hover:scale-[1.03]">
      <img src={still} alt={alt} className="h-full w-full object-cover object-top" loading="lazy" />
      <video
        ref={video}
        src={clip}
        muted
        playsInline
        preload="none"
        aria-hidden="true"
        tabIndex={-1}
        onPlaying={() => setPlaying(true)}
        className="absolute inset-0 h-full w-full object-cover object-top transition-opacity duration-200"
        style={{ opacity: playing ? 1 : 0 }}
      />
    </div>
  );
}
