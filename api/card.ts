import type { IncomingMessage, ServerResponse } from 'node:http';

const RESET = '\x1b[0m';
const BOLD = '\x1b[1m';
const MAUVE = '\x1b[38;2;203;166;247m';
const TEXT = '\x1b[38;2;205;214;244m';
const SUB = '\x1b[38;2;166;173;200m';
const FAINT = '\x1b[38;2;147;153;178m';
const BLUE = '\x1b[38;2;137;180;250m';
const TEAL = '\x1b[38;2;148;226;213m';
const GREEN = '\x1b[38;2;166;227;161m';
const BORDER = '\x1b[38;2;69;71;90m';

const INNER_WIDTH = 77;
const ANSI_RE = /\x1b\[[0-9;]*m/g;

function row(content = ''): string {
  const visible = content.replace(ANSI_RE, '').length;
  const pad = Math.max(0, INNER_WIDTH - 3 - visible);
  return `${BORDER}  │${RESET}   ${content}${' '.repeat(pad)}${BORDER}│${RESET}`;
}

function splitRow(left: string, right: string): string {
  const lv = left.replace(ANSI_RE, '').length;
  const rv = right.replace(ANSI_RE, '').length;
  const gap = Math.max(1, INNER_WIDTH - 6 - lv - rv);
  return `${BORDER}  │${RESET}   ${left}${' '.repeat(gap)}${right}   ${BORDER}│${RESET}`;
}

const CARD = [
  '',
  `${BORDER}  ╭${'─'.repeat(INNER_WIDTH)}╮${RESET}`,
  row(),
  splitRow(`${BOLD}${MAUVE}sujal taneja${RESET}  ${FAINT}=^.^=${RESET}`, `${FAINT}sujaltaneja.com${RESET}`),
  row(),
  row(`${TEXT}Software engineer working across products, backends, and AI.${RESET}`),
  row(`${SUB}I like systems that make promises, and figuring out how they keep them.${RESET}`),
  row(),
  row(`${BORDER}${'─'.repeat(INNER_WIDTH - 6)}${RESET}`),
  row(),
  splitRow(`${FAINT}experience${RESET}`, `${FAINT}jul - dec 2026${RESET}`),
  row(`${BOLD}${TEXT}Autodesk${RESET} ${SUB}· Software Development Intern, Fusion${RESET}`),
  row(`${SUB}Worked on Kanban and inline editing for Task Management (React, GraphQL)${RESET}`),
  row(`${SUB}and its telemetry in the C++ desktop client. Launched in October 2026.${RESET}`),
  row(),
  row(`${FAINT}projects${RESET}`),
  row(`${MAUVE}01${RESET}  ${TEXT}isthatcat${RESET}              ${SUB}Play skribbl.io from your terminal${RESET}`),
  row(`${MAUVE}02${RESET}  ${TEXT}catppuccin for x chat${RESET}  ${SUB}Your Catppuccin theme, inside X Chat${RESET}`),
  row(`${MAUVE}03${RESET}  ${TEXT}meow-cursors${RESET}           ${SUB}Cat paw cursors for Linux, Windows and CSS${RESET}`),
  row(`${MAUVE}04${RESET}  ${TEXT}tardi${RESET}                  ${SUB}Durable workflow engine on Postgres${RESET} ${GREEN}(building)${RESET}`),
  row(`${MAUVE}05${RESET}  ${TEXT}dendro${RESET}                 ${SUB}Change control for hardware teams${RESET} ${FAINT}(up next)${RESET}`),
  row(),
  row(`${FAINT}notes${RESET}`),
  row(`${TEXT}how browser theme overriding works & why shadow DOMs break it${RESET}`),
  row(`${BLUE}https://sujaltaneja.com/notes${RESET}`),
  row(),
  row(`${BORDER}${'─'.repeat(INNER_WIDTH - 6)}${RESET}`),
  row(),
  row(`${TEAL}web${RESET}      ${BLUE}https://sujaltaneja.com${RESET}`),
  row(`${TEAL}resume${RESET}   ${BLUE}https://sujaltaneja.com/resume.pdf${RESET}`),
  row(`${TEAL}github${RESET}   ${BLUE}https://github.com/sujal-taneja${RESET}`),
  row(`${TEAL}linkedin${RESET} ${BLUE}https://linkedin.com/in/sujaltaneja${RESET}`),
  row(`${TEAL}email${RESET}    ${TEXT}sujaltaneja10@gmail.com${RESET}`),
  row(),
  `${BORDER}  ╰${'─'.repeat(INNER_WIDTH)}╯${RESET}`,
  '',
].join('\n');

export default function handler(_req: IncomingMessage, res: ServerResponse) {
  res.statusCode = 200;
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.setHeader('Vary', 'User-Agent');
  res.setHeader('Cache-Control', 'public, max-age=3600');
  res.end(CARD);
}
