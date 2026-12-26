// The screenshot has the plain chat on its left half and the themed one on its right. This lays the two over each
// other with a diagonal cut, Catppuccin on the left and plain black on the right, each zoomed in on its own cat.
const SRC = '/previews/xchat.webp';
const [IMG_W, IMG_H] = [1578, 728];

// x, y and w are the part of the screenshot each side shows, in its own pixels
const CROPS = {
  card: { themed: { x: 925, y: 145, w: 620 }, plain: { x: 14, y: 162, w: 710 }, cut: [57, 43] },
  thumb: { themed: { x: 925, y: 145, w: 760 }, plain: { x: 155, y: 195, w: 620 }, cut: [49, 37] },
};

const place = ({ x, y, w }: { x: number; y: number; w: number }) => ({
  position: 'absolute' as const,
  top: 0,
  left: `${(-x / w) * 100}%`,
  width: `${(IMG_W / w) * 100}%`,
  maxWidth: 'none',
  transform: `translateY(${(-y / IMG_H) * 100}%)`,
});

export default function XChatSplit({ size }: { size: keyof typeof CROPS }) {
  const { themed, plain, cut } = CROPS[size];
  return (
    <div className="relative h-full w-full overflow-hidden transition-transform duration-200 group-hover:scale-[1.03]">
      <img src={SRC} alt="X Chat in Catppuccin on the left, and plain black on the right" loading="lazy" decoding="async" style={place(themed)} />
      <div className="absolute inset-0 bg-black" style={{ clipPath: `polygon(${cut[0]}% 0, 100% 0, 100% 100%, ${cut[1]}% 100%)` }}>
        <img src={SRC} alt="" loading="lazy" decoding="async" style={place(plain)} />
      </div>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full">
        <path d={`M${cut[0]} 0L${cut[1]} 100`} stroke="var(--accent)" strokeWidth="2" vectorEffect="non-scaling-stroke" />
      </svg>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-[inherit]"
        style={{ boxShadow: 'inset 0 0 0 1px color-mix(in srgb, var(--ink) 14%, transparent)' }}
      />
    </div>
  );
}
