// Camada estática do mapa: terreno pré-renderizado + construções, árvores, arbustos, rochas e caixotes.
// Tudo é desenhado uma única vez em um canvas 1800x1800 (escala 0.5 do mundo) e reutilizado no jogo e no minimapa.

const TAU = Math.PI * 2;

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function drawBuildingShadow(ctx, b) {
  ctx.fillStyle = 'rgba(6,14,11,0.16)';
  if (b.round) {
    ctx.beginPath(); ctx.ellipse(b.cx + 16, b.cy + 20, b.r * 1.04, b.r, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(6,14,11,0.26)';
    ctx.beginPath(); ctx.ellipse(b.cx + 9, b.cy + 11, b.r * 1.03, b.r, 0, 0, TAU); ctx.fill();
  } else {
    rr(ctx, b.x + 15, b.y + 19, b.w, b.h, 8); ctx.fill();
    ctx.fillStyle = 'rgba(6,14,11,0.28)';
    rr(ctx, b.x + 8, b.y + 10, b.w, b.h, 6); ctx.fill();
  }
}

function drawRoundBuilding(ctx, b) {
  const { cx, cy, r, roof, kind } = b;
  ctx.save();
  // aro externo
  ctx.beginPath(); ctx.arc(cx, cy, r + 3, 0, TAU);
  ctx.fillStyle = '#2f241b'; ctx.fill();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU);
  ctx.fillStyle = roof; ctx.fill();
  const g = ctx.createRadialGradient(cx - r * 0.4, cy - r * 0.45, r * 0.1, cx, cy, r);
  g.addColorStop(0, 'rgba(255,255,255,0.32)'); g.addColorStop(0.55, 'rgba(255,255,255,0.03)'); g.addColorStop(1, 'rgba(0,0,0,0.32)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.fill();
  ctx.strokeStyle = 'rgba(30,22,15,0.32)'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(cx, cy, r * 0.78, 0, TAU); ctx.stroke();
  if (kind === 'lighthouse') {
    // faixa laranja e cúpula de vidro
    ctx.strokeStyle = '#e2712c'; ctx.lineWidth = Math.max(5, r * 0.14);
    ctx.beginPath(); ctx.arc(cx, cy, r * 0.6, 0, TAU); ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, cy, r * 0.34, 0, TAU);
    ctx.fillStyle = '#21353d'; ctx.fill();
    ctx.strokeStyle = '#9fd8de'; ctx.lineWidth = 3; ctx.stroke();
    ctx.beginPath(); ctx.arc(cx - r * 0.1, cy - r * 0.1, r * 0.13, 0, TAU);
    ctx.fillStyle = '#ffe9a8'; ctx.fill();
  } else {
    // silo: gomos radiais e tampa
    ctx.strokeStyle = 'rgba(60,50,38,0.3)'; ctx.lineWidth = 2.5;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU + 0.3;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * r * 0.3, cy + Math.sin(a) * r * 0.3);
      ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
      ctx.stroke();
    }
    ctx.beginPath(); ctx.arc(cx, cy, r * 0.3, 0, TAU);
    ctx.fillStyle = '#9c927f'; ctx.fill();
    ctx.strokeStyle = 'rgba(40,32,24,0.4)'; ctx.lineWidth = 2; ctx.stroke();
  }
  ctx.restore();
}

function drawBuilding(ctx, b) {
  if (b.round) return drawRoundBuilding(ctx, b);
  const { x, y, w, h, roof, kind } = b;
  const horiz = w >= h;
  const long = horiz ? w : h;
  const short = horiz ? h : w;

  // beirada / calha
  ctx.fillStyle = '#33261b';
  rr(ctx, x - 3.5, y - 3.5, w + 7, h + 7, 8); ctx.fill();
  // telhado
  ctx.fillStyle = roof;
  rr(ctx, x, y, w, h, 5); ctx.fill();

  ctx.save();
  rr(ctx, x, y, w, h, 5); ctx.clip();
  const g = ctx.createLinearGradient(x, y, x + w, y + h);
  g.addColorStop(0, 'rgba(255,255,255,0.22)'); g.addColorStop(0.45, 'rgba(255,255,255,0.02)'); g.addColorStop(1, 'rgba(0,0,0,0.28)');
  ctx.fillStyle = g; ctx.fillRect(x, y, w, h);

  // duas águas
  ctx.fillStyle = 'rgba(0,0,0,0.10)';
  if (horiz) ctx.fillRect(x, y + h / 2, w, h / 2);
  else ctx.fillRect(x + w / 2, y, w / 2, h);

  // emendas / telhas
  ctx.strokeStyle = 'rgba(30,22,15,0.16)'; ctx.lineWidth = 1.6;
  const step = kind === 'container' ? 9 : 18;
  if (horiz) {
    for (let yy = y + step; yy < y + h - 4; yy += step) {
      ctx.beginPath(); ctx.moveTo(x + 4, yy); ctx.lineTo(x + w - 4, yy); ctx.stroke();
    }
  } else {
    for (let xx = x + step; xx < x + w - 4; xx += step) {
      ctx.beginPath(); ctx.moveTo(xx, y + 4); ctx.lineTo(xx, y + h - 4); ctx.stroke();
    }
  }

  // cumeeira
  ctx.strokeStyle = 'rgba(255,255,255,0.26)'; ctx.lineWidth = 4.5; ctx.lineCap = 'round';
  ctx.beginPath();
  if (horiz) { ctx.moveTo(x + 7, y + h / 2); ctx.lineTo(x + w - 7, y + h / 2); }
  else { ctx.moveTo(x + w / 2, y + 7); ctx.lineTo(x + w / 2, y + h - 7); }
  ctx.stroke();
  ctx.strokeStyle = 'rgba(0,0,0,0.26)'; ctx.lineWidth = 2.5;
  ctx.beginPath();
  if (horiz) { ctx.moveTo(x + 7, y + h / 2 + 4); ctx.lineTo(x + w - 7, y + h / 2 + 4); }
  else { ctx.moveTo(x + w / 2 + 4, y + 7); ctx.lineTo(x + w / 2 + 4, y + h - 7); }
  ctx.stroke();

  // detalhes por tipo
  if (kind === 'house' || kind === 'cabin') {
    // chaminé
    ctx.fillStyle = 'rgba(20,14,10,0.55)';
    rr(ctx, x + w * 0.16, y + h * 0.14, 14, 14, 3); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.2)';
    rr(ctx, x + w * 0.16 + 2, y + h * 0.14 + 2, 6, 5, 2); ctx.fill();
    // claraboia
    ctx.fillStyle = 'rgba(150,215,225,0.55)';
    rr(ctx, x + w * 0.6, y + h * 0.24, 20, 14, 3); ctx.fill();
    ctx.strokeStyle = 'rgba(20,30,35,0.45)'; ctx.lineWidth = 2; ctx.strokeRect(x + w * 0.6, y + h * 0.24, 20, 14);
  } else if (kind === 'barn') {
    ctx.strokeStyle = 'rgba(255,240,215,0.4)'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x + 10, y + 8); ctx.lineTo(x + w - 10, y + h - 8);
    ctx.moveTo(x + w - 10, y + 8); ctx.lineTo(x + 10, y + h - 8);
    ctx.stroke();
  } else if (kind === 'container') {
    ctx.strokeStyle = 'rgba(255,255,255,0.18)'; ctx.lineWidth = 2;
    ctx.strokeRect(x + 5, y + 5, w - 10, h - 10);
  } else if (kind === 'tower' || kind === 'warehouse' || kind === 'school' || kind === 'market') {
    // claraboias / equipamentos no topo
    ctx.fillStyle = 'rgba(190,225,230,0.4)';
    const n = Math.max(2, Math.floor(short / 40));
    for (let i = 0; i < n; i++) {
      if (horiz) rr(ctx, x + w * 0.22 + i * 30, y + short * 0.2, 18, 10, 2);
      else rr(ctx, x + short * 0.2, y + h * 0.22 + i * 30, 10, 18, 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(20,16,12,0.45)';
    rr(ctx, x + w - 34, y + h - 30, 18, 16, 3); ctx.fill();
    ctx.fillStyle = kind === 'market' ? '#e8b04a' : '#ff7a1f';
    ctx.beginPath(); ctx.arc(x + w - 25, y + h - 22, 3.2, 0, TAU); ctx.fill();
  }

  // contorno
  ctx.strokeStyle = 'rgba(24,17,11,0.5)'; ctx.lineWidth = 3;
  rr(ctx, x, y, w, h, 5); ctx.stroke();
  ctx.restore();
}

function drawTreeShadow(ctx, t) {
  ctx.fillStyle = 'rgba(7,20,12,0.26)';
  ctx.beginPath();
  ctx.ellipse(t.x + 9, t.y + 10, t.r * (t.type === 'palm' ? 1.15 : 0.98), t.r * 0.82, 0.4, 0, TAU);
  ctx.fill();
}

function drawTree(ctx, t) {
  ctx.save();
  ctx.translate(t.x, t.y);
  if (t.type === 'palm') {
    // tronco
    ctx.fillStyle = '#4d3520';
    ctx.beginPath(); ctx.arc(0, 0, 8.5, 0, TAU); ctx.fill();
    ctx.fillStyle = '#7b5835';
    ctx.beginPath(); ctx.arc(-1, -1, 5.5, 0, TAU); ctx.fill();
    const greens = ['#2f7647', '#3f8f55', '#276139'];
    const n = 8;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + t.seed;
      const len = t.r * (1.18 + 0.22 * Math.sin(t.seed * 3 + i * 1.7));
      ctx.save();
      ctx.rotate(a);
      ctx.beginPath();
      ctx.moveTo(4, 0);
      ctx.quadraticCurveTo(len * 0.52, -len * 0.30, len, 0);
      ctx.quadraticCurveTo(len * 0.50, len * 0.2, 4, 0);
      ctx.fillStyle = greens[i % 3]; ctx.fill();
      ctx.strokeStyle = 'rgba(10,36,22,0.4)'; ctx.lineWidth = 1.6; ctx.stroke();
      ctx.strokeStyle = 'rgba(170,225,160,0.28)'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(8, 0); ctx.lineTo(len * 0.86, 0); ctx.stroke();
      ctx.restore();
    }
    ctx.fillStyle = '#a67a45';
    ctx.beginPath(); ctx.arc(0, 0, 4.2, 0, TAU); ctx.fill();
    ctx.fillStyle = '#e0b06c';
    ctx.beginPath(); ctx.arc(-1.2, -1.2, 1.8, 0, TAU); ctx.fill();
  } else {
    const palettes = [
      ['#27582f', '#35733c', '#4a924c', '#6bb062'],
      ['#234f2c', '#306838', '#438347', '#5fa25a'],
      ['#2b6034', '#3d7d43', '#559d54', '#77b96d'],
    ];
    const g = palettes[t.tone % 3];
    const r = t.r;
    // copa em lobos
    const lobes = 6;
    ctx.fillStyle = g[0];
    ctx.beginPath(); ctx.arc(0, 0, r * 0.82, 0, TAU); ctx.fill();
    for (let i = 0; i < lobes; i++) {
      const a = (i / lobes) * TAU + t.seed;
      const d = r * (0.44 + 0.08 * Math.sin(t.seed + i * 2.1));
      ctx.beginPath();
      ctx.arc(Math.cos(a) * d, Math.sin(a) * d, r * (0.42 + 0.10 * Math.cos(t.seed * 2 + i)), 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = g[1];
    for (let i = 0; i < lobes; i++) {
      const a = (i / lobes) * TAU + t.seed + 0.45;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * r * 0.36 - 2, Math.sin(a) * r * 0.36 - 2, r * 0.36, 0, TAU); ctx.fill();
    }
    ctx.fillStyle = g[2];
    ctx.beginPath(); ctx.arc(-r * 0.22, -r * 0.26, r * 0.44, 0, TAU); ctx.fill();
    ctx.fillStyle = g[3];
    ctx.globalAlpha = 0.75;
    ctx.beginPath(); ctx.arc(-r * 0.32, -r * 0.36, r * 0.2, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(r * 0.08, -r * 0.42, r * 0.12, 0, TAU); ctx.fill();
    ctx.globalAlpha = 0.2;
    ctx.fillStyle = '#04160c';
    ctx.beginPath(); ctx.arc(r * 0.2, r * 0.28, r * 0.46, 0, TAU); ctx.fill();
    ctx.globalAlpha = 1;
    // tronco visível na base
    ctx.fillStyle = '#4f3823';
    ctx.beginPath(); ctx.arc(0, r * 0.5, 5.5, 0, TAU); ctx.fill();
  }
  ctx.restore();
}

function drawBush(ctx, b) {
  const palettes = [
    ['#2c6335', '#3f8246', '#5aa35a'],
    ['#275a31', '#38763f', '#4f9752'],
    ['#336b39', '#488b4b', '#65ab61'],
  ];
  const g = palettes[b.tone % 3];
  const r = b.r;
  ctx.save(); ctx.translate(b.x, b.y);
  ctx.fillStyle = g[0];
  for (const [dx, dy, k] of [[-0.55, 0.1, 0.72], [0.5, 0.12, 0.68], [0, -0.28, 0.8], [0.05, 0.3, 0.7]]) {
    ctx.beginPath(); ctx.arc(dx * r, dy * r, r * k, 0, TAU); ctx.fill();
  }
  ctx.fillStyle = g[1];
  ctx.beginPath(); ctx.arc(-r * 0.25, -r * 0.22, r * 0.52, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.arc(r * 0.28, -r * 0.12, r * 0.42, 0, TAU); ctx.fill();
  ctx.fillStyle = g[2]; ctx.globalAlpha = 0.8;
  ctx.beginPath(); ctx.arc(-r * 0.34, -r * 0.34, r * 0.2, 0, TAU); ctx.fill();
  ctx.globalAlpha = 1;
  if (b.seed > 6.4) {
    ctx.fillStyle = ['#ffd166', '#ff8f6b', '#f5f0e0'][Math.floor(b.seed) % 3];
    for (let i = 0; i < 3; i++) {
      const a = b.seed + i * 2.1;
      ctx.beginPath(); ctx.arc(Math.cos(a) * r * 0.45, Math.sin(a) * r * 0.4, 2.2, 0, TAU); ctx.fill();
    }
  }
  ctx.restore();
}

function drawRock(ctx, r) {
  ctx.save(); ctx.translate(r.x, r.y);
  ctx.fillStyle = 'rgba(10,14,12,0.28)';
  ctx.beginPath(); ctx.ellipse(5, 7, r.r * 1.02, r.r * 0.8, 0, 0, TAU); ctx.fill();
  const pts = [];
  const n = 7;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + r.seed;
    const rad = r.r * (0.82 + 0.24 * Math.sin(r.seed * 2.3 + i * 2.7));
    pts.push([Math.cos(a) * rad, Math.sin(a) * rad * 0.9]);
  }
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < n; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
  ctx.fillStyle = '#767f7c'; ctx.fill();
  ctx.strokeStyle = 'rgba(28,34,32,0.65)'; ctx.lineWidth = 2.5; ctx.stroke();
  // facetas
  ctx.beginPath();
  ctx.moveTo(pts[5][0] * 0.5 + 2, pts[5][1] * 0.5);
  ctx.lineTo(-r.r * 0.35, -r.r * 0.42);
  ctx.lineTo(r.r * 0.3, -r.r * 0.38);
  ctx.lineTo(pts[1][0] * 0.55, pts[1][1] * 0.4);
  ctx.closePath();
  ctx.fillStyle = 'rgba(205,213,206,0.5)'; ctx.fill();
  ctx.fillStyle = 'rgba(25,32,29,0.25)';
  ctx.beginPath();
  ctx.moveTo(-r.r * 0.2, r.r * 0.2); ctx.lineTo(r.r * 0.55, r.r * 0.3); ctx.lineTo(r.r * 0.25, r.r * 0.75); ctx.closePath(); ctx.fill();
  ctx.restore();
}

function drawCrate(ctx, c) {
  const { x, y, w, h } = c;
  ctx.fillStyle = 'rgba(8,14,10,0.3)';
  rr(ctx, x + 5, y + 6, w, h, 4); ctx.fill();
  ctx.fillStyle = '#3a2817';
  rr(ctx, x - 2, y - 2, w + 4, h + 4, 4); ctx.fill();
  ctx.fillStyle = '#a97844';
  rr(ctx, x, y, w, h, 3); ctx.fill();
  ctx.strokeStyle = 'rgba(60,38,18,0.55)'; ctx.lineWidth = 2;
  for (let i = 1; i < 3; i++) {
    ctx.beginPath(); ctx.moveTo(x + 2, y + (h * i) / 3); ctx.lineTo(x + w - 2, y + (h * i) / 3); ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(255,225,170,0.28)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(x + 4, y + 5); ctx.lineTo(x + w - 4, y + h - 5); ctx.stroke();
  ctx.strokeStyle = 'rgba(60,38,18,0.6)'; ctx.lineWidth = 2.4;
  ctx.strokeRect(x + 3, y + 3, w - 6, h - 6);
  ctx.fillStyle = '#ffb21e';
  ctx.fillRect(x + w / 2 - 5, y + 4, 10, 4);
}

// Monta a camada final (terreno + objetos) e devolve o canvas 1800x1800.
export function buildStaticLayer(world) {
  if (world.staticCanvas) return world.staticCanvas;
  const canvas = document.createElement('canvas');
  canvas.width = 1800; canvas.height = 1800;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(world.canvas, 0, 0);
  ctx.setTransform(0.5, 0, 0, 0.5, 0, 0);

  // todas as sombras primeiro
  for (const b of world.buildings) drawBuildingShadow(ctx, b);
  for (const t of world.trees) drawTreeShadow(ctx, t);
  for (const c of world.crates) {
    ctx.fillStyle = 'rgba(8,14,10,0.22)';
    rr(ctx, c.x + 5, c.y + 6, c.w, c.h, 4); ctx.fill();
  }

  const items = [];
  for (const b of world.buildings) items.push({ y: b.y + b.h + 6, draw: () => drawBuilding(ctx, b) });
  for (const t of world.trees) items.push({ y: t.y + t.r * 0.45, draw: () => drawTree(ctx, t) });
  for (const b of world.bushes) items.push({ y: b.y + 8, draw: () => drawBush(ctx, b) });
  for (const r of world.rocks) items.push({ y: r.y + r.r * 0.5, draw: () => drawRock(ctx, r) });
  for (const c of world.crates) items.push({ y: c.y + c.h + 2, draw: () => drawCrate(ctx, c) });
  items.sort((a, b) => a.y - b.y);
  for (const it of items) it.draw();

  world.staticCanvas = canvas;
  return canvas;
}
