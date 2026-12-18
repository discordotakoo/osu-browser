// Who is logged in? Returns the player's public profile bits, or { loggedIn: false }.
const { readSession, api, json } = require('./lib/osu');

exports.handler = async (event) => {
  try {
    const s = readSession(event);
    if (!s) return json(200, { loggedIn: false });
    const base = { loggedIn: true, id: s.uid, username: s.u, avatarUrl: `https://a.ppy.sh/${s.uid}`, coverUrl: null, country: null, rank: null, pp: null };
    try {
      const r = await api(`/users/${s.uid}/osu`);
      if (r && r.ok) {
        const u = await r.json();
        return json(200, {
          ...base,
          username: u.username || s.u,
          avatarUrl: u.avatar_url || base.avatarUrl,
          coverUrl: (u.cover && u.cover.url) || u.cover_url || null,
          country: u.country_code || null,
          rank: (u.statistics && u.statistics.global_rank) || null,
          pp: (u.statistics && u.statistics.pp) || null,
        });
      }
    } catch (e) {
      console.warn('osu-me profile lookup failed', e);
    }
    return json(200, base);
  } catch (e) {
    return json(200, { loggedIn: false, error: String(e.message || e) });
  }
};
