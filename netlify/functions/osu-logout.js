// Log out: clear the session cookie.
const { setCookie, SESSION_COOKIE } = require('./lib/osu');

exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') return { statusCode: 405, headers: { Allow: 'POST' }, body: '' };
  return {
    statusCode: 204,
    headers: { 'Cache-Control': 'no-store' },
    multiValueHeaders: { 'Set-Cookie': [setCookie(SESSION_COOKIE, '', 0)] },
    body: '',
  };
};
