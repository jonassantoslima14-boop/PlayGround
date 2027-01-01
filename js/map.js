// Mapa "Ilha Brava": gerado por código, determinístico e leve (Canvas 2D).
export const WORLD_SIZE = 3600;
export const WORLD_CENTER = 1800;
export const MAP_CROP = { x: 120, y: 120, size: 3360 };

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function rng() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function coastRadius(angle) {
  return 1480 + 105 * Math.sin(3 * angle + 0.7) + 62 * Math.sin(5 * angle + 2.1) + 38 * Math.sin(8 * angle + 0.3) + 22 * Math.sin(13 * angle + 1.2);
}

function coastPolygon(extra = 0, steps = 128) {
  const pts = [];
  for (let i = 0; i < steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const r = coastRadius(a) + extra;
    pts.push([WORLD_CENTER + Math.cos(a) * r, WORLD_CENTER + Math.sin(a) * r]);
  }
  return pts;
}

function tracePoly(ctx, pts) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
}

const POI_DEFS = [
  { id: 'vila', name: 'Vila Brasa', x: 1600, y: 1150, major: true, plazaR: 252, ground: '#a3937d', labelDx: 0, labelDy: 24 },
  { id: 'porto', name: 'Porto Velho', x: 930, y: 1010, major: true, plazaR: 238, ground: '#948a77', labelDx: 2, labelDy: -24 },
  { id: 'pico', name: 'Pico do Farol', x: 2540, y: 1030, major: true, plazaR: 190, ground: '#8f9978', labelDx: 2, labelDy: 27 },
  { id: 'fazenda', name: 'Fazenda Sol', x: 720, y: 2220, major: true, plazaR: 215, ground: '#a98a60', labelDx: 0, labelDy: 27 },
  { id: 'central', name: 'Central Cinza', x: 1900, y: 1950, major: true, plazaR: 282, ground: '#858b88', labelDx: 4, labelDy: 25 },
  { id: 'lagoa', name: 'Lagoa Azul', x: 2720, y: 2410, major: true, plazaR: 208, ground: '#b29a73', labelDx: 0, labelDy: 27 },
  { id: 'campus', name: 'Campus Aurora', x: 1350, y: 2780, major: true, plazaR: 224, ground: '#b7a57f', labelDx: 0, labelDy: 25 },
  { id: 'mercado', name: 'Mercado Sul', x: 2200, y: 2880, major: true, plazaR: 222, ground: '#a9957b', labelDx: 0, labelDy: 26 },
  { id: 'postoNorte', name: 'Posto Norte', x: 1180, y: 1580, major: false, plazaR: 118, ground: '#a28c66', labelDx: 0, labelDy: 18 },
  { id: 'postoLeste', name: 'Posto Leste', x: 2520, y: 1560, major: false, plazaR: 118, ground: '#a28c66', labelDx: 0, labelDy: 18 },
  { id: 'postoOeste', name: 'Posto Oeste', x: 1630, y: 2530, major: false, plazaR: 118, ground: '#a28c66', labelDx: 0, labelDy: 18 },
];

// kind, roof e posição relativa ao centro da região.
const BUILDING_SPECS = {
  vila: [
    [-190, -150, 130, 92, 'house', '#c95f36'], [-20, -175, 118, 84, 'house', '#2f8c85'],
    [175, -150, 150, 100, 'house', '#e0c596'], [-225, 20, 112, 92, 'house', '#d6a13c'],
    [230, 10, 104, 110, 'house', '#2f8c85'], [-140, 160, 124, 84, 'house', '#556a73'],
    [70, 175, 156, 96, 'market', '#b9482f'], [235, 135, 100, 82, 'house', '#d6a13c'],
  ],
  porto: [
    [-125, -125, 200, 96, 'warehouse', '#3c6e78'], [95, -120, 170, 92, 'warehouse', '#b45c3e'],
    [-120, 85, 150, 72, 'warehouse', '#c19a4a'], [195, 10, 100, 70, 'house', '#d0c4a9'],
    [70, 70, 82, 34, 'container', '#d9632f'], [115, 118, 82, 34, 'container', '#2f8f8b'],
    [-35, 150, 82, 34, 'container', '#d7a637'], [225, 72, 76, 34, 'container', '#a34a3a'],
  ],
  pico: [
    [-125, -80, 84, 84, 'lighthouse', '#e8dfca'], [20, -95, 112, 82, 'cabin', '#2f8c85'],
    [-70, 85, 110, 82, 'cabin', '#c95f36'], [105, 75, 122, 86, 'cabin', '#d6a13c'],
    [-218, 30, 70, 70, 'tower', '#4b5c66'],
  ],
  fazenda: [
    [-150, -100, 190, 110, 'barn', '#b8442e'], [105, -125, 130, 90, 'house', '#e0c596'],
    [-15, 65, 60, 60, 'silo', '#d1c7b2'], [50, 65, 60, 60, 'silo', '#c2b8a3'],
    [175, 42, 100, 78, 'house', '#d6a13c'],
  ],
  central: [
    [-200, -140, 160, 125, 'tower', '#475b66'], [20, -165, 190, 105, 'warehouse', '#56656f'],
    [225, -110, 124, 140, 'tower', '#3f4f59'], [-210, 75, 148, 98, 'market', '#c1933f'],
    [15, 100, 200, 106, 'warehouse', '#b45c3e'], [230, 95, 110, 88, 'house', '#2f8c85'],
  ],
  lagoa: [
    [-15, -50, 122, 82, 'cabin', '#2f8c85'], [-200, 30, 110, 82, 'cabin', '#c95f36'],
    [170, 35, 130, 88, 'cabin', '#d6a13c'], [-90, 175, 112, 78, 'cabin', '#556a73'],
    [120, 165, 118, 82, 'house', '#e0c596'],
  ],
  mercado: [
    [-200, -115, 150, 92, 'market', '#c95f36'], [5, -140, 184, 92, 'market', '#d6a13c'],
    [-180, 55, 138, 90, 'warehouse', '#2f8c85'], [25, 55, 160, 98, 'market', '#e0c596'],
    [212, -30, 92, 96, 'market', '#556a73'],
  ],
  campus: [
    [-170, -120, 230, 92, 'school', '#d6a13c'], [95, -135, 180, 96, 'school', '#c95f36'],
    [-140, 65, 180, 96, 'school', '#4d6270'], [100, 90, 124, 84, 'house', '#2f8c85'],
    [212, -15, 100, 86, 'warehouse', '#b9482f'],
  ],
  postoNorte: [
    [-55, -35, 104, 78, 'house', '#2f8c85'], [65, 45, 112, 82, 'house', '#e0c596'],
  ],
  postoOeste: [
    [-65, -30, 106, 80, 'house', '#d6a13c'], [60, 35, 110, 82, 'house', '#c95f36'],
  ],
  postoLeste: [
    [-40, -42, 160, 90, 'warehouse', '#4d6270'], [95, 55, 100, 74, 'cabin', '#c95f36'],
  ],
};

const CRATE_OFFSETS = {
  vila: [[0, -48], [66, 34], [-42, 47], [-96, -12]],
  porto: [[-10, -22], [148, 40], [25, 58], [-190, 36]],
  pico: [[18, 12], [-160, 24]],
  fazenda: [[-25, -18], [38, -12], [-38, 170]],
  central: [[-22, -24], [80, -28], [-92, 8], [42, 36], [122, 12]],
  lagoa: [[20, 12], [-120, 30], [70, 128]],
  mercado: [[-30, -22], [68, 4], [-65, 150]],
  campus: [[-48, -8], [22, 0], [44, 52]],
  postoNorte: [[12, -2], [-86, 36]],
  postoOeste: [[0, 8], [18, 96]],
  postoLeste: [[36, 18], [-104, -10]],
};

const CENTER_LOOT = {
  vila: [[0, -36], [44, 12], [-48, 34], [100, 12], [-102, -22]],
  porto: [[-18, -30], [160, 26], [30, 34], [-150, -16], [60, -42]],
  pico: [[10, 6], [-55, -24], [32, 42], [150, 20]],
  fazenda: [[-22, -22], [38, 8], [-95, 62], [145, 34]],
  central: [[-12, -16], [54, -8], [-78, 22], [12, 44], [128, -8]],
  lagoa: [[12, 14], [-100, 35], [70, 125], [160, -10]],
  mercado: [[-32, -24], [70, 4], [-64, 148], [150, 40]],
  campus: [[-48, -8], [24, 4], [0, 48], [-195, 150]],
  postoNorte: [[0, 4], [-88, 36], [12, 96]],
  postoOeste: [[0, 8], [-26, 96], [18, 98]],
  postoLeste: [[34, 18], [-106, -8], [12, 100]],
};

const FIELDS = [
  // relativos à Fazenda Sol
  [-165, 202, 124, 178, '#d8b44b', '#b9922f'],
  [-30, 202, 124, 178, '#bdc65a', '#97a13f'],
  [105, 205, 118, 172, '#a4bd52', '#7f9940'],
];

const ROADS = [
  { w: 22, pts: [[1350, 2780], [1480, 2640], [1630, 2530], [1770, 2260], [1900, 1950]] },
  { w: 22, pts: [[1900, 1950], [1760, 1870], [1520, 1730], [1180, 1580]] },
  { w: 22, pts: [[1180, 1580], [1270, 1450], [1600, 1170], [1600, 1150]] },
  { w: 22, pts: [[1600, 1150], [1820, 1340], [2220, 1510], [2520, 1560], [2530, 1280], [2540, 1030]] },
  { w: 18, pts: [[1180, 1580], [960, 1600], [840, 1840], [760, 2060], [720, 2220]] },
  { w: 22, pts: [[720, 2220], [740, 1800], [830, 1440], [930, 1120], [930, 1010]] },
  { w: 22, pts: [[930, 1010], [1120, 1100], [1370, 1130], [1600, 1150]] },
  { w: 22, pts: [[1350, 2780], [1100, 2620], [890, 2470], [760, 2340], [720, 2220]] },
  { w: 22, pts: [[1900, 1950], [1720, 2230], [1630, 2530], [1470, 2670], [1350, 2780]] },
  { w: 22, pts: [[1900, 1950], [2010, 2230], [2080, 2500], [2160, 2720], [2200, 2880]] },
  { w: 18, pts: [[1630, 2530], [1810, 2650], [2020, 2760], [2200, 2880]] },
  { w: 18, pts: [[2200, 2880], [2360, 2770], [2500, 2660], [2670, 2550], [2720, 2410]] },
  { w: 18, pts: [[2520, 1560], [2780, 1520], [2720, 1810], [2710, 2050], [2720, 2330]] },
  { w: 18, pts: [[2520, 1560], [2620, 1330], [2680, 1150], [2540, 1030]] },
];

function distPointRect(x, y, r) {
  const dx = Math.max(r.x - x, 0, x - (r.x + r.w));
  const dy = Math.max(r.y - y, 0, y - (r.y + r.h));
  return Math.hypot(dx, dy);
}

function distPointSegment(px, py, ax, ay, bx, by) {
  const vx = bx - ax, vy = by - ay;
  const wx = px - ax, wy = py - ay;
  const len2 = vx * vx + vy * vy || 1;
  const t = Math.max(0, Math.min(1, (wx * vx + wy * vy) / len2));
  return Math.hypot(px - (ax + vx * t), py - (ay + vy * t));
}

function distRoads(roads, x, y) {
  let best = Infinity;
  for (const road of roads) {
    for (let i = 0; i < road.pts.length - 1; i++) {
      const a = road.pts[i], b = road.pts[i + 1];
      const d = distPointSegment(x, y, a[0], a[1], b[0], b[1]);
      if (d < best) best = d;
    }
  }
  return best;
}

function segmentIntersectsRect(x1, y1, x2, y2, r) {
  const dx = x2 - x1, dy = y2 - y1;
  let t0 = 0, t1 = 1;
  const p = [-dx, dx, -dy, dy];
  const q = [x1 - r.x, r.x + r.w - x1, y1 - r.y, r.y + r.h - y1];
  for (let i = 0; i < 4; i++) {
    if (p[i] === 0) {
      if (q[i] < 0) return false;
    } else {
      const t = q[i] / p[i];
      if (p[i] < 0) { if (t > t1) return false; if (t > t0) t0 = t; }
      else { if (t < t0) return false; if (t < t1) t1 = t; }
    }
  }
  return true;
}

function segmentIntersectsCircle(x1, y1, x2, y2, cx, cy, radius) {
  const dx = x2 - x1, dy = y2 - y1;
  const fx = x1 - cx, fy = y1 - cy;
  const a = dx * dx + dy * dy;
  if (a < 0.0001) return fx * fx + fy * fy <= radius * radius;
  const t = Math.max(0, Math.min(1, -(fx * dx + fy * dy) / a));
  const px = x1 + dx * t - cx, py = y1 + dy * t - cy;
  return px * px + py * py <= radius * radius;
}

export function createWorld(seed = 202701) {
  const rng = mulberry32(seed);
  const pois = POI_DEFS.map((p) => ({ ...p }));
  const poiById = Object.fromEntries(pois.map((p) => [p.id, p]));
  const lake = { x: 2700, y: 2140, rx: 180, ry: 120 };

  const isLand = (x, y, margin = 0) => {
    const dx = x - WORLD_CENTER, dy = y - WORLD_CENTER;
    const d = Math.hypot(dx, dy);
    return d < coastRadius(Math.atan2(dy, dx)) - margin;
  };
  const inLake = (x, y, pad = 0) => {
    const dx = (x - lake.x) / (lake.rx + pad), dy = (y - lake.y) / (lake.ry + pad);
    return dx * dx + dy * dy < 1;
  };

  const buildings = [];
  const rects = [];
  const crates = [];
  const roundCircles = []; // farol e silos (colisão + desenho)
  const circleObstacles = []; // roundCircles + pedras
  let idCounter = 1;

  for (const poi of pois) {
    for (const [dx, dy, w, h, kind, roof] of BUILDING_SPECS[poi.id]) {
      const round = kind === 'lighthouse' || kind === 'silo';
      const cx = poi.x + dx, cy = poi.y + dy;
      if (round) {
        const r = w / 2;
        const b = { id: idCounter++, poi: poi.id, kind, roof, cx, cy, x: cx - r, y: cy - r, w, h, r, round: true };
        buildings.push(b);
        roundCircles.push(b);
        circleObstacles.push({ x: cx, y: cy, r, kind, ref: b });
      } else {
        const b = { id: idCounter++, poi: poi.id, kind, roof, cx, cy, x: cx - w / 2, y: cy - h / 2, w, h, round: false };
        buildings.push(b);
        rects.push({ x: b.x, y: b.y, w: b.w, h: b.h, kind, ref: b });
      }
    }
  }

  // Caixotes: cobertura destrutível? Não: cobertura fixa e confiável.
  const overlapsAnyRect = (x, y, w, h, gap = 6) => rects.some((r) => x < r.x + r.w + gap && x + w + gap > r.x && y < r.y + r.h + gap && y + h + gap > r.y);
  for (const poi of pois) {
    for (const [ox, oy] of CRATE_OFFSETS[poi.id] || []) {
      const w = 36, h = 32;
      const x = poi.x + ox - w / 2, y = poi.y + oy - h / 2;
      if (isLand(x + w / 2, y + h / 2, 70) && !inLake(x + w, y + h, 24) && !overlapsAnyRect(x, y, w, h, 8)) {
        const crate = { x, y, w, h, cx: x + w / 2, cy: y + h / 2, kind: 'crate' };
        crates.push(crate);
        rects.push(crate);
      }
    }
  }

  const fields = [];
  const fazenda = poiById.fazenda;
  for (const [dx, dy, w, h, color, rowColor] of FIELDS) {
    fields.push({ x: fazenda.x + dx - w / 2, y: fazenda.y + dy - h / 2, w, h, color, rowColor });
  }

  const trees = [];
  const bushes = [];
  const rocks = [];

  const nearRound = (x, y, gap) => roundCircles.some((c) => Math.hypot(x - c.cx, y - c.cy) < c.r + gap);
  const nearPoi = (x, y, gap) => pois.some((p) => Math.hypot(x - p.x, y - p.y) < (p.major ? 172 : 108) + gap);
  const nearField = (x, y, gap) => fields.some((f) => distPointRect(x, y, f) < gap);
  const treeClear = (x, y, gap = 0) => {
    if (!isLand(x, y, 44 + gap) || inLake(x, y, 28 + gap)) return false;
    if (nearRound(x, y, 44 + gap)) return false;
    if (rects.some((r) => distPointRect(x, y, r) < 34 + gap)) return false;
    if (nearPoi(x, y, gap)) return false;
    if (nearField(x, y, 18 + gap)) return false;
    if (distRoads(ROADS, x, y) < 24 + gap) return false;
    return true;
  };

  let attempts = 0;
  while (trees.length < 142 && attempts++ < 4000) {
    const x = 260 + rng() * 3080, y = 260 + rng() * 3080;
    if (!treeClear(x, y)) continue;
    if (trees.some((t) => Math.hypot(t.x - x, t.y - y) < 62)) continue;
    const palm = rng() < 0.4;
    trees.push({
      x, y, type: palm ? 'palm' : 'leafy', r: palm ? 36 + rng() * 8 : 33 + rng() * 11,
      tone: Math.floor(rng() * 3), seed: rng() * 10, trunkR: 12,
    });
  }

  attempts = 0;
  while (bushes.length < 78 && attempts++ < 1200) {
    const x = 300 + rng() * 3000, y = 300 + rng() * 3000;
    if (!isLand(x, y, 50) || inLake(x, y, 26)) continue;
    if (nearRound(x, y, 22) || rects.some((r) => distPointRect(x, y, r) < 22)) continue;
    if (nearPoi(x, y, -12)) continue;
    if (distRoads(ROADS, x, y) < 18) continue;
    if (bushes.some((b) => Math.hypot(b.x - x, b.y - y) < 26)) continue;
    bushes.push({ x, y, r: 12 + rng() * 8, tone: Math.floor(rng() * 3), seed: rng() * 10 });
  }

  attempts = 0;
  while (rocks.length < 20 && attempts++ < 900) {
    const x = 350 + rng() * 2900, y = 350 + rng() * 2900;
    if (!isLand(x, y, 46) || inLake(x, y, 22)) continue;
    if (nearRound(x, y, 34) || rects.some((r) => distPointRect(x, y, r) < 34)) continue;
    if (nearPoi(x, y, -20) || distRoads(ROADS, x, y) < 28) continue;
    if (rocks.some((r) => Math.hypot(r.x - x, r.y - y) < 80)) continue;
    if (trees.some((t) => Math.hypot(t.x - x, t.y - y) < 52)) continue;
    const rock = { x, y, r: 15 + rng() * 8, seed: rng() * 10 };
    rocks.push(rock);
    circleObstacles.push({ x, y, r: rock.r * 0.85, kind: 'rock', ref: rock });
  }

  const canStand = (x, y, r = 15) => {
    if (!isLand(x, y, r + 8)) return false;
    if (inLake(x, y, r + 8)) return false;
    for (let i = 0; i < rects.length; i++) {
      const q = rects[i];
      if (x + r > q.x && x - r < q.x + q.w && y + r > q.y && y - r < q.y + q.h) return false;
    }
    for (let i = 0; i < circleObstacles.length; i++) {
      const c = circleObstacles[i];
      const dx = x - c.x, dy = y - c.y, rr = r + c.r;
      if (dx * dx + dy * dy < rr * rr) return false;
    }
    for (let i = 0; i < trees.length; i++) {
      const t = trees[i];
      const dx = x - t.x, dy = y - t.y, rr = r + t.trunkR;
      if (dx * dx + dy * dy < rr * rr) return false;
    }
    return true;
  };

  const findFreeSpot = (cx, cy, r = 16, maxOffset = 120, random = rng, minDist = 0, px = 0, py = 0) => {
    for (let i = 0; i < 70; i++) {
      const a = random() * Math.PI * 2;
      const d = maxOffset * Math.sqrt(random());
      const x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d;
      if (!canStand(x, y, r)) continue;
      if (minDist > 0 && Math.hypot(x - px, y - py) < minDist) continue;
      return { x, y };
    }
    return null;
  };

  const segmentBlocked = (x1, y1, x2, y2) => {
    for (let i = 0; i < rects.length; i++) {
      if (segmentIntersectsRect(x1, y1, x2, y2, rects[i])) return true;
    }
    for (let i = 0; i < circleObstacles.length; i++) {
      const c = circleObstacles[i];
      if (segmentIntersectsCircle(x1, y1, x2, y2, c.x, c.y, c.r)) return true;
    }
    return false;
  };

  const hasLOS = (x1, y1, x2, y2) => !segmentBlocked(x1, y1, x2, y2);

  // Pontos de saque: ao redor das construções e nas praças.
  const lootSpots = [];
  const commitSpot = (tx, ty, spread = 64) => {
    for (let i = 0; i < 34; i++) {
      const a = rng() * Math.PI * 2;
      const d = spread * Math.sqrt(rng());
      const x = tx + Math.cos(a) * d, y = ty + Math.sin(a) * d;
      if (!canStand(x, y, 19)) continue;
      if (lootSpots.some((s) => Math.hypot(s.x - x, s.y - y) < 44)) continue;
      lootSpots.push({ x, y, poi: '', major: false });
      return true;
    }
    return false;
  };

  for (const poi of pois) {
    const offsets = CENTER_LOOT[poi.id] || [[0, 0], [40, 30]];
    for (const [ox, oy] of offsets) {
      const idx = lootSpots.length;
      if (commitSpot(poi.x + ox, poi.y + oy, 46) && lootSpots[idx]) {
        lootSpots[idx].poi = poi.id;
        lootSpots[idx].major = poi.major;
      }
    }
  }
  for (const b of buildings) {
    const poi = poiById[b.poi];
    let placed = 0;
    for (let k = 0; k < 4 && placed < (b.kind === 'container' ? 1 : 2); k++) {
      const a = Math.atan2(b.cy - poi.y, b.cx - poi.x) + Math.PI + (rng() - 0.5) * 2.6;
      const half = b.round ? b.r : Math.abs(Math.cos(a)) * b.w / 2 + Math.abs(Math.sin(a)) * b.h / 2;
      const dist = half + 34 + rng() * 24;
      const tx = b.cx + Math.cos(a) * dist, ty = b.cy + Math.sin(a) * dist;
      const idx = lootSpots.length;
      if (commitSpot(tx, ty, 30) && lootSpots[idx]) {
        lootSpots[idx].poi = b.poi;
        lootSpots[idx].major = poi.major;
        placed++;
      }
    }
  }
  for (const crate of crates) {
    const poi = poiById[(pois.find((p) => Math.hypot(p.x - crate.cx, p.y - crate.cy) < 360) || {}).id || 'vila'];
    const idx = lootSpots.length;
    if (commitSpot(crate.cx + 36, crate.cy + 24, 42) && lootSpots[idx]) {
      lootSpots[idx].poi = poi.id;
      lootSpots[idx].major = poi.major;
    }
  }

  // Garante que cada construção tenha pelo menos um ponto de saque por perto.
  for (const b of buildings) {
    const near = lootSpots.some((s) => Math.hypot(s.x - b.cx, s.y - b.cy) < (b.round ? b.r : Math.max(b.w, b.h) * 0.75) + 95);
    if (!near) {
      const poi = poiById[b.poi];
      const idx = lootSpots.length;
      if (commitSpot(b.cx + 48, b.cy + 48, 60) && lootSpots[idx]) {
        lootSpots[idx].poi = b.poi;
        lootSpots[idx].major = poi.major;
      }
    }
  }

  const world = {
    seed, size: WORLD_SIZE, center: WORLD_CENTER, pois, poiById, lake, buildings, rects, crates, roundCircles,
    circleObstacles, trees, bushes, rocks, fields, roads: ROADS, lootSpots,
    coastRadius, coastPolygon, isLand, inLake, canStand, findFreeSpot, segmentBlocked, hasLOS,
    canvas: null, miniBase: null, _ready: false,
    ensureCanvas() {
      if (this._ready) return this;
      buildWorldCanvas(this);
      this._ready = true;
      return this;
    },
  };
  return world;
}

// ---------------------------------------------------------------------------
// Pré-renderização do terreno (1800 x 1800, metade das dimensões do mundo).
// ---------------------------------------------------------------------------
function buildWorldCanvas(world) {
  const canvas = document.createElement('canvas');
  canvas.width = 1800; canvas.height = 1800;
  const ctx = canvas.getContext('2d');
  const S = 0.5;
  const C = WORLD_CENTER;
  const rng = mulberry32(world.seed + 99);
  ctx.setTransform(S, 0, 0, S, 0, 0);

  // Oceano
  const ocean = ctx.createLinearGradient(0, 0, 3600, 3600);
  ocean.addColorStop(0, '#0a4052'); ocean.addColorStop(0.5, '#0d5a68'); ocean.addColorStop(1, '#0f6872');
  ctx.fillStyle = ocean; ctx.fillRect(0, 0, 3600, 3600);

  // Ondas do oceano
  ctx.lineCap = 'round';
  for (let i = 0; i < 320; i++) {
    const x = rng() * 3600, y = rng() * 3600;
    if (world.isLand(x, y, -70)) continue;
    const w = 18 + rng() * 46;
    ctx.strokeStyle = rng() < 0.5 ? 'rgba(160,233,224,0.20)' : 'rgba(5,40,52,0.22)';
    ctx.lineWidth = 2 + rng() * 2;
    ctx.beginPath();
    ctx.moveTo(x - w / 2, y);
    ctx.quadraticCurveTo(x, y - 8 - rng() * 5, x + w / 2, y);
    ctx.stroke();
  }

  // Faixas de profundidade, areia e terra
  const rings = [
    [128, '#1a7b82'], [94, '#2f9c98'], [64, '#5cbcb0'], [48, '#89d2c2'],
    [42, '#e6c88f'], [33, '#caa56a'], [0, '#557f40'],
  ];
  for (const [extra, color] of rings) {
    tracePoly(ctx, coastPolygon(extra));
    ctx.fillStyle = color; ctx.fill();
  }
  // brilho úmido na areia
  tracePoly(ctx, coastPolygon(13));
  ctx.strokeStyle = 'rgba(255,247,220,0.30)'; ctx.lineWidth = 5; ctx.stroke();

  const land = coastPolygon(0);
  const grassTones = ['#5f8e47', '#4c763a', '#69994f', '#456d3b', '#73a156'];
  ctx.save();
  tracePoly(ctx, land); ctx.clip();
  // manchas de vegetação
  for (let i = 0; i < 95; i++) {
    const a = rng() * Math.PI * 2, d = Math.sqrt(rng()) * 1520;
    const x = C + Math.cos(a) * d, y = C + Math.sin(a) * d;
    ctx.fillStyle = grassTones[Math.floor(rng() * grassTones.length)];
    ctx.globalAlpha = 0.2 + rng() * 0.14;
    ctx.beginPath();
    ctx.ellipse(x, y, 110 + rng() * 260, 70 + rng() * 170, rng() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Planalto do Pico do Farol
  const hill = { x: 2540, y: 1030 };
  for (const [rad, color] of [[365, 'rgba(54,96,54,0.42)'], [272, 'rgba(75,117,61,0.48)'], [184, 'rgba(97,132,71,0.46)'], [104, 'rgba(124,146,84,0.5)']]) {
    ctx.beginPath();
    for (let i = 0; i <= 28; i++) {
      const a = (i / 28) * Math.PI * 2;
      const rr = rad * (1 + Math.sin(a * 3 + rad) * 0.07 + Math.sin(a * 5 + 1) * 0.04);
      const x = hill.x + Math.cos(a) * rr, y = hill.y + Math.sin(a) * rr * 0.88;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.closePath(); ctx.fillStyle = color; ctx.fill();
    ctx.strokeStyle = 'rgba(30,62,38,0.18)'; ctx.lineWidth = 5; ctx.stroke();
  }
  // Colina suave perto do Campus
  for (const [rad, color] of [[250, 'rgba(63,105,56,0.28)'], [140, 'rgba(95,130,70,0.25)']]) {
    ctx.beginPath();
    ctx.ellipse(1040, 2980, rad * 1.25, rad * 0.8, -0.3, 0, Math.PI * 2);
    ctx.fillStyle = color; ctx.fill();
  }

  // Tufos de grama e flores
  for (let i = 0; i < 620; i++) {
    const a = rng() * Math.PI * 2, d = Math.sqrt(rng()) * 1560;
    const x = C + Math.cos(a) * d, y = C + Math.sin(a) * d;
    if (!world.isLand(x, y, 22)) continue;
    if (rng() < 0.22) {
      ctx.fillStyle = ['#f6dd8c', '#ffe9b0', '#ffb74d', '#f4f1e8', '#ff8e6e'][Math.floor(rng() * 5)];
      ctx.globalAlpha = 0.72;
      ctx.beginPath(); ctx.arc(x, y, 2.6 + rng() * 2, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
    } else {
      ctx.strokeStyle = rng() < 0.5 ? 'rgba(33,78,39,0.35)' : 'rgba(144,186,96,0.35)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(x, y); ctx.lineTo(x - 5, y - 11);
      ctx.moveTo(x + 2, y); ctx.lineTo(x + 2, y - 14);
      ctx.moveTo(x + 4, y); ctx.lineTo(x + 9, y - 9);
      ctx.stroke();
    }
  }
  ctx.restore();

  // Lagoa Azul
  const { lake } = world;
  ctx.save();
  ctx.beginPath(); ctx.ellipse(lake.x, lake.y, lake.rx + 30, lake.ry + 30, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#d8bb7e'; ctx.fill();
  ctx.beginPath(); ctx.ellipse(lake.x, lake.y, lake.rx + 17, lake.ry + 17, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#c4a067'; ctx.fill();
  const lakeGrad = ctx.createRadialGradient(lake.x - 40, lake.y - 30, 10, lake.x, lake.y, lake.rx + 20);
  lakeGrad.addColorStop(0, '#41b4bd'); lakeGrad.addColorStop(0.55, '#1d8796'); lakeGrad.addColorStop(1, '#0f6075');
  ctx.beginPath(); ctx.ellipse(lake.x, lake.y, lake.rx, lake.ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = lakeGrad; ctx.fill();
  ctx.strokeStyle = 'rgba(6,50,64,0.5)'; ctx.lineWidth = 5; ctx.stroke();
  // ondas e vitórias-régias
  ctx.strokeStyle = 'rgba(190,244,238,0.38)'; ctx.lineWidth = 3.5; ctx.lineCap = 'round';
  for (let i = 0; i < 12; i++) {
    const a = rng() * Math.PI * 2, d = Math.sqrt(rng()) * 0.72;
    const x = lake.x + Math.cos(a) * d * lake.rx, y = lake.y + Math.sin(a) * d * lake.ry;
    const w = 14 + rng() * 24;
    ctx.beginPath(); ctx.moveTo(x - w, y); ctx.quadraticCurveTo(x, y - 5, x + w, y); ctx.stroke();
  }
  for (let i = 0; i < 9; i++) {
    const a = rng() * Math.PI * 2, d = 0.35 + rng() * 0.45;
    const x = lake.x + Math.cos(a) * d * lake.rx, y = lake.y + Math.sin(a) * d * lake.ry;
    ctx.fillStyle = '#3f8d4b';
    ctx.beginPath(); ctx.arc(x, y, 9 + rng() * 6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.beginPath(); ctx.arc(x - 3, y - 3, 4, 0, Math.PI * 2); ctx.fill();
  }
  // pequeno píer ao sul
  ctx.save();
  ctx.translate(lake.x - 18, lake.y + lake.ry - 34);
  ctx.rotate(0.06);
  ctx.fillStyle = '#5f4a34'; ctx.fillRect(-13, 0, 26, 86);
  ctx.fillStyle = '#8d6e4d'; for (let i = 0; i < 8; i++) ctx.fillRect(-13, 4 + i * 10, 26, 7);
  ctx.fillStyle = '#493827'; ctx.fillRect(-17, 0, 5, 86); ctx.fillRect(12, 0, 5, 86);
  ctx.restore();
  ctx.restore();

  // Plantações da Fazenda Sol
  for (const f of world.fields) {
    ctx.save();
    ctx.beginPath(); ctx.roundRect(f.x, f.y, f.w, f.h, 10); ctx.clip();
    ctx.fillStyle = f.color; ctx.fillRect(f.x, f.y, f.w, f.h);
    ctx.strokeStyle = f.rowColor; ctx.lineWidth = 6; ctx.lineCap = 'round';
    for (let y = f.y + 12; y < f.y + f.h; y += 17) {
      ctx.beginPath(); ctx.moveTo(f.x + 8, y); ctx.lineTo(f.x + f.w - 8, y); ctx.stroke();
    }
    ctx.restore();
    ctx.strokeStyle = 'rgba(74,57,35,0.45)'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.roundRect(f.x, f.y, f.w, f.h, 10); ctx.stroke();
  }

  // Praças e pátios
  ctx.save();
  tracePoly(ctx, land); ctx.clip();
  for (const poi of world.pois) {
    ctx.beginPath();
    ctx.ellipse(poi.x, poi.y, poi.plazaR, poi.plazaR * 0.94, 0, 0, Math.PI * 2);
    ctx.fillStyle = poi.ground; ctx.fill();
    ctx.globalAlpha = 0.45;
    ctx.beginPath(); ctx.ellipse(poi.x, poi.y, poi.plazaR * 0.74, poi.plazaR * 0.69, 0, 0, Math.PI * 2);
    ctx.fillStyle = poi.major ? '#b5a68d' : '#ad9772'; ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = 'rgba(38,31,24,0.22)'; ctx.lineWidth = 5;
    ctx.stroke();
    // pedras / paralelepípedos
    ctx.fillStyle = 'rgba(46,39,31,0.16)';
    const count = poi.major ? 28 : 8;
    for (let i = 0; i < count; i++) {
      const a = rng() * Math.PI * 2, d = Math.sqrt(rng()) * poi.plazaR * 0.68;
      const x = poi.x + Math.cos(a) * d, y = poi.y + Math.sin(a) * d * 0.94;
      ctx.beginPath(); ctx.ellipse(x, y, 7 + rng() * 8, 4 + rng() * 5, rng() * 3, 0, Math.PI * 2); ctx.fill();
    }
    if (poi.id === 'central') {
      // faixas de concreto
      ctx.strokeStyle = 'rgba(238,235,220,0.22)'; ctx.lineWidth = 5;
      for (let k = -2; k <= 2; k++) {
        ctx.beginPath(); ctx.moveTo(poi.x - 150, poi.y + k * 38); ctx.lineTo(poi.x - 30, poi.y + k * 38); ctx.stroke();
      }
    }
    if (poi.id === 'porto') {
      ctx.strokeStyle = 'rgba(245,214,120,0.42)'; ctx.lineWidth = 4;
      for (let k = 0; k < 4; k++) {
        ctx.beginPath(); ctx.moveTo(poi.x + 92 + k * 22, poi.y - 26); ctx.lineTo(poi.x + 92 + k * 22, poi.y + 20); ctx.stroke();
      }
    }
  }

  // Estradas
  for (const pass of ['shadow', 'fill', 'line']) {
    for (const road of world.roads) {
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.beginPath();
      traceSmooth(ctx, road.pts);
      if (pass === 'shadow') { ctx.strokeStyle = 'rgba(45,37,27,0.30)'; ctx.lineWidth = road.w + 10; ctx.stroke(); }
      else if (pass === 'fill') { ctx.strokeStyle = road.w > 19 ? '#cdba93' : '#c4b188'; ctx.lineWidth = road.w; ctx.stroke(); }
      else {
        ctx.strokeStyle = road.w > 19 ? 'rgba(255,246,220,0.44)' : 'rgba(98,77,48,0.22)';
        ctx.lineWidth = road.w > 19 ? 2.6 : 3;
        ctx.setLineDash(road.w > 19 ? [22, 26] : [10, 18]);
        ctx.stroke(); ctx.setLineDash([]);
      }
    }
  }
  ctx.restore(); // fim do clip da ilha

  // Cercas e detalhes do campus / fazenda
  ctx.save(); tracePoly(ctx, land); ctx.clip();
  // linha do campo de futebol improvisado no Campus
  ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 4;
  ctx.strokeRect(1274, 2715, 140, 62);
  ctx.beginPath(); ctx.moveTo(1344, 2715); ctx.lineTo(1344, 2777); ctx.stroke();
  ctx.beginPath(); ctx.arc(1344, 2746, 17, 0, Math.PI * 2); ctx.stroke();
  // cais de madeira no Porto Velho (visual)
  ctx.fillStyle = '#8a6b4a'; ctx.fillRect(1008, 1062, 88, 14);
  ctx.fillStyle = '#5f4932'; for (let i = 0; i < 8; i++) ctx.fillRect(1010 + i * 11, 1062, 3, 14);
  ctx.restore();

  // Borda externa suave (dá profundidade ao oceano)
  const edge = ctx.createRadialGradient(C, C, 1300, C, C, 2550);
  edge.addColorStop(0, 'rgba(0,0,0,0)'); edge.addColorStop(1, 'rgba(0,18,30,0.38)');
  ctx.fillStyle = edge; ctx.fillRect(0, 0, 3600, 3600);

  world.canvas = canvas;
}

function traceSmooth(ctx, pts) {
  ctx.moveTo(pts[0][0], pts[0][1]);
  if (pts.length === 2) { ctx.lineTo(pts[1][0], pts[1][1]); return; }
  for (let i = 1; i < pts.length - 1; i++) {
    const xc = (pts[i][0] + pts[i + 1][0]) / 2;
    const yc = (pts[i][1] + pts[i + 1][1]) / 2;
    ctx.quadraticCurveTo(pts[i][0], pts[i][1], xc, yc);
  }
  ctx.lineTo(pts[pts.length - 1][0], pts[pts.length - 1][1]);
}

export function moveCircle(world, x, y, dx, dy, r = 15) {
  let nx = x + dx, ny = y + dy;
  if (world.canStand(nx, ny, r)) return { x: nx, y: ny, hit: false };
  let moved = false;
  if (world.canStand(x + dx, y, r)) { nx = x + dx; ny = y; moved = true; }
  else nx = x;
  if (world.canStand(nx, y + dy, r)) { ny = y + dy; moved = true; }
  return { x: nx, y: ny, hit: !moved };
}

export function rotateToward(current, target, maxStep) {
  let diff = target - current;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  if (Math.abs(diff) <= maxStep) return target;
  return current + Math.sign(diff) * maxStep;
}

export function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}
