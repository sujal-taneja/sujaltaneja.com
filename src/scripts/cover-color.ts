/** For a cover that has none */
export const NO_COLOR = 'oklch(0.34 0.03 280)';
const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));
const wrap = (n: number, count: number) => ((n % count) + count) % count;

/** The strongest colour of a cover, dark enough for white letters */
export function tint(img: HTMLImageElement): string {
  const size = 40;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(img, 0, 0, size, size);
  const { data } = ctx.getImageData(0, 0, size, size);
  const hues = Array.from({ length: 18 }, () => [0, 0, 0, 0]);
  for (let i = 0; i < data.length; i += 4) {
    const [r, g, b] = [data[i], data[i + 1], data[i + 2]];
    const max = Math.max(r, g, b);
    const range = max - Math.min(r, g, b);
    if (max < 40 || range < 20) continue;
    const hue = max === r ? wrap((g - b) / range, 6) : max === g ? (b - r) / range + 2 : (r - g) / range + 4;
    const weight = (range / max) ** 2 * (max / 255);
    const bin = hues[Math.floor(hue * 3) % 18];
    [r, g, b, 1].forEach((value, n) => (bin[n] += value * weight));
  }
  const [r, g, b, weight] = hues.reduce((best, bin) => (bin[3] > best[3] ? bin : best));
  if (weight < size * size * 0.0045) return NO_COLOR;
  const [lr, lg, lb] = [r, g, b].map((v) => (v / weight / 255) ** 2.2);
  const l = Math.cbrt(0.4122 * lr + 0.5363 * lg + 0.0515 * lb);
  const m = Math.cbrt(0.2119 * lr + 0.6807 * lg + 0.1074 * lb);
  const s = Math.cbrt(0.0883 * lr + 0.2817 * lg + 0.63 * lb);
  const light = 0.2105 * l + 0.7936 * m - 0.0041 * s;
  const x = 1.978 * l - 2.4286 * m + 0.4506 * s;
  const y = 0.026 * l + 0.7828 * m - 0.8087 * s;
  let hue = wrap((Math.atan2(y, x) * 180) / Math.PI, 360);
  // dark yellow is the colour of mud, gold is the better one
  if (hue > 70 && hue < 125) hue = 70 + (hue - 70) * 0.12;
  return `oklch(${clamp(light * 0.8, 0.34, 0.46).toFixed(3)} ${clamp(Math.hypot(x, y), 0.05, 0.15).toFixed(3)} ${hue.toFixed(1)})`;
}
