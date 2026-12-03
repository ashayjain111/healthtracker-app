import { createHash } from 'node:crypto';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { get, put, BlobPreconditionFailedError } from '@vercel/blob';

const responseHeaders = { 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' };
const reply = (status, error) => Response.json({ error }, { status, headers: responseHeaders });

export const config = { api: { bodyParser: false } };

export default async function handler(req, res) {
  let body;
  if (req.method === 'PUT') {
    const chunks = [];
    let size = 0;
    for await (const chunk of req) {
      size += chunk.length;
      if (size > 200000) {
        res.writeHead(413, responseHeaders).end();
        return;
      }
      chunks.push(chunk);
    }
    body = Buffer.concat(chunks);
  }
  const request = new Request('https://healthtracker.local/api/sync', {
    method: req.method, headers: req.headers, body
  });
  const response = await handle(request);
  res.writeHead(response.status, Object.fromEntries(response.headers));
  if (response.body) await pipeline(Readable.fromWeb(response.body), res);
  else res.end();
}

async function handle(request) {
  const token = /^Bearer ([a-f0-9]{64})$/.exec(request.headers.get('authorization') || '')?.[1];
  if (!token) return reply(401, 'Recovery authorization is required.');
  const pathname = 'vaults/' + createHash('sha256').update(token).digest('hex') + '.json';
  try {
    if (request.method === 'GET') {
      const result = await get(pathname, { access: 'private', useCache: false });
      if (!result) return reply(404, 'No backup exists.');
      return new Response(result.stream, {
        headers: { ...responseHeaders, 'Content-Type': 'application/json', 'X-Backup-Version': result.blob.etag }
      });
    }
    if (request.method !== 'PUT') return reply(405, 'Method not allowed.');
    const raw = await request.text();
    if (raw.length > 200000) return reply(413, 'Backup is too large.');
    let data;
    try { data = JSON.parse(raw); } catch { return reply(400, 'Invalid backup.'); }
    if (typeof data?.iv !== 'string' || !/^[a-f0-9]{24}$/.test(data.iv)
      || typeof data.ciphertext !== 'string' || !/^(?:[a-f0-9]{2}){16,}$/.test(data.ciphertext)) {
      return reply(400, 'Invalid encrypted backup.');
    }
    const ifMatch = request.headers.get('x-backup-version');
    if (!ifMatch) {
      const existing = await get(pathname, { access: 'private', useCache: false });
      if (existing) {
        await existing.stream?.cancel();
        return reply(409, 'Backup already exists.');
      }
    }
    await put(pathname, raw, {
      access: 'private',
      contentType: 'application/json',
      addRandomSuffix: false,
      allowOverwrite: Boolean(ifMatch),
      ...(ifMatch ? { ifMatch } : {})
    });
    return new Response(null, { status: 204, headers: responseHeaders });
  } catch (error) {
    if (error instanceof BlobPreconditionFailedError || /already exists/i.test(error.message)) {
      return reply(409, 'Backup changed. Try again.');
    }
    return reply(503, 'Backup storage is unavailable.');
  }
}
