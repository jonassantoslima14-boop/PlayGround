import { MAP_CROP } from './map.js';

// Desenha o minimapa em um sistema de 400 x 400 unidades, independente da resolução.
export function drawMinimap(ctx, pixels, world, opts = {}) {
  const k = pixels / 400;
  const now = opts.now || 0;
  const crop = MAP_CROP;
  const toMap = (v) => ((v - crop.x) / crop.size) * 400;

  ctx.save();
  ctx.setTransform(k, 0, 0, k, 0, 0);
  ctx.clearRect(0, 0, 400, 400);

  const src = world.staticCanvas || world.canvas;
  if (src) {
    const sx = crop.x * 0.5, sy = crop.y * 0.5, ss = crop.size * 0.5;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(src, sx, sy, ss, ss, 0, 0, 400, 400);
  } else {
    ctx.fillStyle = '#0c4c5b'; ctx.fillRect(0, 0, 400, 400);
  }

  // leve tratamento para leitura
  const shade = ctx.createLinearGradient(0, 0, 0, 400);
  shade.addColorStop(0, 'rgba(4,16,16,0.20)'); shade.addColorStop(0.5, 'rgba(4,16,16,0.02)'); shade.addColorStop(1, 'rgba(4,16,16,0.32)');
  ctx.fillStyle = shade; ctx.fillRect(0, 0, 400, 400);

  // Rota aérea
  if (opts.flightPath) {
    const [a, b] = opts.flightPath;
    ctx.save();
    ctx.strokeStyle = 'rgba(255,178,30,0.85)'; ctx.lineWidth = 2.2; ctx.setLineDash([8, 6]);
    ctx.lineDashOffset = -(now * 22) % 14;
    ctx.beginPath(); ctx.moveTo(toMap(a.x), toMap(a.y)); ctx.lineTo(toMap(b.x), toMap(b.y)); ctx.stroke();
    ctx.restore();
    const s = 0.9;
    for (const [p, flip] of [[a, false], [b, true]]) {
      const x = toMap(p.x), y = toMap(p.y);
      ctx.save(); ctx.translate(x, y);
      ctx.fillStyle = '#ffb21e'; ctx.strokeStyle = '#1a1208'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, 5.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.restore();
    }
  }

  // Zona segura
  const zone = opts.zone;
  if (zone && zone.current) {
    const c = zone.current;
    const cx = toMap(c.x), cy = toMap(c.y), r = (c.r / crop.size) * 400;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, 400, 400);
    ctx.arc(cx, cy, Math.max(0.1, r), 0, Math.PI * 2, true);
    ctx.fillStyle = 'rgba(28,86,255,0.36)'; ctx.fill('evenodd');
    ctx.restore();

    ctx.save();
    ctx.beginPath(); ctx.arc(cx, cy, Math.max(0.1, r), 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(126,232,255,0.95)'; ctx.lineWidth = 2.4; ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, cy, Math.max(0.1, r - 3), 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.20)'; ctx.lineWidth = 1; ctx.stroke();
    ctx.restore();

    if (zone.next) {
      const n = zone.next;
      const nx = toMap(n.x), ny = toMap(n.y), nr = (n.r / crop.size) * 400;
      ctx.save();
      ctx.beginPath(); ctx.arc(nx, ny, Math.max(0.1, nr), 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255,255,255,0.92)'; ctx.lineWidth = 1.9; ctx.setLineDash([5, 4]);
      ctx.lineDashOffset = -((now * 6) % 9);
      ctx.stroke();
      ctx.restore();
    }
  }

  // Pings de tiros
  if (opts.pings) {
    for (const p of opts.pings) {
      const age = Math.max(0, 1 - (now - p.t) / 2.2);
      if (age <= 0) continue;
      const x = toMap(p.x), y = toMap(p.y);
      ctx.save();
      ctx.globalAlpha = age;
      ctx.strokeStyle = p.hostile ? '#ff4b5f' : '#ffd166'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(x, y, 4 + (1 - age) * 9, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = p.hostile ? '#ff4b5f' : '#ffd166';
      ctx.beginPath(); ctx.arc(x, y, 2.2, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  }

  // Rótulos das regiões
  const labelMode = opts.labels === undefined ? 'major' : opts.labels;
  if (labelMode !== 'none') {
    for (const poi of world.pois) {
      if (!poi.major && labelMode !== 'all') continue;
      const x = toMap(poi.x) + (poi.labelDx || 0);
      const y = toMap(poi.y) + (poi.labelDy || 18);
      ctx.save();
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineJoin = 'round';
      if (poi.major) {
        ctx.font = `800 ${labelMode === 'all' ? 21 : 19}px "Barlow Condensed", "Arial Narrow", sans-serif`;
        ctx.strokeStyle = 'rgba(4,14,13,0.88)'; ctx.lineWidth = 5;
        ctx.strokeText(poi.name.toUpperCase(), x, y);
        ctx.fillStyle = 'rgba(255,252,243,0.96)';
        ctx.fillText(poi.name.toUpperCase(), x, y);
        // pontinho da região
        ctx.fillStyle = '#ffb21e'; ctx.strokeStyle = 'rgba(4,14,13,0.9)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(toMap(poi.x), toMap(poi.y), 3.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      } else {
        ctx.font = '700 13px "Barlow Condensed", "Arial Narrow", sans-serif';
        ctx.strokeStyle = 'rgba(4,14,13,0.8)'; ctx.lineWidth = 3.5;
        ctx.strokeText(poi.name.toUpperCase(), x, y);
        ctx.fillStyle = 'rgba(240,240,225,0.72)';
        ctx.fillText(poi.name.toUpperCase(), x, y);
      }
      ctx.restore();
    }
  }

  // Avião
  if (opts.plane) {
    const p = opts.plane;
    const x = toMap(p.x), y = toMap(p.y);
    ctx.save(); ctx.translate(x, y); ctx.rotate(p.angle);
    ctx.shadowColor = 'rgba(0,0,0,0.7)'; ctx.shadowBlur = 5;
    ctx.fillStyle = '#fff4dd'; ctx.strokeStyle = '#121c1c'; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(13, 0); ctx.lineTo(3, -3); ctx.lineTo(-2, -12); ctx.lineTo(-6, -12); ctx.lineTo(-3, -3);
    ctx.lineTo(-9, -2); ctx.lineTo(-12, -6); ctx.lineTo(-14, -6); ctx.lineTo(-12, 0);
    ctx.lineTo(-14, 6); ctx.lineTo(-12, 6); ctx.lineTo(-9, 2); ctx.lineTo(-3, 3); ctx.lineTo(-6, 12);
    ctx.lineTo(-2, 12); ctx.lineTo(3, 3); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.restore();
  }

  // Jogador
  if (opts.player) {
    const p = opts.player;
    const x = toMap(p.x), y = toMap(p.y);
    const pulse = 1 + Math.sin(now * 4.5) * 0.12;
    ctx.save(); ctx.translate(x, y);
    ctx.strokeStyle = 'rgba(255,178,30,0.55)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, 10 * pulse, 0, Math.PI * 2); ctx.stroke();
    ctx.rotate(p.angle + Math.PI / 2);
    ctx.shadowColor = 'rgba(0,0,0,0.85)'; ctx.shadowBlur = 6;
    ctx.fillStyle = '#ff8a1f'; ctx.strokeStyle = '#fffaf0'; ctx.lineWidth = 2.2; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(0, -10); ctx.lineTo(7, 7); ctx.lineTo(0, 3.5); ctx.lineTo(-7, 7); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.restore();
  }

  // Moldura interna
  ctx.strokeStyle = 'rgba(255,255,255,0.16)'; ctx.lineWidth = 2; ctx.strokeRect(1, 1, 398, 398);

  ctx.restore();
}
