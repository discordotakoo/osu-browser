// Shared helpers for the osu! login functions.
//
// Login uses osu!'s OAuth "authorization code" flow only to learn WHO the player is
// (scope "identify"). No player token is kept: the session cookie holds just the
// player's id and name, signed with a key derived from the client secret. Profile and
// score lookups use this app's own "public" client-credentials token instead.
//
// Required environment variables (Netlify -> Site settings -> Environment variables):
//   OSU_CLIENT_ID      OAuth client ID from osu! account settings
//   OSU_CLIENT_SECRET  OAuth client secret (never put this in the repo)
// Optional:
//   OSU_REDIRECT_URI   exact callback URL registered with osu! (defaults to this site's
//                      /.netlify/functions/osu-callback)
const crypto = require('crypto');

const API = 'https://osu.ppy.sh/api/v2';
const SESSION_COOKIE = 'osu_session';
const STATE_COOKIE = 'osu_state';
const SESSION_MAX_AGE = 60 * 60 * 24 * 30; // 30 days

function config() {
  const id = process.env.OSU_CLIENT_ID;
  const secret = process.env.OSU_CLIENT_SECRET;
  if (!id || !secret) throw new Error('OSU_CLIENT_ID and OSU_CLIENT_SECRET are not set on the server.');
  return { id, secret };
}

function redirectUri(event) {
  if (process.env.OSU_REDIRECT_URI) return process.env.OSU_REDIRECT_URI;
  const proto = (event.headers['x-forwarded-proto'] || 'https').split(',')[0].trim();
  const host = event.headers['x-forwarded-host'] || event.headers.host;
  return `${proto}://${host}/.netlify/functions/osu-callback`;
}

function parseCookies(event) {
  const out = {};
  const raw = event.headers.cookie || event.headers.Cookie || '';
  for (const part of raw.split(';')) {
    const i = part.indexOf('=');
    if (i > 0) out[part.slice(0, i).trim()] = part.slice(i + 1).trim();
  }
  return out;
}

function setCookie(name, value, maxAge) {
  return `${name}=${value}; Path=/; Max-Age=${maxAge}; HttpOnly; Secure; SameSite=Lax`;
}

const b64 = (buf) => Buffer.from(buf).toString('base64url');

function sign(payload) {
  const body = b64(JSON.stringify(payload));
  const mac = crypto.createHmac('sha256', 'osu-session:' + config().secret).update(body).digest('base64url');
  return `${body}.${mac}`;
}

/** The logged-in player ({ uid, u }) from the session cookie, or null. */
function readSession(event) {
  const raw = parseCookies(event)[SESSION_COOKIE];
  if (!raw) return null;
  const [body, mac] = raw.split('.');
  if (!body || !mac) return null;
  const expected = crypto.createHmac('sha256', 'osu-session:' + config().secret).update(body).digest('base64url');
  const a = Buffer.from(mac), b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const s = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    if (!s || !Number.isInteger(s.uid) || s.uid <= 0 || typeof s.u !== 'string') return null;
    if (typeof s.exp !== 'number' || s.exp < Date.now()) return null;
    return s;
  } catch {
    return null;
  }
}

let appToken = null;

/** This app's own "public" token (client credentials), cached while the instance is warm. */
async function appAccessToken(force = false) {
  if (!force && appToken && appToken.exp > Date.now() + 60000) return appToken.value;
  const { id, secret } = config();
  const r = await fetch('https://osu.ppy.sh/oauth/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ client_id: Number(id), client_secret: secret, grant_type: 'client_credentials', scope: 'public' }),
  });
  if (!r.ok) throw new Error(`osu! token request failed (${r.status})`);
  const j = await r.json();
  appToken = { value: j.access_token, exp: Date.now() + (j.expires_in || 3600) * 1000 };
  return appToken.value;
}

/** GET an osu! API v2 path with the app token (retries once with a fresh token). */
async function api(path) {
  for (let attempt = 0; attempt < 2; attempt++) {
    const token = await appAccessToken(attempt > 0);
    const r = await fetch(API + path, {
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/json', 'Content-Type': 'application/json' },
    });
    if (r.status === 401 && attempt === 0) continue;
    return r;
  }
}

function json(statusCode, body, extra = {}) {
  return {
    statusCode,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...extra },
    body: JSON.stringify(body),
  };
}

module.exports = {
  API, SESSION_COOKIE, STATE_COOKIE, SESSION_MAX_AGE,
  config, redirectUri, parseCookies, setCookie, sign, readSession, api, json,
};
