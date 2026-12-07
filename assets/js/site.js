/* site.js: theme switch + the point-cloud background. Shared by every page. */

(function () {
  /* ── external links open in a new tab ──────────────────────────────────
     Delegated, so links the project graph writes later are covered too. ── */
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href]');
    if (!a || !/^https?:$/.test(a.protocol) || a.hostname === location.hostname) return;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
  });

  /* ── GitHub stars ─────────────────────────────────────────────────────
     ghStars('owner/repo', fn) calls fn(count) once it is known. Counts are
     cached for an hour and shared by every page, which keeps visitors far
     under the API's 60 anonymous requests an hour. On failure it falls back
     to a stale cached count, or stays silent. ── */
  var STAR_KEY = 'ps-stars', starCache = {}, inflight = {};
  try { starCache = JSON.parse(localStorage.getItem(STAR_KEY)) || {}; } catch (e) {}
  window.ghStars = function (repo, fn) {
    var hit = starCache[repo];
    if (hit && Date.now() - hit.t < 36e5) return fn(hit.n);
    if (!inflight[repo]) inflight[repo] = fetch('https://api.github.com/repos/' + repo)
      .then(function (r) { return r.ok ? r.json() : Promise.reject(); })
      .then(function (d) {
        starCache[repo] = { n: d.stargazers_count, t: Date.now() };
        try { localStorage.setItem(STAR_KEY, JSON.stringify(starCache)); } catch (e) {}
        return d.stargazers_count;
      }, function () { return hit ? hit.n : null; });
    inflight[repo].then(function (n) { if (n != null) fn(n); });
  };
  /* the GitHub mark, shared by the badges here and the project graph's canvas */
  window.GH_MARK = 'M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12';
  /* the markup every star badge uses, so they all look the same */
  window.starBadge = function (n, cls) {
    var b = document.createElement('span');
    b.className = 'gh-stars' + (cls ? ' ' + cls : '');
    b.title = n + ' GitHub star' + (n === 1 ? '' : 's');
    b.innerHTML = '<svg class="gh" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="' + GH_MARK + '"/></svg>' +
                  '<span class="star" aria-hidden="true">&#9733;</span>' + n;
    return b;
  };

  /* project pages: the count rides inside the "Code" button */
  document.querySelectorAll('.proj-links a[href^="https://github.com/"]').forEach(function (a) {
    var m = a.getAttribute('href').match(/github\.com\/([^\/]+\/[^\/#?]+)/);
    if (m) ghStars(m[1], function (n) { if (n > 0) a.appendChild(starBadge(n, 'in-pill')); });
  });

  /* ── project pages: ← and → step through the projects ── */
  var pnPrev = document.querySelector('.pn-prev'), pnNext = document.querySelector('.pn-next');
  if (pnPrev && pnNext) document.addEventListener('keydown', function (e) {
    if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
    if (e.key === 'ArrowLeft') location.href = pnPrev.href;
    if (e.key === 'ArrowRight') location.href = pnNext.href;
  });

  /* ── news: fold the older items behind a button. Without JS, all show. ── */
  var news = document.getElementById('news-list'), more = document.getElementById('news-toggle');
  if (news && more && news.querySelector('li.more')) {
    news.classList.add('folded'); more.hidden = false; more.textContent = 'Earlier \u2193';
    more.addEventListener('click', function () {
      var folded = news.classList.toggle('folded');
      more.textContent = folded ? 'Earlier \u2193' : 'Less \u2191';
    });
  }

  /* ── theme ──────────────────────────────────────────────────────────── */
  var btn = document.getElementById('theme-toggle');
  if (btn) {
    var sync = function () {
      var dark = document.documentElement.getAttribute('data-theme') === 'dark';
      btn.setAttribute('aria-checked', dark ? 'true' : 'false');
      btn.setAttribute('title', dark ? 'Switch to light mode' : 'Switch to dark mode');
    };
    sync();
    btn.addEventListener('click', function () {
      var next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      document.documentElement.setAttribute('data-theme', next);
      try { localStorage.setItem('ps-theme', next); } catch (e) {}
      sync();
    });
  }

  /* ── point cloud ────────────────────────────────────────────────────────
     A drifting set of points with edges between near neighbours; points
     near the cursor light up, as if newly observed. Kept faint on purpose:
     it should read as texture, not as decoration.
     ─────────────────────────────────────────────────────────────────────── */
  var cv = document.getElementById('cloud');
  if (!cv) return;

  var ctx = cv.getContext('2d');
  var DPR = Math.min(window.devicePixelRatio || 1, 2);
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var W, H, pts = [], N;

  function css(v) {
    return getComputedStyle(document.documentElement).getPropertyValue(v).trim();
  }
  var col = {};
  function readColors() {
    col.point = css('--point');
    col.lit   = css('--point-lit');
    col.edge  = css('--point');
  }

  function resize() {
    W = cv.width  = innerWidth  * DPR;
    H = cv.height = innerHeight * DPR;
    cv.style.width  = innerWidth + 'px';
    cv.style.height = innerHeight + 'px';
    N = Math.min(120, Math.floor(innerWidth / 12));
    pts = [];
    for (var i = 0; i < N; i++) {
      pts.push({
        x: Math.random() * W, y: Math.random() * H, z: Math.random(),
        vx: (Math.random() - 0.5) * 0.16 * DPR,
        vy: (Math.random() - 0.5) * 0.16 * DPR
      });
    }
  }

  var mouse = { x: -9999, y: -9999 };
  window.addEventListener('pointermove', function (e) {
    mouse.x = e.clientX * DPR; mouse.y = e.clientY * DPR;
  }, { passive: true });
  window.addEventListener('pointerleave', function () { mouse.x = mouse.y = -9999; });

  function frame() {
    ctx.clearRect(0, 0, W, H);
    var linkD2 = (110 * DPR) * (110 * DPR);

    ctx.strokeStyle = col.edge;
    ctx.lineWidth = 0.6 * DPR;
    for (var i = 0; i < N; i++) {
      var p = pts[i];
      p.x += p.vx; p.y += p.vy;
      if (p.x < 0) p.x += W; if (p.x > W) p.x -= W;
      if (p.y < 0) p.y += H; if (p.y > H) p.y -= H;
      for (var j = i + 1; j < N; j++) {
        var q = pts[j];
        var dx = p.x - q.x, dy = p.y - q.y, d2 = dx * dx + dy * dy;
        if (d2 < linkD2) {
          ctx.globalAlpha = (1 - d2 / linkD2) * 0.22;
          ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.stroke();
        }
      }
    }

    var litD2 = (130 * DPR) * (130 * DPR);
    for (var k = 0; k < N; k++) {
      var pt = pts[k];
      var mdx = pt.x - mouse.x, mdy = pt.y - mouse.y;
      var near = (mdx * mdx + mdy * mdy) < litD2;
      var r = (0.7 + pt.z * 1.3) * DPR * (near ? 1.7 : 1);
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, r, 0, Math.PI * 2);
      ctx.fillStyle = near ? col.lit : col.point;
      ctx.globalAlpha = near ? 0.9 : (0.3 + pt.z * 0.35);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    if (!reduce) requestAnimationFrame(frame);
  }

  readColors(); resize();
  window.addEventListener('resize', function () { readColors(); resize(); if (reduce) frame(); });
  new MutationObserver(function () { readColors(); if (reduce) frame(); })
    .observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  frame();
})();
