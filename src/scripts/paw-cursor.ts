const SIZE = 32;

/** a meow-cursors svg as a CSS cursor in the current theme and accent, x and y being its click point from 0 to 1 */
export function pawCursor(svg: string, x: number, y: number, fallback: string) {
  // read the colours each time, the theme may have changed
  const css = getComputedStyle(document.documentElement);
  const color = (name: string) => css.getPropertyValue(name).trim();
  // blue has a line of its own: the paws are filled with the accent, and as big as the one for links in Base.astro
  const line = color('--cursor-line');
  const size = line ? 26 : SIZE;
  if (line) svg = svg.replace(/stroke-width="[^"]+"/, 'stroke-width="2.6" paint-order="stroke"').replace(/ r="[^"]+"/g, ' r="1.15"');
  const source = svg
    .replace('width="64" height="64"', `width="${size}" height="${size}"`)
    .replaceAll('{{base}}', color(line ? '--accent' : '--base'))
    .replaceAll('{{accent}}', line || color('--accent'));
  return `url("data:image/svg+xml,${encodeURIComponent(source)}") ${Math.round(x * size)} ${Math.round(y * size)}, ${fallback}`;
}
