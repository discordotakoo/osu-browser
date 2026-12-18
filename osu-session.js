// osu! account session for the game. Talks to the Netlify functions in netlify/functions.
// Everything fails soft: on a host without those functions the player simply stays a guest.
(function () {
  var API = '/.netlify/functions/';
  var sessionPromise = null;
  var scoreCache = {};
  var boardCache = {};

  function timeout(ms) {
    var c = new AbortController();
    setTimeout(function () { c.abort(); }, ms);
    return c.signal;
  }

  window.__osu = {
    /** { loggedIn, id, username, avatarUrl, coverUrl, country, rank, pp } */
    session: function () {
      if (!sessionPromise) {
        sessionPromise = fetch(API + 'osu-me', { credentials: 'same-origin', cache: 'no-store', signal: timeout(6000) })
          .then(function (r) { return r.ok ? r.json() : { loggedIn: false }; })
          .catch(function () { return { loggedIn: false }; });
      }
      return sessionPromise;
    },
    /** An osu! avatar / banner as a Blob (through the same-origin proxy), or null. */
    image: function (url) {
      return fetch(API + 'osu-image?u=' + encodeURIComponent(url), { credentials: 'same-origin' })
        .then(function (r) { return r.ok ? r.blob() : null; })
        .catch(function () { return null; });
    },
    /** The player's osu! scores on a beatmap id (cached for a minute). */
    scores: function (beatmapId) {
      var hit = scoreCache[beatmapId];
      if (hit && Date.now() - hit.t < 60000) return Promise.resolve(hit.v);
      return fetch(API + 'osu-scores?beatmap=' + encodeURIComponent(beatmapId), { credentials: 'same-origin', signal: timeout(6000) })
        .then(function (r) { return r.ok ? r.json() : { scores: [] }; })
        .then(function (j) {
          var v = (j && j.scores) || [];
          scoreCache[beatmapId] = { t: Date.now(), v: v };
          return v;
        })
        .catch(function () { return []; });
    },
    /** The top global osu! scores on a beatmap id (cached for five minutes). */
    leaderboard: function (beatmapId) {
      var hit = boardCache[beatmapId];
      if (hit && Date.now() - hit.t < 300000) return Promise.resolve(hit.v);
      return fetch(API + 'osu-leaderboard?beatmap=' + encodeURIComponent(beatmapId), { signal: timeout(8000) })
        .then(function (r) { return r.ok ? r.json() : { scores: [] }; })
        .then(function (j) {
          var v = (j && j.scores) || [];
          if (v.length) boardCache[beatmapId] = { t: Date.now(), v: v };
          return v;
        })
        .catch(function () { return []; });
    },
    login: function () { location.href = API + 'osu-login'; },
    logout: function () {
      return fetch(API + 'osu-logout', { method: 'POST', credentials: 'same-origin' }).catch(function () {});
    },
  };
})();
