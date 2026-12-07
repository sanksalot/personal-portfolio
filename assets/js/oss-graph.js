/* oss-graph.js: open-source work as a git log --graph.

   Builds the log from window.OSS (assets/js/oss-data.js) into every .oss-log
   on the page; data-limit="3" shows only the newest few (home page).

   In the gutter: a trunk for my own work (dashed at the top: more to come),
   and a lane per repository. Each PR curves off the trunk and lands on its
   repo's lane as a merge dot, level with its row. Lanes are reused once a
   repo has gone quiet, so the gutter stays narrow however many orgs appear. */

(function () {
  var data = window.OSS;
  if (!data || !data.prs || !data.prs.length) return;
  var NS = 'http://www.w3.org/2000/svg';

  /* work in progress first (it is the newest), then merged PRs newest first */
  var all = data.prs.slice().sort(function (a, b) {
    var wa = a.status === 'wip', wb = b.status === 'wip';
    if (wa !== wb) return wa ? -1 : 1;
    return (Date.parse(b.merged || 0) - Date.parse(a.merged || 0)) || ((b.pr || 0) - (a.pr || 0));
  });

  /* one colour per org, from the palette in paper.css (--org-0 … --org-5),
     handed out in order of first contribution so an org keeps its colour as
     new ones arrive (work in progress counts as the newest) */
  var orgColor = {}, nOrg = 0;
  all.slice().reverse().forEach(function (p) {
    var org = p.repo.split('/')[0];
    if (!(org in orgColor)) orgColor[org] = 'var(--org-' + (nOrg++ % 6) + ')';
  });
  function colorOf(repo) { return orgColor[repo.split('/')[0]]; }

  /* summary line on the full page */
  var sum = document.getElementById('oss-summary');
  if (sum) {
    var merged = all.filter(function (p) { return p.status !== 'wip'; });
    var repos = {}, orgs = {};
    merged.forEach(function (p) { repos[p.repo] = 1; orgs[p.repo.split('/')[0]] = 1; });
    var nr = Object.keys(repos).length, no = Object.keys(orgs).length, nw = all.length - merged.length;
    sum.textContent = merged.length + ' pull request' + (merged.length === 1 ? '' : 's') + ' merged into ' +
      nr + ' repo' + (nr === 1 ? '' : 's') + ' across ' + no + ' org' + (no === 1 ? '' : 's') +
      (nw ? ', ' + nw + ' in progress.' : '.');
  }

  function fmt(t) { return new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }); }
  function node(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  [].forEach.call(document.querySelectorAll('.oss-log'), function (wrap) {
    var limit = +wrap.dataset.limit || all.length;
    var prs = all.slice(0, limit);
    var list = node('ul', 'oss');
    wrap.appendChild(list);

    var rows = prs.map(function (p) {
      var parts = p.repo.split('/'), url = 'https://github.com/' + p.repo;
      var wip = p.status === 'wip';
      var li = node('li', wip ? 'wip' : null);
      li.style.setProperty('--c', colorOf(p.repo));

      var meta = node('a', 'oss-meta'); meta.href = url;
      if (data.repos && data.repos[p.repo]) meta.title = data.repos[p.repo];
      var img = node('img'); img.src = 'https://github.com/' + parts[0] + '.png?size=40'; img.alt = ''; img.loading = 'lazy';
      meta.appendChild(img);
      meta.appendChild(node('span', 'oss-org', parts[0] + '/'));
      meta.appendChild(node('span', 'oss-repo-name', parts[1]));
      meta.appendChild(node('span', 'oss-date', wip ? 'in progress' : fmt(Date.parse(p.merged))));
      li.appendChild(meta);

      var head = node('div', 'oss-head');
      head.appendChild(node('span', 'oss-title', p.title));
      /* merged: links the PR. In progress: links the PR if there is one yet, else the repo */
      var pr = node('a', 'oss-pr' + (wip ? ' wip' : ''), p.pr ? '#' + p.pr : 'repo');
      pr.href = p.pr ? url + '/pull/' + p.pr : url;
      head.appendChild(pr);
      li.appendChild(head);
      li.appendChild(node('p', null, p.desc));

      list.appendChild(li);
      return { el: li, repo: p.repo, wip: wip };
    });

    /* lanes: a repo holds a lane from its newest PR down to its oldest */
    var span = {};
    rows.forEach(function (r, i) {
      var s = span[r.repo] || (span[r.repo] = { first: i, last: i });
      s.last = i;
    });
    var laneOf = {}, laneEnd = [];
    Object.keys(span).sort(function (a, b) { return span[a].first - span[b].first; }).forEach(function (repo) {
      var s = span[repo], k = 0;
      while (laneEnd[k] != null && laneEnd[k] >= s.first) k++;
      laneEnd[k] = s.last; laneOf[repo] = k;
    });

    var svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('class', 'oss-gutter'); svg.setAttribute('aria-hidden', 'true');
    wrap.insertBefore(svg, list);
    function el(name, attrs, color) {
      var e = document.createElementNS(NS, name);
      for (var k in attrs) e.setAttribute(k, attrs[k]);
      if (color) e.style.setProperty('--c', color);
      svg.appendChild(e); return e;
    }

    var TRUNK = 7, STEP = 16;
    var laneX = function (k) { return TRUNK + 22 + k * STEP; };
    var more = all.length > prs.length;

    function draw() {
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      var gutter = laneX(laneEnd.length - 1) + 18;
      wrap.style.setProperty('--gutter', gutter + 'px');

      var top = list.getBoundingClientRect().top;
      rows.forEach(function (r) {
        var t = r.el.querySelector('.oss-title').getBoundingClientRect();
        r.y = t.top - top + t.height / 2;
      });
      var H = list.offsetHeight;
      svg.setAttribute('width', gutter); svg.setAttribute('height', H);
      svg.setAttribute('viewBox', '0 0 ' + gutter + ' ' + H);

      var y0 = rows[0].y, yN = rows[rows.length - 1].y;
      /* trunk: dashed above the newest PR (what comes next); at the bottom it
         either ends in a root dot or, on a shortened log, fades on dashed */
      el('line', { x1: TRUNK, x2: TRUNK, y1: 0, y2: y0 - 18, 'class': 'og-trunk og-future' });
      el('line', { x1: TRUNK, x2: TRUNK, y1: y0 - 18, y2: yN + 18, 'class': 'og-trunk' });
      if (more) el('line', { x1: TRUNK, x2: TRUNK, y1: yN + 18, y2: H, 'class': 'og-trunk og-future' });
      else el('circle', { cx: TRUNK, cy: yN + 18, r: 2.5, 'class': 'og-root' });

      Object.keys(span).forEach(function (repo) {
        var x = laneX(laneOf[repo]), a = rows[span[repo].first].y, b = rows[span[repo].last].y;
        el('line', { x1: x, x2: x, y1: a - 10, y2: b + 10, 'class': 'og-lane' }, colorOf(repo));
      });

      rows.forEach(function (r) {
        var x = laneX(laneOf[r.repo]), y = r.y, yb = y + 18;
        r.path = el('path', { d: 'M' + TRUNK + ' ' + yb + ' C' + (TRUNK + 10) + ' ' + yb + ' ' + (x - 10) + ' ' + y + ' ' + x + ' ' + y,
                              'class': 'og-branch' + (r.wip ? ' og-wip' : '') }, colorOf(r.repo));
        /* in progress: dashed branch to a hollow dot, not merged yet */
        r.dot = el('circle', { cx: x, cy: y, r: 4.5, 'class': r.wip ? 'og-merge og-open' : 'og-merge' }, colorOf(r.repo));
      });
    }

    rows.forEach(function (r) {
      r.el.addEventListener('pointerenter', function () {
        r.el.classList.add('lit'); svg.classList.add('has-on'); r.path.classList.add('on'); r.dot.classList.add('on');
      });
      r.el.addEventListener('pointerleave', function () {
        r.el.classList.remove('lit'); svg.classList.remove('has-on'); r.path.classList.remove('on'); r.dot.classList.remove('on');
      });
    });

    draw();
    window.addEventListener('resize', draw);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(draw);
  });
})();
