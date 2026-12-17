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

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('./sw.js').catch(function () {});
    });
  }
})();
