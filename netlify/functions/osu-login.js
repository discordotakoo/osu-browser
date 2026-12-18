// Start the osu! login: send the player to osu!'s authorization page.
const crypto = require('crypto');
const { config, redirectUri, setCookie, STATE_COOKIE } = require('./lib/osu');

exports.handler = async (event) => {
  try {
    const { id } = config();
    const state = crypto.randomBytes(16).toString('hex');
    const url = new URL('https://osu.ppy.sh/oauth/authorize');
    url.searchParams.set('client_id', id);
    url.searchParams.set('redirect_uri', redirectUri(event));
    url.searchParams.set('response_type', 'code');
    url.searchParams.set('scope', 'identify');
    url.searchParams.set('state', state);
    return {
      statusCode: 302,
      headers: { Location: url.toString(), 'Cache-Control': 'no-store' },
      multiValueHeaders: { 'Set-Cookie': [setCookie(STATE_COOKIE, state, 600)] },
      body: '',
    };
  } catch (e) {
    return { statusCode: 500, headers: { 'Content-Type': 'text/plain' }, body: String(e.message || e) };
  }
};
