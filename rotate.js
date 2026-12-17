// Portrait-mode gate for phones: shows a "rotate the screen" overlay until the device is
// landscape. Tapping it requests fullscreen and locks the orientation to landscape.
(function () {
  var overlay = document.getElementById('rotate-overlay');
  if (!overlay) return;
  var touch = window.matchMedia('(pointer: coarse)');
  var portrait = window.matchMedia('(orientation: portrait)');

  function update() {
    overlay.style.display = touch.matches && portrait.matches ? 'flex' : 'none';
  }

  function goLandscape() {
    var el = document.documentElement;
    var req = el.requestFullscreen || el.webkitRequestFullscreen;
    var p;
    try { p = req && req.call(el); } catch (e) {}
    Promise.resolve(p)
      .catch(function () {})
      .then(function () {
        if (screen.orientation && screen.orientation.lock) {
          return screen.orientation.lock('landscape').catch(function () {});
        }
      })
      .then(update);
  }

  overlay.addEventListener('click', goLandscape);
  overlay.addEventListener('touchend', function (e) { e.preventDefault(); goLandscape(); });
  (portrait.addEventListener ? portrait.addEventListener('change', update) : portrait.addListener(update));
  window.addEventListener('resize', update);
  update();

  // "Get the Android app" button on the intro (tap to start) screen. Phones only,
  // and not inside the installed app itself.
  (function () {
    var inApp = matchMedia('(display-mode: standalone)').matches ||
      (matchMedia('(display-mode: fullscreen)').matches && !document.fullscreenElement) ||
      (document.referrer || '').indexOf('android-app://') === 0 ||
      /; wv\)/.test(navigator.userAgent);
    if (!touch.matches || inApp) return;

    var st = document.createElement('style');
    st.textContent =
      '#get-app{position:fixed;z-index:50;display:none;align-items:center;justify-content:center;gap:8px;' +
      'padding:0 18px;box-sizing:border-box;border:0;border-radius:8px;background:#cc5288;color:#fff;' +
      'text-decoration:none;font:700 14px/1 "Exo 2",system-ui,sans-serif;white-space:nowrap;' +
      'touch-action:manipulation;-webkit-tap-highlight-color:transparent}' +
      '#get-app svg{width:16px;height:16px;fill:#fff;flex:none}' +
      '#get-app:hover{background:#d9609a}#get-app:active{background:#b8487a}';
    document.head.appendChild(st);

    var btn = document.createElement('a');
    btn.id = 'get-app';
    btn.href = 'Osu.apk';
    btn.setAttribute('download', 'Osu.apk');
    btn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 20h14v-2H5v2zM19 9h-4V3H9v6H5l7 7 7-7z"/></svg><span>Get the Android app here !</span>';
    document.body.appendChild(btn);

    var done = false;
    function place() {
      if (done) return;
      var h = window.innerHeight, bh = 32;
      btn.style.height = bh + 'px';
      if (h >= 380) {
        // Sits in the gap between "tap to start" and the tip at the bottom.
        btn.style.left = '50%'; btn.style.right = 'auto'; btn.style.bottom = 'auto';
        btn.style.transform = 'translateX(-50%)';
        btn.style.top = Math.round(h * 0.864 - bh / 2) + 'px';
      } else {
        // Short window (browser bars showing): tuck into the corner so it never covers the text.
        btn.style.left = 'auto'; btn.style.right = '14px'; btn.style.top = 'auto';
        btn.style.transform = 'none'; btn.style.bottom = '10px';
      }
      btn.style.display = portrait.matches ? 'none' : 'flex';
    }
    place();
    window.addEventListener('resize', place);
    document.addEventListener('fullscreenchange', place);
    portrait.addEventListener && portrait.addEventListener('change', place);

    // Once the player taps the game itself (starts it), the button goes away.
    // Taps on the rotate screen or the button don't count.
    window.addEventListener('pointerdown', function (e) {
      if (e.target && e.target.tagName === 'CANVAS') { done = true; btn.remove(); }
    }, true);
  })();

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.getRegistrations().then(function (rs) {
      rs.forEach(function (x) { x.unregister(); });
    }).catch(function () {});
    if (window.caches) caches.keys().then(function (ks) { ks.forEach(function (k) { caches.delete(k); }); }).catch(function () {});
  }
})();
