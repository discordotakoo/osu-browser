// Top global scores on one beatmap (public osu! data, so no login is needed).
// Cached per warm instance so a busy map cannot burn the osu! API rate limit.
const { api, json } = require('./lib/osu');

const TTL = 5 * 60 * 1000;
const MAX_ENTRIES = 200;
const cache = new Map(); // beatmap id -> { t, scores }
const PUBLIC = { 'Cache-Control': 'public, max-age=120' };

exports.handler = async (event) => {
  try {
    const beatmap = Number((event.queryStringParameters || {}).beatmap);
    if (!Number.isInteger(beatmap) || beatmap <= 0) return json(400, { scores: [] });
    const hit = cache.get(beatmap);
    if (hit && Date.now() - hit.t < TTL) return json(200, { scores: hit.scores }, PUBLIC);

    const r = await api(`/beatmaps/${beatmap}/scores?mode=osu`);
    if (!r || r.status === 404) return json(200, { scores: [] }, PUBLIC);
    if (!r.ok) return json(502, { scores: [], error: `osu! API ${r.status}` });
    const data = await r.json();
    const scores = (data.scores || []).slice(0, 50).map((x) => {
      const st = x.statistics || {};
      const u = x.user || {};
      return {
        userId: x.user_id ?? u.id ?? 0,
        username: u.username || 'Unknown',
        score: x.score ?? x.total_score ?? 0,
        accuracy: x.accuracy ?? 0,
        maxCombo: x.max_combo ?? 0,
        grade: x.rank || 'D',
        mods: (x.mods || []).map((m) => (typeof m === 'string' ? m : m.acronym)).filter(Boolean),
        date: Date.parse(x.created_at || x.ended_at || '') || 0,
        pp: x.pp ?? null,
        passed: x.passed !== false,
        count300: st.count_300 ?? st.great ?? 0,
        count100: st.count_100 ?? st.ok ?? 0,
        count50: st.count_50 ?? st.meh ?? 0,
        countMiss: st.count_miss ?? st.miss ?? 0,
      };
    });
    if (cache.size >= MAX_ENTRIES) cache.delete(cache.keys().next().value);
    cache.set(beatmap, { t: Date.now(), scores });
    return json(200, { scores }, PUBLIC);
  } catch (e) {
    return json(500, { scores: [], error: String(e.message || e) });
  }
};
