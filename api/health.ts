import type { IncomingMessage, ServerResponse } from 'node:http';

function getKvConfig() {
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return null;
  return { url: url.replace(/\/$/, ''), token };
}

export default async function handler(_req: IncomingMessage, res: ServerResponse) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');

  const cfg = getKvConfig();
  if (!cfg) {
    res.statusCode = 200;
    res.end(JSON.stringify({ ok: true, kv: 'unconfigured' }));
    return;
  }

  try {
    const r = await fetch(cfg.url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${cfg.token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(['PING']),
    });
    const data = r.ok ? ((await r.json()) as { result?: string }) : null;
    res.statusCode = r.ok ? 200 : 502;
    res.end(JSON.stringify({ ok: r.ok, kv: data?.result || 'error' }));
  } catch {
    res.statusCode = 502;
    res.end(JSON.stringify({ ok: false, kv: 'unreachable' }));
  }
}
