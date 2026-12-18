// The logged-in player's scores on one beatmap (all of them, every mod combination).
const { readSession, api, json } = require('./lib/osu');

exports.handler = async (event) => {
  try {
    const s = readSession(event);
    if (!s) return json(401, { scores: [] });
    const beatmap = Number((event.queryStringParameters || {}).beatmap);
    if (!Number.isInteger(beatmap) || beatmap <= 0) return json(400, { scores: [] });
    const r = await api(`/beatmaps/${beatmap}/scores/users/${s.uid}/all?mode=osu`);
    if (!r || r.status === 404) return json(200, { scores: [] });
    if (!r.ok) return json(502, { scores: [], error: `osu! API ${r.status}` });
    const data = await r.json();
    const scores = (data.scores || []).map((x) => {
      const st = x.statistics || {};
      return {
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
    return json(200, { scores }, { 'Cache-Control': 'private, max-age=60' });
  } catch (e) {
    return json(500, { scores: [], error: String(e.message || e) });
  }
};
