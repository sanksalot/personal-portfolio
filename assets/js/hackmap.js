/* hackmap.js: a dotted map of where the hackathons were, with an arc from Bonn, where I study,
   to each one. Draws into every canvas.hackmap on the page.

   Pins: on hackathons.html they come from the .event[data-lat][data-lon]
   entries, so the map and the list light up together. Everywhere else (the
   small sidebar map on every page) they come from PINS below.
   Adding a hackathon = one <article class="event"> + one line in PINS.

   Land comes from Natural Earth 1:110m (public domain), rasterised offline to a
   0.5° grid, one bit per cell, deflated and base64'd. The view zooms to fit the
   pins, so it starts on Europe and widens as they spread. */

(function () {
  var canvases = [].slice.call(document.querySelectorAll('canvas.hackmap'));
  if (!canvases.length) return;
  if (!('DecompressionStream' in window)) {
    canvases.forEach(function (c) { (c.closest('.map-wrap, .side-map') || c).hidden = true; });
    return;
  }

  var BASE = { lat: 50.735, lon: 7.10, city: 'Bonn' };
  var PINS = [
    { lat: 47.376, lon: 8.548, city: 'Z\u00fcrich' }
  ];
  var STEP = 0.5, LAT0 = 80, COLS = 720, ROWS = 277;
  var MASK = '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';

  var bits = null;
  var DPR = Math.min(window.devicePixelRatio || 1, 2);

  function css(v) { return getComputedStyle(document.documentElement).getPropertyValue(v).trim(); }

  function land(lat, lon) {
    var r = Math.round((LAT0 - lat) / STEP), c = Math.floor((lon + 180) / STEP);
    if (r < 0 || r >= ROWS || c < 0 || c >= COLS) return false;
    var i = r * COLS + c;
    return (bits[i >> 3] >> (7 - (i & 7))) & 1;
  }

  function pinsFor(cv) {
    var evs = [].slice.call(document.querySelectorAll('.event[data-lat]'));
    if (evs.length) return evs.map(function (el) {
      return { el: el, lat: +el.dataset.lat, lon: +el.dataset.lon, city: el.dataset.city || '' };
    });
    return PINS;
  }

  function makeMap(cv) {
    var ctx = cv.getContext('2d'), mini = cv.hasAttribute('data-mini');
    var pins = pinsFor(cv), view, W, H, hover = -1;

    /* fit Bonn + every pin, padded, with a minimum span so one nearby pin
       still shows a recognisable stretch of coastline */
    function fit() {
      var pts = [BASE].concat(pins);
      var la0 = 90, la1 = -90, lo0 = 180, lo1 = -180;
      pts.forEach(function (p) {
        la0 = Math.min(la0, p.lat); la1 = Math.max(la1, p.lat);
        lo0 = Math.min(lo0, p.lon); lo1 = Math.max(lo1, p.lon);
      });
      var midLat = (la0 + la1) / 2, k = Math.cos(midLat * Math.PI / 180);
      var spanLat = Math.max((la1 - la0) * 1.6, (lo1 - lo0) * 1.5 * k * H / W, mini ? 20 : 24);
      var spanLon = spanLat * W / H / k;
      view = { lon: (lo0 + lo1) / 2, lat: midLat, sx: W / spanLon, sy: H / spanLat };
    }
    function px(p) { return [W / 2 + (p.lon - view.lon) * view.sx, H / 2 - (p.lat - view.lat) * view.sy]; }

    function draw() {
      var r = cv.getBoundingClientRect();
      if (!r.width) return;
      W = r.width; H = r.height;
      cv.width = W * DPR; cv.height = H * DPR;
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
      ctx.clearRect(0, 0, W, H);
      fit();

      var text = css('--text'), dim = css('--dimmer'), accent = css('--link');
      var font = '12px "Open Sans", sans-serif';

      /* land: a screen-space dot grid, each dot kept if its spot is land */
      var G = mini ? 4 : 7, R = mini ? 0.9 : 1.3;
      ctx.fillStyle = css('--node-tool'); ctx.globalAlpha = mini ? 0.7 : 0.45;
      for (var y = G / 2; y < H; y += G) {
        for (var x = G / 2; x < W; x += G) {
          var lon = view.lon + (x - W / 2) / view.sx, lat = view.lat - (y - H / 2) / view.sy;
          if (land(lat, lon)) { ctx.beginPath(); ctx.arc(x, y, R, 0, 6.2832); ctx.fill(); }
        }
      }
      ctx.globalAlpha = 1;

      var h = px(BASE);
      pins.forEach(function (e, i) {
        var p = px(e), dx = p[0] - h[0], dy = p[1] - h[1], d = Math.hypot(dx, dy) || 1;
        /* control point pushed out along the normal, on the upper side, so the
           arc lifts off the map like a flight path */
        var nx = -dy / d, ny = dx / d;
        if (ny > 0) { nx = -nx; ny = -ny; }
        var cx = (h[0] + p[0]) / 2 + nx * d * 0.3, cy = (h[1] + p[1]) / 2 + ny * d * 0.3;
        ctx.strokeStyle = accent; ctx.globalAlpha = i === hover ? 0.9 : 0.55;
        ctx.lineWidth = mini ? 1 : 1.2; ctx.setLineDash(mini ? [2, 3] : [4, 4]);
        ctx.beginPath(); ctx.moveTo(h[0], h[1]); ctx.quadraticCurveTo(cx, cy, p[0], p[1]); ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle = accent;
        ctx.globalAlpha = i === hover ? 0.3 : 0.16;
        ctx.beginPath(); ctx.arc(p[0], p[1], mini ? 6 : (i === hover ? 12 : 9), 0, 6.2832); ctx.fill();
        ctx.globalAlpha = 1;
        ctx.beginPath(); ctx.arc(p[0], p[1], mini ? 2.8 : 4, 0, 6.2832); ctx.fill();

        if (!mini) {
          ctx.font = '600 ' + font; ctx.fillStyle = text; ctx.textBaseline = 'middle';
          ctx.fillText(e.city, p[0] + 14, p[1]);
        }
      });

      /* Bonn, the base: an open ring */
      ctx.strokeStyle = text; ctx.lineWidth = mini ? 1.2 : 1.5; ctx.fillStyle = css('--bg');
      ctx.beginPath(); ctx.arc(h[0], h[1], mini ? 3 : 4.5, 0, 6.2832); ctx.fill(); ctx.stroke();
      if (!mini) {
        ctx.font = font; ctx.fillStyle = dim; ctx.textBaseline = 'middle';
        ctx.fillText(BASE.city + ' · current home', h[0] + 10, h[1]);
      }
    }

    /* full map only: hovering a pin lights its entry, clicking scrolls to it */
    if (!mini) {
      var hit = function (e) {
        var r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
        for (var i = 0; i < pins.length; i++) {
          var p = px(pins[i]);
          if (Math.hypot(p[0] - x, p[1] - y) < 14) return i;
        }
        return -1;
      };
      var setHover = function (i) {
        if (i === hover) return;
        if (hover >= 0 && pins[hover].el) pins[hover].el.classList.remove('lit');
        hover = i;
        if (hover >= 0 && pins[hover].el) pins[hover].el.classList.add('lit');
        cv.style.cursor = hover >= 0 ? 'pointer' : '';
        draw();
      };
      cv.addEventListener('pointermove', function (e) { setHover(hit(e)); });
      cv.addEventListener('pointerleave', function () { setHover(-1); });
      cv.addEventListener('click', function (e) {
        var i = hit(e);
        if (i >= 0 && pins[i].el) pins[i].el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
      pins.forEach(function (e, i) {
        if (!e.el) return;
        e.el.addEventListener('pointerenter', function () { setHover(i); });
        e.el.addEventListener('pointerleave', function () { setHover(-1); });
      });
    }

    return draw;
  }

  var raw = Uint8Array.from(atob(MASK), function (c) { return c.charCodeAt(0); });
  new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw')))
    .arrayBuffer().then(function (buf) {
      bits = new Uint8Array(buf);
      var draws = canvases.map(makeMap);
      var all = function () { draws.forEach(function (d) { d(); }); };
      all();
      window.addEventListener('resize', all);
      new MutationObserver(all).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    });
})();
