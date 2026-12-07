/* graph.js: the work as a graph.

   Projects are nodes. So are the tools and methods they are built from.
   An edge means "this project uses this thing". Tools shared between
   projects therefore pull those projects together, which is the point:
   the layout shows what the work actually has in common.
   Drag a node to move it, click one to read about it. */

(function () {
  var cv = document.getElementById('graph');
  if (!cv) return;

  var ctx = cv.getContext('2d');
  var DPR = Math.min(window.devicePixelRatio || 1, 2);
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function css(v) {
    return getComputedStyle(document.documentElement).getPropertyValue(v).trim();
  }
  var col = {}, ghPath = null;
  function readColors() {
    col.proj = css('--node');
    col.tool = css('--node-tool');
    col.edge = css('--node-tool');
    col.text = css('--text');
    col.dim  = css('--dim');
    col.bg   = css('--bg');
    col.star = css('--star');
  }

  /* ── data ── */
  var projects = [
    { id: 'ovmm', label: 'Open-Vocab Mobile Manipulation', kind: 'project',
      meta: 'Robotics · lab project · ongoing',
      stack: 'ROS 2 · Mask3D · SAM 3 · Nav2 · AnyGrasp',
      desc: 'Ask a robot for an object in plain English and it finds it and picks it up, in a room it has scanned only once.',
      foot: 'University of Bonn',
      link: 'projects/ovmm.html', linkText: 'Full details \u2192', repo: 'sanksalot/dora-ovmm',
      tools: ['ros2', 'mask3d', 'sam3', 'nav2', 'anygrasp', 'docker', 'scenegraph'] },

    { id: 'moro', label: 'Geospatial LiDAR Pipeline', kind: 'project',
      meta: '3D · LiDAR · master’s project · ongoing',
      stack: 'PDAL · Open3D · SMRF · CloudCompare',
      desc: 'Merging laser scans taken from a plane with scans taken from a van, into one 3D model of a 10 km stretch of Bonn.',
      foot: 'University of Bonn',
      link: 'projects/lidar-pipeline.html', linkText: 'Full details \u2192',
      tools: ['pdal', 'open3d', 'smrf', 'pointcloud', 'cpp'] },

    { id: 'sfm', label: 'casualSfM', kind: 'project',
      meta: 'Vision · reconstruction · personal',
      stack: 'Python · OpenCV · NumPy',
      desc: 'Turning two ordinary photographs into a 3D point cloud. Written from scratch.',
      foot: 'personal project',
      link: 'projects/casualsfm.html', linkText: 'Full details \u2192', repo: 'sanksalot/casualSfM',
      tools: ['python', 'opencv', 'numpy', 'reconstruction', 'sfm'] },

    { id: 'ekf', label: 'EKF SLAM (slam-factory)', kind: 'project',
      meta: 'Robotics · SLAM · personal · ongoing',
      stack: 'Python · ROS 2 · NumPy',
      desc: 'A robot working out where it is while mapping what is around it, since neither question can be answered without the other.',
      foot: 'personal project',
      link: 'projects/slam-factory.html', linkText: 'Full details \u2192', repo: 'sanksalot/slam-factory',
      tools: ['python', 'ros2', 'numpy', 'slam'] }
  ];

  var toolLabels = {
    ros2: 'ROS 2', mask3d: 'Mask3D', sam3: 'SAM 3', nav2: 'Nav2',
    anygrasp: 'AnyGrasp', docker: 'Docker', scenegraph: 'Scene Graph',
    pdal: 'PDAL', open3d: 'Open3D', smrf: 'SMRF', pointcloud: 'Point Cloud',
    cpp: 'C++17', python: 'Python', opencv: 'OpenCV', numpy: 'NumPy',
    reconstruction: '3D Recon', sfm: 'SfM', slam: 'SLAM'
  };

  /* ── build nodes + edges ── */
  var nodes = [], nodeIndex = {}, edges = [];

  function addNode(id, label, kind, data) {
    if (nodeIndex[id] != null) return nodeIndex[id];
    nodeIndex[id] = nodes.length;
    nodes.push({
      id: id, label: label, kind: kind, data: data || null,
      x: cv.clientWidth / 2 + (Math.random() - 0.5) * 200,
      y: cv.clientHeight / 2 + (Math.random() - 0.5) * 160,
      vx: 0, vy: 0, r: kind === 'project' ? 7 : 4, deg: 0, fx: null, fy: null
    });
    return nodeIndex[id];
  }

  projects.forEach(function (p) { addNode(p.id, p.label, 'project', p); });
  projects.forEach(function (p) {
    if (p.repo && window.ghStars) ghStars(p.repo, function (n) { p.stars = n; if (reduce) draw(); });
  });

  /* seed the projects on a circle rather than at random, so the layout
     settles the same readable way every load */
  (function seed() {
    var cx = cv.clientWidth / 2, cy = cv.clientHeight / 2;
    var rad = Math.min(cx, cy) * 0.62;
    projects.forEach(function (p, i) {
      var a = (i / projects.length) * Math.PI * 2 - Math.PI / 2;
      var n = nodes[nodeIndex[p.id]];
      n.x = cx + Math.cos(a) * rad;
      n.y = cy + Math.sin(a) * rad * 0.8;
    });
  })();

  projects.forEach(function (p) {
    p.tools.forEach(function (t) {
      addNode(t, toolLabels[t] || t, 'tool');
      edges.push([nodeIndex[p.id], nodeIndex[t]]);
      nodes[nodeIndex[p.id]].deg++;
      nodes[nodeIndex[t]].deg++;
    });
  });
  /* a tool's dot grows with how many projects lean on it */
  nodes.forEach(function (n) { if (n.kind === 'tool') n.r = 3.5 + Math.min(n.deg, 4) * 1.2; });
  edges.forEach(function (e) { e.shared = nodes[e[1]].deg > 1; });

  var W, H;
  function resize() {
    W = cv.clientWidth; H = cv.clientHeight;
    cv.width = W * DPR; cv.height = H * DPR;
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  }

  /* ── force layout ── */
  function step() {
    var cx = W / 2, cy = H / 2;
    for (var i = 0; i < nodes.length; i++) {
      var a = nodes[i];
      for (var j = i + 1; j < nodes.length; j++) {
        var b = nodes[j];
        var dx = a.x - b.x, dy = a.y - b.y, d2 = dx * dx + dy * dy || 0.01;
        var d = Math.sqrt(d2);
        var f = (a.kind === 'project' && b.kind === 'project' ? 7000 : 1500) / d2;
        var fx = dx / d * f, fy = dy / d * f;
        a.vx += fx; a.vy += fy; b.vx -= fx; b.vy -= fy;
      }
    }
    edges.forEach(function (e) {
      var a = nodes[e[0]], b = nodes[e[1]];
      var dx = b.x - a.x, dy = b.y - a.y, d = Math.sqrt(dx * dx + dy * dy) || 0.01;
      var f = (d - 74) * 0.012, fx = dx / d * f, fy = dy / d * f;
      a.vx += fx; a.vy += fy; b.vx -= fx; b.vy -= fy;
    });
    nodes.forEach(function (n) {
      n.vx += (cx - n.x) * 0.0016; n.vy += (cy - n.y) * 0.0016;
      n.vx *= 0.86; n.vy *= 0.86;
      if (n.fx != null) { n.x = n.fx; n.y = n.fy; n.vx = n.vy = 0; }
      else { n.x += n.vx; n.y += n.vy; }
      /* keep nodes off the edges. Project nodes sit further in, so their
         labels (drawn above and centred) stay inside the box */
      var mx = n.kind === 'project' ? Math.min(W < 480 ? 58 : 118, W / 3) : 16;
      var my = n.kind === 'project' ? 26 : 16;
      n.x = Math.max(mx, Math.min(W - mx, n.x));
      n.y = Math.max(my, Math.min(H - my, n.y));
    });
  }

  var hover = null, selected = null;
  function selIdx() { return selected ? nodeIndex[selected.id] : -1; }

  function draw() {
    ctx.clearRect(0, 0, W, H);

    edges.forEach(function (e) {
      var a = nodes[e[0]], b = nodes[e[1]];
      var active = (e[0] === selIdx() || e[1] === selIdx()) ||
                   (hover && (a === hover || b === hover));
      ctx.strokeStyle = active ? col.proj : col.edge;
      ctx.globalAlpha = active ? 0.85 : (e.shared ? 0.6 : 0.32);
      ctx.lineWidth = active ? 1.2 : (e.shared ? 1 : 0.7);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    });
    ctx.globalAlpha = 1;

    nodes.forEach(function (n) {
      var on = (n === selected || n === hover);
      var c = n.kind === 'project' ? col.proj : col.tool;
      ctx.beginPath(); ctx.arc(n.x, n.y, n.r, 0, 7);
      ctx.fillStyle = c; ctx.fill();
      if (n.kind === 'project') { ctx.lineWidth = 1.5; ctx.strokeStyle = col.bg; ctx.stroke(); }
      if (on) {
        ctx.beginPath(); ctx.arc(n.x, n.y, n.r + 4, 0, 7);
        ctx.strokeStyle = c; ctx.lineWidth = 1; ctx.stroke();
      }
      if (n.kind === 'project' || on) {
        ctx.font = (n.kind === 'project' ? '600 13px ' : '400 12px ') +
                   '"Open Sans", Verdana, "Segoe UI", Arial, sans-serif';
        ctx.fillStyle = n.kind === 'project' ? col.text : col.dim;
        ctx.textAlign = 'center';
        var max = W < 480 ? 15 : (W < 700 ? 26 : 34);   /* shorter labels on narrow canvases */
        var label = n.label.length > max ? n.label.slice(0, max - 2) + '…' : n.label;
        ctx.fillText(label, n.x, n.y - n.r - 6);
        /* live star count, set small and gold just after the project's name */
        if (n.data && n.data.stars > 0) {
          var sx = n.x + ctx.measureText(label).width / 2 + 6, sy = n.y - n.r - 6;
          if (window.GH_MARK) {            /* GitHub mark, 10px, in the label's colour */
            ghPath = ghPath || new Path2D(GH_MARK);
            ctx.save(); ctx.translate(sx, sy - 9); ctx.scale(10 / 24, 10 / 24);
            ctx.fillStyle = col.dim; ctx.fill(ghPath); ctx.restore();
            sx += 13;
          }
          ctx.textAlign = 'left'; ctx.font = '600 11px "Open Sans", Verdana, sans-serif';
          ctx.fillStyle = col.star; ctx.fillText('\u2605', sx, sy);
          ctx.fillStyle = col.dim; ctx.fillText(n.data.stars, sx + ctx.measureText('\u2605').width + 2, sy);
        }
      }
    });
  }

  function loop() { step(); draw(); requestAnimationFrame(loop); }

  /* ── interaction ── */
  function pos(e) {
    var r = cv.getBoundingClientRect();
    var t = e.touches ? e.touches[0] : e;
    return { x: t.clientX - r.left, y: t.clientY - r.top };
  }
  function pick(p) {
    for (var i = nodes.length - 1; i >= 0; i--) {
      var n = nodes[i], dx = p.x - n.x, dy = p.y - n.y;
      if (dx * dx + dy * dy <= (n.r + 7) * (n.r + 7)) return n;
    }
    return null;
  }

  var drag = null, dragMoved = false;

  /* Reduced motion means "don't animate at me", not "be dead to the touch".
     The ambient settling stays off, but while a finger or cursor is actually
     holding a node we run the layout so the drag is visible. Without this the
     node's position is only ever applied inside step(), which never runs, so
     dragging does nothing at all. */
  var dragRAF = null;
  function dragLoop() {
    if (!drag) { dragRAF = null; return; }
    step(); draw();
    dragRAF = requestAnimationFrame(dragLoop);
  }

  cv.addEventListener('pointermove', function (e) {
    var p = pos(e);
    if (drag) { drag.fx = p.x; drag.fy = p.y; dragMoved = true; return; }
    var h = pick(p);
    if (h !== hover) { hover = h; cv.style.cursor = h ? 'pointer' : 'grab'; }
    if (reduce) draw();
  });
  cv.addEventListener('pointerdown', function (e) {
    var p = pos(e), n = pick(p);
    if (n) {
      drag = n; n.fx = p.x; n.fy = p.y; dragMoved = false;
      cv.setPointerCapture(e.pointerId);
      if (reduce && dragRAF == null) dragRAF = requestAnimationFrame(dragLoop);
    }
  });
  cv.addEventListener('pointerup', function () {
    if (!drag) return;
    if (!dragMoved) openPanel(drag);
    drag.fx = drag.fy = null; drag = null;
    if (dragRAF != null) { cancelAnimationFrame(dragRAF); dragRAF = null; }
    if (reduce) draw();
  });
  cv.addEventListener('pointerleave', function () { hover = null; });

  /* ── detail panel ── */
  var panel = document.getElementById('node-panel');
  var pk = document.getElementById('np-kind'), pt = document.getElementById('np-title'),
      ps = document.getElementById('np-stack'), pd = document.getElementById('np-desc'),
      pf = document.getElementById('np-foot'), pl = document.getElementById('np-link');

  function openPanel(n) {
    selected = n;
    if (n.kind === 'project' && n.data) {
      var d = n.data;
      pk.textContent = d.meta; pt.textContent = d.label;
      if (d.stars > 0) pt.appendChild(starBadge(d.stars, 'in-title'));
      ps.textContent = d.stack; pd.textContent = d.desc; pf.textContent = d.foot;
      if (d.link) { pl.textContent = d.linkText; pl.href = d.link; } else { pl.textContent = ''; }
    } else {
      var usedBy = projects.filter(function (p) { return p.tools.indexOf(n.id) >= 0; })
                           .map(function (p) { return p.label; });
      pk.textContent = 'tool / method';
      pt.textContent = n.label;
      ps.textContent = 'used by ' + usedBy.length + ' project' + (usedBy.length > 1 ? 's' : '');
      pd.textContent = usedBy.join(' · ');
      pf.textContent = 'node degree ' + n.deg;
      pl.textContent = '';
    }
    panel.classList.add('open');
    if (reduce) draw();
  }
  document.getElementById('np-close').addEventListener('click', function () {
    panel.classList.remove('open'); selected = null;
    if (reduce) draw();
  });

  readColors(); resize();
  new ResizeObserver(function () { resize(); if (reduce) draw(); }).observe(cv);
  new MutationObserver(function () { readColors(); if (reduce) draw(); })
    .observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

  if (reduce) {
    for (var s = 0; s < 260; s++) step();
    draw();
  } else {
    loop();
  }
})();
