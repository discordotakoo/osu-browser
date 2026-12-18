// osu! sends the player back here with a one-time code. We exchange it, read who the
// player is, then drop the token and keep only a signed id + name cookie.
const { config, redirectUri, parseCookies, setCookie, sign, API, STATE_COOKIE, SESSION_COOKIE, SESSION_MAX_AGE } = require('./lib/osu');

const home = (extraCookies = [], query = '') => ({
  statusCode: 302,
  headers: { Location: '/' + query, 'Cache-Control': 'no-store' },
  multiValueHeaders: { 'Set-Cookie': [setCookie(STATE_COOKIE, '', 0), ...extraCookies] },
  body: '',
});

exports.handler = async (event) => {
  try {
    const q = event.queryStringParameters || {};
    if (q.error) return home([], '?osu_login=denied');
    const saved = parseCookies(event)[STATE_COOKIE];
    if (!q.code || !q.state || !saved || q.state !== saved) {
      return { statusCode: 400, headers: { 'Content-Type': 'text/plain' }, body: 'Login expired or invalid. Go back and try again.' };
    }
    const { id, secret } = config();
    const tokenRes = await fetch('https://osu.ppy.sh/oauth/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        client_id: Number(id),
        client_secret: secret,
        code: q.code,
        grant_type: 'authorization_code',
        redirect_uri: redirectUri(event),
      }),
    });
    if (!tokenRes.ok) return home([], '?osu_login=failed');
    const { access_token } = await tokenRes.json();
    const meRes = await fetch(`${API}/me`, {
      headers: { Authorization: `Bearer ${access_token}`, Accept: 'application/json' },
    });
    if (!meRes.ok) return home([], '?osu_login=failed');
    const me = await meRes.json();
    if (!Number.isInteger(me.id) || typeof me.username !== 'string') return home([], '?osu_login=failed');
    const session = sign({ uid: me.id, u: me.username, exp: Date.now() + SESSION_MAX_AGE * 1000 });
    return home([setCookie(SESSION_COOKIE, session, SESSION_MAX_AGE)]);
  } catch (e) {
    return { statusCode: 500, headers: { 'Content-Type': 'text/plain' }, body: 'Login failed: ' + String(e.message || e) };
  }
};
