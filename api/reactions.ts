import crypto from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { REACTIONS } from './_reactions.js';

const VISITOR_DAYS = 180; // how long somebody's hearts are counted as theirs
const MAX_PER_VISITOR = 16;
const memoryStore = new Map<string, number>();

function getKvConfig() {
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return null;
  return { url: url.replace(/\/$/, ''), token };
}

// One step on the server, so two clicks at the same moment can't both pass the limit, and a visitor's count can't be
// kept without its end date
const ADD = `
local add = math.min(tonumber(ARGV[1]), tonumber(ARGV[2]) - tonumber(redis.call('GET', KEYS[1]) or '0'))
if add > 0 then
  redis.call('INCRBY', KEYS[1], add)
  redis.call('EXPIRE', KEYS[1], ARGV[3])
  return redis.call('INCRBY', KEYS[2], add)
end
return tonumber(redis.call('GET', KEYS[2]) or '0')
`;

async function kvCommand(cmd: string[]): Promise<number | null> {
  const cfg = getKvConfig();
  if (!cfg) return null;
  const res = await fetch(cfg.url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${cfg.token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(cmd),
  });
  if (!res.ok) return null;
  const data = (await res.json()) as { result?: number | string | null };
  const num = Number(data?.result ?? 0);
  return Number.isFinite(num) ? num : 0;
}

/** Browsers always say where a POST comes from. Only this site may send one, or a preview of it to itself */
function isAllowedOrigin(req: IncomingMessage): boolean {
  const { origin, host } = req.headers;
  if (!origin) return false;
  try {
    const from = new URL(origin);
    return from.origin === 'https://sujaltaneja.com' || from.origin === 'https://www.sujaltaneja.com' || from.host === host;
  } catch {
    return false;
  }
}

function visitorHash(req: IncomingMessage, slug: string): string {
  const forwarded = req.headers['x-forwarded-for'];
  const rawIp = Array.isArray(forwarded)
    ? forwarded[0]
    : (forwarded || req.socket?.remoteAddress || 'unknown').split(',')[0].trim();
  return crypto.createHash('sha256').update(`${rawIp}:${slug}`).digest('hex').slice(0, 16);
}

function sendJson(res: ServerResponse, status: number, payload: unknown) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(payload));
}

async function readJsonBody(req: IncomingMessage & { body?: unknown }): Promise<Record<string, unknown>> {
  if (req.body && typeof req.body === 'object') return req.body as Record<string, unknown>;
  if (typeof req.body === 'string') {
    try { return JSON.parse(req.body); } catch { return {}; }
  }
  const chunks: Buffer[] = [];
  let total = 0;
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    total += buf.length;
    if (total > 4096) return {};
    chunks.push(buf);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    return {};
  }
}

export default async function handler(
  req: IncomingMessage & { query?: Record<string, string | string[]>; body?: unknown },
  res: ServerResponse
) {
  const method = (req.method || 'GET').toUpperCase();

  if (method === 'GET') {
    const urlObj = new URL(req.url || '/', 'https://sujaltaneja.com');
    const rawSlug = (typeof req.query?.slug === 'string' ? req.query.slug : urlObj.searchParams.get('slug')) || '';
    if (!REACTIONS.includes(rawSlug)) {
      return sendJson(res, 400, { error: 'invalid slug' });
    }

    const key = `reactions:${rawSlug}`;
    const kvCount = await kvCommand(['GET', key]).catch(() => null);
    if (kvCount !== null) {
      return sendJson(res, 200, { slug: rawSlug, count: kvCount, persisted: true });
    }
    return sendJson(res, 200, { slug: rawSlug, count: memoryStore.get(key) ?? 0, persisted: false });
  }

  if (method === 'POST') {
    if (!isAllowedOrigin(req)) {
      return sendJson(res, 403, { error: 'forbidden origin' });
    }

    const body = await readJsonBody(req);
    const rawSlug = typeof body.slug === 'string' ? body.slug : '';
    const rawDelta =
      typeof body.delta === 'number' && Number.isFinite(body.delta) ? Math.trunc(body.delta) : 1;

    if (!REACTIONS.includes(rawSlug)) {
      return sendJson(res, 400, { error: 'invalid slug' });
    }

    const delta = Math.max(1, Math.min(MAX_PER_VISITOR, rawDelta));
    const key = `reactions:${rawSlug}`;
    const userKey = `reactions:u:${rawSlug}:${visitorHash(req, rawSlug)}`;

    const kvCount = await kvCommand([
      'EVAL', ADD, '2', userKey, key, String(delta), String(MAX_PER_VISITOR), String(VISITOR_DAYS * 86400),
    ]).catch(() => null);
    if (kvCount !== null) {
      return sendJson(res, 200, { slug: rawSlug, count: kvCount, persisted: true });
    }

    const usedMem = memoryStore.get(userKey) ?? 0;
    const allowed = Math.max(0, Math.min(delta, MAX_PER_VISITOR - usedMem));
    memoryStore.set(userKey, usedMem + allowed);
    const next = (memoryStore.get(key) ?? 0) + allowed;
    memoryStore.set(key, next);
    return sendJson(res, 200, { slug: rawSlug, count: next, persisted: false });
  }

  return sendJson(res, 405, { error: 'method not allowed' });
}
