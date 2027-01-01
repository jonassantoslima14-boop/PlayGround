// Ponto de entrada: lobby, codex (habilidades / arsenal / ranking), áudio e início da partida.
import {
  ABILITIES, ABILITY_ORDER, WEAPONS, WEAPON_ORDER, RARITY_COLORS, RARITY_NAMES,
  BOT_NAMES, STATS_KEY, SETTINGS_KEY,
} from './data.js';
import { createWorld } from './map.js';
import { buildStaticLayer } from './staticmap.js';
import { hydrateIcons, iconSvg } from './icons.js';
import { drawMinimap } from './minimap.js';
import { AudioSys } from './audio.js';
import { Game } from './game.js';

const FLIGHT_A = { x: 720, y: 3230 };
const FLIGHT_B = { x: 3050, y: 760 };

let settings = {};
try { settings = JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}') || {}; } catch { settings = {}; }
const audio = new AudioSys(!!settings.muted);

hydrateIcons(document);

// mundo + camada estática (gerados uma vez; usados no lobby e na partida)
const world = createWorld();
world.ensureCanvas();
buildStaticLayer(world);

const app = document.getElementById('app');
const lobby = document.getElementById('lobby');
const gameEl = document.getElementById('game');
const deployOverlay = document.getElementById('deploy-overlay');
const codex = document.getElementById('codex');
const codexBody = document.getElementById('codex-body');
const btnSound = document.getElementById('btn-sound');
const lobbyOnline = document.getElementById('lobby-online');

// ---------------------------------------------------------------------------
// Brasas do lobby
// ---------------------------------------------------------------------------
(function makeEmbers() {
  const host = document.getElementById('embers');
  if (!host) return;
  let html = '';
  for (let i = 0; i < 12; i++) {
    const left = (Math.random() * 100).toFixed(1);
    const size = (2 + Math.random() * 3.4).toFixed(1);
    const dur = (6 + Math.random() * 8).toFixed(1);
    const delay = (-Math.random() * 12).toFixed(1);
    const drift = ((Math.random() - 0.5) * 140).toFixed(0);
    html += `<i class="ember" style="left:${left}%;--s:${size}px;--d:${dur}s;--dl:${delay}s;--x:${drift}px"></i>`;
  }
  host.innerHTML = html;
})();

// ---------------------------------------------------------------------------
// Som
// ---------------------------------------------------------------------------
function refreshSoundBtn() {
  btnSound.innerHTML = iconSvg(audio.muted ? 'volumeOff' : 'volume');
  btnSound.dataset.iconsDone = '1';
  btnSound.setAttribute('aria-label', audio.muted ? 'Ativar som' : 'Desativar som');
  btnSound.title = audio.muted ? 'Ativar som' : 'Desativar som';
  btnSound.classList.toggle('is-muted', audio.muted);
}
refreshSoundBtn();
btnSound.addEventListener('click', () => {
  audio.unlock();
  audio.setMuted(!audio.muted);
  settings.muted = audio.muted;
  try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch { /* noop */ }
  audio.play('click');
  refreshSoundBtn();
});

// ---------------------------------------------------------------------------
// Mapa do lobby
// ---------------------------------------------------------------------------
const lobbyMap = document.getElementById('lobby-map');
const lctx = lobbyMap.getContext('2d');
let lobbyMapTimer = 0;
function drawLobbyMap() {
  drawMinimap(lctx, 640, world, {
    now: performance.now() / 1000,
    labels: 'none',
    flightPath: [FLIGHT_A, FLIGHT_B],
  });
}
function startLobbyMap() {
  if (lobbyMapTimer) return;
  drawLobbyMap();
  lobbyMapTimer = setInterval(drawLobbyMap, 140);
}
function stopLobbyMap() {
  if (!lobbyMapTimer) return;
  clearInterval(lobbyMapTimer);
  lobbyMapTimer = 0;
}

function updateOnline() {
  if (!lobbyOnline) return;
  const n = 84100 + Math.floor(Math.random() * 780);
  lobbyOnline.textContent = `${n.toLocaleString('pt-BR')} online`;
}
updateOnline();
setInterval(updateOnline, 6000);

// ---------------------------------------------------------------------------
// Loadout do lobby (1 base + 2 espaços roubáveis)
// ---------------------------------------------------------------------------
const loadoutSlotsEl = document.getElementById('loadout-slots');
const slotName = document.getElementById('slot-name');
const slotType = document.getElementById('slot-type');
const slotDesc = document.getElementById('slot-desc');
const slotTip = document.getElementById('slot-tip');
const LOADOUT = [{ id: 'dash', mode: 'base' }, { id: null, mode: 'locked' }, { id: null, mode: 'locked' }];
let loadoutSelected = 0;

function renderLoadout() {
  loadoutSlotsEl.innerHTML = LOADOUT.map((slot, i) => {
    if (slot.id) {
      const ab = ABILITIES[slot.id];
      return `<button class="loadout-slot is-filled${i === loadoutSelected ? ' is-selected' : ''}" data-slot="${i}" style="--c:${ab.color}" role="tab" aria-selected="${i === loadoutSelected}">
        <span class="slot-key">${i + 1}</span>
        <span class="slot-ico">${iconSvg(ab.icon)}</span>
        <span class="slot-title">${ab.name}</span>
        <span class="slot-sub">${ab.type} · ${ab.cooldown}s</span>
        <span class="slot-tag">BASE</span>
      </button>`;
    }
    return `<button class="loadout-slot is-locked${i === loadoutSelected ? ' is-selected' : ''}" data-slot="${i}" style="--c:#93a8a1" role="tab" aria-selected="${i === loadoutSelected}">
      <span class="slot-key">${i + 1}</span>
      <span class="slot-ico">${iconSvg('lock')}</span>
      <span class="slot-title">Espaço vazio</span>
      <span class="slot-sub">Roube no campo</span>
      <span class="slot-tag">ROUBÁVEL</span>
    </button>`;
  }).join('');
  loadoutSlotsEl.querySelectorAll('.loadout-slot').forEach((btn) => {
    btn.addEventListener('click', () => {
      loadoutSelected = Number(btn.dataset.slot);
      audio.unlock(); audio.play('click');
      renderLoadout();
    });
    btn.addEventListener('mouseenter', () => { audio.play('hover'); });
  });
  const slot = LOADOUT[loadoutSelected];
  if (slot.id) {
    const ab = ABILITIES[slot.id];
    slotName.textContent = ab.name;
    slotType.textContent = ab.type;
    slotDesc.textContent = ab.desc;
    slotTip.textContent = `Dica: ${ab.tip}`;
    slotType.style.setProperty('--c', ab.color);
  } else {
    slotName.textContent = 'Espaço roubável';
    slotType.textContent = 'ROUBÁVEL';
    slotDesc.textContent = 'Elimine um adversário, pegue a cápsula que ele deixa e roube a habilidade dele. Você tem 2 espaços para preencher durante a partida.';
    slotTip.textContent = 'Dica: elimine alguém para preencher este espaço.';
    slotType.style.setProperty('--c', '#9fb0a8');
  }
}
renderLoadout();

// ---------------------------------------------------------------------------
// Codex (modal): habilidades, arsenal, ranking
// ---------------------------------------------------------------------------
let codexOpen = false;
let codexTab = 'abilities';

function setNav(panel) {
  document.querySelectorAll('.main-nav .nav-item').forEach((b) => {
    b.classList.toggle('is-active', b.dataset.panel === panel);
  });
}

function readStats() {
  try { return JSON.parse(localStorage.getItem(STATS_KEY) || '{}') || {}; } catch { return {}; }
}

function abilityCardsHtml() {
  return `<div class="codex-grid ability-grid">${ABILITY_ORDER.map((id) => {
    const ab = ABILITIES[id];
    const base = id === 'dash';
    return `<article class="ab-card${base ? ' is-base' : ''}" style="--c:${ab.color}">
      <div class="ab-card-top">
        <span class="ab-ico">${iconSvg(ab.icon)}</span>
        <div class="ab-card-title">
          <h3>${ab.name}</h3>
          <div class="ab-tags"><span class="ab-type">${ab.type}</span><span class="ab-cd">${iconSvg('clock')} ${ab.cooldown}s</span></div>
        </div>
      </div>
      <p>${ab.desc}</p>
      <small class="ab-tip">${iconSvg('info')}<span>${ab.tip}</span></small>
      <div class="ab-foot"><span class="ab-pill ${base ? 'is-base' : 'is-steal'}">${base ? 'BASE · NÃO ROUBÁVEL' : 'ROUBÁVEL DO ADVERSÁRIO'}</span></div>
    </article>`;
  }).join('')}</div>`;
}

function arsenalHtml() {
  return `<div class="codex-grid weapon-grid">${WEAPON_ORDER.map((id) => {
    const w = WEAPONS[id];
    const col = RARITY_COLORS[w.rarity];
    const stats = Object.entries(w.stats).map(([k, v]) => (
      `<div class="wp-stat"><span>${k}</span><div class="stat-bar"><i style="width:${v * 10}%"></i></div><b>${v}</b></div>`
    )).join('');
    return `<article class="wp-card" style="--c:${col}">
      <div class="wp-head">
        <div><small>${w.cls.toUpperCase()}</small><h3>${w.name}</h3></div>
        <span class="rarity-pill">${RARITY_NAMES[w.rarity]}</span>
      </div>
      <p>${w.desc}</p>
      <div class="wp-stats">${stats}</div>
      <div class="wp-meta">
        <span>Dano <b>${w.dmg}${w.pellets > 1 ? ` × ${w.pellets}` : ''}</b></span>
        <span>Pente <b>${w.mag}</b></span>
        <span>Cadência <b>${w.rpm}</b></span>
      </div>
    </article>`;
  }).join('')}</div>`;
}

function rankingHtml() {
  const st = readStats();
  const rows = BOT_NAMES.slice(0, 16).map((name, i) => {
    const games = 28 + ((i * 7) % 36);
    const wins = 2 + ((i * 5) % 8);
    const kills = 82 + ((i * 37) % 210);
    const points = wins * 190 + kills * 13 + games * 5;
    return { name, games, wins, kills, points, you: false };
  });
  const pGames = st.games || 0, pWins = st.wins || 0, pKills = st.kills || 0;
  rows.push({
    name: 'Você · Recruta_01', games: pGames, wins: pWins, kills: pKills,
    points: 1200 + pWins * 220 + pKills * 16 + (st.best === 1 ? 400 : 0), you: true,
  });
  rows.sort((a, b) => b.points - a.points);
  const list = rows.map((r, i) => {
    const pos = i + 1;
    const medal = pos <= 3 ? ` is-top is-top-${pos}` : '';
    return `<div class="rank-row${r.you ? ' is-you' : ''}${medal}">
      <span class="rank-pos">${pos}</span>
      <span class="rank-name"><i class="rank-dot"></i>${r.name}${r.you ? '<em>VOCÊ</em>' : ''}</span>
      <span>${r.games}</span><span>${r.kills}</span><span>${r.wins}</span><strong>${r.points.toLocaleString('pt-BR')}</strong>
    </div>`;
  }).join('');
  const stolen = st.stolen || 0;
  return `<div class="rank-wrap">
    <div class="rank-head"><span>#</span><span>JOGADOR</span><span>PARTIDAS</span><span>ABATES</span><span>VITÓRIAS</span><span>PONTOS</span></div>
    ${list}
  </div>
  <p class="rank-note">${iconSvg('info')} Suas estatísticas são salvas neste navegador. Habilidades roubadas até agora: <b>${stolen}</b>.</p>`;
}

function renderCodex() {
  codex.querySelectorAll('.codex-tab').forEach((b) => b.classList.toggle('is-active', b.dataset.tab === codexTab));
  document.getElementById('codex-title').textContent = codexTab === 'abilities' ? 'HABILIDADES' : codexTab === 'arsenal' ? 'ARSENAL' : 'RANKING';
  if (codexTab === 'abilities') codexBody.innerHTML = abilityCardsHtml();
  else if (codexTab === 'arsenal') codexBody.innerHTML = arsenalHtml();
  else codexBody.innerHTML = rankingHtml();
  codexBody.scrollTop = 0;
}

function openCodex(tab = 'abilities') {
  codexTab = tab;
  codexOpen = true;
  codex.hidden = false;
  renderCodex();
  setNav(tab);
  audio.unlock(); audio.play('open');
}
function closeCodex() {
  if (!codexOpen) return;
  codexOpen = false;
  codex.hidden = true;
  setNav('home');
  audio.play('close');
}

document.querySelectorAll('.main-nav .nav-item').forEach((btn) => {
  btn.addEventListener('click', () => {
    const panel = btn.dataset.panel;
    if (panel === 'home') { closeCodex(); audio.play('click'); return; }
    audio.unlock(); audio.play('click');
    openCodex(panel);
  });
});
codex.querySelectorAll('.codex-tab').forEach((btn) => {
  btn.addEventListener('click', () => {
    codexTab = btn.dataset.tab;
    setNav(codexTab);
    renderCodex();
    audio.play('click');
  });
});
document.getElementById('codex-close').addEventListener('click', closeCodex);
codex.addEventListener('mousedown', (e) => { if (e.target === codex) closeCodex(); });
document.getElementById('btn-all-abilities').addEventListener('click', () => {
  audio.unlock(); audio.play('click');
  openCodex('abilities');
});

// ---------------------------------------------------------------------------
// Partida
// ---------------------------------------------------------------------------
const deployKicker = deployOverlay.querySelector('.deploy-kicker');
let deploying = false;

const game = new Game({
  world,
  audio,
  onExit: () => showLobby(),
});
window.__ilhaGame = game;

function showLobby() {
  gameEl.hidden = true;
  lobby.hidden = false;
  app.dataset.view = 'lobby';
  startLobbyMap();
  updateOnline();
  setNav('home');
}

async function startMatch() {
  if (deploying || !gameEl.hidden) return;
  deploying = true;
  audio.unlock();
  audio.play('start');
  if (deployKicker) deployKicker.textContent = 'PREPARANDO DROP';
  deployOverlay.hidden = false;
  await new Promise((r) => setTimeout(r, 1000));
  deployOverlay.hidden = true;
  deploying = false;
  closeCodex();
  stopLobbyMap();
  app.dataset.view = 'game';
  lobby.hidden = true;
  gameEl.hidden = false;
  window.scrollTo(0, 0);
  game.start();
}

document.getElementById('btn-start').addEventListener('click', startMatch);
document.getElementById('btn-start').addEventListener('mouseenter', () => audio.play('hover'));

window.addEventListener('keydown', (e) => {
  if (!gameEl.hidden) return; // atalhos da partida ficam no Game
  if (e.code === 'Escape' && codexOpen) { e.preventDefault(); closeCodex(); return; }
  if (e.code === 'Space' && !codexOpen && !deploying) {
    e.preventDefault();
    startMatch();
  }
  if (e.code === 'Enter' && codexOpen) { closeCodex(); }
});

// fecha codex ao redimensionar para mobile, se aberto, mantém — nada a fazer
startLobbyMap();
