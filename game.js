// Two Rabbits Ink — black ink on paper, two silhouette rabbits, carrots in the grass.
(() => {
  'use strict';

  const PAPER = '#f4f1e8';
  const INK = '#111';
  const WORLD_W = 1800, WORLD_H = 1800;
  const TILE = 256;
  const REVEAL_DIST = 120;
  const COLLECT_DIST = 32;

  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const scoreEl = document.getElementById('scoreVal');
  const swapBtn = document.getElementById('swap');
  const hintEl = document.getElementById('hint');

  // ---------- seeded randomness ----------
  function mulberry32(a) {
    return () => {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const rand = mulberry32(20261206);
  const rr = (a, b) => a + rand() * (b - a);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;

  // ---------- viewport ----------
  let vw = 0, vh = 0, dpr = 1;
  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    vw = window.innerWidth; vh = window.innerHeight;
    canvas.width = Math.round(vw * dpr);
    canvas.height = Math.round(vh * dpr);
    canvas.style.width = vw + 'px';
    canvas.style.height = vh + 'px';
    tileCache.clear();
  }

  // ---------- world generation ----------
  // River: a meandering band from top to bottom, right of centre.
  const riverX = (y) => 1180 + Math.sin(y * 0.0062 + 0.6) * 85 + Math.sin(y * 0.0151 + 2.1) * 28;
  const riverW = (y) => 88 + Math.sin(y * 0.004 + 1) * 10; // half width
  const riverSlope = (y) => (riverX(y + 1) - riverX(y - 1)) / 2;
  const inWater = (x, y) => Math.abs(x - riverX(y)) < riverW(y);
  const sideOf = (x, y) => Math.sign(x - riverX(y)) || 1;
  const farFromRiver = (x, y, m) => Math.abs(x - riverX(y)) > riverW(y) + m;
  // A point on land beside the river, `off` px from the water's edge.
  const bankPoint = (y, side, off = 16) => ({ x: riverX(y) + side * (riverW(y) + off), y });

  // Crossings: three lines of stepping stones and one fallen log.
  const crossings = [];
  for (const cy of [330, 860, 1330]) {
    const x0 = riverX(cy) - riverW(cy), x1 = riverX(cy) + riverW(cy);
    const stones = [];
    for (let i = 1; i <= 3; i++) stones.push({ x: lerp(x0, x1, i / 4) + rr(-3, 3), y: cy + rr(-6, 6), rx: rr(13, 16), ry: rr(7, 9), dip: 0, occ: null, rot: rr(-0.2, 0.2) });
    crossings.push({ y: cy, type: 'stones', L: bankPoint(cy, -1), R: bankPoint(cy, 1), stones });
  }
  const allStones = crossings.flatMap(c => c.stones);
  const LOG_Y = 1620;
  const LOG = { y: LOG_Y, x0: riverX(LOG_Y) - riverW(LOG_Y) - 24, x1: riverX(LOG_Y) + riverW(LOG_Y) + 24 };
  crossings.push({ y: LOG_Y, type: 'log', L: { x: LOG.x0 - 10, y: LOG_Y }, R: { x: LOG.x1 + 10, y: LOG_Y }, stones: [] });
  const onLog = (x, y) => Math.abs(y - LOG.y) < 11 && x > LOG.x0 && x < LOG.x1;
  const walkable = (x, y) => !inWater(x, y) || onLog(x, y);

  const START = { x: 700, y: 900 };
  function place(test) {
    for (let i = 0; i < 600; i++) { const x = rr(90, WORLD_W - 90), y = rr(110, WORLD_H - 90); if (test(x, y)) return { x, y }; }
    return null;
  }
  const nearCrossing = (x, y, m) => crossings.some(c => Math.abs(y - c.y) < m && Math.abs(x - riverX(c.y)) < riverW(c.y) + 140);
  // Burrow home, on the start side of the river.
  const BURROW = place((x, y) => x < 900 && Math.hypot(x - START.x, y - START.y) > 260 && Math.hypot(x - START.x, y - START.y) < 480 && farFromRiver(x, y, 140));
  // Flat lookout rocks.
  const slabs = [];
  for (let i = 0; i < 5; i++) {
    const p = place((x, y) => farFromRiver(x, y, 90) && !nearCrossing(x, y, 70) && Math.hypot(x - START.x, y - START.y) > 160 &&
      Math.hypot(x - BURROW.x, y - BURROW.y) > 140 && slabs.every(s => Math.hypot(s.x - x, s.y - y) > 320) && Math.abs(y - LOG_Y) > 70);
    if (p) slabs.push({ x: p.x, y: p.y, rx: rr(30, 38), ry: rr(15, 18) });
  }
  const onSlab = (x, y) => slabs.find(s => ((x - s.x) / s.rx) ** 2 + ((y - s.y) / s.ry) ** 2 < 1) || null;
  // Boulders.
  const rocks = [];
  function makeRock(x, y, r) {
    const pts = [], n = 9;
    for (let i = 0; i <= n; i++) {
      const a = Math.PI + (i / n) * Math.PI, j = rr(0.85, 1.08);
      pts.push([Math.cos(a) * r * 1.15 * j, Math.sin(a) * r * 1.05 * j - r * 0.05]);
    }
    pts.push([r * 1.1, r * 0.12], [0, r * 0.22], [-r * 1.1, r * 0.12]);
    const cracks = [];
    for (let i = 0; i < 2; i++) { const cx = rr(-0.5, 0.3) * r, cy = -rr(0.3, 0.7) * r; cracks.push([cx, cy, cx + rr(4, 9), cy + rr(4, 8), cx + rr(2, 12), cy + rr(9, 14)]); }
    return { x, y, r, pts, cracks };
  }
  for (let i = 0; i < 25; i++) {
    const r = rr(18, 40);
    const p = place((x, y) => farFromRiver(x, y, 70 + r) && !nearCrossing(x, y, 90) && Math.hypot(x - START.x, y - START.y) > 220 &&
      Math.hypot(x - BURROW.x, y - BURROW.y) > 120 + r && slabs.every(s => Math.hypot(s.x - x, s.y - y) > s.rx + r + 40) &&
      rocks.every(o => Math.hypot(o.x - x, o.y - y) > o.r + r + 50) && Math.abs(y - LOG_Y) > 80);
    if (p) rocks.push(makeRock(p.x, p.y, r));
  }
  const inRock = (x, y, m = 0) => rocks.some(o => Math.hypot(x - o.x, (y - o.y) * 2.2) < o.r * 1.1 + m);
  // Keep decorations off water, rocks, slabs and the burrow.
  const clearOfFeatures = (x, y, m = 0) => farFromRiver(x, y, 6 + m) && !onSlab(x, y) && !inRock(x, y, 6 + m) &&
    Math.hypot(x - BURROW.x, y - BURROW.y) > 30 + m && !(Math.abs(y - LOG_Y) < 18 && x > LOG.x0 - 20 && x < LOG.x1 + 20);

  // Tall-grass patches: blobs where grass is denser/taller and carrots like to hide.
  const patches = [];
  for (let i = 0; i < 14; i++) {
    const p = place((x, y) => farFromRiver(x, y, 60) && Math.hypot(x - START.x, y - START.y) > 120);
    patches.push({ x: p.x, y: p.y, r: rr(90, 170) });
  }
  const inPatch = (x, y) => patches.some(p => (x - p.x) ** 2 + (y - p.y) ** 2 < p.r * p.r);

  // Static ink items, each with a bounding radius, drawn into cached tiles.
  const items = [];
  function makeTuft(x, y, tall) {
    if (!clearOfFeatures(x, y)) return;
    const n = tall ? Math.floor(rr(5, 9)) : Math.floor(rr(3, 6));
    const h = tall ? rr(20, 34) : rr(7, 14);
    const blades = [];
    for (let i = 0; i < n; i++) {
      const bx = x + rr(-6, 6);
      const lean = rr(-0.6, 0.6) + (bx - x) * 0.06;
      const bh = h * rr(0.6, 1.1);
      blades.push({ bx, tipx: bx + lean * bh, tipy: y - bh, cx: bx + lean * bh * 0.2, cy: y - bh * 0.6, w: rr(0.8, tall ? 1.8 : 1.3) });
    }
    items.push({ kind: 'tuft', x, y, r: h + 12, blades, tall });
  }
  for (let i = 0; i < 900; i++) makeTuft(rr(20, WORLD_W - 20), rr(20, WORLD_H - 20), false);
  for (const p of patches) {
    const count = Math.floor(p.r * p.r / 420);
    for (let i = 0; i < count; i++) {
      const a = rand() * Math.PI * 2, d = Math.sqrt(rand()) * p.r;
      makeTuft(p.x + Math.cos(a) * d, p.y + Math.sin(a) * d * 0.8, true);
    }
    const strokes = [];
    for (let i = 0; i < count * 1.6; i++) {
      const a = rand() * Math.PI * 2, d = Math.sqrt(rand()) * p.r * 0.95;
      const sx = p.x + Math.cos(a) * d, sy = p.y + Math.sin(a) * d * 0.8;
      if (clearOfFeatures(sx, sy)) strokes.push([sx, sy, sx + rr(5, 11), sy - rr(2, 5)]);
    }
    items.push({ kind: 'hatch', x: p.x, y: p.y, r: p.r + 10, strokes });
  }
  for (let i = 0; i < 160; i++) {
    const x = rr(10, WORLD_W - 10), y = rr(10, WORLD_H - 10);
    if (clearOfFeatures(x, y)) items.push({ kind: 'pebble', x, y, r: 6, s: rr(1.5, 3.5), rot: rr(0, 3) });
  }
  for (let i = 0; i < 70; i++) {
    const x = rr(20, WORLD_W - 20), y = rr(20, WORLD_H - 20);
    if (clearOfFeatures(x, y, 8)) items.push({ kind: 'flower', x, y, r: 20, h: rr(10, 18), s: rr(2.5, 4) });
  }
  // Hand-drawn lines (fence, river banks), broken into segments so they bucket into tiles.
  function wobblyLine(x1, y1, x2, y2) {
    const pts = []; const len = Math.hypot(x2 - x1, y2 - y1); const n = Math.ceil(len / 24);
    for (let i = 0; i <= n; i++) { const t = i / n; pts.push([lerp(x1, x2, t) + rr(-1.5, 1.5), lerp(y1, y2, t) + rr(-1.5, 1.5)]); }
    return pts;
  }
  function addLine(pts, w = 2.2, alpha = 1) {
    for (let i = 0; i < pts.length - 1; i += 4) {
      const seg = pts.slice(i, i + 5);
      items.push({ kind: 'line', x: seg[0][0], y: seg[0][1], r: 110, pts: seg, w, alpha });
    }
  }
  const M = 6;
  for (const e of [[M, M, WORLD_W - M, M], [WORLD_W - M, M, WORLD_W - M, WORLD_H - M], [WORLD_W - M, WORLD_H - M, M, WORLD_H - M], [M, WORLD_H - M, M, M]]) addLine(wobblyLine(...e));
  // River banks: a firm outer line and a broken inner one.
  for (const side of [-1, 1]) {
    const outer = [], inner = [];
    for (let y = -10; y <= WORLD_H + 10; y += 14) {
      outer.push([riverX(y) + side * riverW(y) + rr(-1.2, 1.2), y]);
      inner.push([riverX(y) + side * (riverW(y) - 5) + rr(-1, 1), y]);
    }
    addLine(outer, 2.2);
    for (let i = 0; i < inner.length - 3; i += 6) addLine(inner.slice(i, i + 3 + Math.floor(rr(0, 2))), 1, 0.6);
  }
  // Static ripple marks on the water.
  for (let i = 0; i < 130; i++) {
    const y = rr(0, WORLD_H), x = riverX(y) + rr(-0.8, 0.8) * riverW(y);
    if (crossings.some(c => Math.abs(y - c.y) < 22)) continue;
    items.push({ kind: 'wave', x, y, r: 12, w: rr(5, 9), slope: riverSlope(y) });
  }
  // Reeds and cattails along both banks.
  for (const side of [-1, 1]) {
    for (let y = 30; y < WORLD_H - 30; y += rr(40, 95)) {
      if (crossings.some(c => Math.abs(y - c.y) < 45)) continue;
      const b = bankPoint(y, side, rr(2, 10));
      const stems = [];
      const n = Math.floor(rr(3, 7));
      for (let i = 0; i < n; i++) stems.push({ dx: rr(-7, 7), h: rr(20, 36), lean: rr(-0.25, 0.25), cat: rand() < 0.45 });
      items.push({ kind: 'reed', x: b.x, y: b.y, r: 44, stems });
    }
  }
  items.push({ kind: 'log', x: (LOG.x0 + LOG.x1) / 2, y: LOG.y, r: (LOG.x1 - LOG.x0) / 2 + 24, x0: LOG.x0, x1: LOG.x1 });
  for (const s of slabs) items.push({ kind: 'slab', ...s, r: s.rx + 14 });
  items.push({ kind: 'burrow', x: BURROW.x, y: BURROW.y, r: 40 });

  // Bucket items into tiles.
  const tilesX = Math.ceil(WORLD_W / TILE), tilesY = Math.ceil(WORLD_H / TILE);
  const buckets = Array.from({ length: tilesX * tilesY }, () => []);
  items.sort((a, b) => a.y - b.y);
  for (const it of items) {
    const tx0 = clamp(Math.floor((it.x - it.r) / TILE), 0, tilesX - 1), tx1 = clamp(Math.floor((it.x + it.r) / TILE), 0, tilesX - 1);
    const ty0 = clamp(Math.floor((it.y - it.r) / TILE), 0, tilesY - 1), ty1 = clamp(Math.floor((it.y + it.r) / TILE), 0, tilesY - 1);
    for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) buckets[ty * tilesX + tx].push(it);
  }

  function drawItem(g, it) {
    g.strokeStyle = INK; g.fillStyle = INK; g.lineCap = 'round'; g.lineJoin = 'round';
    switch (it.kind) {
      case 'tuft':
        for (const b of it.blades) {
          g.lineWidth = b.w;
          g.beginPath(); g.moveTo(b.bx, it.y); g.quadraticCurveTo(b.cx, b.cy, b.tipx, b.tipy); g.stroke();
        }
        break;
      case 'hatch':
        g.globalAlpha = 0.35; g.lineWidth = 0.8;
        g.beginPath();
        for (const s of it.strokes) { g.moveTo(s[0], s[1]); g.lineTo(s[2], s[3]); }
        g.stroke(); g.globalAlpha = 1;
        break;
      case 'pebble':
        g.lineWidth = 1; g.beginPath(); g.ellipse(it.x, it.y, it.s * 1.4, it.s, it.rot, 0, Math.PI * 2); g.stroke();
        break;
      case 'flower':
        g.lineWidth = 1;
        g.beginPath(); g.moveTo(it.x, it.y); g.quadraticCurveTo(it.x + 3, it.y - it.h * 0.5, it.x, it.y - it.h); g.stroke();
        for (let k = 0; k < 5; k++) {
          const a = k / 5 * Math.PI * 2;
          g.beginPath(); g.ellipse(it.x + Math.cos(a) * it.s, it.y - it.h + Math.sin(a) * it.s * 0.8, it.s * 0.7, it.s * 0.45, a, 0, Math.PI * 2); g.stroke();
        }
        g.beginPath(); g.arc(it.x, it.y - it.h, 1.3, 0, Math.PI * 2); g.fill();
        break;
      case 'line':
        g.lineWidth = it.w; g.globalAlpha = it.alpha;
        g.beginPath(); g.moveTo(it.pts[0][0], it.pts[0][1]);
        for (let i = 1; i < it.pts.length; i++) g.lineTo(it.pts[i][0], it.pts[i][1]);
        g.stroke(); g.globalAlpha = 1;
        break;
      case 'wave': {
        g.lineWidth = 1; g.globalAlpha = 0.45;
        const dx = it.slope, n = Math.hypot(dx, 1), ux = dx / n, uy = 1 / n; // downstream
        const px = -uy, py = ux; // across
        g.beginPath();
        g.moveTo(it.x - px * it.w, it.y - py * it.w);
        g.quadraticCurveTo(it.x + ux * 3, it.y + uy * 3, it.x + px * it.w, it.y + py * it.w);
        g.stroke(); g.globalAlpha = 1;
        break;
      }
      case 'reed':
        for (const s of it.stems) {
          const bx = it.x + s.dx, tx = bx + s.lean * s.h, ty = it.y - s.h;
          g.lineWidth = 1.2;
          g.beginPath(); g.moveTo(bx, it.y); g.quadraticCurveTo(bx, it.y - s.h * 0.6, tx, ty); g.stroke();
          if (s.cat) { g.beginPath(); g.ellipse(tx - s.lean * 6, ty + 6, 2.2, 5.5, s.lean, 0, Math.PI * 2); g.fill(); g.beginPath(); g.moveTo(tx, ty); g.lineTo(tx + s.lean * 5, ty - 5); g.stroke(); }
          else { g.beginPath(); g.moveTo(bx, it.y - s.h * 0.4); g.quadraticCurveTo(bx - 6, it.y - s.h * 0.7, bx - 9, it.y - s.h * 0.55); g.stroke(); }
        }
        break;
      case 'log': {
        const y = it.y, x0 = it.x0, x1 = it.x1;
        g.fillStyle = PAPER; g.lineWidth = 2.2;
        g.beginPath(); g.moveTo(x0, y - 10); g.lineTo(x1, y - 10); g.ellipse(x1, y - 2, 5, 8, 0, -Math.PI / 2, Math.PI / 2); g.lineTo(x0, y + 6);
        g.ellipse(x0, y - 2, 5, 8, 0, Math.PI / 2, Math.PI * 1.5); g.closePath(); g.fill(); g.stroke();
        // End grain rings, bark strokes, a broken branch.
        g.lineWidth = 1;
        for (const ex of [x0, x1]) { g.beginPath(); g.ellipse(ex, y - 2, 2.5, 4.5, 0, 0, Math.PI * 2); g.stroke(); }
        for (let x = x0 + 10; x < x1 - 10; x += 14) {
          const yy = y - 6 + ((x * 7) % 9);
          g.beginPath(); g.moveTo(x, yy); g.quadraticCurveTo(x + 5, yy - 2, x + 10, yy); g.stroke();
        }
        g.lineWidth = 2; const bx = lerp(x0, x1, 0.62);
        g.beginPath(); g.moveTo(bx, y - 10); g.lineTo(bx + 6, y - 22); g.moveTo(bx + 3, y - 16); g.lineTo(bx + 10, y - 18); g.stroke();
        g.globalAlpha = 0.25; g.fillStyle = INK; g.beginPath(); g.ellipse((x0 + x1) / 2, y + 9, (x1 - x0) / 2, 3, 0, 0, Math.PI * 2); g.fill(); g.globalAlpha = 1;
        break;
      }
      case 'slab': {
        // A low flat rock: hatched side band, then the flat top.
        const side = () => { g.beginPath(); g.moveTo(it.x - it.rx, it.y); g.lineTo(it.x - it.rx, it.y + 7); g.ellipse(it.x, it.y + 7, it.rx, it.ry, 0, Math.PI, 0, true); g.lineTo(it.x + it.rx, it.y); g.closePath(); };
        g.fillStyle = PAPER; g.lineWidth = 2; side(); g.fill(); g.stroke();
        g.save(); side(); g.clip(); g.lineWidth = 0.9; g.globalAlpha = 0.7;
        for (let x = it.x - it.rx - 8; x < it.x + it.rx; x += 4) { g.beginPath(); g.moveTo(x, it.y + it.ry + 8); g.lineTo(x + 8, it.y); g.stroke(); }
        g.restore();
        g.fillStyle = PAPER; g.lineWidth = 2; g.beginPath(); g.ellipse(it.x, it.y, it.rx, it.ry, 0, 0, Math.PI * 2); g.fill(); g.stroke();
        g.lineWidth = 1; g.beginPath(); g.moveTo(it.x - it.rx * 0.4, it.y - 2); g.lineTo(it.x - it.rx * 0.1, it.y + 3); g.lineTo(it.x + it.rx * 0.2, it.y + 1); g.stroke();
        break;
      }
      case 'burrow': {
        // Mound of earth behind, dark hole, scattered dirt in front.
        g.lineWidth = 2; g.beginPath(); g.ellipse(it.x, it.y - 3, 26, 14, 0, Math.PI * 1.05, Math.PI * 1.95); g.stroke();
        g.lineWidth = 1; g.globalAlpha = 0.6;
        for (let i = 0; i < 7; i++) { const a = Math.PI * (1.15 + i * 0.1); g.beginPath(); g.moveTo(it.x + Math.cos(a) * 22, it.y - 3 + Math.sin(a) * 11); g.lineTo(it.x + Math.cos(a) * 17, it.y - 3 + Math.sin(a) * 8); g.stroke(); }
        g.globalAlpha = 1;
        g.beginPath(); g.ellipse(it.x, it.y, 16, 8.5, 0, 0, Math.PI * 2); g.fill();
        for (let i = 0; i < 9; i++) { g.beginPath(); g.arc(it.x + (i - 4) * 5 + ((i * 13) % 5), it.y + 11 + ((i * 7) % 5), 1 + (i % 3) * 0.5, 0, Math.PI * 2); g.fill(); }
        break;
      }
    }
  }

  // Water is a faint ink wash between the banks, drawn per tile.
  function drawWater(g, y0, y1) {
    g.beginPath();
    for (let y = y0; y <= y1; y += 10) g.lineTo(riverX(y) - riverW(y), y);
    for (let y = y1; y >= y0; y -= 10) g.lineTo(riverX(y) + riverW(y), y);
    g.closePath();
    g.fillStyle = 'rgba(17,17,17,0.045)'; g.fill();
  }

  const tileCache = new Map();
  function getTile(tx, ty) {
    const key = tx + ',' + ty;
    let t = tileCache.get(key);
    if (t) return t;
    t = document.createElement('canvas');
    t.width = t.height = Math.ceil(TILE * dpr);
    const g = t.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, -tx * TILE * dpr, -ty * TILE * dpr);
    g.fillStyle = PAPER; g.fillRect(tx * TILE, ty * TILE, TILE, TILE);
    drawWater(g, ty * TILE - 20, (ty + 1) * TILE + 20);
    for (const it of buckets[ty * tilesX + tx]) drawItem(g, it);
    tileCache.set(key, t);
    return t;
  }

  // ---------- rabbits ----------
  const RS = 1.25;          // overall rabbit size
  const SNIFF_DIST = 220;
  const BESIDE = 46;        // how far apart two rabbits sit side by side
  const log = [];
  let eventHook = null;
  const note = (e) => { log.push(e); if (log.length > 200) log.shift(); if (eventHook) eventHook(e); };

  // A hop: crouch → push off → stretched flight → land on front paws (LAND) → gather hind feet under.
  const LAND = 0.78;
  const flight = (ph) => ph < LAND ? Math.sin(ph / LAND * Math.PI) : 0;
  // Keyframes in body space (facing right, ground at y=0). hip/heel/toe = hind leg, paw = front foot.
  const HOP_KEYS = [
    { p: 0,    tilt: 0.04,  rx: 14,   ry: 10.5, hr: 10.5, hip: [-8, -7],   heel: [-13, -1.8], toe: [3, -1.8],   paw: [9, -1.8], head: [12, -23] },
    { p: 0.16, tilt: -0.32, rx: 16,   ry: 9.5,  hr: 9.6,  hip: [-9, -8],   heel: [-16, -4],   toe: [-25, -1],   paw: [17, -12],  head: [13, -24] },
    { p: 0.42, tilt: -0.05, rx: 17.5, ry: 8.6,  hr: 9,    hip: [-10, -10], heel: [-19, -9],   toe: [-29, -7],   paw: [22, -8],   head: [14, -21] },
    { p: 0.7,  tilt: 0.3,   rx: 16,   ry: 9.5,  hr: 9.4,  hip: [-10, -10], heel: [-17, -15],  toe: [-24, -17],  paw: [15, -1],    head: [13, -19] },
    { p: 0.86, tilt: 0.12,  rx: 14.5, ry: 10.2, hr: 10,   hip: [-8, -8],   heel: [-6, -3],    toe: [4, -3],     paw: [11, -1],   head: [12, -21] },
    { p: 1,    tilt: 0.04,  rx: 14,   ry: 10.5, hr: 10.5, hip: [-8, -7],   heel: [-13, -1.8], toe: [3, -1.8],   paw: [9, -1.8], head: [12, -23] },
  ];
  function hopPose(ph) {
    ph = ((ph % 1) + 1) % 1;
    let i = 0;
    while (i < HOP_KEYS.length - 2 && ph > HOP_KEYS[i + 1].p) i++;
    const a = HOP_KEYS[i], b = HOP_KEYS[i + 1];
    let u = (ph - a.p) / (b.p - a.p); u = u * u * (3 - 2 * u);
    const L = (x, y) => x + (y - x) * u, P = (x, y) => [L(x[0], y[0]), L(x[1], y[1])];
    return { tilt: L(a.tilt, b.tilt), rx: L(a.rx, b.rx), ry: L(a.ry, b.ry), hr: L(a.hr, b.hr),
      hip: P(a.hip, b.hip), heel: P(a.heel, b.heel), toe: P(a.toe, b.toe), paw: P(a.paw, b.paw), head: P(a.head, b.head) };
  }

  function makeRabbit(o) {
    return {
      name: o.name, scale: o.scale * RS, floppy: o.floppy,
      hopRate: o.hopRate, speed: o.speed, hopH: o.hopH,
      x: o.x, y: o.y, vx: 0, vy: 0, facing: o.facing,
      phase: 0, hopping: false, height: 0, hopVel: 0, hops: 0,
      ear: 0, earV: 0, squash: 0,
      target: null, dir: { x: 0, y: 0 }, auto: null,
      action: null, still: 0, didGroom: false, pendingBinky: 0, wakeDelay: 0, snuggle: false,
      blinkT: rr(1, 4), blink: 0, look: null,
      twitch: 0, twitchT: rr(1, 3), nibble: 0, nibbleT: rr(2, 5),
      sniff: 0, zT: 0, sweatT: 0,
      stone: null, leap: null, route: null, routeWait: 0, nopeCD: 0, elev: 0, onSlab: null, homeCD: 0,
      lookAt: null, lookT: 0, pendingShake: 0,
    };
  }
  const rabbits = [
    makeRabbit({ name: 'big', x: START.x - 34, y: START.y, scale: 1, floppy: false, hopRate: 2.2, speed: 255, hopH: 18, facing: 1 }),
    makeRabbit({ name: 'small', x: START.x + 34, y: START.y + 6, scale: 0.85, floppy: true, hopRate: 3.2, speed: 215, hopH: 12, facing: -1 }),
  ];
  let active = 0;
  const other = (r) => rabbits[rabbits[0] === r ? 1 : 0];
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const isAsleep = (r) => !!(r.action && r.action.type === 'sleep');
  const isBusy = (r) => !!(r.action && r.action.lock);
  const isHome = (r) => !!(r.action && r.action.type === 'home');

  function startAction(r, type, dur, opt = {}) {
    r.action = { type, t: 0, dur, lock: !!opt.lock, onEnd: opt.onEnd || null };
    if (opt.lock) { r.hopping = false; r.phase = 0; }
  }
  function sleep(r) { startAction(r, 'sleep', Infinity); r.zT = 0.4; note('sleep:' + r.name); }
  function perk(r, then) { startAction(r, 'perk', 0.4, { lock: true, onEnd: then }); }
  // Stop whatever a rabbit is quietly doing (input or a swap interrupts it).
  function interrupt(r) {
    const A = r.action;
    if (!A || A.lock) return;
    const o = other(r);
    if (A.type === 'home') { exitBurrow(r); }
    else if (A.type === 'sleep') {
      r.action = null; perk(r); r.snuggle = false;
      if (o.snuggle && isAsleep(o)) { o.wakeDelay = 0.6; }
    } else {
      r.action = null;
      if (A.type === 'groomed' && o.action && o.action.type === 'groomOther') o.action = null;
      if (A.type === 'groomOther' && o.action && o.action.type === 'groomed') o.action = null;
    }
    r.still = 0; r.didGroom = false;
  }
  function binky(r) { startAction(r, 'binky', 0.55, { lock: true, onEnd: () => landDust(r) }); note('binky:' + r.name); }
  // Send a rabbit to sit beside another; follows it if it moves.
  function goBeside(r, to, then) { r.auto = { to, then, t: 0 }; }

  // ---------- navigation: water, stepping stones, the log, rocks ----------
  const REACH = 80;
  const bankSnap = (x, y) => (farFromRiver(x, y, 10) || onLog(x, y)) ? { x, y } : bankPoint(y, sideOf(x, y), 12);
  // Best leap from here in direction (dx,dy): a free stone, or land straight ahead, within reach and a ±35° cone.
  function findLeap(r, dx, dy) {
    let best = null, bestScore = Infinity;
    const consider = (x, y, stone) => {
      const vx = x - r.x, vy = y - r.y, d = Math.hypot(vx, vy);
      if (d < 12 || d > REACH) return;
      const ang = Math.acos(clamp((vx * dx + vy * dy) / d, -1, 1));
      if (ang > 0.61) return;
      const sc = ang * 60 + d * 0.4;
      if (sc < bestScore) { bestScore = sc; best = { x, y, stone }; }
    };
    for (const s of allStones) if (s !== r.stone && !s.occ) consider(s.x, s.y, s);
    for (let d = 24; d <= REACH; d += 6) {
      const x = r.x + dx * d, y = r.y + dy * d;
      if (walkable(x, y) && !inRock(x, y)) { const b = bankSnap(x, y); consider(b.x, b.y, null); break; }
    }
    return best;
  }
  function startLeap(r, to) {
    if (r.stone && r.stone.occ === r) r.stone.occ = null;
    if (to.stone) to.stone.occ = r;
    r.leap = { x0: r.x, y0: r.y, x1: to.x, y1: to.y };
    r.facing = Math.sign(to.x - r.x) || r.facing;
    r.vx = r.vy = 0; r.stone = null;
    startAction(r, 'leap', 0.45, { lock: true, onEnd: () => {
      r.x = to.x; r.y = to.y; r.leap = null; r.stone = to.stone || null;
      if (r.stone) { r.stone.dip = 1; ripple(r.x, r.y + 3, 3); note('stone'); } else { landDust(r); stampPrints(r, true); }
    } });
    note('leap:' + r.name);
  }
  function nope(r, dx, dy) {
    if (r.nopeCD > 0) return;
    r.nopeCD = 1.2; r.target = null; r.route = null; r.vx = r.vy = 0;
    startAction(r, 'nope', 0.6, { lock: true });
    ripple(r.x + dx * 26, r.y + dy * 20, 2);
    note('nope:' + r.name);
  }
  function pushOutOfRocks(r) {
    for (const o of rocks) {
      const dx = r.x - o.x, dy = (r.y - o.y) * 2.2, d = Math.hypot(dx, dy), m = o.r * 1.1 + 8;
      if (d < m && d > 0.01) {
        const nx = o.x + dx / d * m, ny = o.y + dy / d * m / 2.2;
        if (walkable(nx, ny)) { r.x = nx; r.y = ny; }
      }
    }
  }
  // Heading into a boulder? Turn along its side so the rabbit slides round it.
  function steerAroundRocks(r, dx, dy) {
    for (const o of rocks) {
      const ex = o.x - r.x, ey = (o.y - r.y) * 2.2, d = Math.hypot(ex, ey), m = o.r * 1.1 + 8;
      if (d > m + 16 || d < 0.01) continue;
      const ux = ex / d, uy = ey / d, sdy = dy * 2.2, sn = Math.hypot(dx, sdy) || 1;
      const fx = dx / sn, fy = sdy / sn;
      if (fx * ux + fy * uy < 0.25) continue;
      let tx = -uy, ty = ux;
      if (fx * tx + fy * ty < 0) { tx = -tx; ty = -ty; }
      const nx = tx + fx * 0.15, ny = (ty + fy * 0.15) / 2.2, n = Math.hypot(nx, ny);
      return [nx / n, ny / n];
    }
    return [dx, dy];
  }
  // Plan a way to `dest` on the other side of the river via the cheapest crossing.
  function buildRoute(r, dest) {
    const sB = sideOf(dest.x, dest.y);
    let c = r.stone ? crossings.find(q => q.stones.includes(r.stone)) : null;
    const sA = r.stone ? -sB : sideOf(r.x, r.y);
    if (!c) {
      if (sA === sB) return null;
      let bestCost = Infinity;
      for (const q of crossings) { const cost = Math.abs(q.y - r.y) + Math.abs(q.y - dest.y); if (cost < bestCost) { bestCost = cost; c = q; } }
    }
    const startBank = sA < 0 ? c.L : c.R, endBank = sB < 0 ? c.L : c.R;
    if (c.type === 'log') return [{ x: startBank.x, y: startBank.y }, { x: endBank.x, y: endBank.y }];
    let stones = sB > 0 ? c.stones : [...c.stones].reverse();
    const nodes = [];
    if (r.stone) stones = stones.slice(stones.indexOf(r.stone) + 1);
    else nodes.push({ x: startBank.x, y: startBank.y });
    for (const st of stones) nodes.push({ x: st.x, y: st.y, leap: true, stone: st });
    nodes.push({ x: endBank.x, y: endBank.y, leap: true, stone: null });
    return nodes;
  }
  // Route onto a particular stone (tapped from out of reach).
  function routeToStone(r, st) {
    const c = crossings.find(q => q.stones.includes(st));
    if (r.stone && !c.stones.includes(r.stone)) return null;
    const sA = r.stone ? sideOf(r.stone.x - 1, r.stone.y) : sideOf(r.x, r.y);
    let order = sA < 0 ? c.stones : [...c.stones].reverse();
    const nodes = [];
    if (r.stone) {
      const i = c.stones.indexOf(r.stone), j = c.stones.indexOf(st);
      order = i < j ? c.stones.slice(i + 1, j + 1) : c.stones.slice(j, i).reverse();
    } else {
      const b = sA < 0 ? c.L : c.R;
      nodes.push({ x: b.x, y: b.y });
      order = order.slice(0, order.indexOf(st) + 1);
    }
    for (const q of order) nodes.push({ x: q.x, y: q.y, leap: true, stone: q });
    return nodes;
  }

  // ---------- footprints ----------
  const prints = [];
  function stampPrints(r, front) {
    if (r.stone || (inWater(r.x, r.y) && !onLog(r.x, r.y)) || isHome(r)) return;
    const f = r.facing, s = r.scale;
    if (front) prints.push({ x: r.x + f * 11 * s, y: r.y - 2, t: 0, hind: false, f }, { x: r.x + f * 13 * s, y: r.y + 2, t: 0, hind: false, f });
    else prints.push({ x: r.x - f * 5 * s, y: r.y - 2.5, t: 0, hind: true, f }, { x: r.x - f * 3 * s, y: r.y + 2.5, t: 0, hind: true, f });
    while (prints.length > 240) prints.shift();
  }

  // ---------- burrow ----------
  let stash = 0;
  const stashEl = document.getElementById('stash');
  function setStash(v) { stash = v; stashEl.textContent = stash > 0 ? stash + ' to take home' : ''; }
  function enterBurrow(r) {
    if (r.stone && r.stone.occ === r) r.stone.occ = null;
    startAction(r, 'home', Infinity);
    r.x = BURROW.x; r.y = BURROW.y; r.vx = r.vy = 0; r.target = null; r.route = null; r.auto = null; r.hopping = false;
    for (let i = 0; i < 6; i++) addPart({ type: 'crumb', x: BURROW.x + rr(-8, 8), y: BURROW.y - 4, vx: rr(-70, 70), vy: rr(-110, -50), dur: 0.5 });
    note('home:' + r.name);
    if (stash > 0) { award(stash + kits.length, kits.length ? `home! family +${kits.length}` : 'home!', BURROW.x, BURROW.y - 46); note('bank:' + stash); setStash(0); }
    if (isHome(other(r))) {
      for (let i = 0; i < 3; i++) addPart({ type: 'heart', x: BURROW.x + rr(-12, 12), y: BURROW.y - 30, dur: 1.6, s: rr(5, 7), delay: i * 0.3 });
      note('homeTogether');
    }
  }
  function exitBurrow(r, then) {
    r.action = null;
    r.x = BURROW.x + r.facing * 30; r.y = BURROW.y + 8; r.homeCD = 1.5;
    perk(r, then);
    note('exit:' + r.name);
  }

  function updateRabbit(r, dt, isActive) {
    const A = r.action;
    if (A) {
      A.t += dt;
      if (A.t >= A.dur) { r.action = null; if (A.onEnd) A.onEnd(); }
    }
    if (r.pendingBinky > 0) {
      r.pendingBinky -= dt;
      if (r.pendingBinky <= 0 && !isBusy(r) && !isAsleep(r)) { r.action = null; binky(r); }
    }
    if (r.wakeDelay > 0) { r.wakeDelay -= dt; if (r.wakeDelay <= 0 && isAsleep(r)) interrupt(r); }

    r.nopeCD = Math.max(0, r.nopeCD - dt);
    r.homeCD = Math.max(0, r.homeCD - dt);
    if (r.pendingShake > 0) { r.pendingShake -= dt; if (r.pendingShake <= 0 && !isBusy(r) && !isAsleep(r) && !isHome(r)) { r.action = null; startAction(r, 'shake', 0.8, { lock: true }); note('shake:' + r.name); } }
    if (A && A.type === 'shake' && rand() < dt * 25) addPart({ type: 'sweat', x: r.x + rr(-14, 14) * r.scale, y: r.y - rr(12, 30) * r.scale, vx: rr(-80, 80), vy: rr(-90, -30), dur: 0.45 });
    if (r.action && r.action.type === 'leap' && r.leap) {
      const k = Math.min(1, r.action.t / r.action.dur);
      r.x = lerp(r.leap.x0, r.leap.x1, k); r.y = lerp(r.leap.y0, r.leap.y1, k);
    }

    // Desired direction: a planned route first, then input (active) or an errand (partner).
    let dx = 0, dy = 0, routed = false;
    if (r.route && isActive && (r.dir.x || r.dir.y)) r.route = null;
    if (r.route && !isBusy(r) && !isAsleep(r)) {
      if (isHome(r)) interrupt(r);
      routed = true;
      const n = r.route[0];
      if (n.leap) {
        if (n.stone && n.stone.occ && n.stone.occ !== r) { r.routeWait += dt; if (r.routeWait > 3) { r.route = null; nope(r, Math.sign(n.x - r.x), 0); } }
        else if (!isBusy(r)) { r.routeWait = 0; r.route.shift(); startLeap(r, { x: n.x, y: n.y, stone: n.stone }); }
      } else {
        const tx = n.x - r.x, ty = n.y - r.y, d = Math.hypot(tx, ty);
        if (d < 9) r.route.shift(); else { dx = tx / d; dy = ty / d; }
      }
      if (r.route && !r.route.length) r.route = null;
      if (r.auto) r.auto.t = 0;
    }
    if (routed) { /* route drives movement this frame */ }
    else if (isActive) {
      const hasInput = r.dir.x || r.dir.y || r.target;
      if (hasInput && r.action && !r.action.lock) interrupt(r);
      if (!isBusy(r) && !isAsleep(r)) {
        if (r.dir.x || r.dir.y) { dx = r.dir.x; dy = r.dir.y; }
        else if (r.target) {
          const tx = r.target.x - r.x, ty = r.target.y - r.y, d = Math.hypot(tx, ty);
          if (d < 8) r.target = null; else { dx = tx / d; dy = ty / d; }
        }
      }
    } else if (r.auto) {
      const a = r.auto, to = a.to;
      a.t += dt;
      if (isAsleep(r)) interrupt(r);
      if (isHome(r)) interrupt(r);
      if (!isBusy(r)) {
        const side = Math.sign(r.x - to.x) || 1;
        const destX = clamp(to.x + side * BESIDE, 24, WORLD_W - 24), destY = to.y;
        if (!walkable(destX, destY) || to.stone || isHome(to)) { r.auto = null; }
        else if (r.stone || sideOf(r.x, r.y) !== sideOf(destX, destY)) { r.route = buildRoute(r, { x: destX, y: destY }); }
        const tx = destX - r.x, ty = destY - r.y, d = Math.hypot(tx, ty);
        if (!r.auto || r.route) { /* waiting for the route or dropped */ }
        else if (d < 7 || a.t > 8) {
          r.auto = null;
          if (d < 7) { r.facing = -side; if (a.then) a.then(); }
        } else { dx = tx / d; dy = ty / d; }
      }
    }
    const wantsMove = dx !== 0 || dy !== 0;
    if (wantsMove && !r.stone) [dx, dy] = steerAroundRocks(r, dx, dy);

    // Hop cycle: start a hop when asked; finish the current hop before stopping.
    if (wantsMove && !r.hopping && !isBusy(r)) { r.hopping = true; r.phase = 0; }
    const prevH = r.height;
    if (r.hopping) {
      const before = r.phase;
      r.phase += dt * r.hopRate * (frenzy ? 1.25 : 1);
      if (before < LAND && r.phase >= LAND) { r.squash = 1; landDust(r); stampPrints(r, true); puddleSplash(r); hopSound(r); }
      if (r.phase >= 1) {
        r.hops++; stampPrints(r, false);
        if (wantsMove) r.phase -= 1; else { r.phase = 0; r.hopping = false; }
      }
    }
    const air = r.hopping ? flight(r.phase) : 0;
    const B = r.action;
    if (B && (B.type === 'binky' || B.type === 'perk' || B.type === 'leap' || B.type === 'tumble')) {
      const k = Math.min(1, B.t / B.dur);
      r.height = Math.sin(k * Math.PI) * (B.type === 'binky' ? r.hopH * 1.9 : B.type === 'tumble' ? 22 : B.type === 'leap' ? r.hopH * 1.6 + 6 : 5) * r.scale;
    } else if (B && B.lock) r.height = lerp(r.height, 0, Math.min(1, dt * 20));
    else r.height = air * r.hopH * r.scale;
    r.hopVel = (r.height - prevH) / Math.max(dt, 1e-3);

    // Ground speed peaks mid-air: that's what makes it read as hopping, not sliding.
    // Covers ground only while airborne; the gather after landing is nearly still.
    const speed = r.hopping ? r.speed * (frenzy ? 1.3 : 1) * (0.1 + 1.45 * air) : 0;
    let mx = dx, my = dy;
    if (!wantsMove && r.hopping) { const s = Math.hypot(r.vx, r.vy); if (s > 1) { mx = r.vx / s; my = r.vy / s; } }
    r.vx = lerp(r.vx, mx * speed, Math.min(1, dt * 12));
    r.vy = lerp(r.vy, my * speed * 0.8, Math.min(1, dt * 12));
    if (!r.hopping) { r.vx *= Math.max(0, 1 - dt * 14); r.vy *= Math.max(0, 1 - dt * 14); }
    if (r.target && isActive && !r.route && !r.stone) {
      const d = Math.hypot(r.target.x - r.x, r.target.y - r.y), step = Math.hypot(r.vx, r.vy) * dt;
      if (step > d && walkable(r.target.x, r.target.y)) { r.x = r.target.x; r.y = r.target.y; r.target = null; }
    }
    // Move, respecting water, the log and rocks; leap when the way ahead is water.
    if (!isBusy(r) && !isHome(r)) {
      if (r.stone) {
        r.vx = r.vy = 0; r.x = r.stone.x; r.y = r.stone.y; r.hopping = false; r.phase = 0;
        if (wantsMove && !routed) { const to = findLeap(r, dx, dy); if (to) startLeap(r, to); else nope(r, dx, dy); }
      } else {
        const ox = r.x, oy = r.y;
        const nx = clamp(r.x + r.vx * dt, 24, WORLD_W - 24), ny = clamp(r.y + r.vy * dt, 40, WORLD_H - 20);
        if (walkable(nx, ny)) { r.x = nx; r.y = ny; }
        else {
          const to = wantsMove && !routed ? findLeap(r, dx, dy) : null;
          if (to) startLeap(r, to);
          else {
            if (walkable(nx, r.y)) r.x = nx; else if (walkable(r.x, ny)) r.y = ny;
            const want = Math.hypot(r.vx, r.vy) * dt, got = Math.hypot(r.x - ox, r.y - oy);
            if (wantsMove && want > 0.2 && got < want * 0.3) nope(r, dx, dy);
          }
        }
        pushOutOfRocks(r);
      }
    }
    if (Math.abs(r.vx) > 15) r.facing = r.vx > 0 ? 1 : -1;

    // Lookout rocks lift the rabbit up a little.
    const slab = !r.stone && !(r.action && r.action.type === 'leap') && !isHome(r) ? onSlab(r.x, r.y) : null;
    r.elev = lerp(r.elev, slab ? 7 : 0, Math.min(1, dt * 14));
    if (slab && slab !== r.onSlab) { note('lookout:' + r.name); if (isActive) addPart({ type: 'ring', x: r.x, y: r.y, dur: 1.2, big: REVEAL_DIST * 2.2 }); }
    r.onSlab = slab;
    // Count river crossings: the rabbit is back on dry land on the other bank.
    if (!r.stone && !r.leap && !inWater(r.x, r.y)) { const sd = sideOf(r.x, r.y); if (r.lastSide && sd !== r.lastSide) note('cross:' + r.name); r.lastSide = sd; }
    // Stop on the burrow and pop in.
    const dB = Math.hypot(r.x - BURROW.x, (r.y - BURROW.y) * 1.4);
    if (!r.action && !r.stone && r.homeCD <= 0 && ((!r.hopping && dB < 18) || (r.homeBound && dB < 24))) enterBurrow(r);
    if (!r.hopping && !r.target && !r.route) r.homeBound = false;

    // Ears: stream back on the rise, flop forward on the fall; actions override.
    let earTarget = clamp(-r.hopVel * 0.004, -0.55, 0.5) - Math.min(Math.abs(r.vx) + Math.abs(r.vy), 300) * 0.0008;
    if (B) {
      const k = Math.min(1, B.t / B.dur);
      if (B.type === 'duck') earTarget = -1.25;
      else if (B.type === 'groomed') earTarget = -0.6;
      else if (B.type === 'perk') earTarget = 0.28;
      else if (B.type === 'binky') earTarget = Math.sin(k * Math.PI * 4) * 0.7;
      else if (B.type === 'tug') earTarget = -0.45 + Math.sin(B.t * 25) * 0.08;
      else if (B.type === 'wake' && k > 0.65) earTarget = Math.sin(B.t * 45) * 0.55;
      else if (B.type === 'nope') earTarget = -0.9;
      else if (B.type === 'shake') earTarget = Math.sin(B.t * 40) * 0.6;
    }
    if (r.onSlab && !r.hopping && !B) earTarget += 0.25;
    if (gust && !isHome(r)) earTarget += windS * 0.6 * gust.dir * r.facing;
    if (!isHome(r)) earTarget -= 0.35 * rainI;
    r.earV += ((earTarget - r.ear) * 140 - r.earV * 11) * dt;
    r.ear += r.earV * dt;
    r.squash = Math.max(0, r.squash - dt * 6);

    // Blinks.
    r.blinkT -= dt;
    if (r.blinkT <= 0) { r.blink = 0.13; r.blinkT = rr(2, 6); }
    r.blink = Math.max(0, r.blink - dt);

    // Idle ladder: twitch/nibble → groom → flop asleep.
    if (r.hopping || r.auto) { r.still = 0; r.didGroom = false; }
    else r.still += dt;
    if (!r.action && !r.hopping && !r.auto) {
      // The one you control naps after 10s; the waiting one stays up watching
      // unless you've been far away for a while.
      const night = duskWash() > 0.5, groomAt = night ? Infinity : isActive ? 4 : 5;
      const sleepy = !r.stone && (isActive ? r.still > (night ? 5 : 10) : night ? r.still > 8 : r.still > 20 && dist(r, other(r)) > 300);
      if (sleepy) sleep(r);
      else if (r.still > groomAt && !r.didGroom) { r.didGroom = true; startAction(r, 'groom', 2.2); note('selfgroom:' + r.name); }
      r.twitchT -= dt;
      if (r.twitchT <= 0) { r.earV += rr(-9, 9); r.twitch = 1; r.twitchT = rr(1.2, 3.5); }
      r.nibbleT -= dt;
      if (r.nibbleT <= 0) { r.nibble = 1.2; r.nibbleT = rr(3, 6); }
    }
    r.twitch = Math.max(0, r.twitch - dt * 4);
    r.nibble = Math.max(0, r.nibble - dt);

    // Sleepy z's.
    if (isAsleep(r) || (isHome(r) && duskWash() > 0.5)) {
      r.zT -= dt;
      if (r.zT <= 0) { r.zT = rr(1.1, 1.6); addPart({ type: 'z', x: r.x + 14 * r.facing * r.scale, y: r.y - 16 * r.scale, dur: 2.2, s: rr(11, 15) }); }
    }
  }

  function landDust(r) {
    for (let i = 0; i < 4; i++) {
      const a = (i < 2 ? Math.PI : 0) + rr(-0.5, 0.5);
      addPart({ type: 'dust', x: r.x + rr(-6, 6), y: r.y, a, d: rr(8, 16), s: rr(1, 2), dur: 0.45 });
    }
    if (inPatch(r.x, r.y)) {
      for (let i = 0; i < 4; i++) addPart({ type: 'blade', x: r.x + rr(-16, 16), y: r.y + rr(0, 4), lean: rr(-1, 1) * 9, h: rr(12, 20), dur: 0.8 });
    }
  }

  function separateRabbits() {
    const a = rabbits[0], b = rabbits[1];
    if (a.height > 6 || b.height > 6) return; // you can hop clean over each other
    if (a.stone || b.stone || isHome(a) || isHome(b) || isBusy(a) && a.action.type === 'leap' || isBusy(b) && b.action.type === 'leap') return;
    const dx = b.x - a.x, dy = (b.y - a.y) * 1.5, d = Math.hypot(dx, dy), min = 42;
    if (d < min && d > 0.01) {
      const push = (min - d) / 2, nx = dx / d, ny = dy / d;
      const ax = a.x - nx * push, ay = a.y - ny * push / 1.5, bx = b.x + nx * push, by = b.y + ny * push / 1.5;
      if (walkable(ax, ay) && !inRock(ax, ay)) { a.x = ax; a.y = ay; }
      if (walkable(bx, by) && !inRock(bx, by)) { b.x = bx; b.y = by; }
    }
  }

  // ---------- rabbit interactions ----------
  const cd = { boop: 2, groom: 6, leap: 0, snug: 0 };
  let apartT = 0;
  function interact(dt) {
    for (const k in cd) cd[k] = Math.max(0, cd[k] - dt);
    const a = rabbits[active], b = rabbits[1 - active];
    const d = dist(a, b);
    const bothAwake = !isAsleep(a) && !isAsleep(b);

    // The waiting rabbit watches the one you control.
    if (!isAsleep(b) && !isHome(b) && !b.hopping && !b.auto && !b.route && !isBusy(b) && !(b.action && b.action.type === 'tug') && Math.abs(a.x - b.x) > 24) {
      b.facing = Math.sign(a.x - b.x);
    }
    b.look = { x: a.x, y: a.y - a.height - 22 * a.scale };
    // A napping partner wakes up when you come back to it.
    if (isAsleep(b) && !b.snuggle && !isAsleep(a) && d < 140 && b.wakeDelay <= 0) { b.wakeDelay = 0.3; note('welcome'); }
    if (!(a.sniff > 0.15)) a.look = a.target || (d < 260 ? { x: b.x, y: b.y - 22 * b.scale } : null);
    for (const r of rabbits) if (r.lookT > 0) { r.lookT -= dt; r.look = r.lookAt; }

    // Leapfrog: hop clean over your partner.
    if (cd.leap <= 0 && a.height > a.hopH * a.scale * 0.5 && Math.abs(a.x - b.x) < 12 && Math.abs(a.y - b.y) < 18) {
      cd.leap = 1.2;
      if (!isAsleep(b) && !isBusy(b)) { b.action = null; startAction(b, 'duck', 0.5, { lock: true }); }
      award(1, 'leapfrog!', b.x, b.y - 40 * b.scale);
      note('leapfrog');
    }

    // Nose boop: both stopped and touching.
    if (cd.boop <= 0 && d < 54 && bothAwake && !a.hopping && !b.hopping && !isBusy(a) && !isBusy(b) && !b.auto &&
        a.height < 1 && b.height < 1 && !(a.action && a.action.type !== 'groom') && !(b.action && b.action.type !== 'groom')) {
      cd.boop = 5;
      const side = Math.sign(b.x - a.x) || 1;
      a.facing = side; b.facing = -side;
      startAction(a, 'boop', 0.8, { lock: true }); startAction(b, 'boop', 0.8, { lock: true });
      addPart({ type: 'heart', x: (a.x + b.x) / 2, y: Math.min(a.y, b.y) - 34 * RS, dur: 1.5, s: 7, delay: 0.3 });
      note('boop');
    }

    // Mutual grooming: stay still together and the waiting one grooms you.
    if (cd.groom <= 0 && d < 90 && a.still > 2.5 && b.still > 2.5 && !a.action && !b.action && !b.auto && bothAwake) {
      cd.groom = 12;
      goBeside(b, a, () => {
        if (a.hopping || a.action || isAsleep(b)) return;
        const side = Math.sign(a.x - b.x) || 1;
        b.facing = side; a.facing = -side;
        startAction(b, 'groomOther', 3); startAction(a, 'groomed', 3);
        for (let i = 0; i < 2; i++) addPart({ type: 'heart', x: a.x + rr(-10, 10), y: a.y - 40 * a.scale, dur: 1.4, s: 5, delay: 0.6 + i * 1.1 });
        note('groom');
      });
    }

    // Snuggle: when you nod off, your partner hops over and naps against you.
    if (isAsleep(a) && !isAsleep(b) && !isHome(b) && !b.auto && !b.route && !isBusy(b) && d < (duskWash() > 0.5 ? 400 : 220) && !b.snuggleTried) {
      b.snuggleTried = true;
      if (b.action) b.action = null;
      goBeside(b, a, () => { if (isAsleep(a)) { sleep(b); b.snuggle = a.snuggle = true; note('snuggle'); } });
    }
    if (!isAsleep(a)) b.snuggleTried = false;
    if (isAsleep(a) && isAsleep(b) && d < 70) {
      cd.snug -= 0; if (cd.snug <= 0) { cd.snug = 3.5; addPart({ type: 'heart', x: (a.x + b.x) / 2, y: Math.min(a.y, b.y) - 26 * RS, dur: 1.8, s: 5 }); }
    }

    // Reunion after a long time apart.
    if (d > 600) apartT += dt;
    else if (d < 120) {
      if (apartT > 12 && bothAwake) {
        a.pendingBinky = 0.05; b.pendingBinky = 0.25;
        for (let i = 0; i < 3; i++) addPart({ type: 'heart', x: (a.x + b.x) / 2 + rr(-16, 16), y: Math.min(a.y, b.y) - 40 * RS, dur: 1.6, s: rr(5, 8), delay: i * 0.25 });
        note('reunion');
      }
      apartT = 0;
    }
  }

  function callOther() {
    const a = rabbits[active], b = rabbits[1 - active];
    if (isBusy(b)) return;
    const go = () => goBeside(b, a, () => { cd.boop = 0; });
    b.snuggle = false; b.route = null;
    if (isHome(b)) exitBurrow(b, go);
    else { b.action = null; perk(b, go); }
    addPart({ type: 'text', x: b.x, y: b.y - 46 * b.scale, str: '!', size: 22, dur: 0.7 });
    note('call');
  }

  // ---------- drawing rabbits ----------
  function drawRabbit(r, t, isActive) {
    const A = r.action, type = A ? A.type : null, k = A ? Math.min(1, A.t / A.dur) : 0;
    const lying = type === 'sleep' || (type === 'wake' && k < 0.3);
    if (type === 'home') { drawHomeEars(r, t); drawMarker(r, t, isActive, 26); return; }
    ctx.save();
    ctx.translate(r.x, r.y - r.elev);
    let air = r.hopping ? flight(r.phase) : 0;
    if (type === 'binky' || type === 'leap') air = Math.sin(k * Math.PI);
    ctx.fillStyle = 'rgba(17,17,17,0.18)';
    ctx.beginPath();
    if (lying) ctx.ellipse(0, 0, 24 * r.scale, 5 * r.scale, 0, 0, Math.PI * 2);
    else ctx.ellipse(0, 0, 17 * r.scale * (1 - air * 0.35), 4.5 * r.scale * (1 - air * 0.35), 0, 0, Math.PI * 2);
    ctx.fill();

    if (lying) { drawLying(r, t); ctx.restore(); drawMarker(r, t, isActive, 26); return; }

    // Pose: hop keyframes, then action overrides.
    const P = (type === 'binky' || type === 'leap') ? hopPose(0.1 + k * 0.62) : r.hopping ? hopPose(r.phase) : hopPose(0);
    let tilt = P.tilt, headDx = 0, headDy = 0, eyes = 'open', twist = 1, cheeks = 0, stX = 1, stY = 1;
    let { paw, heel, toe } = P;
    const sq = r.squash * 0.09; stX += sq; stY -= sq;
    switch (type) {
      case 'binky': twist = Math.cos(k * Math.PI * 2); eyes = 'happy'; break;
      case 'perk': eyes = 'wide'; headDy = -1.5; break;
      case 'wake':
        if (k < 0.65) { stX = 1.12; stY = 0.84; tilt = 0.02; paw = [25, -1.5]; heel = [-20, -1.8]; toe = [-30, -1.5]; eyes = 'closed'; headDx = 4; headDy = 6; }
        else { headDx = Math.sin(A.t * 45); eyes = 'closed'; }
        break;
      case 'munch': headDy = 3 + Math.sin(A.t * 32); cheeks = 1; eyes = 'happy'; break;
      case 'groom': tilt = -0.4; headDy = -2; eyes = 'closed'; break;
      case 'groomOther': tilt = 0.14; headDx = 3; headDy = 3 + Math.sin(A.t * 9) * 1.6; eyes = 'closed'; break;
      case 'groomed': tilt = 0.05; headDy = 2 + Math.sin(t * 2) * 0.5; eyes = 'happy'; break;
      case 'boop': { const kk = Math.sin(k * Math.PI); headDx = 4 * kk; tilt = 0.12 * kk; eyes = kk > 0.5 ? 'happy' : 'open'; break; }
      case 'duck': stX = 1.12; stY = 0.8; headDy = 3; eyes = 'closed'; break;
      case 'tug': tilt = -0.32 + Math.sin(A.t * 28) * 0.04; headDx = -2; paw = [21, -13]; heel = [-15, -2]; toe = [-4, -1.8]; eyes = 'closed'; break;
      case 'leap': eyes = k > 0.2 && k < 0.8 ? 'wide' : 'open'; break;
      case 'nope': headDx = Math.sin(A.t * 30) * 1.5; headDy = 2; paw = [15 + Math.sin(A.t * 40) * 2, -9]; eyes = 'closed'; break;
      case 'tumble': tilt = -k * Math.PI * 2; eyes = 'closed'; break;
      case 'shake': tilt = Math.sin(A.t * 42) * 0.14; headDx = Math.sin(A.t * 42 + 1) * 1.6; eyes = 'closed'; stY = 0.96; break;
    }
    if (r.blink > 0 && eyes === 'open') eyes = 'closed';

    ctx.translate(0, -r.height);
    ctx.scale(r.facing * r.scale * twist, r.scale);
    ctx.scale(stX, stY);
    ctx.translate(0, -12); ctx.rotate(tilt); ctx.translate(0, 12); // pivot round the belly
    ctx.fillStyle = INK; ctx.strokeStyle = INK; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const nib = r.nibble > 0 ? Math.sin(r.nibble * 24) * 1.2 + 3 : 0;
    const still = !r.hopping && type !== 'binky';
    const breathe = still ? Math.sin(t * 3 + r.x) * 0.5 : 0;
    const hx = P.head[0] + headDx, hy = P.head[1] + headDy + nib;
    if (type === 'groom') paw = [hx + 6, hy + 5 + Math.sin(t * 13) * 2.5];

    // Hind leg: thigh → heel → long foot, drawn as tapered ink strokes.
    ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(P.hip[0], P.hip[1]); ctx.lineTo(heel[0], heel[1]); ctx.stroke();
    ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(heel[0], heel[1]); ctx.lineTo(toe[0], toe[1]); ctx.stroke();
    // Haunch + body.
    const hau = [P.hip[0] - 1, P.hip[1] - 4 + breathe];
    ctx.beginPath(); ctx.arc(hau[0], hau[1], P.hr, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(-1, -14 + breathe, P.rx, P.ry + breathe * 0.5, -0.12, 0, Math.PI * 2); ctx.fill();
    // Front leg: shoulder → paw.
    const pw = [paw[0], paw[1] + (still ? nib * 0.3 : 0)];
    ctx.lineWidth = 3.4; ctx.beginPath(); ctx.moveTo(7, -11); ctx.lineTo(pw[0], pw[1]); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(pw[0] + 1.6, pw[1] - 0.3, 3, 1.9, 0, 0, Math.PI * 2); ctx.fill(); // paw pad
    // Tail: a fluffy pom-pom on the back of the haunch.
    const tailBob = r.hopping ? Math.sin(r.phase * Math.PI * 2) * 1.5 : 0;
    const tx = hau[0] - P.hr * 0.95, ty = hau[1] - P.hr * 0.45 + tailBob;
    ctx.beginPath(); ctx.arc(tx, ty, 4.5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(tx - 2, ty - 2, 3, 0, Math.PI * 2); ctx.fill();
    // Head, snout (twitches faster when sniffing), cheeks.
    const noseRate = 5 + r.sniff * 20, noseAmp = 0.35 + r.sniff * 0.6;
    const noseY = Math.sin(t * noseRate) * noseAmp;
    ctx.beginPath(); ctx.arc(hx, hy, 7.5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(hx + 5, hy + 2.5 + noseY, 4.5, 3.6, 0.25, 0, Math.PI * 2); ctx.fill();
    if (cheeks) { ctx.beginPath(); ctx.arc(hx + 2.5, hy + 4, 4.8 + Math.sin(A.t * 32) * 0.6, 0, Math.PI * 2); ctx.fill(); }
    // Ears.
    const e = r.ear + r.twitch * Math.sin(t * 40) * 0.12;
    drawEar(hx - 2, hy - 5, -1.85 + e * 1.1, 15, 3.6, false);
    drawEar(hx + 1, hy - 5.5, -1.45 + e, 15.5, 3.8, r.floppy);
    // Sniff lines in front of the nose.
    if (r.sniff > 0.3 && !A) {
      ctx.strokeStyle = INK; ctx.lineWidth = 1; ctx.globalAlpha = (r.sniff - 0.3) * 1.4;
      const w = (t * 3) % 1;
      for (let i = 0; i < 2; i++) { ctx.beginPath(); ctx.arc(hx + 10 + i * 4 + w * 3, hy + 2, 3 + i * 2, -0.8, 0.8); ctx.stroke(); }
      ctx.globalAlpha = 1;
    }
    drawEye(r, hx + 3, hy - 1.5, eyes, A ? A.t : t);
    ctx.restore();
    drawMarker(r, t, isActive, 58);
  }

  // Inside the burrow: just two ear tips poking out of the hole.
  function drawHomeEars(r, t) {
    const bob = Math.sin(t * 2 + r.scale * 9) * 1.2 + (isAsleep(r) ? 3 : 0);
    const off = rabbits.indexOf(r) === 0 ? -5 : 5;
    ctx.save(); ctx.translate(BURROW.x + off, BURROW.y - 2 + bob); ctx.scale(r.scale * 0.8, r.scale * 0.8);
    ctx.fillStyle = INK;
    const e = Math.sin(t * 3 + off) * 0.08 + r.twitch * Math.sin(t * 40) * 0.12;
    ctx.beginPath(); ctx.ellipse(-2.5, -9, 2.8, 8, -0.2 + e, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(2.5, -9, 2.8, 8, 0.2 - e, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function drawEye(r, x, y, mode, t) {
    ctx.fillStyle = PAPER; ctx.strokeStyle = PAPER; ctx.lineWidth = 1.1; ctx.lineCap = 'round';
    if (mode === 'closed') { ctx.beginPath(); ctx.arc(x, y - 0.6, 1.9, 0.3, Math.PI - 0.3); ctx.stroke(); return; }
    if (mode === 'happy') { ctx.beginPath(); ctx.arc(x, y + 1.2, 1.9, Math.PI + 0.35, -0.35); ctx.stroke(); return; }
    const R = mode === 'wide' ? 2.6 : 2.1;
    ctx.beginPath(); ctx.arc(x, y, R, 0, Math.PI * 2); ctx.fill();
    let px = 0.5, py = 0;
    if (r.look) {
      const lx = (r.look.x - r.x) * r.facing, ly = r.look.y - (r.y - r.height - 22 * r.scale), n = Math.hypot(lx, ly);
      if (n > 1) { px = lx / n * 0.95; py = ly / n * 0.8; }
    }
    ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(x + px, y + py, 1.15, 0, Math.PI * 2); ctx.fill();
  }

  // Flopped on its side, legs out, breathing.
  function drawLying(r, t) {
    const br = 1 + Math.sin(t * 2.2 + r.x) * 0.05;
    ctx.scale(r.facing * r.scale, r.scale);
    ctx.fillStyle = INK;
    ctx.beginPath(); ctx.ellipse(-21, -3, 7, 2.6, 0.2, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(-10, -9 * br, 8.5 * br, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(0, -8 * br, 19, 8 * br, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(-19, -12, 3.8, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(17, -2, 5, 2, 0.1, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(14, -8, 7, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(19.5, -6.5, 4, 3.3, 0.1, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(2, -15, 10, 3, -0.18, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(3, -11.5, 9.5, 2.8, 0.05, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = PAPER; ctx.lineWidth = 1.1; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(16.5, -10, 1.9, 0.3, Math.PI - 0.3); ctx.stroke();
  }

  function drawMarker(r, t, isActive, h) {
    if (!isActive) return;
    const ay = r.y - r.height - h * r.scale + Math.sin(t * 4) * 3;
    const pop = Math.max(0, 1 - (t - swapAt) * 3);
    const s = 1 + pop * 0.6;
    ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(r.x, ay - 12 * s); ctx.lineTo(r.x, ay); ctx.moveTo(r.x - 5 * s, ay - 5 * s); ctx.lineTo(r.x, ay); ctx.lineTo(r.x + 5 * s, ay - 5 * s); ctx.stroke();
  }

  function drawEar(x, y, ang, len, w, floppy) {
    ctx.save();
    ctx.translate(x, y); ctx.rotate(ang + Math.PI / 2);
    ctx.beginPath();
    if (floppy) {
      ctx.moveTo(-w * 0.8, 0);
      ctx.quadraticCurveTo(-w, -len * 0.55, 0, -len * 0.62);
      ctx.quadraticCurveTo(len * 0.45, -len * 0.7, len * 0.55, -len * 0.25);
      ctx.quadraticCurveTo(len * 0.35, -len * 0.42, w * 0.8, -len * 0.35);
      ctx.lineTo(w * 0.8, 0);
    } else ctx.ellipse(0, -len / 2, w, len / 2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // ---------- carrots ----------
  const carrots = [];
  let score = 0, streak = 0, lastCollect = -99;
  function spawnCarrot() {
    for (let tries = 0; tries < 200; tries++) {
      let x, y;
      if (rand() < 0.7) {
        const p = patches[Math.floor(rand() * patches.length)];
        const a = rand() * Math.PI * 2, d = Math.sqrt(rand()) * p.r * 0.85;
        x = p.x + Math.cos(a) * d; y = p.y + Math.sin(a) * d * 0.8;
      } else { x = rr(60, WORLD_W - 60); y = rr(80, WORLD_H - 60); }
      x = clamp(x, 60, WORLD_W - 60); y = clamp(y, 80, WORLD_H - 60);
      if (rabbits.some(r => Math.hypot(r.x - x, r.y - y) < 280)) continue;
      if (carrots.some(c => Math.hypot(c.x - x, c.y - y) < 160)) continue;
      if (!clearOfFeatures(x, y, 18) || Math.hypot(x - BURROW.x, y - BURROW.y) < 70 || nearCrossing(x, y, 30)) continue;
      carrots.push({ x, y, reveal: 0, sway: rand() * 6, grass: makeFrontGrass(x, y), scentT: 0 });
      return;
    }
    const p = place((x, y) => clearOfFeatures(x, y, 18));
    carrots.push({ x: p.x, y: p.y, reveal: 0, sway: 0, grass: [], scentT: 0 });
  }
  function makeFrontGrass(x, y) {
    const out = [];
    for (let i = 0; i < 6; i++) { const bx = x + rr(-10, 10); out.push([bx, y + rr(1, 4), bx + rr(-5, 5), y - rr(8, 16)]); }
    return out;
  }

  function drawCarrotShape(top, w, len) {
    ctx.beginPath();
    ctx.moveTo(-w, top + 1); ctx.quadraticCurveTo(0, top - w * 0.5, w, top + 1);
    ctx.lineTo(w * 0.25, top + len); ctx.quadraticCurveTo(0, top + len + 3, -w * 0.25, top + len);
    ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  function drawLeaves(top, s, sway, alpha) {
    ctx.globalAlpha = alpha; ctx.strokeStyle = INK; ctx.lineWidth = 1.6;
    for (let k = -1; k <= 1; k++) {
      ctx.beginPath(); ctx.moveTo(0, top);
      ctx.quadraticCurveTo((k * 6 + sway * 10) * s, top - 9 * s, (k * 8 + sway * 16) * s, top - (18 - Math.abs(k) * 4) * s);
      ctx.stroke();
      ctx.beginPath(); ctx.ellipse((k * 6 + sway * 12) * s, top - (13 - Math.abs(k) * 3) * s, 2.2 * s, 4 * s, k * 0.5 + sway, 0, Math.PI * 2); ctx.stroke();
    }
  }

  function drawCarrot(c, t) {
    const sway = Math.sin(t * 2 + c.sway) * 0.15;
    const rv = c.reveal;
    ctx.save(); ctx.translate(c.x, c.y);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const top = -10 - 8 * rv;
    drawLeaves(top, 1, sway, 0.4 + 0.6 * rv);
    if (rv > 0.02) {
      ctx.globalAlpha = rv; ctx.fillStyle = PAPER; ctx.strokeStyle = INK; ctx.lineWidth = 1.8;
      drawCarrotShape(top, 6, 22);
      ctx.lineWidth = 1;
      for (let k = 0; k < 4; k++) { const yy = top + 5 + k * 4; const w = 5 - k * 1.1; ctx.beginPath(); ctx.moveTo(-w, yy); ctx.lineTo(-w + 3, yy + 1); ctx.stroke(); ctx.beginPath(); ctx.moveTo(w, yy + 2); ctx.lineTo(w - 2.5, yy + 3); ctx.stroke(); }
      ctx.lineWidth = 1.4;
      const s = 1 + Math.sin(t * 5) * 0.15;
      for (let k = 0; k < 3; k++) {
        const a = -2.4 + k * 0.6;
        ctx.beginPath(); ctx.moveTo(Math.cos(a) * 18 * s, top + Math.sin(a) * 18 * s); ctx.lineTo(Math.cos(a) * 24 * s, top + Math.sin(a) * 24 * s); ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
    ctx.strokeStyle = INK; ctx.lineWidth = 1.3;
    ctx.beginPath();
    for (const g of c.grass) { ctx.moveTo(g[0] - c.x, g[1] - c.y); ctx.quadraticCurveTo(g[0] - c.x, g[3] - c.y + 6, g[2] - c.x, g[3] - c.y); }
    ctx.stroke();
    ctx.restore();
  }

  function award(pts, label, x, y) {
    score += pts; scoreEl.textContent = score;
    scoreEl.parentElement.animate?.([{ transform: 'scale(1.3)' }, { transform: 'scale(1)' }], { duration: 260, easing: 'ease-out' });
    addPart({ type: 'text', x, y, str: '+' + pts, size: 22, dur: 1 });
    if (label) addPart({ type: 'text', x, y: y + 18, str: label, size: 14, dur: 1.1 });
  }

  function collect(c, r, now) {
    carrots.splice(carrots.indexOf(c), 1);
    addPart({ type: 'burst', x: c.x, y: c.y - 18, dur: 0.7, ...burstShape(9, 6), big: 1 });
    streak = now - lastCollect < 5 ? streak + 1 : 1;
    lastCollect = now;
    const mult = frenzy ? 2 : 1, special = c.frenzy || c.star || c.drop;
    award(streak * mult + (c.star ? 2 : 0), c.star ? 'star carrot!' : streak > 1 ? '×' + streak + (frenzy ? ' ×2' : '') : frenzy ? '×2' : '', c.x, c.y - 44);
    if (frenzy || c.star) { punch(0.03); shake(0.08); }
    r.target = null; r.auto = null; r.action = null;
    r.facing = Math.sign(c.x - r.x) || r.facing;
    startAction(r, 'munch', 0.45, { lock: true, onEnd: () => binky(r) });
    for (let i = 0; i < 6; i++) addPart({ type: 'crumb', x: r.x + 18 * r.facing * r.scale, y: r.y - 18 * r.scale, vx: rr(-60, 60), vy: rr(-120, -40), dur: rr(0.4, 0.7) });
    note('collect:' + r.name);
    if (c.star) note('star');
    setStash(stash + (c.star ? 3 : 1));
    const o = other(r), d = dist(o, r);
    if (!isAsleep(o) && !isBusy(o)) {
      if (d < 110) {
        o.action = null; o.auto = null; o.facing = Math.sign(r.x - o.x) || 1;
        startAction(o, 'munch', 0.45, { lock: true, onEnd: () => binky(o) });
        award(1, 'shared!', o.x, o.y - 60 * o.scale);
        note('share');
      } else if (d < 240) { o.pendingBinky = 0.7; note('joy'); }
    }
    if (!special) spawnCarrot();
    if (streak >= 3 && !frenzy && mode === 'play') startFrenzy();
  }

  // ---------- giant carrot ----------
  let giant = null, giantT = 20;
  function spawnGiant() {
    for (let tries = 0; tries < 200; tries++) {
      const x = rr(200, WORLD_W - 200), y = rr(220, WORLD_H - 200);
      if (rabbits.some(r => Math.hypot(r.x - x, r.y - y) < 350)) continue;
      if (carrots.some(c => Math.hypot(c.x - x, c.y - y) < 120)) continue;
      if (!clearOfFeatures(x, y, 30) || !clearOfFeatures(x - 50, y, 14) || !clearOfFeatures(x + 50, y, 14) || nearCrossing(x, y, 60)) continue;
      giant = { x, y, progress: 0, tuggers: 0, born: 0, turnip: isTurnipDay() && !turnipDone };
      if (giant.turnip) { toast('<b>The Great Turnip rises!</b><br>Bring both rabbits to it, then tap like mad.', 4000); shake(0.4); sfx.play('boom'); }
      note('giant-spawn');
      return;
    }
  }
  function updateGiant(dt, now) {
    if (!giant) { giantT -= dt; if (giantT <= 0) spawnGiant(); return; }
    giant.born += dt;
    let n = 0;
    for (const r of rabbits) {
      const near = Math.hypot(r.x - giant.x, (r.y - giant.y) * 1.3) < 58;
      const tugging = r.action && r.action.type === 'tug';
      const free = !r.hopping && !r.auto && !isAsleep(r) && !(r.action && r.action.type !== 'tug');
      if (near && !tugging && free && r.still > 0.15) { r.facing = Math.sign(giant.x - r.x) || 1; startAction(r, 'tug', Infinity); tugging || note('tug:' + r.name); }
      else if (!near && tugging) r.action = null;
      if (r.action && r.action.type === 'tug') n++;
    }
    giant.tuggers = n;
    if (giant.turnip) { if (giant.progress < 1) giant.progress = Math.max(0, giant.progress - dt * (n === 2 ? 0.1 : 0.3)); }
    else if (n === 2) giant.progress += dt / 1.1;
    else giant.progress = Math.max(0, giant.progress - dt * 0.6);
    if (n === 1) {
      // Straining alone: little sweat drops, and a look over at the partner.
      const r = rabbits.find(q => q.action && q.action.type === 'tug');
      r.look = { x: other(r).x, y: other(r).y };
      r.sweatT -= dt;
      if (r.sweatT <= 0) { r.sweatT = 0.5; addPart({ type: 'sweat', x: r.x - 6 * r.facing, y: r.y - 38 * r.scale, vx: -r.facing * rr(20, 50), vy: rr(-60, -30), dur: 0.5 }); }
    }
    if (giant.progress >= 1) {
      const g = giant; giant = null; giantT = 45;
      if (g.turnip) turnipPopped(g); else { shake(0.4); slowmo(0.5); punch(0.08); }
      addPart({ type: 'burst', x: g.x, y: g.y - 30, dur: 1, ...burstShape(16, 12), big: g.turnip ? 4 : 2 });
      addPart({ type: 'flyingCarrot', x: g.x, y: g.y, dur: 1.1 });
      for (const r of rabbits) { r.action = null; r.pendingBinky = 0.05 + rabbits.indexOf(r) * 0.15; }
      for (let i = 0; i < 3; i++) addPart({ type: 'heart', x: g.x + rr(-20, 20), y: g.y - 60, dur: 1.6, s: rr(5, 8), delay: 0.2 + i * 0.2 });
      award(5, 'teamwork!', g.x, g.y - 80);
      setStash(stash + 2);
      note('giant');
    }
  }
  function drawGiant(t) {
    if (giant.turnip) { drawTurnip(giant, t); return; }
    const g = giant, p = g.progress;
    const wob = g.tuggers ? Math.sin(t * 30) * (g.tuggers === 2 ? 2.5 : 1) : 0;
    ctx.save(); ctx.translate(g.x + wob, g.y);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    // Soil mound.
    ctx.strokeStyle = INK; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.ellipse(0, 2, 30, 7, 0, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke();
    ctx.lineWidth = 1; ctx.globalAlpha = 0.5;
    for (let i = -3; i <= 3; i++) { ctx.beginPath(); ctx.moveTo(i * 8, 4); ctx.lineTo(i * 8 + 4, 7); ctx.stroke(); }
    ctx.globalAlpha = 1;
    // Fat shoulders of the carrot rise as it's pulled.
    const top = -10 - p * 22;
    ctx.save(); ctx.beginPath(); ctx.rect(-40, -200, 80, 200); ctx.clip();
    ctx.fillStyle = PAPER; ctx.lineWidth = 2.2;
    drawCarrotShape(top, 16, 60);
    ctx.lineWidth = 1.2;
    for (let k = 0; k < 4; k++) { const yy = top + 7 + k * 6; ctx.beginPath(); ctx.moveTo(-12 + k, yy); ctx.lineTo(-6 + k, yy + 2); ctx.stroke(); ctx.beginPath(); ctx.moveTo(12 - k, yy + 3); ctx.lineTo(7 - k, yy + 5); ctx.stroke(); }
    ctx.restore();
    drawLeaves(top, 2.1, Math.sin(t * 1.6) * 0.1, 1);
    ctx.globalAlpha = 1;
    // Pull progress: an ink arc that fills as the two rabbits heave.
    if (p > 0.02) {
      ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, top - 22, 52, -Math.PI / 2, -Math.PI / 2 + p * Math.PI * 2); ctx.stroke();
    }
    ctx.restore();
  }
  function drawGiantPointer(t) { if (giant) drawPointer(t, giant.x, giant.y - 30, 'giant'); }
  function drawPointer(t, wx, wy, icon) {
    const sx = wx - cam.x + vw / 2, sy = wy - cam.y + vh / 2;
    const m = 34;
    if (sx > -10 && sx < vw + 10 && sy > -10 && sy < vh + 10) return;
    const px = clamp(sx, m, vw - m), py = clamp(sy, m + 50, vh - m - 70);
    const a = Math.atan2(sy - py, sx - px);
    ctx.save(); ctx.translate(px, py);
    const pulse = 1 + Math.sin(t * 4) * 0.06;
    ctx.scale(pulse, pulse);
    ctx.fillStyle = PAPER; ctx.strokeStyle = INK; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, 17, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(Math.cos(a) * 21, Math.sin(a) * 21); ctx.lineTo(Math.cos(a + 0.35) * 17, Math.sin(a + 0.35) * 17); ctx.lineTo(Math.cos(a - 0.35) * 17, Math.sin(a - 0.35) * 17); ctx.closePath(); ctx.fillStyle = INK; ctx.fill();
    if (icon === 'burrow') {
      ctx.fillStyle = INK; ctx.beginPath(); ctx.ellipse(0, 3, 9, 4.5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.lineWidth = 1.4; ctx.beginPath(); ctx.ellipse(0, 1, 12, 8, 0, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
    } else {
      ctx.translate(0, 7); ctx.lineWidth = 1.4;
      ctx.fillStyle = PAPER; ctx.beginPath(); ctx.moveTo(-7, -2); ctx.quadraticCurveTo(0, -6, 7, -2); ctx.lineTo(0, 6); ctx.closePath(); ctx.fill(); ctx.stroke();
      drawLeaves(-3, 0.7, 0, 1);
    }
    ctx.restore(); ctx.globalAlpha = 1;
  }

  // ---------- environment: water, stones, rocks, dandelions, weather, dusk ----------
  const ripple = (x, y, n = 1) => { for (let i = 0; i < n; i++) addPart({ type: 'ripple', x, y, dur: 1, delay: i * 0.22, s: rr(0.9, 1.2) }); };

  const lilies = [];
  for (let i = 0; i < 14; i++) {
    for (let k = 0; k < 50; k++) {
      const y = rr(40, WORLD_H - 40);
      if (crossings.some(c => Math.abs(y - c.y) < 55)) continue;
      const x = riverX(y) + rr(-0.65, 0.65) * riverW(y);
      lilies.push({ x, y, r: rr(8, 13), rot: rr(0, 6), ph: rr(0, 6), dx: 0 });
      break;
    }
  }
  function drawWater(t, y0, y1) {
    ctx.strokeStyle = INK; ctx.lineWidth = 1; ctx.lineCap = 'round';
    ctx.globalAlpha = 0.38;
    const sp = 64, off = (t * 26) % sp;
    ctx.beginPath();
    for (let yb = Math.floor(y0 / sp) * sp - sp; yb < y1 + sp; yb += sp) {
      for (let lane = -2; lane <= 2; lane++) {
        const yy = yb + off + ((lane + 2) * 23) % sp;
        if (crossings.some(c => Math.abs(yy - c.y) < 16)) continue;
        const x = riverX(yy) + lane * 0.34 * riverW(yy), sl = riverSlope(yy), n = Math.hypot(sl, 1);
        const len = 9 + ((lane * 7 + 21) % 5);
        ctx.moveTo(x, yy); ctx.lineTo(x + sl / n * len, yy + len / n);
      }
    }
    ctx.stroke(); ctx.globalAlpha = 1;
    // Lily pads bob and drift a little in the wind.
    for (const l of lilies) {
      if (l.y < y0 - 20 || l.y > y1 + 20) continue;
      l.dx = clamp(l.dx + (gust ? gust.dir * windS * 10 : -l.dx * 0.5) * (1 / 60), -14, 14);
      const s = 1 + Math.sin(t * 1.4 + l.ph) * 0.05, x = l.x + l.dx, y = l.y + Math.sin(t * 1.1 + l.ph) * 1.2;
      ctx.save(); ctx.translate(x, y); ctx.scale(s, s * 0.55); ctx.rotate(l.rot + Math.sin(t * 0.5 + l.ph) * 0.1);
      ctx.fillStyle = PAPER; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, l.r, 0.35, Math.PI * 2 - 0.05); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.lineWidth = 0.8; ctx.beginPath(); for (let k = 1; k < 4; k++) { const a = 0.35 + k * 1.5; ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * l.r * 0.75, Math.sin(a) * l.r * 0.75); } ctx.stroke();
      ctx.restore();
    }
    // Stepping stones: they dip when landed on.
    for (const st of allStones) {
      if (st.y < y0 - 30 || st.y > y1 + 30) continue;
      st.dip = Math.max(0, st.dip - (1 / 60) * 2.5);
      const y = st.y + st.dip * 2.2;
      ctx.save(); ctx.translate(st.x, y); ctx.rotate(st.rot);
      ctx.globalAlpha = 0.35; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(0, 3, st.rx + 4, st.ry + 2.5, 0, 0.1, Math.PI - 0.1); ctx.stroke(); ctx.globalAlpha = 1;
      ctx.fillStyle = PAPER; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.ellipse(0, 0, st.rx, st.ry, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.save(); ctx.clip(); ctx.lineWidth = 0.8; ctx.globalAlpha = 0.6;
      for (let x = -st.rx; x < st.rx; x += 3.2) { ctx.beginPath(); ctx.moveTo(x, st.ry); ctx.lineTo(x + 4, st.ry * 0.25); ctx.stroke(); }
      ctx.restore();
      ctx.restore();
    }
  }

  function drawRock(o) {
    ctx.save(); ctx.translate(o.x, o.y);
    ctx.fillStyle = 'rgba(17,17,17,0.14)'; ctx.beginPath(); ctx.ellipse(o.r * 0.15, o.r * 0.16, o.r * 1.25, o.r * 0.32, 0, 0, Math.PI * 2); ctx.fill();
    const path = () => { ctx.beginPath(); ctx.moveTo(o.pts[0][0], o.pts[0][1]); for (const p of o.pts) ctx.lineTo(p[0], p[1]); ctx.closePath(); };
    ctx.fillStyle = PAPER; ctx.strokeStyle = INK; ctx.lineWidth = 2.2; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    path(); ctx.fill();
    ctx.save(); path(); ctx.clip();
    // Shadow side: hatching on the right, denser near the ground.
    ctx.lineWidth = 0.9; ctx.globalAlpha = 0.75; ctx.beginPath();
    for (let x = -o.r * 0.1; x < o.r * 1.4; x += 3.4) { ctx.moveTo(x, -o.r * 1.3); ctx.lineTo(x - o.r * 0.5, o.r * 0.3); }
    for (let x = -o.r * 1.3; x < o.r * 1.3; x += 2.6) { ctx.moveTo(x, o.r * 0.25); ctx.lineTo(x + 5, -o.r * 0.12); }
    ctx.stroke(); ctx.restore();
    path(); ctx.stroke();
    ctx.lineWidth = 1.1; ctx.beginPath();
    for (const c of o.cracks) { ctx.moveTo(c[0], c[1]); ctx.lineTo(c[2], c[3]); ctx.lineTo(c[4], c[5]); }
    ctx.stroke();
    ctx.restore();
  }

  // Wind gusts.
  let gust = null, gustT = rr(25, 40), windS = 0;
  function startGust() { gust = { t: 0, dur: 4, dir: rand() < 0.5 ? -1 : 1 }; note('gust'); }
  function updateWind(dt) {
    if (!gust) { gustT -= dt; if (gustT <= 0) startGust(); windS = 0; return; }
    gust.t += dt; windS = Math.sin(Math.min(1, gust.t / gust.dur) * Math.PI);
    if (rand() < dt * 16 * windS) addPart({ type: 'wind', x: cam.x - gust.dir * (vw / 2 + 60), y: cam.y + rr(-vh / 2, vh / 2), dir: gust.dir, dur: 1.6, len: rr(40, 80), ph: rr(0, 6) });
    if (windS > 0.6) for (const d of dandelions) if (d.full && Math.abs(d.x - cam.x) < vw / 2 && Math.abs(d.y - cam.y) < vh / 2 && rand() < dt * 0.9) popDandelion(d, null);
    if (gust.t >= gust.dur) { gust = null; gustT = rr(25, 40); }
  }

  // Dandelion clocks.
  const dandelions = [];
  for (let i = 0; i < 40; i++) {
    const p = place((x, y) => clearOfFeatures(x, y, 12) && !nearCrossing(x, y, 40) && Math.hypot(x - START.x, y - START.y) > 60);
    if (p) dandelions.push({ x: p.x, y: p.y, h: rr(14, 22), full: true, regrow: 0, ph: rr(0, 6) });
  }
  function popDandelion(d, r) {
    d.full = false; d.regrow = 60;
    for (let i = 0; i < 12; i++) addPart({ type: 'seed', x: d.x + rr(-5, 5), y: d.y - d.h + rr(-5, 5), vx: rr(-14, 14), vy: rr(-34, -12), dur: rr(2.6, 3.6), ph: rr(0, 6) });
    if (r) { r.lookAt = { x: d.x, y: d.y - 90 }; r.lookT = 1.6; }
    note('dandelion');
  }
  function updateDandelions(dt) {
    for (const d of dandelions) {
      if (!d.full) { d.regrow -= dt; if (d.regrow <= 0) d.full = true; continue; }
      for (const r of rabbits) if (!isHome(r) && Math.hypot(r.x - d.x, r.y - d.y) < 18) { popDandelion(d, r); break; }
    }
  }
  function drawDandelion(d, t) {
    const sway = Math.sin(t * 1.3 + d.ph) * 1.5 + windS * (gust ? gust.dir : 0) * 4;
    const hx = d.x + sway, hy = d.y - d.h;
    ctx.strokeStyle = INK; ctx.fillStyle = INK; ctx.lineCap = 'round'; ctx.lineWidth = 1.1;
    ctx.beginPath(); ctx.moveTo(d.x, d.y); ctx.quadraticCurveTo(d.x, d.y - d.h * 0.6, hx, hy); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(d.x, d.y); ctx.quadraticCurveTo(d.x - 5, d.y - 4, d.x - 8, d.y - 2); ctx.stroke();
    if (d.full) {
      ctx.lineWidth = 0.7; ctx.beginPath();
      for (let k = 0; k < 14; k++) { const a = k / 14 * Math.PI * 2; ctx.moveTo(hx + Math.cos(a) * 1.5, hy + Math.sin(a) * 1.5); ctx.lineTo(hx + Math.cos(a) * 6.5, hy + Math.sin(a) * 6.5); }
      ctx.stroke();
      for (let k = 0; k < 14; k++) { const a = k / 14 * Math.PI * 2; ctx.beginPath(); ctx.arc(hx + Math.cos(a) * 7, hy + Math.sin(a) * 7, 0.8, 0, Math.PI * 2); ctx.fill(); }
    }
    ctx.beginPath(); ctx.arc(hx, hy, 1.6, 0, Math.PI * 2); ctx.fill();
  }

  // Rain showers and puddles.
  let rain = null, rainT = 70, rainI = 0;
  const puddles = [], drops = [];
  for (let i = 0; i < 110; i++) drops.push({ x: rand(), y: rand(), len: rr(8, 16), sp: rr(0.9, 1.3) });
  function startRain() {
    rain = { t: 0, dur: 25 };
    puddles.length = 0;
    for (let i = 0; i < 10; i++) {
      const p = place((x, y) => Math.abs(x - cam.x) < vw / 2 + 300 && Math.abs(y - cam.y) < vh / 2 + 300 && clearOfFeatures(x, y, 20) && !onLog(x, y));
      if (p) puddles.push({ x: p.x, y: p.y, r: 0, max: rr(12, 24) });
    }
    note('rain');
  }
  function updateRain(dt) {
    if (!rain) {
      rainT -= dt; rainI = 0;
      if (rainT <= 0) startRain();
    } else {
      rain.t += dt;
      rainI = clamp(Math.min(rain.t / 3, (rain.dur - rain.t) / 3), 0, 1);
      if (rand() < dt * 30 * rainI) {
        const x = cam.x + rr(-vw / 2, vw / 2), y = cam.y + rr(-vh / 2, vh / 2);
        if (inWater(x, y)) ripple(x, y, 1); else addPart({ type: 'splash', x, y, dur: 0.3 });
      }
      if (rain.t >= rain.dur) {
        rain = null; rainT = rr(80, 110);
        for (const r of rabbits) if (!isHome(r) && !isAsleep(r)) r.pendingShake = rr(0.3, 0.9);
      }
    }
    for (let i = puddles.length - 1; i >= 0; i--) {
      const p = puddles[i];
      p.r = rain ? Math.min(p.max, p.r + dt * 2) : p.r - dt * 0.5;
      if (!rain && p.r <= 0) puddles.splice(i, 1);
    }
  }
  function puddleSplash(r) {
    const p = puddles.find(q => q.r > 4 && Math.hypot(r.x - q.x, (r.y - q.y) * 2) < q.r);
    if (!p) return;
    for (let i = 0; i < 6; i++) addPart({ type: 'sweat', x: r.x + rr(-6, 6), y: r.y - 2, vx: rr(-70, 70), vy: rr(-110, -50), dur: 0.45 });
    ripple(p.x, p.y, 2);
    note('splash');
  }
  function drawPuddles() {
    for (const p of puddles) {
      if (p.r < 1) continue;
      ctx.fillStyle = 'rgba(17,17,17,0.06)'; ctx.strokeStyle = INK; ctx.lineWidth = 1.3;
      ctx.beginPath(); ctx.ellipse(p.x, p.y, p.r, p.r * 0.42, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.lineWidth = 0.9; ctx.beginPath(); ctx.moveTo(p.x - p.r * 0.4, p.y - p.r * 0.1); ctx.lineTo(p.x - p.r * 0.1, p.y - p.r * 0.1); ctx.moveTo(p.x + p.r * 0.1, p.y + p.r * 0.12); ctx.lineTo(p.x + p.r * 0.45, p.y + p.r * 0.12); ctx.stroke();
    }
  }
  function drawRain(dt) {
    if (rainI <= 0) return;
    ctx.fillStyle = `rgba(17,17,17,${0.05 * rainI})`; ctx.fillRect(0, 0, vw, vh);
    ctx.strokeStyle = INK; ctx.lineWidth = 1; ctx.globalAlpha = 0.45 * rainI; ctx.beginPath();
    for (const d of drops) {
      d.y += dt * d.sp * 1.4; d.x -= dt * d.sp * 0.3 * (vh / vw);
      if (d.y > 1) { d.y -= 1; d.x = rand(); } if (d.x < 0) d.x += 1;
      const x = d.x * vw, y = d.y * vh;
      ctx.moveTo(x, y); ctx.lineTo(x - d.len * 0.25, y + d.len);
    }
    ctx.stroke(); ctx.globalAlpha = 1;
  }

  // Dusk: an ink wash falls over the field on a 4-minute cycle.
  let clock = 0;
  function duskWash() {
    if (clock < 150) return 0;
    if (clock < 175) return (clock - 150) / 25;
    return 1;
  }
  let hatchPat = null;
  function drawDusk(ox, oy) {
    const w = duskWash();
    if (w <= 0) return;
    if (!hatchPat) {
      const c = document.createElement('canvas'); c.width = c.height = 10;
      const g = c.getContext('2d'); g.strokeStyle = INK; g.lineWidth = 1;
      g.beginPath(); g.moveTo(0, 10); g.lineTo(10, 0); g.moveTo(-5, 5); g.lineTo(5, -5); g.moveTo(5, 15); g.lineTo(15, 5); g.stroke();
      hatchPat = ctx.createPattern(c, 'repeat');
    }
    ctx.fillStyle = `rgba(17,17,17,${0.1 * w})`; ctx.fillRect(0, 0, vw, vh);
    ctx.save(); ctx.translate(ox % 10, oy % 10); ctx.globalAlpha = 0.22 * w; ctx.fillStyle = hatchPat; ctx.fillRect(-10, -10, vw + 20, vh + 20); ctx.restore();
    // Night closes in: an ink vignette shrinks round the active rabbit.
    const r = rabbits[active], cx = r.x + ox, cy = r.y - 16 + oy, R = Math.hypot(vw, vh) / 2;
    const inner = R * lerp(1.3, 0.45, w), outer = inner + R * 0.35;
    const g = ctx.createRadialGradient(cx, cy, inner, cx, cy, outer);
    g.addColorStop(0, 'rgba(17,17,17,0)'); g.addColorStop(1, `rgba(17,17,17,${0.92 * w})`);
    ctx.fillStyle = g; ctx.fillRect(0, 0, vw, vh);
  }

  // ---------- particles ----------
  const parts = [];
  function addPart(p) { p.t = -(p.delay || 0); parts.push(p); return p; }
  function burstShape(nl, nd) {
    const lines = [], dots = [];
    for (let i = 0; i < nl; i++) lines.push({ a: rand() * Math.PI * 2, len: rr(10, 22), d: rr(8, 14) });
    for (let i = 0; i < nd; i++) dots.push({ a: rand() * Math.PI * 2, d: rr(14, 30), s: rr(1.2, 2.8) });
    return { lines, dots };
  }
  function heartPath(x, y, s) {
    ctx.beginPath();
    ctx.moveTo(x, y + s * 0.9);
    ctx.bezierCurveTo(x - s * 1.4, y - s * 0.1, x - s * 0.7, y - s * 1.2, x, y - s * 0.4);
    ctx.bezierCurveTo(x + s * 0.7, y - s * 1.2, x + s * 1.4, y - s * 0.1, x, y + s * 0.9);
    ctx.fill();
  }
  const GROUND_PARTS = new Set(['dust', 'scent', 'ring', 'ripple', 'splash']);
  function stepParts(dt) {
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      p.t += dt;
      if (p.type === 'seed' && p.t > 0) { p.x += (p.vx + (gust ? gust.dir * windS * 90 : 0)) * dt; p.y += p.vy * dt; p.vy *= 1 - dt * 0.6; }
      if (p.type === 'wind' && p.t > 0) p.x += p.dir * 520 * dt;
      if (p.t >= p.dur) parts.splice(i, 1);
    }
  }
  function drawParts(ground) {
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (const p of parts) {
      if (p.t < 0 || GROUND_PARTS.has(p.type) !== ground) continue;
      const k = p.t / p.dur, e = 1 - (1 - k) ** 3;
      ctx.strokeStyle = INK; ctx.fillStyle = INK; ctx.globalAlpha = 1 - k;
      switch (p.type) {
        case 'dust': {
          const d = p.d * e;
          ctx.beginPath(); ctx.arc(p.x + Math.cos(p.a) * d, p.y - Math.abs(Math.sin(p.a)) * d * 0.3 - e * 3, p.s * (1 - k * 0.5), 0, Math.PI * 2); ctx.fill();
          break;
        }
        case 'scent': {
          ctx.globalAlpha = Math.sin(k * Math.PI) * p.alpha; ctx.lineWidth = 1.2;
          const y0 = p.y - e * 34;
          ctx.beginPath();
          for (let j = 0; j <= 8; j++) { const yy = y0 - j * 2.2; const xx = p.x + Math.sin(j * 0.9 + p.t * 6 + p.ph) * 3; j ? ctx.lineTo(xx, yy) : ctx.moveTo(xx, yy); }
          ctx.stroke();
          break;
        }
        case 'ring': {
          if (p.big) {
            ctx.globalAlpha = 0.5 * (1 - k); ctx.lineWidth = 1.3; ctx.setLineDash([4, 6]);
            ctx.beginPath(); ctx.ellipse(p.x, p.y, p.big * e, p.big * e / 1.2, 0, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
            break;
          }
          ctx.lineWidth = 1.6;
          ctx.beginPath(); ctx.ellipse(p.x, p.y, 6 + k * 16, (6 + k * 16) * 0.45, 0, 0, Math.PI * 2); ctx.stroke();
          break;
        }
        case 'ripple': {
          ctx.globalAlpha = 0.6 * (1 - k); ctx.lineWidth = 1.1;
          const rad = (4 + e * 18) * p.s;
          ctx.beginPath(); ctx.ellipse(p.x, p.y, rad, rad * 0.4, 0, 0, Math.PI * 2); ctx.stroke();
          break;
        }
        case 'splash':
          ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(p.x - 3, p.y - 3 - e * 2); ctx.lineTo(p.x, p.y); ctx.lineTo(p.x + 3, p.y - 3 - e * 2); ctx.stroke();
          break;
        case 'seed': {
          ctx.globalAlpha = Math.min(1, (1 - k) * 2); ctx.lineWidth = 0.7;
          const x = p.x + Math.sin(p.t * 2.5 + p.ph) * 4, y = p.y;
          ctx.beginPath(); ctx.arc(x, y + 3, 0.9, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.moveTo(x, y + 3); ctx.lineTo(x, y); ctx.moveTo(x - 2.5, y - 1); ctx.lineTo(x, y); ctx.lineTo(x + 2.5, y - 1); ctx.moveTo(x, y); ctx.lineTo(x, y - 2.5); ctx.stroke();
          break;
        }
        case 'wind': {
          ctx.globalAlpha = 0.4 * Math.sin(k * Math.PI) * windS; ctx.lineWidth = 1;
          ctx.beginPath();
          for (let j = 0; j <= 10; j++) { const xx = p.x - p.dir * j * p.len / 10, yy = p.y + Math.sin(j * 0.7 + p.t * 8 + p.ph) * 3; j ? ctx.lineTo(xx, yy) : ctx.moveTo(xx, yy); }
          ctx.stroke();
          break;
        }
        case 'blade': {
          ctx.globalAlpha = 1 - k * k; ctx.lineWidth = 1.4;
          const lean = p.lean * Math.cos(k * 9) * (1 - k);
          ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.quadraticCurveTo(p.x + lean * 0.3, p.y - p.h * 0.6, p.x + lean, p.y - p.h); ctx.stroke();
          break;
        }
        case 'heart':
          ctx.globalAlpha = k < 0.15 ? k / 0.15 : 1 - (k - 0.15) / 0.85;
          heartPath(p.x + Math.sin(p.t * 5) * 3, p.y - e * 26, p.s * (0.7 + Math.min(1, k * 6) * 0.3));
          break;
        case 'z':
          ctx.globalAlpha = Math.sin(k * Math.PI);
          ctx.font = `italic ${p.s * (0.7 + k * 0.6)}px Georgia, serif`; ctx.textAlign = 'center';
          ctx.fillText('z', p.x + e * 14 + Math.sin(p.t * 3) * 3, p.y - e * 30);
          break;
        case 'crumb':
          ctx.beginPath(); ctx.arc(p.x + p.vx * p.t, p.y + p.vy * p.t + 300 * p.t * p.t, 1.4, 0, Math.PI * 2); ctx.fill();
          break;
        case 'sweat': {
          const x = p.x + p.vx * p.t, y = p.y + p.vy * p.t + 200 * p.t * p.t;
          ctx.lineWidth = 1.2; ctx.fillStyle = PAPER;
          ctx.beginPath(); ctx.moveTo(x, y - 4); ctx.quadraticCurveTo(x + 3, y, x, y + 2); ctx.quadraticCurveTo(x - 3, y, x, y - 4); ctx.fill(); ctx.stroke();
          break;
        }
        case 'text':
          ctx.font = `italic ${p.size}px Georgia, serif`; ctx.textAlign = 'center';
          ctx.fillText(p.str, p.x, p.y - e * 30);
          break;
        case 'burst': {
          const sc = p.big;
          ctx.lineWidth = 2;
          ctx.beginPath();
          for (const l of p.lines) {
            const r0 = (l.d + e * 18) * sc, r1 = r0 + l.len * (1 - k * 0.6) * sc;
            ctx.moveTo(p.x + Math.cos(l.a) * r0, p.y + Math.sin(l.a) * r0);
            ctx.lineTo(p.x + Math.cos(l.a) * r1, p.y + Math.sin(l.a) * r1);
          }
          ctx.stroke();
          for (const d of p.dots) { ctx.beginPath(); ctx.arc(p.x + Math.cos(d.a) * d.d * (0.6 + e) * sc, p.y + Math.sin(d.a) * d.d * (0.6 + e) * sc, d.s, 0, Math.PI * 2); ctx.fill(); }
          break;
        }
        case 'splat': {
          ctx.globalAlpha = k < 0.15 ? 1 : 1 - (k - 0.15) / 0.85;
          const g = Math.min(1, k * 8);
          for (const b of p.blobs) { ctx.beginPath(); ctx.arc(p.x + b.x * g, p.y + b.y * g, b.r, 0, Math.PI * 2); ctx.fill(); }
          break;
        }
        case 'flyingCarrot': if (p.small) {
          ctx.globalAlpha = 1 - k;
          ctx.save(); ctx.translate(p.x + (p.tx || 40) * k, p.y - 20 - Math.sin(k * Math.PI) * 120); ctx.rotate(k * 8);
          ctx.fillStyle = PAPER; ctx.lineWidth = 1.6; drawCarrotShape(-10, 5, 18); ctx.restore();
          break;
        } else {
          ctx.globalAlpha = 1 - k * k;
          ctx.save(); ctx.translate(p.x + k * 20, p.y - 30 - Math.sin(k * Math.PI) * 90); ctx.rotate(k * 5);
          ctx.fillStyle = PAPER; ctx.lineWidth = 2.2; drawCarrotShape(-30, 16, 60); drawLeaves(-30, 2, 0, 1 - k * k);
          ctx.restore();
          break;
        }
      }
    }
    ctx.globalAlpha = 1;
  }

  // ---------- camera ----------
  const cam = { x: rabbits[0].x, y: rabbits[0].y };
  function camTarget() {
    const r = rabbits[active];
    const x = WORLD_W <= vw ? WORLD_W / 2 : clamp(r.x, vw / 2, WORLD_W - vw / 2);
    // On the title screen the sleeping pair sits low, under the lettering and buttons.
    const y = WORLD_H <= vh ? WORLD_H / 2 : clamp(r.y - 20 - (mode === 'title' ? vh * 0.3 : 0), vh / 2, WORLD_H - vh / 2);
    return { x, y };
  }
  const screenToWorld = (sx, sy) => ({ x: (sx - vw / 2) / camZ + cam.x, y: (sy - vh / 2) / camZ + cam.y });

  // ---------- input ----------
  const keys = new Set();
  let swipe = null;
  let swapAt = -9, swaps = 0, hintTimer = 0, moved = false, riverHinted = false;
  function showHint(text, secs) {
    if (tutStep >= 0) return;
    hintEl.textContent = text; hintEl.style.opacity = '1'; hintTimer = secs; }
  function hideHint() { hintEl.style.opacity = '0'; hintTimer = 0; }
  function firstMove() { if (tutStep === 0) note('move'); if (!moved) { moved = true; hideHint(); } }

  function swap() {
    if (mode !== 'play') return;
    const old = rabbits[active];
    old.target = null; old.dir = { x: 0, y: 0 }; old.auto = null; old.route = null;
    active = 1 - active;
    const n = rabbits[active];
    n.auto = null; n.target = null; n.route = null; n.snuggle = false;
    if (n.action && !n.action.lock) { if (isHome(n) || isAsleep(n)) interrupt(n); else n.action = null; }
    if (!n.action) perk(n);
    n.still = 0; n.didGroom = false;
    swapAt = performance.now() / 1000;
    swaps++;
    if (swaps === 1) showHint('tap the other rabbit to call it over', 4);
    swapBtn.blur();
    note('swap');
  }

  window.addEventListener('keydown', (e) => {
    if (mode !== 'play') return;
    if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) swap(); return; }
    const k = e.key.toLowerCase();
    if (k === 'c' && !e.repeat) { callOther(); return; }
    if ((k === 'enter' || k === 'e') && !e.repeat && turnipTugging()) { pumpTurnip(); return; }
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'w', 'a', 's', 'd'].includes(k)) {
      e.preventDefault(); keys.add(k); rabbits[active].target = null; firstMove();
    }
  });
  window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
  window.addEventListener('blur', () => keys.clear());

  canvas.addEventListener('pointerdown', (e) => {
    sfx.init();
    if (swipe || mode !== 'play') return;
    e.preventDefault();
    if (turnipTugging()) { pumpTurnip(); return; }
    canvas.setPointerCapture?.(e.pointerId);
    swipe = { id: e.pointerId, sx: e.clientX, sy: e.clientY, x: e.clientX, y: e.clientY, t0: performance.now(), moved: false };
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!swipe || e.pointerId !== swipe.id) return;
    swipe.x = e.clientX; swipe.y = e.clientY;
    const dx = swipe.x - swipe.sx, dy = swipe.y - swipe.sy, d = Math.hypot(dx, dy);
    if (!swipe.moved && d > 10) { swipe.moved = true; rabbits[active].target = null; firstMove(); }
    if (d > 70) { swipe.sx = swipe.x - dx / d * 70; swipe.sy = swipe.y - dy / d * 70; }
  });
  function endPointer(e) {
    if (!swipe || e.pointerId !== swipe.id) return;
    const dt = performance.now() - swipe.t0;
    const r = rabbits[active];
    if (!swipe.moved) {
      if (dt < 250 || e.pointerType === 'mouse') {
        const w = screenToWorld(e.clientX, e.clientY);
        const b = rabbits[1 - active];
        if (Math.hypot(w.x - b.x, w.y - (b.y - 16 * b.scale)) < 34) callOther();
        else tapTo(r, w);
      }
    } else if (dt < 300) {
      const dx = swipe.x - swipe.sx, dy = swipe.y - swipe.sy, d = Math.hypot(dx, dy) || 1;
      r.target = { x: clamp(r.x + dx / d * 160, 24, WORLD_W - 24), y: clamp(r.y + dy / d * 160, 40, WORLD_H - 20) };
    }
    r.dir = { x: 0, y: 0 };
    swipe = null;
  }
  canvas.addEventListener('pointerup', endPointer);
  canvas.addEventListener('pointercancel', endPointer);
  swapBtn.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); swap(); });
  swapBtn.addEventListener('click', (e) => { if (e.detail === 0) swap(); });
  document.addEventListener('gesturestart', (e) => e.preventDefault());
  document.addEventListener('contextmenu', (e) => e.preventDefault());

  // Tap/click a spot: walk there, leap onto a stepping stone, or route across the river.
  function tapTo(r, w) {
    firstMove();
    r.route = null; r.target = null;
    if (isBusy(r)) return;
    const st = allStones.find(q => Math.hypot(w.x - q.x, (w.y - q.y) * 1.4) < 24);
    if (st) {
      addPart({ type: 'ring', x: st.x, y: st.y, dur: 0.6 });
      if (st === r.stone) return;
      if (st.occ) { nope(r, Math.sign(st.x - r.x), 0); return; }
      if (dist(r, st) <= REACH) { if (isHome(r)) interrupt(r); else startLeap(r, { x: st.x, y: st.y, stone: st }); return; }
      r.route = routeToStone(r, st);
      return;
    }
    let tx = clamp(w.x, 24, WORLD_W - 24), ty = clamp(w.y, 40, WORLD_H - 20);
    if (!walkable(tx, ty)) {
      ripple(tx, ty, 2);
      const b = bankPoint(ty, r.stone ? sideOf(tx, ty) : sideOf(r.x, r.y), 14); tx = b.x; ty = b.y;
    }
    r.target = { x: tx, y: ty };
    r.homeBound = Math.hypot(tx - BURROW.x, ty - BURROW.y) < 40;
    addPart({ type: 'ring', x: tx, y: ty, dur: 0.6 });
    const logC = crossings.find(c => c.type === 'log');
    if (onLog(tx, ty) && !onLog(r.x, r.y) && !r.stone) { const e = sideOf(r.x, r.y) < 0 ? logC.L : logC.R; r.route = [{ x: e.x, y: e.y }]; }
    else if (r.stone || (sideOf(tx, ty) !== sideOf(r.x, r.y) && !onLog(r.x, r.y))) r.route = buildRoute(r, r.target);
  }

  function readInput() {
    const r = rabbits[active];
    let x = 0, y = 0;
    if (keys.has('arrowleft') || keys.has('a')) x -= 1;
    if (keys.has('arrowright') || keys.has('d')) x += 1;
    if (keys.has('arrowup') || keys.has('w')) y -= 1;
    if (keys.has('arrowdown') || keys.has('s')) y += 1;
    if (x || y) { const d = Math.hypot(x, y); r.dir = { x: x / d, y: y / d }; r.route = null; return; }
    if (swipe && swipe.moved) {
      const dx = swipe.x - swipe.sx, dy = swipe.y - swipe.sy, d = Math.hypot(dx, dy);
      r.dir = d > 6 ? { x: dx / d, y: dy / d } : { x: 0, y: 0 };
      if (d > 6) r.route = null;
      return;
    }
    r.dir = { x: 0, y: 0 };
  }

  // ---------- sound: everything synthesised with WebAudio ----------
  const sfx = (() => {
    let tempo = 1;
    let ac = null, master = null, muted = false, noiseBuf = null, rainG = null, windG = null, windF = null, nextNote = 0;
    function init() {
      if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
      try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
      master = ac.createGain(); master.gain.value = muted ? 0 : 0.8; master.connect(ac.destination);
      noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const bed = (type, f) => {
        const src = ac.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
        const fl = ac.createBiquadFilter(); fl.type = type; fl.frequency.value = f;
        const g = ac.createGain(); g.gain.value = 0;
        src.connect(fl).connect(g).connect(master); src.start();
        return [g, fl];
      };
      [rainG] = bed('lowpass', 1400);
      [windG, windF] = bed('bandpass', 500);
    }
    function env(g, t0, a, peak, dur) {
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(peak, t0 + a);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    }
    function tone(f, dur, o = {}) {
      if (!ac || muted) return;
      const t0 = ac.currentTime + (o.delay || 0), osc = ac.createOscillator(), g = ac.createGain();
      osc.type = o.type || 'sine'; osc.frequency.setValueAtTime(f, t0);
      if (o.slide) osc.frequency.exponentialRampToValueAtTime(o.slide, t0 + dur);
      env(g, t0, o.a || 0.005, o.vol || 0.2, dur);
      osc.connect(g).connect(master); osc.start(t0); osc.stop(t0 + dur + 0.05);
    }
    function noise(dur, o = {}) {
      if (!ac || muted) return;
      const t0 = ac.currentTime + (o.delay || 0), s = ac.createBufferSource(), fl = ac.createBiquadFilter(), g = ac.createGain();
      s.buffer = noiseBuf; fl.type = o.type || 'bandpass'; fl.frequency.setValueAtTime(o.f || 1000, t0);
      if (o.slide) fl.frequency.exponentialRampToValueAtTime(o.slide, t0 + dur);
      fl.Q.value = o.q || 1;
      env(g, t0, 0.005, o.vol || 0.2, dur);
      s.connect(fl).connect(g).connect(master); s.start(t0, Math.random()); s.stop(t0 + dur + 0.05);
    }
    const DAYS = [261.6, 293.7, 329.6, 392, 440, 523.3, 587.3, 659.3];
    const NIGHT = [220, 261.6, 293.7, 329.6, 392, 440, 523.3];
    const arp = (fs, gap, o) => fs.forEach((f, i) => tone(f, o.dur || 0.3, { type: 'triangle', vol: o.vol || 0.1, delay: i * gap }));
    const sounds = {
      hop: (big, near) => { tone(big ? 120 : 175, 0.09, { vol: 0.16 * near, slide: big ? 70 : 110 }); noise(0.04, { f: 600, vol: 0.04 * near }); },
      munch: () => { for (let i = 0; i < 3; i++) noise(0.05, { f: 2400, q: 2, vol: 0.16, delay: i * 0.11 }); },
      binky: () => { tone(659, 0.18, { type: 'triangle', vol: 0.11 }); tone(988, 0.25, { type: 'triangle', vol: 0.09, delay: 0.1 }); },
      boop: () => tone(900, 0.12, { vol: 0.14, slide: 1400 }),
      leap: () => noise(0.3, { type: 'highpass', f: 800, slide: 3000, vol: 0.07 }),
      plop: () => { tone(500, 0.12, { vol: 0.11, slide: 900 }); noise(0.15, { type: 'lowpass', f: 900, vol: 0.07 }); },
      splash: () => { noise(0.3, { type: 'lowpass', f: 1500, vol: 0.16 }); tone(400, 0.1, { vol: 0.07, slide: 800, delay: 0.05 }); },
      nope: () => { noise(0.18, { f: 320, q: 3, vol: 0.18 }); tone(150, 0.15, { vol: 0.07, slide: 100 }); },
      bank: () => arp([523, 659, 784, 1047], 0.09, { dur: 0.25, vol: 0.11 }),
      giant: () => arp([392, 523, 659, 784, 1047], 0.07, { dur: 0.4, vol: 0.12 }),
      call: () => { tone(1200, 0.1, { vol: 0.07, slide: 1600 }); tone(1500, 0.12, { vol: 0.07, slide: 1100, delay: 0.12 }); },
      puff: () => noise(0.4, { f: 3000, q: 0.7, vol: 0.05 }),
      shake: () => { for (let i = 0; i < 5; i++) noise(0.05, { f: 1800, vol: 0.07, delay: i * 0.07 }); },
      page: () => { tone(784, 0.6, { vol: 0.09 }); tone(1175, 0.8, { vol: 0.06, delay: 0.12 }); },
      click: () => tone(700, 0.05, { vol: 0.07 }),
      lose: () => arp([392, 349, 311, 262], 0.18, { dur: 0.35, vol: 0.09 }),
      heart: () => tone(1320, 0.15, { vol: 0.05, slide: 1760 }),
      dusk: () => arp([523, 440, 392], 0.25, { dur: 0.6, vol: 0.07 }),
      dayend: () => arp([523, 659, 784, 659, 1047], 0.16, { dur: 0.45, vol: 0.09 }),
    };
    function update(music, wash) {
      if (!ac) return;
      const now = ac.currentTime;
      rainG.gain.setTargetAtTime(muted ? 0 : rainI * 0.12, now, 0.3);
      windG.gain.setTargetAtTime(muted ? 0 : windS * 0.1, now, 0.3);
      windF.frequency.setTargetAtTime(400 + windS * 500, now, 0.3);
      if (!music || muted || now < nextNote) return;
      // Soft generative music: a major pentatonic by day, slower and minor at night.
      const night = wash > 0.5, scale = night ? NIGHT : DAYS;
      nextNote = now + (night ? 0.95 : 0.62) * (Math.random() < 0.25 ? 2 : 1) / tempo;
      if (Math.random() < (night ? 0.5 : 0.65)) tone(scale[Math.floor(Math.random() * scale.length)] * (Math.random() < 0.3 ? 0.5 : 1), night ? 1.8 : 1.2, { vol: 0.04, a: 0.05 });
    }
    return {
      init, update, play: (n, ...a) => { if (sounds[n]) sounds[n](...a); },
      add(n, fn) { sounds[n] = (...a) => fn({ tone, noise }, ...a); }, set tempo(v) { tempo = v; },
      get muted() { return muted; }, get ready() { return !!ac; },
      setMuted(v) { muted = v; if (master) master.gain.value = v ? 0 : 0.8; },
    };
  })();

  // ---------- save ----------
  const SAVE_KEY = 'two-rabbits-ink-v1';
  let save = { day: 1, best: 0, total: 0, stars: 0, journal: {}, muted: false, tutorialDone: false, kits: 0 };
  try {
    const s = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
    if (s && typeof s === 'object') {
      save.day = Math.max(1, Math.floor(+s.day) || 1); save.best = +s.best || 0; save.total = +s.total || 0; save.stars = +s.stars || 0;
      save.journal = s.journal && typeof s.journal === 'object' ? s.journal : {}; save.muted = !!s.muted; save.tutorialDone = !!s.tutorialDone; save.kits = clamp(Math.floor(+s.kits) || 0, 0, 8);
    }
  } catch (e) { /* storage unavailable: play without saving */ }
  function persist() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) { /* ignore */ } }
  sfx.setMuted(save.muted);

  // ---------- rabbit journal: discoveries, each with a true rabbit fact ----------
  const PAGES = [
    { id: 'binky', ev: 'binky', title: 'Binky', hint: 'Find a carrot and watch.', fact: 'A happy rabbit leaps into the air and twists its body and head in opposite directions. Owners call it a binky.' },
    { id: 'sniff', ev: 'sniff', title: 'Twitchy nose', hint: 'Get close to a hidden carrot.', fact: 'A rabbit\'s nose twitches constantly, faster when it is curious or excited, to pull in more scent.' },
    { id: 'boop', ev: 'boop', title: 'Nose boop', hint: 'Stop beside your partner.', fact: 'Rabbits touch noses to greet each other and check who is who by smell.' },
    { id: 'groom', ev: 'groom', title: 'Grooming', hint: 'Stay still beside your partner.', fact: 'Bonded rabbits lick each other\'s heads and ears. Grooming is how a pair shows trust and affection.' },
    { id: 'flop', ev: 'sleep', title: 'The flop', hint: 'Leave a rabbit alone for a while.', fact: 'A rabbit that flops over onto its side to nap is completely relaxed and feels safe.' },
    { id: 'snuggle', ev: 'snuggle', title: 'Snuggling', hint: 'Let one rabbit nap near the other.', fact: 'Bonded rabbits often sleep pressed together, sharing warmth and keeping each other company.' },
    { id: 'zoomies', ev: 'leapfrog', title: 'Zoomies', hint: 'Hop right over your partner.', fact: 'Rabbits play with sudden bursts of running, jumping and darting about, often called zoomies.' },
    { id: 'reunion', ev: 'reunion', title: 'Reunion', hint: 'Spend a long time apart, then meet.', fact: 'Rabbits are social animals. Bonded pairs are happiest together and stay close for life.' },
    { id: 'burrow', ev: 'home', title: 'Burrows', hint: 'Hop onto the burrow.', fact: 'Wild European rabbits dig warrens: networks of tunnels and chambers that keep them safe and dry.' },
    { id: 'swim', ev: 'nope', title: 'No swimming', hint: 'Try to hop into the river.', fact: 'Rabbits can swim but usually avoid it: wet fur gets heavy and cold, so they prefer to stay dry.' },
    { id: 'jump', ev: 'cross', title: 'Big jumpers', hint: 'Cross the river.', fact: 'Rabbits are strong jumpers. Champion competition rabbits have cleared about a metre high and three metres long.' },
    { id: 'lookout', ev: 'lookout', title: 'Lookout', hint: 'Climb a flat lookout rock.', fact: 'Rabbits stand tall or climb high to scan for danger. Owners call standing up on the hind legs periscoping.' },
    { id: 'carrot', ev: 'giant', title: 'Carrot truth', hint: 'Pull a giant carrot together.', fact: 'Carrots are a sugary treat for rabbits, not a staple. Most of their diet should be hay and leafy greens.' },
    { id: 'dandelion', ev: 'dandelion', title: 'Dandelions', hint: 'Hop through a dandelion clock.', fact: 'Rabbits love dandelions: the leaves and flowers are a healthy green for them to eat.' },
    { id: 'rain', ev: 'rain', title: 'Rainy day', hint: 'Wait for a shower.', fact: 'Wild rabbits often shelter in their burrows when it rains and come out to feed once it stops.' },
    { id: 'shake', ev: 'shake', title: 'Shake-dry', hint: 'Get caught in the rain.', fact: 'A damp rabbit shakes itself off, then grooms for a long time to get its fur dry and fluffy again.' },
  ];

  // ---------- day loop ----------
  const BONUSES = [
    { ev: 'boop', n: 2, text: 'share 2 nose boops' },
    { ev: 'cross', n: 3, text: 'cross the river 3 times' },
    { ev: 'giant', n: 1, text: 'pull up a giant carrot' },
    { ev: 'leapfrog', n: 3, text: 'leapfrog 3 times' },
    { ev: 'lookout', n: 2, text: 'climb 2 lookout rocks' },
    { ev: 'snuggle', n: 1, text: 'take a snuggle nap' },
  ];
  const DUSK_AT = 150, DARK_AT = 175;
  const goalFor = (d) => Math.min(21, 5 + 2 * (d - 1));
  const carrotsFor = (d) => Math.max(3, 6 - Math.floor((d - 1) / 2));
  let mode = 'title', day = save.day, dayBanked = 0, bonus = BONUSES[0], bonusCount = 0;
  let duskWarned = false, darkHandled = false, endT = 0, homeNagged = false;
  const goalEl = document.getElementById('goal');
  function updateGoal() {
    const g = goalFor(day), done = bonusCount >= bonus.n;
    goalEl.innerHTML = '';
    const l1 = document.createElement('div'); l1.textContent = `Day ${day} · ${Math.min(dayBanked, g)}/${g} carrots home`;
    const l2 = document.createElement('div'); l2.style.fontSize = '12px'; l2.textContent = `bonus: ${bonus.text} ${done ? '✓' : `(${bonusCount}/${bonus.n})`}`;
    goalEl.append(l1, l2);
  }
  function goHome(r) {
    if (isHome(r)) return;
    if (r.action && !r.action.lock) { r.action = null; r.snuggle = false; }
    r.auto = null; r.target = null;
    const route = (r.stone || sideOf(r.x, r.y) !== sideOf(BURROW.x, BURROW.y)) ? (buildRoute(r, BURROW) || []) : [];
    route.push({ x: BURROW.x, y: BURROW.y });
    r.route = route; r.homeBound = true;
  }
  function resetRabbit(r) {
    if (r.stone && r.stone.occ === r) r.stone.occ = null;
    Object.assign(r, { stone: null, route: null, target: null, auto: null, action: null, hopping: false, phase: 0, vx: 0, vy: 0, height: 0,
      still: 0, didGroom: false, snuggle: false, pendingBinky: 0, wakeDelay: 0, pendingShake: 0, homeCD: 2, dir: { x: 0, y: 0 } });
  }
  function placeByBurrow() {
    rabbits[0].x = BURROW.x - 40; rabbits[0].y = BURROW.y + 44; rabbits[0].facing = 1;
    rabbits[1].x = BURROW.x + 40; rabbits[1].y = BURROW.y + 48; rabbits[1].facing = -1;
    for (const r of rabbits) r.lastSide = sideOf(r.x, r.y);
  }
  function setupDay() {
    clock = 0; dayBanked = 0; bonusCount = 0; duskWarned = false; darkHandled = false; endT = 0; homeNagged = false;
    bonus = day === 1 ? BONUSES[0] : BONUSES[(day * 5 + 1) % BONUSES.length];
    rabbits.forEach(resetRabbit);
    active = 0; placeByBurrow();
    startAction(rabbits[0], 'wake', 2.2, { lock: true });
    startAction(rabbits[1], 'wake', 2.6, { lock: true });
    carrots.length = 0;
    for (let i = 0; i < carrotsFor(day); i++) spawnCarrot();
    giant = null; giantT = 20; rain = null; rainT = Math.max(35, 70 - day * 5); gust = null; gustT = rr(25, 40);
    puddles.length = 0; prints.length = 0; parts.length = 0;
    for (const s of allStones) s.occ = null;
    setStash(0); streak = 0;
    cam.x = camTarget().x; cam.y = camTarget().y;
    updateGoal();
    setupEpicDay();
    if (!(day === 1 && !save.tutorialDone)) toast(`<b>Day ${day}</b><br>Bring home ${goalFor(day)} carrots before dark. Bonus: ${bonus.text}.`, 4200);
  }
  function updateDay(dt) {
    if (clock >= DUSK_AT && !duskWarned) {
      duskWarned = true; sfx.play('dusk');
      toast('<b>Dusk is falling.</b><br>Get both rabbits home before dark!', 3800);
    }
    if (clock >= DARK_AT && !darkHandled) {
      darkHandled = true;
      if (stash > 0) {
        toast(`<b>Too dark!</b><br>${stash} carrot${stash > 1 ? 's' : ''} rolled away in the dark.`, 3800);
        setStash(0); sfx.play('lose'); note('lost');
      }
      for (const r of rabbits) goHome(r);
    }
    // Once one rabbit is tucked up for the night, its partner follows it home. After dark the
    // active rabbit heads home too whenever the player lets go.
    const ready = dayBanked >= goalFor(day) || clock >= DUSK_AT;
    if (clock >= DARK_AT || (ready && rabbits.some(isHome))) {
      for (const r of rabbits) {
        const idle = r !== rabbits[active] ? true : clock >= DARK_AT && !r.target && !r.dir.x && !r.dir.y;
        if (idle && !isHome(r) && !r.route && !isBusy(r)) goHome(r);
      }
    }
    const both = rabbits.every(isHome);
    if (both && (dayBanked >= goalFor(day) || clock >= DUSK_AT)) { endT += dt; if (endT > 1.2) endDay(); }
    else endT = 0;
    if (both && dayBanked < goalFor(day) && clock < DUSK_AT && !homeNagged) {
      homeNagged = true; toast(`Bring home ${goalFor(day) - dayBanked} more carrot${goalFor(day) - dayBanked > 1 ? 's' : ''} first.`, 3000);
    }
    if (!both) homeNagged = false;
  }
  const deEl = { title: document.getElementById('deTitle'), stars: document.getElementById('deStars'), rows: document.getElementById('deRows'), best: document.getElementById('deBest') };
  let lastStars = null;
  function endDay() {
    const g = goalFor(day), s1 = dayBanked >= g, s2 = clock < DARK_AT, s3 = bonusCount >= bonus.n;
    const stars = (s1 ? 1 : 0) + (s2 ? 1 : 0) + (s3 ? 1 : 0);
    lastStars = { s1, s2, s3, stars };
    save.total = score; save.stars += stars; save.best = Math.max(save.best, dayBanked); save.day = day + 1; persist();
    setMode('dayend');
    deEl.title.textContent = `Day ${day} done`;
    deEl.stars.textContent = '★'.repeat(stars) + '☆'.repeat(3 - stars);
    deEl.rows.innerHTML = '';
    for (const [label, ok] of [[`Carrots home: ${dayBanked} / ${g}`, s1], ['Both home before dark', s2], [`Bonus: ${bonus.text}`, s3]]) {
      const row = document.createElement('div'); row.className = 'starrow';
      const a = document.createElement('span'); a.textContent = label;
      const b = document.createElement('span'); b.textContent = ok ? '★' : '–';
      row.append(a, b); deEl.rows.append(row);
    }
    if (stars >= 2 && save.kits < 8) {
      save.kits++; persist(); syncKits();
      const row = document.createElement('div'); row.className = 'starrow kitrow';
      const a = document.createElement('span'); a.textContent = `A kit is born! ${save.kits} in the family`;
      const b = document.createElement('span'); b.textContent = '♥';
      row.append(a, b); deEl.rows.append(row);
      note('kit');
    }
    deEl.best.textContent = `Best day: ${save.best} carrots · ${save.stars} stars so far`;
    sfx.play('dayend');
    note('dayend');
  }

  // ---------- toasts, journal unlocks, tutorial ----------
  const toastEl = document.getElementById('toast');
  const toastQ = [];
  let toastBusy = false;
  function toast(html, ms = 3500) { toastQ.push([html, ms]); if (!toastBusy) nextToast(); }
  function nextToast() {
    const n = toastQ.shift();
    if (!n) { toastBusy = false; return; }
    toastBusy = true; toastEl.innerHTML = n[0]; toastEl.classList.add('show');
    setTimeout(() => { toastEl.classList.remove('show'); setTimeout(nextToast, 380); }, n[1]);
  }
  const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  function unlockPage(pg) {
    save.journal[pg.id] = true; persist();
    toast(`<b>New journal page: ${esc(pg.title)}</b><br>${esc(pg.fact)}`, 5000);
    sfx.play('page');
  }
  const TUT = [
    { ev: 'move', text: 'Swipe, or tap a spot, to hop.' },
    { ev: 'collect', text: 'Watch the nose twitch and the scent squiggles: a carrot is hiding nearby. Find one!' },
    { ev: 'bank', text: 'Take it home: hop onto the burrow. The round pointer shows the way.' },
    { ev: 'swap', text: 'Tap the round swap button to switch rabbit.' },
    { ev: 'call', text: 'Tap the other rabbit to call it over.' },
    { ev: 'cross', text: 'Tap a stepping stone to leap across the river.' },
  ];
  let tutStep = -1;
  const tutEl = document.getElementById('tut'), tutStepEl = document.getElementById('tutStep'), tutTextEl = document.getElementById('tutText');
  function showTut() { tutEl.style.display = 'block'; tutStepEl.textContent = `Tutorial ${tutStep + 1} of ${TUT.length}`; tutTextEl.textContent = TUT[tutStep].text; }
  function endTut(done) {
    tutStep = -1; tutEl.style.display = 'none'; save.tutorialDone = true; persist();
    if (done) toast('<b>You\'re ready!</b><br>Bring the day\'s carrots home before dark.', 3800);
    updateGoal();
  }
  function advanceTut() { sfx.play('click'); tutStep++; if (tutStep >= TUT.length) endTut(true); else showTut(); }
  document.getElementById('tutSkip').addEventListener('click', () => endTut(false));

  // Every gameplay event flows through here: sounds, journal pages, bonus, tutorial.
  const EVENT_SOUND = { boop: 'boop', collect: 'munch', binky: 'binky', leap: 'leap', stone: 'plop', nope: 'nope', bank: 'bank', giant: 'giant',
    call: 'call', dandelion: 'puff', shake: 'shake', splash: 'splash', leapfrog: 'binky', groom: 'heart', snuggle: 'heart', reunion: 'binky', homeTogether: 'heart' };
  function onEvent(e) {
    if (mode !== 'play' && e !== 'kit') return;
    const base = e.split(':')[0];
    epicEvent(e, base);
    if (EVENT_SOUND[base]) sfx.play(EVENT_SOUND[base]);
    if (base === 'bank') { dayBanked += +e.split(':')[1] || 0; updateGoal(); }
    const pg = PAGES.find((p) => p.ev === base);
    if (pg && !save.journal[pg.id]) unlockPage(pg);
    if (base === bonus.ev && bonusCount < bonus.n) {
      bonusCount++;
      if (bonusCount === bonus.n) toast(`<b>Bonus done!</b><br>${esc(bonus.text)} ★`, 2600);
      updateGoal();
    }
    if (tutStep >= 0 && TUT[tutStep].ev === base) advanceTut();
  }

  // ---------- screens: title, pause, day end, journal ----------
  const overlays = ['title', 'pause', 'dayend', 'journal'].reduce((o, id) => (o[id] = document.getElementById(id), o), {});
  function setMode(m) {
    mode = m;
    document.body.className = m === 'title' ? 'title' : m === 'dayend' ? 'dayend' : '';
    overlays.title.classList.toggle('on', m === 'title');
    overlays.pause.classList.toggle('on', m === 'paused');
    overlays.dayend.classList.toggle('on', m === 'dayend');
    tutEl.style.display = m === 'play' && tutStep >= 0 ? 'block' : 'none';
    keys.clear(); swipe = null;
  }
  const playBtn = document.getElementById('playBtn'), newBtn = document.getElementById('newBtn');
  function showTitle() {
    setMode('title');
    playBtn.textContent = save.day > 1 ? `Continue day ${save.day}` : 'Play';
    newBtn.hidden = save.day <= 1;
    rabbits.forEach(resetRabbit); active = 0; placeByBurrow();
    rabbits[0].x = BURROW.x - 20; rabbits[1].x = BURROW.x + 22; rabbits[1].y = rabbits[0].y + 2;
    for (const r of rabbits) { sleep(r); r.snuggle = true; }
    rain = null; gust = null; puddles.length = 0; clock = 0;
    frenzy = null; hawk = null; shoots.length = 0; placeKits(true);
    cam.x = camTarget().x; cam.y = camTarget().y;
    refreshSoundLabels();
  }
  function startGame(fresh) {
    sfx.init(); sfx.play('click');
    if (fresh) { save.day = 1; save.total = 0; save.stars = 0; save.kits = 0; persist(); }
    day = save.day; score = save.total; scoreEl.textContent = score;
    setMode('play');
    setupDay();
    if (day === 1 && !save.tutorialDone) { tutStep = 0; showTut(); }
  }
  function refreshSoundLabels() {
    for (const id of ['soundBtn', 'pSoundBtn']) document.getElementById(id).textContent = `Sound: ${save.muted ? 'off' : 'on'}`;
  }
  function toggleSound() { sfx.init(); save.muted = !save.muted; sfx.setMuted(save.muted); persist(); refreshSoundLabels(); sfx.play('click'); }
  function openJournal() {
    sfx.init(); sfx.play('click');
    const list = document.getElementById('journalList'); list.innerHTML = '';
    let found = 0;
    for (const pg of PAGES) {
      const has = !!save.journal[pg.id]; if (has) found++;
      const div = document.createElement('div'); div.className = 'page' + (has ? '' : ' locked');
      const b = document.createElement('b'); b.textContent = has ? pg.title : '???';
      const p = document.createElement('p'); p.textContent = has ? pg.fact : 'Hint: ' + pg.hint;
      div.append(b, p); list.append(div);
    }
    document.getElementById('journalCount').textContent = `${found} of ${PAGES.length} pages found`;
    overlays.journal.classList.add('on');
  }
  function pause() { if (mode === 'play') { sfx.play('click'); setMode('paused'); document.getElementById('pauseGoal').textContent = goalEl.textContent ? `Day ${day}: ${Math.min(dayBanked, goalFor(day))}/${goalFor(day)} carrots home` : ''; } }
  playBtn.addEventListener('click', () => startGame(false));
  newBtn.addEventListener('click', () => startGame(true));
  document.getElementById('soundBtn').addEventListener('click', toggleSound);
  document.getElementById('pSoundBtn').addEventListener('click', toggleSound);
  document.getElementById('journalBtn').addEventListener('click', openJournal);
  document.getElementById('pJournalBtn').addEventListener('click', openJournal);
  document.getElementById('journalClose').addEventListener('click', () => { sfx.play('click'); overlays.journal.classList.remove('on'); });
  document.getElementById('pauseBtn').addEventListener('click', pause);
  document.getElementById('resumeBtn').addEventListener('click', () => { sfx.play('click'); setMode('play'); });
  document.getElementById('quitBtn').addEventListener('click', () => { sfx.play('click'); tutStep = -1; showTitle(); });
  document.getElementById('nextBtn').addEventListener('click', () => { sfx.play('click'); day = save.day; setMode('play'); setupDay(); });
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' || e.key.toLowerCase() === 'p') { if (mode === 'play') pause(); else if (mode === 'paused') setMode('play'); }
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });

  // The sinking sun (and the moon after dark) at the top of the screen.
  function drawSun() {
    const cx = vw / 2, hy = 40, p = clamp(clock / DARK_AT, 0, 1);
    ctx.fillStyle = PAPER; ctx.strokeStyle = INK; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.roundRect ? ctx.roundRect(cx - 38, hy - 34, 76, 42, 12) : ctx.rect(cx - 38, hy - 34, 76, 42); ctx.fill();
    if (p < 1) {
      const sx = cx - 24 + 48 * p, sy = hy - Math.sin((0.25 + 0.75 * p) * Math.PI) * 20;
      ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(sx, sy, 6, 0, Math.PI * 2); ctx.stroke();
      ctx.lineWidth = 1.2; ctx.beginPath();
      for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; ctx.moveTo(sx + Math.cos(a) * 8.5, sy + Math.sin(a) * 8.5); ctx.lineTo(sx + Math.cos(a) * 11.5, sy + Math.sin(a) * 11.5); }
      ctx.stroke();
      ctx.fillStyle = PAPER; ctx.fillRect(cx - 38, hy, 76, 8);
    } else {
      ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(cx, hy - 14, 8, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = PAPER; ctx.beginPath(); ctx.arc(cx + 4, hy - 16, 7, 0, Math.PI * 2); ctx.fill();
    }
    ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(cx - 30, hy); ctx.lineTo(cx + 30, hy); ctx.stroke();
  }

  // ---------- epic: game feel (shake, slow-mo, zoom punches, ink splats) ----------
  let trauma = 0, slowT = 0, zoomP = 0, camZ = 1, shakeX = 0, shakeY = 0;
  const shake = (a) => { trauma = Math.min(1, trauma + a); };
  const slowmo = (s) => { slowT = Math.max(slowT, s); };
  const punch = (z) => { zoomP = Math.max(zoomP, z); };
  function timeScale() { return slowT > 0 ? 0.3 : 1; }
  function updateJuice(rdt, t) {
    slowT = Math.max(0, slowT - rdt);
    trauma = Math.max(0, trauma - rdt * 1.4);
    zoomP = Math.max(0, zoomP - rdt * 0.35);
    const s = trauma * trauma * 16;
    shakeX = s * Math.sin(t * 67.1) * Math.cos(t * 13.3); shakeY = s * Math.sin(t * 59.7 + 1.3);
    const want = 1 + zoomP + (frenzy ? 0.05 : 0) + (slowT > 0 ? 0.06 : 0);
    camZ = lerp(camZ, want, Math.min(1, rdt * 6));
  }
  function splat(x, y, n, size) {
    const blobs = [];
    for (let i = 0; i < n; i++) { const a = rand() * Math.PI * 2, d = rr(0.2, 1) * size; blobs.push({ x: Math.cos(a) * d, y: Math.sin(a) * d * 0.6, r: rr(1.5, 5) * (1.2 - d / size) + 1 }); }
    addPart({ type: 'splat', x, y, blobs, dur: 1.4 });
  }

  // Day title card: a brush stroke with the day's promise.
  const dayCard = document.getElementById('daycard');
  function showDayCard() {
    const subs = ['The meadow hums', 'Something rustles in the long grass', 'Carrots, carrots everywhere', 'A breeze off the river', 'The clover is sweet today'];
    let sub = subs[(day * 7) % subs.length];
    if (day === 1) sub = 'Two rabbits wake';
    else if (day % 3 === 0) sub = 'The Great Turnip stirs…';
    else if (day === 2) sub = 'A hawk circles overhead…';
    else if (kits.length && day % 2 === 0) sub = 'The family grows';
    dayCard.querySelector('.dc-day').textContent = `Day ${day}`;
    dayCard.querySelector('.dc-sub').textContent = sub;
    dayCard.classList.remove('on'); void dayCard.offsetWidth; dayCard.classList.add('on');
    sfx.play('fanfare');
  }

  // ---------- Binky Frenzy ----------
  let frenzy = null;
  const FRENZY_LEN = 9;
  function startFrenzy() {
    const a = rabbits[active];
    frenzy = { t: 0 };
    shake(0.5); punch(0.12); slowmo(0.35);
    splat(a.x, a.y - 20, 22, 70);
    let made = 0;
    for (let tries = 0; tries < 120 && made < 6; tries++) {
      const ang = rand() * Math.PI * 2, d = rr(90, 200), x = clamp(a.x + Math.cos(ang) * d, 40, WORLD_W - 40), y = clamp(a.y + Math.sin(ang) * d * 0.8, 60, WORLD_H - 40);
      if (!walkable(x, y) || inRock(x, y) || inWater(x, y)) continue;
      carrots.push({ x, y, reveal: 1, sway: rand() * 6, grass: [], scentT: 9, frenzy: true });
      addPart({ type: 'burst', x, y: y - 14, dur: 0.6, ...burstShape(8, 5), big: 1, delay: made * 0.08 });
      made++;
    }
    for (const r of rabbits) if (!isHome(r) && !isAsleep(r)) r.pendingBinky = 0.1 + rand() * 0.3;
    note('frenzy');
  }
  function updateFrenzy(dt) {
    if (!frenzy) return;
    frenzy.t += dt;
    if (frenzy.t >= FRENZY_LEN) {
      frenzy = null;
      for (let i = carrots.length - 1; i >= 0; i--) if (carrots[i].frenzy) { addPart({ type: 'burst', x: carrots[i].x, y: carrots[i].y - 10, dur: 0.5, ...burstShape(6, 3), big: 0.7 }); carrots.splice(i, 1); }
    }
  }
  function drawFrenzyFrame(t) {
    if (!frenzy) return;
    const k = frenzy.t, fade = Math.min(1, k * 4, (FRENZY_LEN - k) * 2);
    // Ink speed lines rushing in from the edges.
    ctx.strokeStyle = INK; ctx.lineCap = 'round';
    const cx = vw / 2, cy = vh / 2, R = Math.hypot(vw, vh) / 2;
    const seed = Math.floor(t * 20);
    for (let i = 0; i < 46; i++) {
      const h = Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453, f = h - Math.floor(h);
      const a = i / 46 * Math.PI * 2 + f * 0.12, r0 = R * (0.72 + f * 0.18), r1 = R * 1.05;
      ctx.globalAlpha = 0.55 * fade; ctx.lineWidth = 1 + f * 3;
      ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0); ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1); ctx.stroke();
    }
    ctx.globalAlpha = 1;
    // Banner, then a shrinking timer stroke.
    const pop = k < 0.4 ? 1 + (0.4 - k) * 2.5 : 1 + Math.sin(t * 9) * 0.03;
    const by = Math.max(210, vh * 0.27);
    ctx.save(); ctx.translate(cx, by); ctx.scale(pop, pop); ctx.rotate(-0.05);
    ctx.font = 'italic bold 34px Georgia, serif'; ctx.textAlign = 'center';
    ctx.lineWidth = 7; ctx.strokeStyle = PAPER; ctx.globalAlpha = fade; ctx.strokeText('BINKY FRENZY!', 0, 0);
    ctx.fillStyle = INK; ctx.fillText('BINKY FRENZY!', 0, 0);
    ctx.restore();
    const w = 150 * (1 - k / FRENZY_LEN);
    ctx.globalAlpha = fade; ctx.lineWidth = 5; ctx.strokeStyle = INK;
    ctx.beginPath(); ctx.moveTo(cx - w / 2, by + 18); ctx.lineTo(cx + w / 2, by + 18); ctx.stroke();
    ctx.font = 'italic 16px Georgia, serif'; ctx.textAlign = 'center'; ctx.lineWidth = 5; ctx.strokeStyle = PAPER; ctx.strokeText('every carrot ×2', cx, by + 40); ctx.fillStyle = INK; ctx.fillText('every carrot ×2', cx, by + 40);
    ctx.globalAlpha = 1;
  }

  // ---------- the Hawk ----------
  let hawk = null, hawkT = Infinity;
  function hawkSafe(r) {
    if (isHome(r)) return 'home';
    if (inPatch(r.x, r.y)) return 'grass';
    if (rocks.some(o => Math.hypot(r.x - o.x, (r.y - o.y) * 1.6) < o.r * 1.1 + 26)) return 'rock';
    if (!r.hopping && r.still > 0.6 && !(r.action && r.action.type === 'leap')) return 'freeze';
    return null;
  }
  function startHawk() {
    hawk = { phase: 'warn', t: 0, ang: rand() * Math.PI * 2, judged: new Set() };
    sfx.play('screech');
    for (const r of rabbits) {
      if (isHome(r)) continue;
      if (isAsleep(r)) interrupt(r);
      addPart({ type: 'text', x: r.x, y: r.y - 50 * r.scale, str: '!', size: 30, dur: 1.4 });
      addPart({ type: 'ring', x: r.x, y: r.y, dur: 0.6 });
      r.squash = 1;
    }
    shake(0.25);
    sfx.play('thump'); note('thump');
    toast('<b>A hawk!</b><br>Hide in long grass, by a rock, in the burrow, or <b>freeze</b>!', 2600);
  }
  function updateHawk(dt) {
    if (!hawk) {
      if (day >= 2 && clock < DUSK_AT - 8 && !turnipTugging()) { hawkT -= dt; if (hawkT <= 0) startHawk(); }
      return;
    }
    hawk.t += dt;
    const a = rabbits[active];
    if (hawk.phase === 'warn') {
      hawk.ang += dt * 1.6;
      if (hawk.t > 1.2 && hawk.t - dt <= 1.2) sfx.play('thump');
      if (hawk.t >= 2.6) {
        // Dive through where the active rabbit is right now.
        const dir = rand() * Math.PI * 2, L = 900;
        hawk.phase = 'sweep'; hawk.t = 0;
        hawk.tx = a.x; hawk.ty = a.y; hawk.dx = Math.cos(dir); hawk.dy = Math.sin(dir) * 0.7;
        hawk.x0 = a.x - hawk.dx * L; hawk.y0 = a.y - hawk.dy * L; hawk.L = L;
        sfx.play('dive');
      }
      return;
    }
    const k = hawk.t / 1.3;
    hawk.x = hawk.x0 + hawk.dx * hawk.L * 2 * k; hawk.y = hawk.y0 + hawk.dy * hawk.L * 2 * k;
    for (const r of rabbits) {
      if (hawk.judged.has(r) || Math.hypot(r.x - hawk.x, (r.y - hawk.y) * 1.2) > 70) continue;
      hawk.judged.add(r);
      const why = hawkSafe(r);
      if (why) {
        if (why !== 'home') {
          award(3, why === 'freeze' ? 'froze! close call!' : 'hidden! close call!', r.x, r.y - 60 * r.scale);
          slowmo(0.7); punch(0.06);
          if (why === 'freeze') note('freeze');
          note('dodge');
        }
      } else {
        // Caught in the open: a tumble and half the stash goes flying.
        r.action = null; r.target = null; r.route = null; r.auto = null;
        startAction(r, 'tumble', 0.9, { lock: true, onEnd: () => landDust(r) });
        shake(0.7); splat(r.x, r.y - 10, 14, 40);
        const n = Math.floor(stash / 2);
        if (n > 0) {
          setStash(stash - n);
          for (let i = 0; i < n; i++) {
            for (let tries = 0; tries < 30; tries++) {
              const ang = rand() * Math.PI * 2, d = rr(40, 100), x = r.x + Math.cos(ang) * d, y = r.y + Math.sin(ang) * d * 0.7;
              if (!walkable(x, y) || inRock(x, y) || inWater(x, y)) continue;
              carrots.push({ x, y, reveal: 1, sway: rand() * 6, grass: [], scentT: 9, drop: true });
              addPart({ type: 'flyingCarrot', x: r.x, y: r.y, dur: 0.6, small: true });
              break;
            }
          }
          addPart({ type: 'text', x: r.x, y: r.y - 70 * r.scale, str: `dropped ${n}!`, size: 16, dur: 1.4 });
        }
        sfx.play('nope'); note('caught');
      }
    }
    if (k >= 1) { hawk = null; hawkT = rr(40, 65); }
  }
  function drawBird(x, y, ang, s, flap, alpha) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang); ctx.scale(s, s);
    ctx.globalAlpha = alpha; ctx.fillStyle = INK;
    const f = Math.sin(flap) * 0.18;
    ctx.beginPath();
    ctx.moveTo(26, 0);                               // beak
    ctx.quadraticCurveTo(16, -5, 8, -4);
    ctx.quadraticCurveTo(0, -50 * (1 - f), -18, -62 * (1 - f)); // left wing tip
    ctx.quadraticCurveTo(-10, -30, -10, -6);
    ctx.lineTo(-30, -10); ctx.lineTo(-34, 0); ctx.lineTo(-30, 10); // tail
    ctx.lineTo(-10, 6);
    ctx.quadraticCurveTo(-10, 30, -18, 62 * (1 - f));
    ctx.quadraticCurveTo(0, 50 * (1 - f), 8, 4);
    ctx.quadraticCurveTo(16, 5, 26, 0);
    ctx.fill();
    ctx.restore(); ctx.globalAlpha = 1;
  }
  function drawHawk(t) {
    if (!hawk) return;
    const a = rabbits[active];
    if (hawk.phase === 'warn') {
      // Circling high above: a small shadow wheeling round, growing darker.
      const k = hawk.t / 2.6, R = 230 - k * 60;
      const x = a.x + Math.cos(hawk.ang) * R, y = a.y + Math.sin(hawk.ang) * R * 0.6;
      drawBird(x, y, hawk.ang + Math.PI / 2, 0.7 + k * 0.4, t * 6, 0.12 + 0.18 * k);
    } else drawBird(hawk.x, hawk.y, Math.atan2(hawk.dy, hawk.dx), 2.1, t * 9, 0.32);
  }

  // ---------- shooting stars ----------
  const shoots = [];
  let starT = 3;
  function updateStars(dt) {
    for (let i = shoots.length - 1; i >= 0; i--) {
      const s = shoots[i]; s.t += dt;
      if (s.t >= 0.7) {
        shoots.splice(i, 1);
        carrots.push({ x: s.x, y: s.y, reveal: 1, sway: rand() * 6, grass: [], scentT: 9, star: true });
        addPart({ type: 'burst', x: s.x, y: s.y - 16, dur: 0.7, ...burstShape(10, 8), big: 1.2 });
        sfx.play('twinkle');
      }
    }
    if (clock < DUSK_AT) return;
    starT -= dt;
    if (starT > 0 || carrots.filter(c => c.star).length + shoots.length >= 4) return;
    starT = rr(2.5, 4.5);
    const a = rabbits[active];
    for (let tries = 0; tries < 30; tries++) {
      const ang = rand() * Math.PI * 2, d = rr(80, 240), x = a.x + Math.cos(ang) * d, y = a.y + Math.sin(ang) * d * 0.75;
      if (x < 40 || x > WORLD_W - 40 || y < 60 || y > WORLD_H - 40 || !walkable(x, y) || inRock(x, y) || inWater(x, y)) continue;
      shoots.push({ x, y, t: 0, dir: rand() < 0.5 ? -1 : 1 });
      sfx.play('whoosh');
      return;
    }
  }
  function starPath(x, y, r1, r2, rot) {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) { const a = rot + i * Math.PI / 5 - Math.PI / 2, r = i % 2 ? r2 : r1; ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); }
    ctx.closePath();
  }
  function drawShoots() {
    for (const s of shoots) {
      const k = s.t / 0.7, sx = s.x - s.dir * 420 * (1 - k), sy = s.y - 520 * (1 - k);
      ctx.strokeStyle = INK; ctx.lineCap = 'round';
      for (let j = 0; j < 4; j++) { ctx.globalAlpha = 0.7 - j * 0.15; ctx.lineWidth = 3 - j * 0.6; ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + s.dir * (40 + j * 30), sy + 50 + j * 36); ctx.stroke(); }
      ctx.globalAlpha = 1; ctx.fillStyle = PAPER; ctx.lineWidth = 1.8;
      starPath(sx, sy, 9, 4, k * 6); ctx.fill(); ctx.stroke();
    }
  }
  // Star-carrots glitter: a slowly spinning star over the leaves.
  function drawStarMark(c, t) {
    ctx.save(); ctx.fillStyle = PAPER; ctx.strokeStyle = INK; ctx.lineWidth = 1.6;
    const p = 1 + Math.sin(t * 6 + c.sway) * 0.15;
    starPath(c.x, c.y - 44, 8 * p, 3.5 * p, t * 1.5); ctx.fill(); ctx.stroke();
    ctx.lineWidth = 1;
    for (let i = 0; i < 3; i++) { const a = t * 2 + i * 2.1, x = c.x + Math.cos(a) * 20, y = c.y - 30 + Math.sin(a) * 12; ctx.beginPath(); ctx.moveTo(x - 3, y); ctx.lineTo(x + 3, y); ctx.moveTo(x, y - 3); ctx.lineTo(x, y + 3); ctx.stroke(); }
    ctx.restore();
  }

  // ---------- the Great Turnip ----------
  const isTurnipDay = () => day % 3 === 0;
  let turnipDone = false;
  const turnipTugging = () => !!(giant && giant.turnip && giant.tuggers === 2);
  function pumpTurnip() {
    giant.progress += 0.07;
    giant.kick = 1; shake(0.12);
    addPart({ type: 'crumb', x: giant.x + rr(-30, 30), y: giant.y, vx: rr(-120, 120), vy: rr(-200, -80), dur: 0.6 });
    sfx.play('heave');
  }
  function turnipPopped(g) {
    turnipDone = true;
    shake(1); slowmo(1.1); punch(0.15);
    splat(g.x, g.y - 30, 30, 110);
    for (let i = 0; i < 12; i++) {
      for (let tries = 0; tries < 30; tries++) {
        const ang = rand() * Math.PI * 2, d = rr(60, 170), x = g.x + Math.cos(ang) * d, y = g.y + Math.sin(ang) * d * 0.7;
        if (!walkable(x, y) || inRock(x, y) || inWater(x, y)) continue;
        carrots.push({ x, y, reveal: 1, sway: rand() * 6, grass: [], scentT: 9, drop: true });
        addPart({ type: 'flyingCarrot', x: g.x, y: g.y, dur: 0.5 + i * 0.05, small: true, tx: x - g.x });
        break;
      }
    }
    award(10, 'THE GREAT TURNIP!', g.x, g.y - 110);
    sfx.play('boom');
    note('turnip');
  }
  function drawTurnip(g, t) {
    const p = g.progress, wob = g.tuggers === 2 ? Math.sin(t * 40) * (2 + g.kick * 4) : g.tuggers ? Math.sin(t * 30) : 0;
    ctx.save(); ctx.translate(g.x + wob, g.y); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.strokeStyle = INK; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(0, 3, 52, 11, 0, Math.PI * 1.02, Math.PI * 1.98); ctx.stroke();
    // Cracks in the soil spread as it loosens.
    ctx.lineWidth = 1.2;
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 + 0.3, L = 20 + p * 40; ctx.globalAlpha = 0.3 + p * 0.6; ctx.beginPath(); ctx.moveTo(Math.cos(a) * 40, 4 + Math.sin(a) * 8); ctx.lineTo(Math.cos(a) * (40 + L * 0.5), 4 + Math.sin(a) * (8 + L * 0.2)); ctx.lineTo(Math.cos(a + 0.15) * (40 + L), 4 + Math.sin(a + 0.15) * (8 + L * 0.3)); ctx.stroke(); }
    ctx.globalAlpha = 1;
    const rise = -14 - p * 30, R = 34;
    ctx.save(); ctx.beginPath(); ctx.rect(-80, -260, 160, 262); ctx.clip();
    // Bulb: paper with an ink outline, hatched shadow on the lower half, a few root lines.
    ctx.fillStyle = PAPER; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.moveTo(0, rise + R + 18); ctx.bezierCurveTo(-R * 1.5, rise + R, -R * 1.2, rise - R * 0.9, 0, rise - R * 0.85); ctx.bezierCurveTo(R * 1.2, rise - R * 0.9, R * 1.5, rise + R, 0, rise + R + 18); ctx.fill(); ctx.stroke();
    ctx.lineWidth = 1;
    for (let i = -4; i <= 4; i++) { ctx.beginPath(); ctx.moveTo(i * 7 - 4, rise + 8 + Math.abs(i) * 2); ctx.lineTo(i * 7 + 4, rise + 22 + Math.abs(i)); ctx.stroke(); }
    ctx.restore();
    // Huge leaves.
    ctx.lineWidth = 2.2;
    for (let k = -2; k <= 2; k++) {
      const sw = Math.sin(t * 2 + k) * 0.08 + wob * 0.01, a = -Math.PI / 2 + k * 0.38 + sw, L = 70 - Math.abs(k) * 10;
      const bx = 0, by = rise - R * 0.8, ex = bx + Math.cos(a) * L, ey = by + Math.sin(a) * L;
      ctx.beginPath(); ctx.moveTo(bx, by); ctx.quadraticCurveTo(bx + Math.cos(a) * L * 0.4 + 8 * k, by + Math.sin(a) * L * 0.5, ex, ey); ctx.stroke();
      ctx.save(); ctx.translate(ex, ey); ctx.rotate(a + Math.PI / 2); ctx.fillStyle = PAPER;
      ctx.beginPath(); ctx.ellipse(0, 10, 11, 20, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, -8); ctx.lineTo(0, 28); ctx.stroke(); ctx.restore();
    }
    ctx.restore();
    g.kick = Math.max(0, (g.kick || 0) - 0.08);
  }
  function drawTurnipPrompt(t) {
    if (!turnipTugging()) return;
    const cx = vw / 2, y = vh * 0.8, s = 1 + Math.abs(Math.sin(t * 8)) * 0.12;
    ctx.save(); ctx.translate(cx, y); ctx.scale(s, s); ctx.rotate(Math.sin(t * 5) * 0.04);
    ctx.font = 'italic bold 32px Georgia, serif'; ctx.textAlign = 'center';
    ctx.lineWidth = 7; ctx.strokeStyle = PAPER; ctx.strokeText('TAP TAP TAP!', 0, 0); ctx.fillStyle = INK; ctx.fillText('TAP TAP TAP!', 0, 0);
    ctx.restore();
    ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.strokeRect(cx - 80, y + 14, 160, 12);
    ctx.fillStyle = INK; ctx.fillRect(cx - 78, y + 16, 156 * Math.min(1, giant.progress), 8);
  }

  // ---------- kits: the growing family, trailing behind mother (the big rabbit) ----------
  const kits = [];
  const trail = [];
  function makeKit(i) {
    const k = makeRabbit({ name: 'kit', x: BURROW.x, y: BURROW.y + 60, scale: 0.4, floppy: i % 2 === 1, hopRate: 3.8, speed: 200, hopH: 8, facing: 1 });
    k.idx = i; k.binkyDelay = 0; k.hidden = false;
    return k;
  }
  function syncKits() { while (kits.length < save.kits) kits.push(makeKit(kits.length)); kits.length = Math.min(kits.length, save.kits); }
  function placeKits(sleeping) {
    syncKits(); trail.length = 0;
    const m = rabbits[0];
    kits.forEach((k, i) => {
      const a = -0.6 + (i % 4) * 0.4, row = Math.floor(i / 4);
      k.x = m.x - 26 - row * 18 - Math.abs(Math.sin(a)) * 6; k.y = m.y + 8 + (i % 4) * 9 - 12; k.facing = 1;
      k.action = sleeping ? { type: 'sleep', t: 0, dur: Infinity } : null; k.hopping = false; k.height = 0; k.hidden = false;
    });
  }
  function kitsBinky() { kits.forEach((k, i) => { if (!k.hidden && !k.action) k.binkyDelay = 0.12 + i * 0.09; }); }
  function updateKits(dt, t) {
    if (!kits.length) return;
    const m = rabbits[0];
    const last = trail[trail.length - 1];
    if (!isHome(m) && (!last || Math.hypot(m.x - last.x, m.y - last.y) > 6)) { trail.push({ x: m.x, y: m.y }); if (trail.length > 600) trail.shift(); }
    const frozen = hawk && hawk.phase === 'warn' || hawk && hawk.phase === 'sweep';
    for (const k of kits) {
      if (mode === 'title') { if (k.action) k.action.t += dt; continue; }
      if (k.binkyDelay > 0) { k.binkyDelay -= dt; if (k.binkyDelay <= 0) { k.action = { type: 'binky', t: 0, dur: 0.55 }; sfx.play('squeak'); } }
      if (k.action) { k.action.t += dt; if (k.action.t >= k.action.dur) k.action = null; }
      if (isHome(m) && Math.hypot(k.x - BURROW.x, k.y - BURROW.y) < 30) { k.hidden = true; }
      if (k.hidden && !isHome(m)) { k.hidden = false; k.x = m.x - m.facing * 20; k.y = m.y + 4; }
      // Find the point on mother's trail this kit is aiming for.
      let want = (k.idx + 1) * 22 + 18, tx = m.x, ty = m.y;
      for (let i = trail.length - 1; i > 0 && want > 0; i--) {
        const a = trail[i], b = trail[i - 1], seg = Math.hypot(a.x - b.x, a.y - b.y);
        if (seg >= want) { const f = want / seg; tx = a.x + (b.x - a.x) * f; ty = a.y + (b.y - a.y) * f; want = 0; } else { want -= seg; tx = b.x; ty = b.y; }
      }
      if (isHome(m)) { tx = BURROW.x; ty = BURROW.y; }
      const dx = tx - k.x, dy = ty - k.y, d = Math.hypot(dx, dy);
      const go = !frozen && !k.hidden && d > 5;
      if (go && !k.hopping) { k.hopping = true; k.phase = 0; }
      if (k.hopping) {
        k.phase += dt * k.hopRate * (d > 60 ? 1.6 : 1);
        if (k.phase >= 1) { if (go) k.phase -= 1; else { k.phase = 0; k.hopping = false; } }
      }
      const air = k.hopping ? flight(k.phase) : 0;
      if (go) { const sp = Math.min(d, (k.speed * (d > 60 ? 1.8 : 1)) * (0.15 + 1.4 * air) * dt); k.x += dx / d * sp; k.y += dy / d * sp; if (Math.abs(dx) > 2) k.facing = Math.sign(dx); }
      const water = inWater(k.x, k.y) && !onLog(k.x, k.y);
      k.height = k.action && k.action.type === 'binky' ? Math.sin(k.action.t / 0.55 * Math.PI) * 14 : air * (k.hopH + (water ? 14 : 0)) * k.scale * 2;
      k.ear = lerp(k.ear, frozen ? -1.1 : clamp(-air * 0.5, -0.5, 0.4), Math.min(1, dt * 10));
      k.blinkT -= dt; if (k.blinkT <= 0) { k.blink = 0.13; k.blinkT = rr(2, 6); } k.blink = Math.max(0, k.blink - dt);
      k.look = { x: m.x, y: m.y - 20 };
    }
  }
  function kitDrawables(list, t) {
    for (const k of kits) if (!k.hidden && (mode !== 'title' || true)) list.push({ y: k.y, f: () => drawRabbit(k, t, false) });
  }

  // ---------- extra journal pages and sounds ----------
  PAGES.push(
    { id: 'thump', ev: 'thump', title: 'Thump!', hint: 'Wait for a shadow in the sky.', fact: 'Rabbits thump the ground hard with a hind foot to warn others of danger. The thud carries a long way.' },
    { id: 'freeze', ev: 'freeze', title: 'Freeze', hint: 'Keep perfectly still when the hawk dives.', fact: 'A rabbit that spots a predator often freezes completely still, so its camouflage keeps it hidden.' },
    { id: 'popcorn', ev: 'frenzy', title: 'Popcorning', hint: 'Find three carrots in quick succession.', fact: 'Young rabbits are especially bouncy. Their wild bursts of binkies are sometimes called popcorning.' },
    { id: 'kits', ev: 'kit', title: 'Kits', hint: 'Finish a day with two stars or more.', fact: 'Baby rabbits are called kits. They are born furless with their eyes shut, and start exploring at around three weeks old.' },
  );
  sfx.add('fanfare', (s) => [392, 523, 659, 784].forEach((f, i) => s.tone(f, 0.5, { type: 'triangle', vol: 0.09, delay: i * 0.08 })));
  sfx.add('frenzy', (s) => { [523, 659, 784, 1047, 1319].forEach((f, i) => s.tone(f, 0.3, { type: 'square', vol: 0.05, delay: i * 0.05 })); s.noise(0.5, { type: 'highpass', f: 2000, slide: 6000, vol: 0.06 }); });
  sfx.add('screech', (s) => { s.tone(2400, 0.7, { type: 'sawtooth', vol: 0.04, slide: 1300, a: 0.05 }); s.noise(0.7, { f: 3000, q: 4, slide: 1800, vol: 0.07 }); });
  sfx.add('thump', (s) => { s.tone(90, 0.18, { vol: 0.3, slide: 45 }); s.noise(0.08, { type: 'lowpass', f: 300, vol: 0.2 }); });
  sfx.add('dive', (s) => s.noise(1.2, { type: 'bandpass', f: 400, slide: 2500, q: 0.8, vol: 0.12 }));
  sfx.add('whoosh', (s) => s.noise(0.7, { type: 'highpass', f: 5000, slide: 1500, vol: 0.05 }));
  sfx.add('twinkle', (s) => [1568, 2093, 2637].forEach((f, i) => s.tone(f, 0.4, { vol: 0.05, delay: i * 0.07 })));
  sfx.add('heave', (s) => { s.tone(110 + rand() * 30, 0.12, { type: 'square', vol: 0.06, slide: 70 }); s.noise(0.1, { type: 'lowpass', f: 500, vol: 0.12 }); });
  sfx.add('boom', (s) => { s.tone(70, 0.8, { vol: 0.4, slide: 35 }); s.noise(0.9, { type: 'lowpass', f: 900, slide: 200, vol: 0.3 }); [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => s.tone(f, 0.5, { type: 'triangle', vol: 0.07, delay: 0.2 + i * 0.07 })); });
  sfx.add('squeak', (s) => s.tone(1700 + rand() * 500, 0.08, { vol: 0.03, slide: 2400 }));
  sfx.add('caught', (s) => s.noise(0.3, { f: 600, slide: 200, vol: 0.15 }));
  Object.assign(EVENT_SOUND, { frenzy: 'frenzy', caught: 'caught', dodge: 'twinkle', kit: 'squeak' });

  function epicEvent(e, base) {
    if (base === 'binky' && e === 'binky:big') kitsBinky();
  }
  function setupEpicDay() {
    frenzy = null; hawk = null; shoots.length = 0; starT = 3; turnipDone = false;
    hawkT = day >= 2 ? rr(25, 40) : Infinity;
    trauma = 0; slowT = 0; zoomP = 0;
    if (isTurnipDay()) giantT = 12;
    placeKits(false);
    showDayCard();
  }
  function updateEpic(dt, t) {
    updateFrenzy(dt); updateHawk(dt); updateStars(dt);
  }

  function hopSound(r) {
    if (mode !== 'play') return;
    const near = clamp(1 - Math.hypot(r.x - cam.x, r.y - cam.y) / 500, 0, 1);
    if (near > 0.05) sfx.play('hop', r.name === 'big', near);
  }
  eventHook = onEvent;

  // ---------- main loop ----------

  let last = performance.now();
  function frame(now) {
    const rdt = Math.min(0.05, (now - last) / 1000); last = now;
    const t = now / 1000;
    // Title: the rabbits breathe and dream but time stands still. Pause / day end: everything holds.
    const live = mode === 'play', ts = timeScale(), dt = live ? rdt * ts : 0, adt = mode === 'title' || live ? rdt * ts : 0;
    if (mode !== 'paused') updateJuice(rdt, t);
    if (live) readInput();
    rabbits.forEach((r, i) => updateRabbit(r, adt, i === active));
    separateRabbits();
    if (live) { interact(dt); updateGiant(dt, t); clock += dt; updateDay(dt); updateEpic(dt, t); }
    updateKits(adt, t);
    sfx.tempo = frenzy ? 2.2 : hawk ? 1.5 : 1;
    updateWind(dt); updateRain(dt); updateDandelions(dt);
    sfx.update(live, duskWash());
    for (let i = prints.length - 1; i >= 0; i--) { prints[i].t += dt; if (prints[i].t > 14) prints.splice(i, 1); }
    if (!riverHinted && rabbits[active].x > riverX(rabbits[active].y) - riverW(rabbits[active].y) - 70 && moved) { riverHinted = true; showHint('tap a stepping stone to leap across', 4); }
    if (hintTimer > 0) { hintTimer -= dt; if (hintTimer <= 0) hideHint(); }

    // Carrots: reveal near either rabbit; the active rabbit sniffs them out; collect on touch.
    const a = rabbits[active];
    let sniffC = null, sniffD = Infinity;
    for (const c of [...carrots]) {
      let near = Infinity, who = null;
      let seen = false;
      for (const r of rabbits) {
        if (isHome(r)) continue;
        const d = Math.hypot(r.x - c.x, (r.y - c.y) * 1.2);
        if (d < near) { near = d; who = r; }
        if (d < REVEAL_DIST * (r.onSlab ? 2.2 : 1)) seen = true;
      }
      c.reveal = lerp(c.reveal, seen ? 1 : 0, Math.min(1, dt * 6));
      if (live && who && near < COLLECT_DIST && who.height < 10 && !isBusy(who)) { collect(c, who, t); continue; }
      const da = Math.hypot(a.x - c.x, a.y - c.y);
      if (c.reveal < 0.6 && da < sniffD) { sniffD = da; sniffC = c; }
    }
    const s = sniffC && sniffD < SNIFF_DIST ? 1 - sniffD / SNIFF_DIST : 0;
    a.sniff = lerp(a.sniff, s, Math.min(1, dt * 4));
    if (a.sniff > 0.6 && !a.sniffNoted) { a.sniffNoted = true; note('sniff'); } else if (a.sniff < 0.3) a.sniffNoted = false;
    rabbits[1 - active].sniff = lerp(rabbits[1 - active].sniff, 0, Math.min(1, dt * 4));
    if (a.sniff > 0.15 && sniffC) a.look = { x: sniffC.x, y: sniffC.y };
    if (sniffC && s > 0.02) {
      sniffC.scentT -= dt * (0.6 + s * 4);
      if (sniffC.scentT <= 0) { sniffC.scentT = 1; addPart({ type: 'scent', x: sniffC.x + rr(-10, 10), y: sniffC.y - 4, dur: 1.6, ph: rr(0, 6), alpha: 0.25 + s * 0.6 }); }
    }

    stepParts(dt);
    const ct = camTarget();
    cam.x = lerp(cam.x, ct.x, Math.min(1, dt * 5));
    cam.y = lerp(cam.y, ct.y, Math.min(1, dt * 5));
    const ox = Math.round((vw / 2 - cam.x + shakeX) * dpr) / dpr, oy = Math.round((vh / 2 - cam.y + shakeY) * dpr) / dpr;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = PAPER; ctx.fillRect(0, 0, vw, vh);
    if (camZ !== 1) { ctx.translate(vw / 2, vh / 2); ctx.scale(camZ, camZ); ctx.translate(-vw / 2, -vh / 2); }
    ctx.translate(ox, oy);
    const tx0 = Math.max(0, Math.floor(-ox / TILE)), tx1 = Math.min(tilesX - 1, Math.floor((vw - ox) / TILE));
    const ty0 = Math.max(0, Math.floor(-oy / TILE)), ty1 = Math.min(tilesY - 1, Math.floor((vh - oy) / TILE));
    for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) ctx.drawImage(getTile(tx, ty), tx * TILE, ty * TILE, TILE, TILE);
    for (const key of tileCache.keys()) {
      const [kx, ky] = key.split(',').map(Number);
      if (kx < tx0 - 2 || kx > tx1 + 2 || ky < ty0 - 2 || ky > ty1 + 2) tileCache.delete(key);
    }

    const wy0 = -oy, wy1 = -oy + vh, wx0 = -ox, wx1 = -ox + vw;
    const inView = (x, y, m) => x > wx0 - m && x < wx1 + m && y > wy0 - m && y < wy1 + m;
    drawWater(t, wy0, wy1);
    drawPuddles();
    // Footprints fade over 14s.
    ctx.fillStyle = INK;
    for (const fp of prints) {
      if (!inView(fp.x, fp.y, 10)) continue;
      ctx.globalAlpha = 0.3 * (1 - fp.t / 14);
      ctx.beginPath();
      if (fp.hind) ctx.ellipse(fp.x, fp.y, 3.8, 1.3, 0, 0, Math.PI * 2); else ctx.ellipse(fp.x, fp.y, 1.6, 1.3, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    drawParts(true);
    const drawables = [];
    for (const o of rocks) if (inView(o.x, o.y, o.r * 2)) drawables.push({ y: o.y, f: () => drawRock(o) });
    for (const d of dandelions) if (inView(d.x, d.y, 30)) drawables.push({ y: d.y, f: () => drawDandelion(d, t) });
    for (const c of carrots) drawables.push({ y: c.y, f: () => drawCarrot(c, t) });
    if (giant) drawables.push({ y: giant.y, f: () => drawGiant(t) });
    kitDrawables(drawables, t);
    rabbits.forEach((r, i) => drawables.push({ y: r.y + (i === active ? 0.01 : 0), f: () => drawRabbit(r, t, i === active) }));
    drawables.sort((p, q) => p.y - q.y);
    for (const d of drawables) d.f();
    for (const c of carrots) if (c.star) drawStarMark(c, t);
    drawShoots();
    drawParts(false);
    drawHawk(t);

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawDusk(ox, oy);
    drawRain(dt);
    drawGiantPointer(t);
    drawFrenzyFrame(t);
    if (mode === 'play') drawTurnipPrompt(t);
    if (stash > 0 && mode === 'play') drawPointer(t, BURROW.x, BURROW.y - 10, 'burrow');
    if (mode === 'play' || mode === 'paused') drawSun();
    requestAnimationFrame(frame);
  }

  window.addEventListener('resize', resize);
  window.addEventListener('orientationchange', () => setTimeout(resize, 100));
  resize();
  showTitle();
  requestAnimationFrame(frame);

  // Exposed for testing/debugging.
  window.game = {
    get rabbits() { return rabbits; }, get carrots() { return carrots; }, get giant() { return giant; },
    get active() { return active; }, get score() { return score; }, get cam() { return cam; },
    get parts() { return parts; },
    log, cd, swap, callOther, spawnGiant, screenToWorld, WORLD_W, WORLD_H,
    setGiantTimer(v) { giantT = v; },
    get stash() { return stash; }, get prints() { return prints; }, get clock() { return clock; }, set clock(v) { clock = v; },
    get rain() { return rain; }, get gust() { return gust; }, get puddles() { return puddles; },
    startRain, startGust, tapTo, crossings, LOG, slabs, rocks, dandelions, BURROW, START, inWater, walkable, riverX, riverW, duskWash,
    stopWeather() { rain = null; rainT = 9999; gust = null; gustT = 9999; },
    get mode() { return mode; }, get day() { return day; }, set day(v) { day = save.day = v; }, get dayBanked() { return dayBanked; },
    get bonus() { return bonus; }, get bonusCount() { return bonusCount; }, get tutStep() { return tutStep; }, get save() { return save; },
    get lastStars() { return lastStars; }, get muted() { return sfx.muted; }, get audioReady() { return sfx.ready; },
    note, startFrenzy, startHawk, pumpTurnip, get frenzy() { return frenzy; }, get hawk() { return hawk; }, set hawkT(v) { hawkT = v; }, get kits() { return kits; }, syncKits, get camZ() { return camZ; }, get shoots() { return shoots; }, hawkSafe,
    startGame, showTitle, setupDay, endDay, goHome, goalFor, carrotsFor, PAGES, isHome, setStash, sfx,
    calm() { for (const r of rabbits) { r.hopping = false; r.phase = 0; r.vx = r.vy = 0; r.still = 0; r.action = null; r.auto = null; r.didGroom = false; r.target = null; r.snuggle = false; r.pendingBinky = 0; r.wakeDelay = 0; } },
  };
})();
