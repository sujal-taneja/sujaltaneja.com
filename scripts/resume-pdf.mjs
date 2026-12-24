// Prints the site's one-page sheet (src/components/PrintSheet.astro) to sheet.pdf (git-ignored).
// It is what Ctrl+P gives, not the resume: that one is a separate file, public/resume.pdf.
// Needs Chrome and the dev server: `npm run dev`, then `npm run resume`.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const url = process.argv[2] ?? 'http://localhost:4321/';
if (!(await fetch(url).catch(() => null))?.ok) {
  console.error(`nothing at ${url}, start the dev server first`);
  process.exit(1);
}
const profile = mkdtempSync(join(tmpdir(), 'resume-'));
const { status } = spawnSync(
  process.env.CHROME ?? 'google-chrome',
  ['--headless=new', `--user-data-dir=${profile}`, '--no-pdf-header-footer', '--virtual-time-budget=5000', `--print-to-pdf=${resolve('sheet.pdf')}`, url],
  { stdio: 'inherit' }
);
rmSync(profile, { recursive: true, force: true });
process.exit(status ?? 1);
