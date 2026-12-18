// Same-origin proxy for osu! avatars and banners (the game draws them into a WebGL
// canvas, which needs CORS-clean images). Only osu! image hosts are allowed.
const ALLOWED = new Set(['a.ppy.sh', 'assets.ppy.sh', 'osu.ppy.sh']);
const MAX_BYTES = 5 * 1024 * 1024;

exports.handler = async (event) => {
  try {
    const raw = (event.queryStringParameters || {}).u;
    let url;
    try { url = new URL(raw); } catch { return { statusCode: 400, body: 'bad url' }; }
    if (url.protocol !== 'https:' || !ALLOWED.has(url.hostname)) return { statusCode: 400, body: 'host not allowed' };
    const r = await fetch(url.toString(), { redirect: 'error' });
    if (!r.ok) return { statusCode: 502, body: 'upstream error' };
    const type = r.headers.get('content-type') || '';
    if (!type.startsWith('image/')) return { statusCode: 415, body: 'not an image' };
    const buf = Buffer.from(await r.arrayBuffer());
    if (buf.length > MAX_BYTES) return { statusCode: 413, body: 'too large' };
    return {
      statusCode: 200,
      headers: { 'Content-Type': type, 'Cache-Control': 'private, max-age=3600' },
      body: buf.toString('base64'),
      isBase64Encoded: true,
    };
  } catch (e) {
    return { statusCode: 500, body: 'error' };
  }
};
