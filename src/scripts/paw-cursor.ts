const SIZE = 32;

/** a meow-cursors svg as a CSS cursor in the current theme and accent, x and y being its click point from 0 to 1 */
export function pawCursor(svg: string, x: number, y: number, fallback: string) {
  // read the colours each time, the theme may have changed
  const css = getComputedStyle(document.documentElement);
  const source = svg
    .replace('width="64" height="64"', `width="${SIZE}" height="${SIZE}"`)
    .replaceAll('{{base}}', css.getPropertyValue('--base').trim())
    .replaceAll('{{accent}}', css.getPropertyValue('--accent').trim());
  return `url("data:image/svg+xml,${encodeURIComponent(source)}") ${Math.round(x * SIZE)} ${Math.round(y * SIZE)}, ${fallback}`;
}
