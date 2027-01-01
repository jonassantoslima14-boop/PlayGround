// Motor da partida: voo, queda, movimento, tiro, bots, zona, habilidades roubáveis e HUD.
import {
  ABILITIES, STEALABLE_ABILITIES, BASE_ABILITY, WEAPONS, BOT_NAMES, BOT_LOOKS,
  ZONE_RADII, ZONE_WAITS, ZONE_SHRINKS, ZONE_DPS, POI_SPAWN_PLAN, STATS_KEY,
  RARITY_COLORS, RARITY_NAMES,
} from './data.js';
import { WORLD_SIZE, WORLD_CENTER, mulberry32, moveCircle, rotateToward, angleDiff } from './map.js';
import { iconSvg } from './icons.js';
import { drawMinimap } from './minimap.js';

const TAU = Math.PI * 2;
const PLANE_DURATION = 13;
const PLANE_AUTO_JUMP = 5.8;
const PLAYER_SPEED = 232;
const BOT_RADIUS = 15;
const BOT_DMG_FACTOR = 0.4;
const BOT_TOTAL = 19;
const FLIGHT_A = { x: 720, y: 3230 };
const FLIGHT_B = { x: 3050, y: 760 };

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const fmtTime = (s) => {
  s = Math.max(0, Math.ceil(s));
  const m = Math.floor(s / 60), ss = s % 60;
  return `${m}:${ss < 10 ? '0' : ''}${ss}`;
};
const WEAPON_WEIGHTS = [['pistol', 30], ['smg', 25], ['rifle', 20], ['shotgun', 15], ['sniper', 10]];
function pickWeapon(rng) {
  let r = rng() * 100;
  for (const [id, w] of WEAPON_WEIGHTS) { if ((r -= w) < 0) return id; }
  return 'pistol';
}
function shuffle(arr, rng) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}
function segCircle(x1, y1, x2, y2, cx, cy, r) {
  const dx = x2 - x1, dy = y2 - y1;
  const fx = x1 - cx, fy = y1 - cy;
  const a = dx * dx + dy * dy;
  if (a < 1e-6) return fx * fx + fy * fy <= r * r ? 0 : -1;
  const b = 2 * (fx * dx + fy * dy);
  const c = fx * fx + fy * fy - r * r;
  const disc = b * b - 4 * a * c;
  if (disc < 0) return -1;
  const sq = Math.sqrt(disc);
  let t = (-b - sq) / (2 * a);
  if (t < 0 || t > 1) t = (-b + sq) / (2 * a);
  return t >= 0 && t <= 1 ? t : -1;
}

const PLAYER_LOOK = {
  shirt: '#ff8a1f', shirtDark: '#c9561a', vest: '#17211f', accent: '#fff1cf',
  skin: '#c98a61', pants: '#1c2b2a', hair: '#1c2b28', gun: '#ffb21e',
};

export class Game {
  constructor({ world, audio, onExit }) {
    this.world = world;
    this.audio = audio;
    this.onExit = onExit;
    this.canvas = document.getElementById('game-canvas');
    this.ctx = this.canvas.getContext('2d', { alpha: false });
    this.minimap = document.getElementById('minimap');
    this.mctx = this.minimap.getContext('2d');
    this.gameEl = document.getElementById('game');

    const ids = [
      'alive-count', 'kill-count', 'btn-pause', 'hp-text', 'hp-fill', 'shield-line', 'shield-fill', 'shield-text',
      'vital-poi', 'ability-bar', 'weapon-class', 'weapon-name', 'ammo-mag', 'ammo-reserve', 'reload-fill',
      'weapon-slot-tag', 'btn-heal', 'medkit-count', 'btn-switch', 'btn-reload', 'stick-move', 'stick-aim',
      'drop-hud', 'drop-tip', 'auto-jump-note', 'btn-jump', 'steal-toast', 'steal-icon', 'steal-kicker',
      'steal-name', 'steal-desc', 'steal-slot', 'hint-toast', 'pickup-prompt', 'pickup-name', 'pickup-rar',
      'controls-hint', 'pause-overlay', 'btn-resume', 'btn-restart-pause', 'btn-exit-pause', 'result-overlay',
      'confetti', 'result-card', 'result-kicker', 'result-title', 'result-sub', 'result-place', 'result-kills',
      'result-damage', 'result-stolen', 'result-time', 'result-abilities', 'btn-again', 'btn-to-lobby',
      'zone-vignette', 'dmg-vignette', 'zone-chip', 'zone-state', 'zone-timer', 'kill-feed',
    ];
    const el = {};
    for (const id of ids) {
      const key = id.replace(/-([a-z])/g, (_, c) => c.toUpperCase());
      el[key] = document.getElementById(id);
    }
    el.weaponPanel = document.querySelector('.weapon-panel');
    el.vitals = document.querySelector('.vitals');
    el.combatHud = document.getElementById('combat-hud');
    this.el = el;

    // estado
    this.running = false;
    this.paused = false;
    this.ended = false;
    this.loopOn = false;
    this.raf = 0;
    this.phase = 'idle';
    this.time = 0;
    this.w = 1280; this.h = 720; this.dpr = 1; this.zoom = 1;
    this.cam = { x: WORLD_CENTER, y: WORLD_CENTER };
    this.keys = new Set();
    this.mouse = { x: 0, y: 0, wx: 0, wy: 0, down: false, hasMoved: false };
    this.sticks = {
      move: { pointer: null, active: false, dx: 0, dy: 0, mag: 0 },
      aim: { pointer: null, active: false, dx: 0, dy: 0, mag: 0 },
    };
    this.touchUsed = false;
    this.bots = []; this.bullets = []; this.particles = []; this.texts = [];
    this.grenades = []; this.capsules = []; this.loot = []; this.pings = []; this.feed = [];
    this.planeVisible = false;
    this.planeT = 0;
    this.planePos = { x: FLIGHT_A.x, y: FLIGHT_A.y };
    this.planeAngle = Math.atan2(FLIGHT_B.y - FLIGHT_A.y, FLIGHT_B.x - FLIGHT_A.x);
    this.flightPath = [FLIGHT_A, FLIGHT_B];
    this.player = null;
    this.zone = null;
    this.stats = { kills: 0, damage: 0, stolen: 0 };
    this.placement = 20;
    this.abilityEls = [];
    this.hintTimer = 0; this.stealTimer = 0; this.dmgFlash = 0; this.shake = 0; this.hitMarker = 0;
    this.nearLoot = null; this.nearCapsule = null;
    this.lastTs = 0; this.miniT = 0; this.dropInfoT = 0; this.poiT = 0;

    this.frame = this.frame.bind(this);
    this.resize = this.resize.bind(this);
    this.onKeyDown = this.onKeyDown.bind(this);
    this.onKeyUp = this.onKeyUp.bind(this);

    this.bindEvents();
    this.resize();
    // grade de slots de habilidade (vazia até iniciar)
  }

  bindEvents() {
    window.addEventListener('resize', this.resize);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', () => { this.mouse.down = false; this.keys.clear(); });

    this.canvas.addEventListener('mousedown', (e) => {
      if (e.button === 0) { this.mouse.down = true; this.mouse.hasMoved = true; this.mouse.x = e.clientX; this.mouse.y = e.clientY; this.audio?.unlock(); }
    });
    window.addEventListener('mouseup', (e) => { if (e.button === 0) this.mouse.down = false; });
    window.addEventListener('mousemove', (e) => {
      this.mouse.x = e.clientX; this.mouse.y = e.clientY;
      if (Math.abs(e.movementX || 0) + Math.abs(e.movementY || 0) > 0) this.mouse.hasMoved = true;
    });
    this.gameEl.addEventListener('contextmenu', (e) => e.preventDefault());

    // toque
    const markTouch = () => {
      this.touchUsed = true;
      document.body.classList.add('is-touch');
      const jk = this.el.dropHud?.querySelector?.('.jump-key');
      if (jk && jk.textContent !== 'TOQUE') jk.textContent = 'TOQUE';
    };
    window.addEventListener('touchstart', markTouch, { passive: true, once: true });
    window.addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') markTouch(); }, { passive: true });

    this.bindStick(this.el.stickMove, this.sticks.move);
    this.bindStick(this.el.stickAim, this.sticks.aim);

    // botões
    this.el.btnJump.addEventListener('click', () => { this.audio?.unlock(); this.jumpPlayer(false); });
    this.el.btnHeal.addEventListener('click', () => this.useMedkit());
    this.el.btnSwitch.addEventListener('click', () => this.swapWeapon());
    this.el.btnReload.addEventListener('click', () => this.startReload());
    this.el.btnPause.addEventListener('click', () => this.togglePause());
    this.el.pickupPrompt.addEventListener('click', () => this.pickupNear());
    this.el.btnResume.addEventListener('click', () => this.togglePause());
    this.el.btnRestartPause.addEventListener('click', () => this.start());
    this.el.btnExitPause.addEventListener('click', () => this.exitToLobby());
    this.el.btnAgain.addEventListener('click', () => this.start());
    this.el.btnToLobby.addEventListener('click', () => this.exitToLobby());

    document.addEventListener('visibilitychange', () => {
      if (document.hidden && this.running && !this.paused && !this.ended) this.togglePause();
    });
  }

  bindStick(el, stick) {
    const knob = el.querySelector('.stick-knob');
    const update = (e) => {
      const rect = el.getBoundingClientRect();
      const cx = rect.left + rect.width / 2, cy = rect.top + rect.height / 2;
      let dx = e.clientX - cx, dy = e.clientY - cy;
      const max = rect.width * 0.34;
      const len = Math.hypot(dx, dy);
      if (len > max) { dx *= max / len; dy *= max / len; }
      knob.style.transform = `translate(${dx}px, ${dy}px)`;
      const nx = dx / max, ny = dy / max;
      stick.dx = nx; stick.dy = ny; stick.mag = Math.min(1, Math.hypot(nx, ny));
      el.classList.add('is-active');
    };
    const onDown = (e) => {
      e.preventDefault();
      if (stick.pointer !== null) return;
      stick.pointer = e.pointerId; stick.active = true;
      try { el.setPointerCapture(e.pointerId); } catch { /* noop */ }
      update(e);
      this.audio?.unlock();
    };
    const onMove = (e) => { if (stick.pointer !== e.pointerId) return; e.preventDefault(); update(e); };
    const onUp = (e) => {
      if (stick.pointer !== e.pointerId) return;
      stick.pointer = null; stick.active = false; stick.dx = 0; stick.dy = 0; stick.mag = 0;
      knob.style.transform = 'translate(0px, 0px)';
      el.classList.remove('is-active');
    };
    el.addEventListener('pointerdown', onDown);
    el.addEventListener('pointermove', onMove);
    el.addEventListener('pointerup', onUp);
    el.addEventListener('pointercancel', onUp);
    el.addEventListener('lostpointercapture', onUp);
  }

  onKeyDown(e) {
    if (!this.running || this.ended) return;
    if (e.code === 'Escape') { e.preventDefault(); this.togglePause(); return; }
    if (this.paused) return;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
    if (e.repeat) { this.keys.add(e.code); return; }
    this.keys.add(e.code);
    if (e.code === 'Space' && this.phase === 'plane') { this.audio?.unlock(); this.jumpPlayer(false); return; }
    if (this.phase !== 'ground' || !this.player?.alive) return;
    if (e.code === 'Digit1' || e.code === 'Numpad1') this.useAbility(0);
    else if (e.code === 'Digit2' || e.code === 'Numpad2') this.useAbility(1);
    else if (e.code === 'Digit3' || e.code === 'Numpad3') this.useAbility(2);
    else if (e.code === 'KeyR') this.startReload();
    else if (e.code === 'KeyQ') this.swapWeapon();
    else if (e.code === 'KeyH') this.useMedkit();
    else if (e.code === 'KeyE') this.pickupNear();
  }

  onKeyUp(e) { this.keys.delete(e.code); }

  resize() {
    const w = window.innerWidth, h = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.w = w; this.h = h; this.dpr = dpr;
    this.canvas.width = Math.max(1, Math.round(w * dpr));
    this.canvas.height = Math.max(1, Math.round(h * dpr));
    let z;
    if (w >= h) z = Math.min(w / 1280, h / 800);
    else z = Math.min(w / 620, h / 900);
    this.zoom = clamp(z, 0.62, 1.12);
    this.clampCam();
  }

  clampCam() {
    const hx = this.w / (2 * this.zoom), hy = this.h / (2 * this.zoom);
    if (hx * 2 >= WORLD_SIZE) this.cam.x = WORLD_CENTER;
    else this.cam.x = clamp(this.cam.x, hx, WORLD_SIZE - hx);
    if (hy * 2 >= WORLD_SIZE) this.cam.y = WORLD_CENTER;
    else this.cam.y = clamp(this.cam.y, hy, WORLD_SIZE - hy);
  }

  frame(ts) {
    if (!this.loopOn) return;
    this.raf = requestAnimationFrame(this.frame);
    if (!this.lastTs) this.lastTs = ts;
    let dt = (ts - this.lastTs) / 1000;
    this.lastTs = ts;
    if (!isFinite(dt) || dt < 0) dt = 0.016;
    if (dt > 0.05) dt = 0.05;
    if (this.running && !this.paused) this.update(dt);
    this.render();
  }

  // =========================================================================
  // Início / reinício da partida
  // =========================================================================
  start() {
    this.audio?.unlock();
    this.running = true; this.paused = false; this.ended = false;
    this.time = 0; this.zoneTick = 0; this.planeT = 0; this.planeVisible = true;
    this.phase = 'plane';
    this.gameEl.dataset.phase = 'plane';
    this.gameEl.hidden = false;
    this.rng = mulberry32(((Date.now() & 0x7fffffff) ^ 0x9e3779b9) >>> 0);
    this.stats = { kills: 0, damage: 0, stolen: 0 };
    this.placement = 20;
    this.bullets = []; this.particles = []; this.texts = []; this.grenades = []; this.capsules = []; this.pings = [];
    this.feed = []; this.killFeedTimer = 0;
    this.hitMarker = 0; this.shake = 0; this.dmgFlash = 0; this.hurtCd = 0;
    this.hintTimer = 0; this.stealTimer = 0; this.finalTimer = 0;
    this.nearLoot = null; this.nearCapsule = null;
    this.miniT = 0; this.dropInfoT = 0; this.poiT = 0;
    this._hp = null; this._sh = null; this._zoneLabel = null; this._zoneTimer = null;
    this._ctrlFaded = false; this._shrinking = null; this._outside = null; this._df = null;
    this._reloading = null; this._rp = null;
    this.keys.clear(); this.mouse.down = false;
    this.sticks.move.pointer = null; this.sticks.move.active = false; this.sticks.move.dx = 0; this.sticks.move.dy = 0; this.sticks.move.mag = 0;
    this.sticks.aim.pointer = null; this.sticks.aim.active = false; this.sticks.aim.dx = 0; this.sticks.aim.dy = 0; this.sticks.aim.mag = 0;
    this.cam.x = FLIGHT_A.x; this.cam.y = FLIGHT_A.y;
    this.planePos = { x: FLIGHT_A.x, y: FLIGHT_A.y };
    this.planeAngle = Math.atan2(FLIGHT_B.y - FLIGHT_A.y, FLIGHT_B.x - FLIGHT_A.x);
    this.flightPath = [FLIGHT_A, FLIGHT_B];

    // zona
    this.zone = {
      phase: 0, state: 'wait', timer: ZONE_WAITS[0], dps: ZONE_DPS[0],
      current: { x: WORLD_CENTER, y: WORLD_CENTER, r: ZONE_RADII[0] },
      next: null, from: null, to: null,
    };
    this.zone.next = this.pickNextCircle(this.zone.current, ZONE_RADII[1]);

    // jogador
    const w0 = WEAPONS.pistol;
    this.player = {
      id: 0, isPlayer: true, name: 'Você', look: PLAYER_LOOK,
      x: FLIGHT_A.x, y: FLIGHT_A.y, angle: this.planeAngle,
      hp: 100, maxHp: 100, shield: 0, shieldUntil: 0,
      rapidUntil: 0, rageUntil: 0, ghostUntil: 0,
      weapons: [{ id: 'pistol', mag: w0.mag, reserve: 48 }], weaponIndex: 0,
      fireTimer: 0, autoReload: 0, reloadStart: 0, reloadUntil: 0,
      medkits: 2, medUseTimer: 0,
      abilities: [{ id: BASE_ABILITY, cd: 0 }, { id: null, cd: 0 }, { id: null, cd: 0 }],
      alive: true, inPlane: true, drop: null, hitFlash: 0, muzzle: 0, recoil: 0, stepDust: 0,
    };

    this.spawnBots();
    this.spawnLoot();
    this.resetHudDom();
    this.buildAbilityBar();
    this.showHint('Siga a rota aérea e escolha onde pousar', 3.4);

    this.lastTs = 0;
    if (!this.loopOn) { this.loopOn = true; this.raf = requestAnimationFrame(this.frame); }
  }

  pickNextCircle(cur, newR) {
    const rng = this.rng;
    const maxOff = Math.max(0, cur.r - newR);
    const a = rng() * TAU;
    const d = Math.sqrt(rng()) * maxOff * 0.82;
    return {
      x: clamp(cur.x + Math.cos(a) * d, 260, WORLD_SIZE - 260),
      y: clamp(cur.y + Math.sin(a) * d, 260, WORLD_SIZE - 260),
      r: newR,
    };
  }

  spawnBots() {
    const rng = this.rng;
    const names = shuffle([...BOT_NAMES], rng).slice(0, BOT_TOTAL);
    const looks = shuffle([...BOT_LOOKS], rng);
    const abilities = [];
    while (abilities.length < BOT_TOTAL) abilities.push(...shuffle([...STEALABLE_ABILITIES], rng));
    shuffle(abilities, rng);
    const bots = [];
    let bi = 0;
    const A = FLIGHT_A, B = FLIGHT_B;
    const dx = B.x - A.x, dy = B.y - A.y, len2 = dx * dx + dy * dy;
    for (const [poiId, count] of POI_SPAWN_PLAN) {
      const poi = this.world.poiById[poiId];
      if (!poi) continue;
      for (let k = 0; k < count && bi < BOT_TOTAL; k++) {
        let land = null;
        for (let tries = 0; tries < 7 && !land; tries++) {
          land = this.world.findFreeSpot(poi.x, poi.y, BOT_RADIUS, poi.major ? 175 : 95, rng);
        }
        if (!land) land = this.world.findFreeSpot(poi.x, poi.y, BOT_RADIUS, 320, rng) || { x: poi.x, y: poi.y };
        const proj = clamp(((poi.x - A.x) * dx + (poi.y - A.y) * dy) / len2, 0.04, 0.94) * PLANE_DURATION;
        const dropT = clamp(proj + (rng() - 0.5) * 1.9, 0.6, PLANE_DURATION - 1.1);
        const wid = pickWeapon(rng);
        const look = { ...looks[bi % looks.length] };
        bots.push({
          id: bi + 1, isPlayer: false, name: names[bi], look,
          x: A.x, y: A.y, angle: Math.PI / 2,
          hp: 100, maxHp: 100, shield: 0, shieldUntil: 0, rapidUntil: 0, rageUntil: 0, ghostUntil: 0,
          weaponId: wid, mag: WEAPONS[wid].mag, reloadTimer: 0, fireTimer: rng() * 0.8,
          alive: true, state: 'plane',
          drop: { sx: A.x, sy: A.y, tx: land.x, ty: land.y, t: 0, dur: 2.5, dropT },
          ability: abilities[bi], abilityCd: 1.5 + rng() * 5,
          targetId: null, wantFire: false, targetAngle: 0, aimOffset: 0, thinkT: rng() * 0.3,
          strafeDir: rng() < 0.5 ? -1 : 1, strafeT: 0.8 + rng() * 1.5,
          speed: 148 + rng() * 34, poiId, wp: null, wpT: 0,
          hitFlash: 0, muzzle: 0, skill: 0.78 + rng() * 0.5,
          moveX: 0, moveY: 0, moving: false, deadT: 0,
        });
        bi++;
      }
    }
    this.bots = bots;
  }

  spawnLoot() {
    const rng = mulberry32(this.world.seed + 4242);
    this.loot = [];
    for (const s of this.world.lootSpots) {
      const r = rng();
      if (r < 0.66) {
        this.loot.push({ x: s.x, y: s.y, kind: 'weapon', weaponId: pickWeapon(rng), taken: false, bob: rng() * TAU, poi: s.poi });
      } else if (r < 0.88) {
        this.loot.push({ x: s.x, y: s.y, kind: 'medkit', weaponId: null, taken: false, bob: rng() * TAU, poi: s.poi });
      }
    }
  }

  resetHudDom() {
    const e = this.el;
    e.pauseOverlay.hidden = true;
    e.resultOverlay.hidden = true;
    e.pickupPrompt.hidden = true;
    e.stealToast.classList.remove('is-visible');
    e.hintToast.classList.remove('is-visible');
    e.zoneVignette.classList.remove('is-outside');
    e.zoneChip.classList.remove('is-shrinking', 'is-final', 'is-outside');
    e.dmgVignette.style.opacity = '0';
    e.killFeed.innerHTML = '';
    e.confetti.innerHTML = '';
    e.resultCard.dataset.win = '0';
    e.abilityBar.innerHTML = '';
    e.controlsHint.classList.remove('is-faded');
    e.dropHud.hidden = false;
    this.setEl(e.aliveCount, '20');
    this.setEl(e.killCount, '0');
    e.hpText._v = null; e.ammoMag._v = null; e.ammoReserve._v = null;
    e.hpFill.style.width = '100%';
    e.vitals.classList.remove('is-low');
    e.shieldLine.classList.remove('is-on');
    e.shieldFill.style.width = '0%';
    e.reloadLine?.classList?.remove?.('is-on');
    e.reloadFill.style.width = '0%';
    e.medkitCount._v = null;
    e.zoneState._v = null; e.zoneTimer._v = null;
  }

  setEl(el, v) { if (el && el._v !== v) { el._v = v; el.textContent = v; } }

  buildAbilityBar() {
    const p = this.player;
    if (!p) return;
    const html = p.abilities.map((slot, i) => {
      if (!slot.id) {
        return `<button class="ability-slot is-empty" data-slot="${i}" tabindex="-1" aria-label="Espaço vazio"><span class="ability-key">${i + 1}</span><span class="ability-ico">${iconSvg('lock')}</span><span class="ability-name">Vazio</span><span class="ability-cd"></span></button>`;
      }
      const ab = ABILITIES[slot.id];
      return `<button class="ability-slot" data-slot="${i}" style="--c:${ab.color}" aria-label="${ab.name} (${i + 1})"><span class="ability-key">${i + 1}</span><span class="ability-ico">${iconSvg(ab.icon)}</span><span class="ability-name">${ab.hud}</span><span class="ability-cd"></span><span class="ability-ring"></span></button>`;
    }).join('');
    this.el.abilityBar.innerHTML = html;
    this.abilityEls = [...this.el.abilityBar.querySelectorAll('.ability-slot')];
    this.abilityEls.forEach((btn, i) => btn.addEventListener('click', () => this.useAbility(i)));
  }

  // =========================================================================
  // Avião, salto e pouso
  // =========================================================================
  jumpPlayer(auto = false) {
    if (this.phase !== 'plane') return;
    const p = this.player;
    if (!p || !p.inPlane) return;
    p.inPlane = false;
    this.phase = 'drop';
    this.gameEl.dataset.phase = 'drop';
    const ang = this.planeAngle;
    const sx = this.planePos.x, sy = this.planePos.y;
    const tx = clamp(sx + Math.cos(ang) * 150, 160, WORLD_SIZE - 160);
    const ty = clamp(sy + Math.sin(ang) * 150, 160, WORLD_SIZE - 160);
    p.x = sx; p.y = sy;
    p.drop = { sx, sy, tx, ty, t: 0, dur: 2.9 };
    p.angle = ang;
    this.audio.play('jump');
    this.el.dropHud.hidden = true;
    if (auto) this.showHint('Pulo automático! Ajuste o pouso com WASD ou o analógico', 2.6);
    else this.showHint('Use WASD (ou o analógico) para ajustar o pouso', 2.6);
  }

  startBotDrop(b, forced = false) {
    const d = b.drop;
    d.sx = this.planePos.x; d.sy = this.planePos.y;
    b.x = d.sx; b.y = d.sy;
    d.t = 0;
    d.dur = clamp(Math.hypot(d.tx - d.sx, d.ty - d.sy) / 600, 1.7, 3.9);
    b.state = 'drop';
    if (forced) d.dur = Math.min(d.dur, 2.2);
  }

  landPlayer() {
    const p = this.player, d = p.drop;
    let lx = d.tx, ly = d.ty;
    if (!this.world.canStand(lx, ly, 15)) {
      const spot = this.world.findFreeSpot(lx, ly, 15, 110, this.rng);
      if (spot) { lx = spot.x; ly = spot.y; }
    }
    p.x = lx; p.y = ly; p.drop = null;
    this.phase = 'ground';
    this.gameEl.dataset.phase = 'ground';
    this.audio.play('land');
    this.spawnDust(lx, ly, 12, 'rgba(220,205,170,0.7)');
    this.ringBurst(lx, ly, '#ffd166');
    const touch = this.touchUsed || document.body.classList.contains('is-touch');
    this.showHint(touch
      ? 'Aproxime-se de armas e toque em PEGAR. Elimine para roubar habilidades!'
      : 'Saque armas com E e sobreviva. Elimine para roubar habilidades!', 3.8);
  }

  exitToLobby() {
    this.stop();
    this.onExit?.();
  }

  stop() {
    this.loopOn = false;
    cancelAnimationFrame(this.raf);
    this.running = false; this.paused = false; this.ended = true;
    this.keys.clear(); this.mouse.down = false;
    this.el.pauseOverlay.hidden = true;
    this.el.resultOverlay.hidden = true;
    this.el.pickupPrompt.hidden = true;
    this.el.stealToast.classList.remove('is-visible');
    this.el.hintToast.classList.remove('is-visible');
  }

  togglePause() {
    if (!this.running || this.ended) return;
    this.paused = !this.paused;
    this.el.pauseOverlay.hidden = !this.paused;
    this.audio?.play(this.paused ? 'open' : 'close');
    if (this.paused) { this.mouse.down = false; this.keys.clear(); }
    else this.lastTs = 0;
  }

  // =========================================================================
  // Atualização principal
  // =========================================================================
  update(dt) {
    const p = this.player;
    this.time += dt;
    this.hitMarker = Math.max(0, this.hitMarker - dt);
    this.shake = Math.max(0, this.shake - dt * 28);
    if (this.stealTimer > 0) { this.stealTimer -= dt; if (this.stealTimer <= 0) this.el.stealToast.classList.remove('is-visible'); }
    if (this.hintTimer > 0) { this.hintTimer -= dt; if (this.hintTimer <= 0) this.el.hintToast.classList.remove('is-visible'); }

    // voo da aeronave
    if (this.planeVisible) {
      this.planeT += dt;
      const k = clamp(this.planeT / PLANE_DURATION, 0, 1);
      this.planePos.x = lerp(FLIGHT_A.x, FLIGHT_B.x, k);
      this.planePos.y = lerp(FLIGHT_A.y, FLIGHT_B.y, k);
      if (this.phase === 'plane' && this.planeT >= PLANE_AUTO_JUMP) this.jumpPlayer(true);
      for (const b of this.bots) {
        if (b.state === 'plane' && this.planeT >= b.drop.dropT) this.startBotDrop(b);
      }
      if (this.planeT >= PLANE_DURATION) {
        this.planeVisible = false;
        if (p.inPlane) this.jumpPlayer(true);
        for (const b of this.bots) if (b.state === 'plane') this.startBotDrop(b, true);
      }
    }

    this.updateZone(dt);
    this.updatePlayer(dt);
    this.updateBots(dt);
    this.updateBullets(dt);
    this.updateGrenades(dt);
    this.updateCapsules(dt);
    this.updateParticles(dt);
    this.updateTexts(dt);
    this.updatePickup();

    // câmera
    let tx = p.x, ty = p.y;
    if (p.inPlane) { tx = this.planePos.x; ty = this.planePos.y; }
    const ck = 1 - Math.exp(-dt * (p.inPlane ? 4 : 7.5));
    this.cam.x += (tx - this.cam.x) * ck;
    this.cam.y += (ty - this.cam.y) * ck;
    this.clampCam();
    if (this.pings.length) this.pings = this.pings.filter((g) => this.time - g.t < 2.3);

    if (this.phase === 'dead') {
      this.finalTimer -= dt;
      if (this.finalTimer <= 0) this.finishMatch(false);
    } else if (this.phase === 'ground' && p.alive) {
      let aliveBots = 0;
      for (const b of this.bots) if (b.alive) aliveBots++;
      if (aliveBots === 0) this.finishMatch(true);
    }

    this.updateHud(dt);
  }

  // -------------------------------------------------------------------------
  // Zona
  // -------------------------------------------------------------------------
  updateZone(dt) {
    const z = this.zone;
    if (z.state === 'final') { this.applyZoneDamage(dt); return; }
    z.timer -= dt;
    if (z.state === 'wait') {
      if (z.timer <= 0) {
        z.state = 'shrink';
        z.timer = ZONE_SHRINKS[z.phase];
        z.from = { ...z.current };
        z.to = { ...z.next };
        this.audio.play('zoneAlert');
        this.showHint(z.phase >= 5 ? 'A zona está fechando! Corra para o centro!' : `Zona ${z.phase + 1} fechando! Vá para a área segura`, 2.6);
      }
    } else if (z.state === 'shrink') {
      const total = ZONE_SHRINKS[z.phase];
      const k = clamp(1 - z.timer / total, 0, 1);
      z.current.x = lerp(z.from.x, z.to.x, k);
      z.current.y = lerp(z.from.y, z.to.y, k);
      z.current.r = lerp(z.from.r, z.to.r, k);
      if (z.timer <= 0) {
        z.current = { ...z.to };
        z.phase++;
        if (z.phase >= ZONE_WAITS.length) {
          z.state = 'final'; z.timer = 0; z.dps = ZONE_DPS[ZONE_DPS.length - 1]; z.next = null; z.from = null; z.to = null;
        } else {
          z.state = 'wait'; z.timer = ZONE_WAITS[z.phase]; z.dps = ZONE_DPS[z.phase];
          z.next = this.pickNextCircle(z.current, ZONE_RADII[z.phase + 1]);
          z.from = null; z.to = null;
        }
      }
    }
    this.applyZoneDamage(dt);
  }

  applyZoneDamage(dt) {
    const z = this.zone;
    this.zoneTick += dt;
    if (this.zoneTick < 0.25) return;
    const step = this.zoneTick;
    this.zoneTick = 0;
    const dmg = z.dps * step;
    const p = this.player;
    if (p.alive && !p.inPlane && !p.drop) {
      const d = Math.hypot(p.x - z.current.x, p.y - z.current.y);
      if (d > z.current.r) {
        this.applyDamage(p, dmg, -1, null);
        this.audio.play('hurtZone');
      }
    }
    for (const b of this.bots) {
      if (!b.alive || b.state !== 'ground') continue;
      const d = Math.hypot(b.x - z.current.x, b.y - z.current.y);
      if (d > z.current.r) this.applyDamage(b, dmg, -1, null);
    }
  }

  // -------------------------------------------------------------------------
  // Jogador
  // -------------------------------------------------------------------------
  updatePlayer(dt) {
    const p = this.player;
    if (!p) return;
    const now = this.time;
    for (const s of p.abilities) if (s.cd > 0) s.cd = Math.max(0, s.cd - dt);
    if (p.medUseTimer > 0) p.medUseTimer -= dt;
    p.fireTimer = Math.max(0, p.fireTimer - dt);
    p.muzzle = Math.max(0, p.muzzle - dt);
    p.hitFlash = Math.max(0, p.hitFlash - dt);
    p.recoil = Math.max(0, p.recoil - dt * 6);

    // mira do mouse em coordenadas do mundo
    this.mouse.wx = this.cam.x + (this.mouse.x - this.w / 2) / this.zoom;
    this.mouse.wy = this.cam.y + (this.mouse.y - this.h / 2) / this.zoom;

    if (p.inPlane) {
      p.x = this.planePos.x; p.y = this.planePos.y; p.angle = this.planeAngle;
      return;
    }

    if (p.drop) {
      const d = p.drop;
      let ix = 0, iy = 0;
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) ix += 1;
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) ix -= 1;
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) iy += 1;
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) iy -= 1;
      if (this.sticks.move.active) { ix += this.sticks.move.dx; iy += this.sticks.move.dy; }
      const len = Math.hypot(ix, iy);
      if (len > 1) { ix /= len; iy /= len; }
      const steer = 195;
      d.tx = clamp(clamp(d.tx + ix * steer * dt, d.sx - 430, d.sx + 430), 130, WORLD_SIZE - 130);
      d.ty = clamp(clamp(d.ty + iy * steer * dt, d.sy - 430, d.sy + 430), 130, WORLD_SIZE - 130);
      d.t += dt;
      const k = clamp(d.t / d.dur, 0, 1);
      p.x = lerp(d.sx, d.tx, k);
      p.y = lerp(d.sy, d.ty, k);
      p.angle = rotateToward(p.angle, Math.atan2(d.ty - d.sy, d.tx - d.sx), dt * 3);
      if (k >= 1) this.landPlayer();
      return;
    }

    if (!p.alive) return;

    if (p.shield > 0 && now >= p.shieldUntil) { p.shield = 0; p.shieldUntil = 0; }

    // movimento
    let ix = 0, iy = 0;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) ix += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) ix -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) iy += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) iy -= 1;
    if (this.sticks.move.active) { ix += this.sticks.move.dx; iy += this.sticks.move.dy; }
    const mlen = Math.hypot(ix, iy);
    if (mlen > 1) { ix /= mlen; iy /= mlen; }
    this.playerMoving = mlen > 0.08;
    if (this.playerMoving) {
      const sp = PLAYER_SPEED;
      const res = moveCircle(this.world, p.x, p.y, ix * sp * dt, iy * sp * dt, 15);
      p.x = res.x; p.y = res.y;
      p.stepDust -= dt;
      if (p.stepDust <= 0) {
        p.stepDust = 0.17;
        this.addParticle({ type: 'dust', x: p.x - ix * 12 + (this.rng() - 0.5) * 8, y: p.y - iy * 12 + 9 * (iy >= 0 ? 1 : -1), vx: -ix * 16, vy: -iy * 16 + 3, life: 0.38, size: 5.5, color: 'rgba(214,198,160,0.5)' });
      }
    }

    // mira
    const aim = this.sticks.aim;
    let targetAngle = p.angle;
    if (aim.active && aim.mag > 0.22) targetAngle = Math.atan2(aim.dy, aim.dx);
    else if (this.mouse.hasMoved) targetAngle = Math.atan2(this.mouse.wy - p.y, this.mouse.wx - p.x);
    p.angle = rotateToward(p.angle, targetAngle, dt * 24);

    // recarga e tiro
    if (p.reloadUntil > 0) {
      if (now >= p.reloadUntil) this.finishReload();
    } else {
      if (p.autoReload > 0) {
        p.autoReload -= dt;
        if (p.autoReload <= 0) this.startReload();
      }
      const wantShoot = this.mouse.down || (aim.active && aim.mag > 0.5);
      if (wantShoot) this.tryShootPlayer();
    }
  }

  currentWeapon() {
    const p = this.player;
    const entry = p.weapons[p.weaponIndex] || p.weapons[0];
    return { entry, def: WEAPONS[entry.id] };
  }

  tryShootPlayer() {
    const p = this.player;
    const { entry, def: w } = this.currentWeapon();
    if (p.fireTimer > 0 || p.reloadUntil > 0) return;
    if (entry.mag <= 0) {
      if (entry.reserve > 0) this.startReload();
      else { this.audio.play('empty'); p.fireTimer = 0.32; }
      return;
    }
    const rapid = this.time < p.rapidUntil;
    const rage = this.time < p.rageUntil;
    p.fireTimer = (60 / w.rpm) * (rapid ? 0.5 : 1);
    entry.mag--;
    const muzzleX = p.x + Math.cos(p.angle) * 26, muzzleY = p.y + Math.sin(p.angle) * 26;
    const spread = (w.spread * Math.PI / 180) * (this.playerMoving ? 1.2 : 0.9) * (rapid ? 1.25 : 1);
    const pellets = w.pellets;
    for (let i = 0; i < pellets; i++) {
      const a = p.angle + (pellets > 1
        ? (i / (pellets - 1) - 0.5) * spread * 1.8 + (this.rng() - 0.5) * spread * 0.5
        : (this.rng() - 0.5) * spread * 2);
      this.bullets.push({
        x: muzzleX, y: muzzleY, vx: Math.cos(a) * w.speed, vy: Math.sin(a) * w.speed,
        dmg: w.dmg * (rage ? 1.6 : 1), owner: 0, weaponId: w.id, life: w.range / w.speed, maxLife: w.range / w.speed,
        color: '#ffe08a', width: w.id === 'sniper' ? 3.4 : w.id === 'shotgun' ? 2.4 : 2.1,
      });
    }
    p.muzzle = 0.06; p.recoil = 1;
    this.shake = Math.min(5, this.shake + (w.id === 'shotgun' ? 3 : w.id === 'sniper' ? 4 : w.id === 'rifle' ? 1.2 : 0.6));
    this.addParticle({ type: 'muzzle', x: muzzleX, y: muzzleY, vx: Math.cos(p.angle) * 60, vy: Math.sin(p.angle) * 60, life: 0.06, size: w.id === 'shotgun' ? 27 : w.id === 'sniper' ? 25 : 18, color: '#ffe6a0' });
    this.audio.play('shoot', { weapon: w.id });
    if (entry.mag === 0) p.autoReload = 0.2;
  }

  startReload() {
    const p = this.player;
    if (!p || !p.alive || p.inPlane || p.drop || p.reloadUntil > 0) return;
    const { entry, def: w } = this.currentWeapon();
    if (entry.mag >= w.mag || entry.reserve <= 0) return;
    p.reloadStart = this.time; p.reloadUntil = this.time + w.reload; p.autoReload = 0;
    this.audio.play('reload');
  }

  finishReload() {
    const p = this.player;
    const { entry, def: w } = this.currentWeapon();
    const need = w.mag - entry.mag;
    const take = Math.min(need, entry.reserve);
    entry.mag += take; entry.reserve -= take;
    p.reloadUntil = 0;
    this.audio.play('reloadDone');
  }

  swapWeapon() {
    const p = this.player;
    if (!p || !p.alive || p.inPlane || p.drop || p.weapons.length < 2) return;
    p.weaponIndex = p.weapons.length > 1 ? 1 - p.weaponIndex : 0;
    p.reloadUntil = 0; p.autoReload = 0; p.fireTimer = Math.max(p.fireTimer, 0.22);
    this.audio.play('switch');
  }

  useMedkit() {
    const p = this.player;
    if (!p || !p.alive || this.phase !== 'ground' || p.medUseTimer > 0) return;
    if (p.hp >= 100) { this.showHint('Sua vida já está cheia', 1.3); return; }
    if (p.medkits <= 0) { this.audio.play('empty'); this.showHint('Sem kits médicos', 1.4); return; }
    p.medkits--; p.medUseTimer = 1;
    const before = p.hp;
    p.hp = Math.min(100, p.hp + 40);
    this.audio.play('heal');
    this.floatText(p.x, p.y - 28, `+${Math.round(p.hp - before)}`, '#4be08a', 20);
    this.healBurst(p.x, p.y, '#4be08a');
  }

  // -------------------------------------------------------------------------
  // Habilidades do jogador
  // -------------------------------------------------------------------------
  useAbility(i) {
    const p = this.player;
    if (!p || !p.alive || p.inPlane || p.drop || this.phase !== 'ground') return;
    const slot = p.abilities[i];
    if (!slot) return;
    if (!slot.id) {
      this.audio.play('abilityCooldown');
      this.showHint(i === 1 ? 'Espaço vazio: elimine alguém e pegue a cápsula para roubar a habilidade' : 'Espaço vazio: continue roubando habilidades', 1.8);
      return;
    }
    if (slot.cd > 0) {
      this.audio.play('abilityCooldown');
      this.showHint(`${ABILITIES[slot.id].name} recarregando (${Math.ceil(slot.cd)}s)`, 1.1);
      return;
    }
    const ab = ABILITIES[slot.id];
    let used = false;
    switch (slot.id) {
      case 'dash': used = this.castDash(150); break;
      case 'heal': {
        if (p.hp >= 100) { this.showHint('Sua vida já está cheia', 1.2); }
        else {
          const before = p.hp;
          p.hp = Math.min(100, p.hp + 45);
          this.floatText(p.x, p.y - 28, `+${Math.round(p.hp - before)}`, '#4be08a', 20);
          this.healBurst(p.x, p.y, '#4be08a');
          used = true;
        }
        break;
      }
      case 'shield':
        p.shield = Math.max(p.shield, 55); p.shieldUntil = this.time + 8;
        this.floatText(p.x, p.y - 28, 'ESCUDO +55', '#4bc8ff', 17); this.ringBurst(p.x, p.y, '#4bc8ff'); used = true; break;
      case 'rapid':
        p.rapidUntil = this.time + 5.5;
        this.floatText(p.x, p.y - 28, 'RAJADA!', '#ffd34d', 18); this.ringBurst(p.x, p.y, '#ffd34d'); used = true; break;
      case 'rage':
        p.rageUntil = this.time + 6.5;
        this.floatText(p.x, p.y - 28, 'FÚRIA +60%', '#ff5a36', 18); this.ringBurst(p.x, p.y, '#ff5a36'); used = true; break;
      case 'grenade': used = this.throwGrenade(p); break;
      case 'ghost':
        p.ghostUntil = this.time + 4.5;
        this.floatText(p.x, p.y - 28, 'FANTASMA', '#b39bff', 18); this.ringBurst(p.x, p.y, '#b39bff'); used = true; break;
      case 'blink': used = this.castBlink(190); break;
    }
    if (used) {
      slot.cd = ab.cooldown;
      const snd = { dash: 'abilityDash', heal: 'heal', shield: 'abilityShield', rapid: 'abilityRapid', rage: 'abilityRage', ghost: 'abilityGhost', blink: 'abilityBlink' }[slot.id];
      if (snd) this.audio.play(snd);
    } else if (slot.id === 'dash' || slot.id === 'blink') {
      this.showHint('Sem espaço livre nessa direção', 1.2);
      this.audio.play('abilityCooldown');
    } else if (slot.id === 'grenade') {
      this.showHint('Não foi possível lançar a bomba aqui', 1.3);
      this.audio.play('abilityCooldown');
    }
  }

  castDash(dist) {
    const p = this.player;
    const steps = 15, step = dist / steps;
    let travelled = 0;
    const ox = p.x, oy = p.y;
    const ca = Math.cos(p.angle), sa = Math.sin(p.angle);
    for (let i = 0; i < steps; i++) {
      const nx = p.x + ca * step, ny = p.y + sa * step;
      if (!this.world.canStand(nx, ny, 15)) break;
      p.x = nx; p.y = ny; travelled += step;
      if (i % 3 === 0) this.addParticle({ type: 'trail', x: p.x, y: p.y + 4, life: 0.32, size: 15, color: 'rgba(255,178,30,0.5)' });
    }
    if (travelled < 12) { p.x = ox; p.y = oy; return false; }
    for (let i = 0; i < 8; i++) this.addParticle({ type: 'spark', x: lerp(ox, p.x, i / 8) + (this.rng() - 0.5) * 14, y: lerp(oy, p.y, i / 8) + (this.rng() - 0.5) * 14, vx: (this.rng() - 0.5) * 70, vy: (this.rng() - 0.5) * 70, life: 0.3, size: 6, color: '#ffcf6a' });
    this.ringBurst(ox, oy, 'rgba(255,178,30,0.8)');
    return true;
  }

  castBlink(dist) {
    const p = this.player;
    const ca = Math.cos(p.angle), sa = Math.sin(p.angle);
    let d = 0;
    while (d + 10 <= dist) {
      const nd = d + 10;
      if (this.world.canStand(p.x + ca * nd, p.y + sa * nd, 15)) d = nd; else break;
    }
    if (d < 25) return false;
    const ox = p.x, oy = p.y;
    this.ringBurst(ox, oy, '#38e8d0');
    for (let i = 0; i < 6; i++) this.addParticle({ type: 'trail', x: lerp(ox, p.x + ca * d, i / 6), y: lerp(oy, p.y + sa * d, i / 6), life: 0.35, size: 13, color: 'rgba(56,232,208,0.45)' });
    p.x += ca * d; p.y += sa * d;
    this.ringBurst(p.x, p.y, '#38e8d0');
    return true;
  }

  throwGrenade(p) {
    const aim = this.sticks.aim;
    let angle = p.angle, distance = 380;
    if (aim.active && aim.mag > 0.2) {
      angle = Math.atan2(aim.dy, aim.dx);
      distance = 170 + aim.mag * 350;
    } else if (this.mouse.hasMoved) {
      const dx = this.mouse.wx - p.x, dy = this.mouse.wy - p.y;
      angle = Math.atan2(dy, dx);
      distance = clamp(Math.hypot(dx, dy), 150, 520);
    }
    // não deixa cair no mar/lago: reduz a distância até um ponto válido
    let tx = p.x, ty = p.y;
    let ok = false;
    for (let d = distance; d >= 60; d -= 25) {
      tx = p.x + Math.cos(angle) * d; ty = p.y + Math.sin(angle) * d;
      if (this.world.isLand(tx, ty, 14) && !this.world.inLake(tx, ty, 10)) { ok = true; break; }
    }
    if (!ok) return false;
    this.launchGrenade(p.x, p.y, tx, ty, 0, 0.8);
    this.audio.play('grenadeThrow');
    return true;
  }

  launchGrenade(sx, sy, tx, ty, owner, fuse = 0.85) {
    this.grenades.push({ sx, sy, tx, ty, x: sx, y: sy, t: 0, fly: 0.55, fuse, owner, radius: 125 });
  }

  updateGrenades(dt) {
    for (const g of this.grenades) {
      g.fuse -= dt;
      if (g.t < g.fly) {
        g.t += dt;
        const k = clamp(g.t / g.fly, 0, 1);
        g.x = lerp(g.sx, g.tx, k); g.y = lerp(g.sy, g.ty, k);
      } else { g.x = g.tx; g.y = g.ty; }
      if (g.fuse <= 0) { g.exploded = true; this.explodeGrenade(g); }
    }
    if (this.grenades.length) this.grenades = this.grenades.filter((g) => !g.exploded);
  }

  explodeGrenade(g) {
    const ownerIsPlayer = g.owner === 0;
    const pd = Math.hypot(g.x - this.player.x, g.y - this.player.y);
    this.audio.play('explosion', { volume: clamp(0.35, 1 - pd / 1400, 1) });
    if (pd < 760) this.shake = Math.min(14, this.shake + 9 * (1 - pd / 800));
    this.ringBurst(g.x, g.y, '#ffb24a', 125);
    for (let i = 0; i < 22; i++) {
      const a = this.rng() * TAU, sp = 60 + this.rng() * 320;
      this.addParticle({ type: 'spark', x: g.x, y: g.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.35 + this.rng() * 0.35, size: 5 + this.rng() * 6, color: ['#fff1b0', '#ffb347', '#ff7a2a', '#ffd166'][i % 4] });
    }
    for (let i = 0; i < 10; i++) {
      const a = this.rng() * TAU, sp = 20 + this.rng() * 70;
      this.addParticle({ type: 'smoke', x: g.x + (this.rng() - 0.5) * 50, y: g.y + (this.rng() - 0.5) * 50, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 18, life: 0.9 + this.rng() * 0.6, size: 20 + this.rng() * 18, color: 'rgba(70,64,60,0.5)' });
    }
    const hitList = [];
    const p = this.player;
    if (p.alive && !p.inPlane && !p.drop && g.owner !== 0) {
      const d = Math.hypot(p.x - g.x, p.y - g.y);
      if (d < g.radius) hitList.push({ e: p, d });
    }
    for (const b of this.bots) {
      if (!b.alive || b.state !== 'ground' || b.id === g.owner) continue;
      const d = Math.hypot(b.x - g.x, b.y - g.y);
      if (d < g.radius) hitList.push({ e: b, d });
    }
    for (const { e, d } of hitList) {
      let dmg = lerp(78, 24, clamp(d / g.radius, 0, 1));
      if (!ownerIsPlayer) dmg *= 0.5;
      if (ownerIsPlayer && !e.isPlayer) dmg *= 1;
      this.applyDamage(e, dmg, g.owner, 'grenade');
    }
  }

  // -------------------------------------------------------------------------
  // Dano, morte e fim de partida
  // -------------------------------------------------------------------------
  applyDamage(target, amount, sourceId, weaponId) {
    if (!target || !target.alive) return;
    let dmg = amount;
    let absorbed = 0;
    if (target.shield > 0) {
      absorbed = Math.min(target.shield, dmg);
      target.shield -= absorbed; dmg -= absorbed;
      if (target.shield <= 0.001) { target.shield = 0; target.shieldUntil = 0; }
    }
    let hpLoss = 0;
    if (dmg > 0) {
      hpLoss = Math.min(target.hp, dmg);
      target.hp -= dmg;
      target.hitFlash = 0.2;
    }
    const total = hpLoss + absorbed;
    if (sourceId === 0 && !target.isPlayer) {
      this.stats.damage += Math.round(total);
      this.hitMarker = 0.16;
      this.audio.play('hitmarker');
      if (total > 0.5 && this.texts.length < 34) {
        this.floatText(target.x + (this.rng() - 0.5) * 16, target.y - 26 - this.rng() * 8, String(Math.max(1, Math.round(total))), absorbed > 0 ? '#8fe0ff' : '#fff4d6', 15);
      }
      if (target.alive) { target.targetId = 0; target.thinkT = Math.min(target.thinkT, 0.04); target.wp = null; }
    } else if (target.isPlayer) {
      if (total > 0.5) {
        this.dmgFlash = Math.min(1, this.dmgFlash + total / 60 + 0.14);
        this.shake = Math.min(11, this.shake + 0.8 + total * 0.07);
        this.audio.play('hurt');
        if (this.texts.length < 34) this.floatText(target.x + (this.rng() - 0.5) * 12, target.y - 28, `-${Math.max(1, Math.round(total))}`, absorbed > 0 ? '#8fe0ff' : '#ff6b6b', 16);
      }
    }
    if (target.hp <= 0) {
      if (target.isPlayer) this.killPlayer(sourceId, weaponId);
      else this.killBot(target, sourceId, weaponId);
    }
  }

  killBot(bot, sourceId, weaponId) {
    if (!bot.alive) return;
    bot.alive = false; bot.hp = 0; bot.state = 'dead'; bot.targetId = null; bot.wantFire = false; bot.moving = false; bot.deadT = this.time;
    this.spawnDeath(bot.x, bot.y, bot.look.shirt);
    if (bot.ability) {
      this.capsules.push({ x: bot.x, y: bot.y, abilityId: bot.ability, t: this.time, taken: false, bob: this.rng() * TAU });
    }
    const srcName = sourceId === 0 ? 'Você' : sourceId === -1 ? 'Zona' : (this.bots.find((b) => b.id === sourceId)?.name || 'Ilha');
    this.addFeed(srcName, sourceId === 0 ? 'player' : sourceId === -1 ? 'zone' : 'bot', this.weaponLabel(weaponId), bot.name);
    if (sourceId === 0) {
      this.stats.kills++;
      this.audio.play('kill');
      const ab = ABILITIES[bot.ability];
      this.showHint(`Você eliminou ${bot.name}! Pegue a cápsula para roubar ${ab ? ab.name : 'a habilidade'}.`, 2.7);
      this.ringBurst(bot.x, bot.y, '#ffb21e');
    }
    if (sourceId >= 0) this.addPing(bot.x, bot.y, sourceId !== 0);
  }

  killPlayer(sourceId, weaponId) {
    const p = this.player;
    if (!p.alive) return;
    p.alive = false; p.hp = 0; p.shield = 0; p.drop = null;
    let aliveBots = 0;
    for (const b of this.bots) if (b.alive) aliveBots++;
    this.placement = aliveBots + 1;
    this.phase = 'dead';
    this.gameEl.dataset.phase = 'dead';
    this.finalTimer = 1.05;
    this.dmgFlash = 1; this.shake = 10; this.mouse.down = false;
    this.spawnDeath(p.x, p.y, '#ff8a1f');
    const srcName = sourceId === -1 ? 'Zona' : (this.bots.find((b) => b.id === sourceId)?.name || 'Ilha');
    this.addFeed(srcName, sourceId === -1 ? 'zone' : 'bot', this.weaponLabel(weaponId), 'Você');
    this.audio.play('lose');
    this.showHint('Você caiu!', 2.2);
  }

  weaponLabel(weaponId) {
    if (weaponId === 'grenade') return 'Bomba';
    return WEAPONS[weaponId]?.name || (weaponId ? 'Arma' : 'Zona');
  }

  saveStats(win, place) {
    try {
      let st = {};
      try { st = JSON.parse(localStorage.getItem(STATS_KEY) || '{}') || {}; } catch { st = {}; }
      st.games = (st.games || 0) + 1;
      st.wins = (st.wins || 0) + (win ? 1 : 0);
      st.kills = (st.kills || 0) + this.stats.kills;
      st.stolen = (st.stolen || 0) + this.stats.stolen;
      st.best = win ? 1 : Math.min(st.best || 20, place);
      localStorage.setItem(STATS_KEY, JSON.stringify(st));
    } catch { /* armazenamento indisponível */ }
  }

  finishMatch(win) {
    if (this.ended) return;
    this.ended = true; this.running = false; this.paused = false;
    this.phase = 'over'; this.gameEl.dataset.phase = 'over';
    this.mouse.down = false; this.keys.clear();
    const p = this.player;
    const place = win ? 1 : clamp(this.placement || 20, 2, 20);
    this.placement = place;
    const e = this.el;
    e.resultCard.dataset.win = win ? '1' : '0';
    this.setEl(e.resultKicker, win ? 'CAMPEÃO DA ILHA' : 'FIM DE JOGO');
    this.setEl(e.resultTitle, win ? 'VITÓRIA!' : 'VOCÊ CAIU');
    this.setEl(e.resultSub, win ? 'Você dominou a Ilha Brava e roubou o show.' : `Você ficou em #${place} de 20. A ilha não perdoou.`);
    this.setEl(e.resultPlace, `#${place}`);
    this.setEl(e.resultKills, String(this.stats.kills));
    this.setEl(e.resultDamage, String(this.stats.damage));
    this.setEl(e.resultStolen, String(this.stats.stolen));
    this.setEl(e.resultTime, fmtTime(this.time));
    const slots = p.abilities || [];
    e.resultAbilities.innerHTML = slots.map((s, i) => {
      if (!s.id) return '';
      const ab = ABILITIES[s.id];
      return `<span class="res-ab" style="--c:${ab.color}">${iconSvg(ab.icon)}<b>${ab.name}</b>${i === 0 ? '<em>BASE</em>' : ''}</span>`;
    }).join('');
    if (win) {
      const colors = ['#ffb21e', '#ff7a1f', '#3ee6d0', '#ffffff', '#c084fc', '#4be08a'];
      let html = '';
      for (let i = 0; i < 70; i++) {
        const left = Math.random() * 100, delay = Math.random() * 0.9, dur = 2.2 + Math.random() * 2.2;
        const col = colors[i % colors.length], w = 6 + Math.random() * 6, h = 8 + Math.random() * 10;
        html += `<i style="left:${left.toFixed(1)}%;width:${w.toFixed(0)}px;height:${h.toFixed(0)}px;background:${col};animation-delay:${delay.toFixed(2)}s;animation-duration:${dur.toFixed(2)}s"></i>`;
      }
      e.confetti.innerHTML = html;
    } else {
      e.confetti.innerHTML = '';
    }
    e.stealToast.classList.remove('is-visible');
    e.hintToast.classList.remove('is-visible');
    e.pickupPrompt.hidden = true;
    e.pauseOverlay.hidden = true;
    e.resultOverlay.hidden = false;
    this.audio.play(win ? 'win' : 'lose');
    this.saveStats(win, place);
  }

  // -------------------------------------------------------------------------
  // Bots
  // -------------------------------------------------------------------------
  getEntity(id) {
    if (id === 0) return this.player;
    return this.bots.find((b) => b.id === id) || null;
  }

  nearPlayer(x, y, r) {
    const p = this.player;
    return p && Math.hypot(p.x - x, p.y - y) < r;
  }

  safeSpot(x, y) {
    x = clamp(x, 220, WORLD_SIZE - 220); y = clamp(y, 220, WORLD_SIZE - 220);
    if (this.world.canStand(x, y, BOT_RADIUS)) return { x, y };
    const s = this.world.findFreeSpot(x, y, BOT_RADIUS, 120, this.rng);
    return s || { x, y };
  }

  updateBots(dt) {
    const now = this.time;
    for (const b of this.bots) {
      if (!b.alive) continue;
      b.hitFlash = Math.max(0, b.hitFlash - dt);
      b.muzzle = Math.max(0, b.muzzle - dt);
      if (b.state === 'plane') { b.x = this.planePos.x; b.y = this.planePos.y; continue; }
      if (b.state === 'drop') {
        const d = b.drop;
        d.t += dt;
        const k = clamp(d.t / d.dur, 0, 1);
        b.x = lerp(d.sx, d.tx, k); b.y = lerp(d.sy, d.ty, k);
        if (k >= 1) {
          b.state = 'ground';
          if (!this.world.canStand(b.x, b.y, BOT_RADIUS)) {
            const s = this.world.findFreeSpot(b.tx, b.ty, BOT_RADIUS, 100, this.rng);
            if (s) { b.x = s.x; b.y = s.y; }
          }
          b.angle = this.rng() * TAU;
          b.thinkT = 0.2 + this.rng() * 0.4;
        }
        continue;
      }
      // em solo
      if (b.shield > 0 && now >= b.shieldUntil) { b.shield = 0; b.shieldUntil = 0; }
      if (b.abilityCd > 0) b.abilityCd = Math.max(0, b.abilityCd - dt);
      b.thinkT -= dt;
      if (b.thinkT <= 0) {
        b.thinkT = 0.22 + this.rng() * 0.16;
        this.botThink(b);
      }
      this.botAct(b, dt);
    }
  }

  botThink(b) {
    const now = this.time;
    const p = this.player;
    const cands = [];
    // jogador (se visível para bots)
    if (p.alive && p.drop === null && !p.inPlane && now >= p.ghostUntil) {
      const d = Math.hypot(p.x - b.x, p.y - b.y);
      if (d < 600) cands.push({ e: p, score: d * 0.82 });
    }
    for (const o of this.bots) {
      if (o === b || !o.alive || o.state !== 'ground') continue;
      if (o.ghostUntil > now) continue;
      const d = Math.hypot(o.x - b.x, o.y - b.y);
      if (d < 380) cands.push({ e: o, score: d });
    }
    cands.sort((a, c) => a.score - c.score);

    let target = null;
    const keep = b.targetId !== null ? this.getEntity(b.targetId) : null;
    let keepOk = false;
    if (keep && keep.alive) {
      const kd = Math.hypot(keep.x - b.x, keep.y - b.y);
      if (keep.isPlayer) keepOk = kd < 680 && keep.drop === null && !keep.inPlane && now >= keep.ghostUntil;
      else keepOk = kd < 460 && keep.state === 'ground' && keep.ghostUntil <= now;
      if (keepOk) keepOk = this.world.hasLOS(b.x, b.y, keep.x, keep.y);
    }
    if (keepOk) target = keep;
    else {
      let checks = 0;
      for (const c of cands) {
        if (checks++ >= 3) break;
        if (this.world.hasLOS(b.x, b.y, c.e.x, c.e.y)) { target = c.e; break; }
      }
    }

    if (target) {
      b.targetId = target.id;
      const dx = target.x - b.x, dy = target.y - b.y;
      const d = Math.hypot(dx, dy) || 1;
      const w = WEAPONS[b.weaponId];
      b.targetAngle = Math.atan2(dy, dx);
      const err = (0.05 + d * 0.00024) / b.skill * (b.rapidUntil > now ? 1.35 : 1);
      b.aimOffset = (this.rng() - 0.5) * 2 * err;
      b.wantFire = d < Math.min(w.range + 80, 660);
      const nx = dx / d, ny = dy / d;
      const px = -ny * b.strafeDir, py = nx * b.strafeDir;
      if (d > w.desired * 1.25) { b.moveX = nx * 0.85 + px * 0.35; b.moveY = ny * 0.85 + py * 0.35; }
      else if (d < w.desired * 0.55 && w.id !== 'shotgun' && w.id !== 'sniper') { b.moveX = -nx * 0.8 + px * 0.4; b.moveY = -ny * 0.8 + py * 0.4; }
      else { b.moveX = px * 0.85 + nx * 0.15; b.moveY = py * 0.85 + ny * 0.15; }
      b.moving = true;
      b.wpT = 0.5;
      if ((b.strafeT -= 0.3) <= 0) { b.strafeT = 1 + this.rng() * 1.8; if (this.rng() < 0.55) b.strafeDir *= -1; }
      this.botAbilities(b, target, d, true);
      return;
    }

    // sem alvo: perambular / ir para a zona
    b.targetId = null; b.wantFire = false;
    const z = this.zone.current;
    const dz = Math.hypot(b.x - z.x, b.y - z.y);
    const outside = dz > z.r * 0.84;
    b.wpT -= 0.3;
    let needWp = !b.wp || b.wpT <= 0 || Math.hypot(b.wp.x - b.x, b.wp.y - b.y) < 48;
    if (outside) {
      if (needWp) {
        const a = this.rng() * TAU, rr = Math.sqrt(this.rng()) * Math.max(30, z.r * 0.45);
        b.wp = this.safeSpot(z.x + Math.cos(a) * rr, z.y + Math.sin(a) * rr);
        b.wpT = 3.5 + this.rng() * 2.5;
      }
    } else if (needWp) {
      let ax = null, ay = null;
      for (let i = 0; i < 4; i++) {
        const poi = this.world.pois[Math.floor(this.rng() * this.world.pois.length)];
        if (Math.hypot(poi.x - z.x, poi.y - z.y) < z.r * 0.8) { ax = poi.x; ay = poi.y; break; }
      }
      if (ax === null) { const a = this.rng() * TAU, rr = Math.sqrt(this.rng()) * z.r * 0.65; ax = z.x + Math.cos(a) * rr; ay = z.y + Math.sin(a) * rr; }
      b.wp = this.safeSpot(ax + (this.rng() - 0.5) * 170, ay + (this.rng() - 0.5) * 170);
      b.wpT = 6 + this.rng() * 5;
    }
    if (b.wp) {
      const dx = b.wp.x - b.x, dy = b.wp.y - b.y;
      const d = Math.hypot(dx, dy) || 1;
      b.moveX = dx / d; b.moveY = dy / d; b.targetAngle = Math.atan2(dy, dx);
      b.moving = true;
    } else { b.moving = false; b.moveX = 0; b.moveY = 0; }
    this.botAbilities(b, null, 0, false);
  }

  botAbilities(b, target, d, inCombat) {
    if (b.abilityCd > 0 || !b.ability) return;
    const now = this.time;
    let used = false;
    switch (b.ability) {
      case 'heal':
        if (b.hp < 52) {
          const before = b.hp; b.hp = Math.min(100, b.hp + 42); used = true;
          if (this.nearPlayer(b.x, b.y, 700)) this.floatText(b.x, b.y - 26, `+${Math.round(b.hp - before)}`, '#4be08a', 14);
          this.healBurst(b.x, b.y, '#4be08a');
        }
        break;
      case 'shield':
        if (b.shield <= 0 && (inCombat || b.hp < 80)) { b.shield = 50; b.shieldUntil = now + 8; used = true; this.ringBurst(b.x, b.y, '#4bc8ff'); }
        break;
      case 'rapid':
        if (inCombat && b.rapidUntil < now && this.rng() < 0.55) { b.rapidUntil = now + 5; used = true; this.ringBurst(b.x, b.y, '#ffd34d'); }
        break;
      case 'rage':
        if (inCombat && b.rageUntil < now && this.rng() < 0.55) { b.rageUntil = now + 6; used = true; this.ringBurst(b.x, b.y, '#ff5a36'); }
        break;
      case 'grenade':
        if (inCombat && target && d > 170 && d < 520 && this.rng() < 0.4) {
          const tx = clamp(target.x + (this.rng() - 0.5) * 70, 140, WORLD_SIZE - 140);
          const ty = clamp(target.y + (this.rng() - 0.5) * 70, 140, WORLD_SIZE - 140);
          if (this.world.isLand(tx, ty, 12) && !this.world.inLake(tx, ty, 8)) {
            this.launchGrenade(b.x, b.y, tx, ty, b.id, 0.9); used = true;
            if (this.nearPlayer(b.x, b.y, 700)) this.audio.play('grenadeThrow', { volume: 0.5 });
          }
        }
        break;
      case 'ghost':
        if (b.hp < 38 && b.ghostUntil < now && (inCombat || this.rng() < 0.3)) { b.ghostUntil = now + 4.5; used = true; this.ringBurst(b.x, b.y, '#b39bff'); }
        break;
      case 'blink':
        if (inCombat && target && d > 330) {
          const ang = Math.atan2(target.y - b.y, target.x - b.x);
          const moved = this.blinkBot(b, ang, 150);
          if (moved) { used = true; this.ringBurst(b.x, b.y, '#38e8d0'); }
        }
        break;
    }
    if (used) b.abilityCd = ABILITIES[b.ability].cooldown + 1 + this.rng() * 3.5;
  }

  blinkBot(b, angle, dist) {
    const ca = Math.cos(angle), sa = Math.sin(angle);
    let d = 0;
    while (d + 10 <= dist) {
      const nd = d + 10;
      if (this.world.canStand(b.x + ca * nd, b.y + sa * nd, BOT_RADIUS)) d = nd; else break;
    }
    if (d < 25) return false;
    b.x += ca * d; b.y += sa * d;
    return true;
  }

  botAct(b, dt) {
    const w = WEAPONS[b.weaponId];
    const now = this.time;
    if (b.fireTimer > 0) b.fireTimer -= dt;
    if (b.reloadTimer > 0) {
      b.reloadTimer -= dt;
      if (b.reloadTimer <= 0) b.mag = w.mag;
    }
    // rotação
    const tgt = b.targetId !== null ? this.getEntity(b.targetId) : null;
    const tgtOk = tgt && tgt.alive && (tgt.isPlayer ? (tgt.drop === null && !tgt.inPlane && now >= tgt.ghostUntil) : (tgt.state === 'ground' && tgt.ghostUntil <= now));
    if (tgtOk) {
      const ang = Math.atan2(tgt.y - b.y, tgt.x - b.x) + b.aimOffset;
      b.angle = rotateToward(b.angle, ang, dt * 6.2);
    } else if (b.moving) {
      b.angle = rotateToward(b.angle, b.targetAngle, dt * 5);
    }
    // movimento
    if (b.moving) {
      const len = Math.hypot(b.moveX, b.moveY) || 1;
      const sp = b.speed * (tgtOk ? 1 : 0.7) * (b.rapidUntil > now ? 0.92 : 1);
      const res = moveCircle(this.world, b.x, b.y, (b.moveX / len) * sp * dt, (b.moveY / len) * sp * dt, BOT_RADIUS);
      b.x = res.x; b.y = res.y;
      if (res.hit) { b.strafeDir *= -1; if (!tgtOk) { b.wp = null; b.wpT = 0; } }
    }
    // disparo
    if (tgtOk && b.wantFire && b.reloadTimer <= 0 && b.fireTimer <= 0) {
      const actual = Math.atan2(tgt.y - b.y, tgt.x - b.x);
      if (Math.abs(angleDiff(b.angle, actual)) < 0.22) {
        if (b.mag <= 0) {
          b.reloadTimer = w.reload * 1.18;
          if (this.nearPlayer(b.x, b.y, 650)) this.audio.play('reload');
        } else {
          this.botShoot(b, w, tgt);
        }
      }
    } else if (tgtOk && tgt.alive && b.mag <= 0 && b.reloadTimer <= 0) {
      b.reloadTimer = w.reload * 1.18;
    }
  }

  botShoot(b, w, tgt) {
    const rapid = b.rapidUntil > this.time, rage = b.rageUntil > this.time;
    b.fireTimer = (60 / w.rpm) * (rapid ? 0.5 : 1) * 1.12;
    b.mag--;
    const mx = b.x + Math.cos(b.angle) * 26, my = b.y + Math.sin(b.angle) * 26;
    const spread = (w.spread * Math.PI / 180) * 1.45;
    const factor = tgt.isPlayer ? BOT_DMG_FACTOR : BOT_DMG_FACTOR * 0.24;
    const speed = w.speed * 0.86;
    for (let i = 0; i < w.pellets; i++) {
      const a = b.angle + (w.pellets > 1 ? (i / (w.pellets - 1) - 0.5) * spread * 1.7 : 0) + (this.rng() - 0.5) * spread * 2;
      this.bullets.push({
        x: mx, y: my, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed,
        dmg: w.dmg * factor * (rage ? 1.45 : 1), owner: b.id, weaponId: w.id,
        life: w.range / speed, maxLife: w.range / speed, color: '#ff9a6b', width: 2,
      });
    }
    b.muzzle = 0.06;
    this.addParticle({ type: 'muzzle', x: mx, y: my, vx: 0, vy: 0, life: 0.06, size: 13, color: '#ffd0a0' });
    const d = Math.hypot(b.x - this.player.x, b.y - this.player.y);
    if (d < 760) this.audio.play('shoot', { weapon: w.id, enemy: true, volume: clamp(0.16, 0.5 * (1 - d / 800), 0.5) });
    this.addPing(b.x, b.y, true);
  }

  addPing(x, y, hostile) {
    if (!this.nearPlayer(x, y, 1050)) return;
    if (this.pings.length && this.time - this.pings[this.pings.length - 1].t < 0.22) return;
    this.pings.push({ x, y, t: this.time, hostile });
    if (this.pings.length > 24) this.pings.shift();
  }

  // -------------------------------------------------------------------------
  // Balas
  // -------------------------------------------------------------------------
  updateBullets(dt) {
    const p = this.player, world = this.world;
    for (const b of this.bullets) {
      if (b.dead) continue;
      b.life -= dt;
      if (b.life <= 0) { b.dead = true; continue; }
      const nx = b.x + b.vx * dt, ny = b.y + b.vy * dt;
      if (world.segmentBlocked(b.x, b.y, nx, ny)) {
        b.dead = true;
        this.addParticle({ type: 'spark', x: lerp(b.x, nx, 0.5), y: lerp(b.y, ny, 0.5), vx: 0, vy: 0, life: 0.16, size: 6, color: b.color });
        continue;
      }
      let hit = null, bestT = 2;
      // jogador
      if (b.owner !== 0 && p.alive && !p.inPlane && p.drop === null && this.time >= p.ghostUntil) {
        const t = segCircle(b.x, b.y, nx, ny, p.x, p.y, 15);
        if (t >= 0 && t < bestT) { bestT = t; hit = p; }
      }
      // bots
      for (const bot of this.bots) {
        if (!bot.alive || bot.state !== 'ground' || bot.id === b.owner) continue;
        const t = segCircle(b.x, b.y, nx, ny, bot.x, bot.y, 15);
        if (t >= 0 && t < bestT) { bestT = t; hit = bot; }
      }
      if (hit) {
        b.x = nx; b.y = ny; b.dead = true;
        this.addParticle({ type: 'hit', x: nx, y: ny, vx: -b.vx * 0.04, vy: -b.vy * 0.04, life: 0.2, size: 9, color: '#ffe6b0' });
        this.applyDamage(hit, b.dmg, b.owner, b.weaponId);
      } else {
        b.x = nx; b.y = ny;
      }
    }
    if (this.bullets.length) this.bullets = this.bullets.filter((b) => !b.dead);
  }

  // -------------------------------------------------------------------------
  // Cápsulas de habilidade, saque e roubo
  // -------------------------------------------------------------------------
  updateCapsules(dt) {
    const p = this.player;
    for (const c of this.capsules) {
      if (c.taken) continue;
      if (this.time - c.t > 100) { c.taken = true; continue; }
      if (p.alive && !p.inPlane && p.drop === null) {
        const d = Math.hypot(c.x - p.x, c.y - p.y);
        if (d < 40) { c.taken = true; this.stealAbility(c.abilityId); }
      }
    }
    if (this.capsules.length) this.capsules = this.capsules.filter((c) => !c.taken);
  }

  stealAbility(id) {
    const p = this.player;
    const ab = ABILITIES[id];
    if (!p || !ab) return;
    let slotIdx = -1;
    for (let i = 1; i < 3; i++) if (p.abilities[i].id === id) slotIdx = i;
    let refreshed = false;
    if (slotIdx >= 0) {
      p.abilities[slotIdx].cd = 0;
      refreshed = true;
    } else {
      if (!p.abilities[1].id) slotIdx = 1;
      else if (!p.abilities[2].id) slotIdx = 2;
      else { p.abilities[1] = p.abilities[2]; slotIdx = 2; }
      p.abilities[slotIdx] = { id, cd: 0 };
    }
    this.stats.stolen++;
    this.audio.play('steal');
    this.buildAbilityBar();
    this.floatText(p.x, p.y - 36, `+ ${ab.name}`, ab.color, 18);
    this.ringBurst(p.x, p.y, ab.color);
    this.ringBurst(p.x, p.y, 'rgba(255,255,255,0.6)', 46);
    const e = this.el;
    e.stealToast.style.setProperty('--c', ab.color);
    e.stealIcon.innerHTML = iconSvg(ab.icon);
    this.setEl(e.stealKicker, refreshed ? 'HABILIDADE RECARREGADA' : 'HABILIDADE ROUBADA');
    this.setEl(e.stealName, ab.name);
    this.setEl(e.stealDesc, ab.desc);
    this.setEl(e.stealSlot, `ESPAÇO ${slotIdx + 1}`);
    e.stealToast.classList.add('is-visible');
    this.stealTimer = 3.8;
    if (!refreshed) this.showHint(`Nova habilidade: ${ab.name}! Use a tecla ${slotIdx + 1} ou toque no botão.`, 3.2);
  }

  updatePickup() {
    const p = this.player;
    const e = this.el;
    let best = null, bd = 72, cap = null, cd = 110;
    if (p && p.alive && !p.inPlane && p.drop === null && this.phase === 'ground') {
      for (const it of this.loot) {
        if (it.taken) continue;
        const d = Math.hypot(it.x - p.x, it.y - p.y);
        if (d < bd) { bd = d; best = it; }
      }
      for (const c of this.capsules) {
        if (c.taken) continue;
        const d = Math.hypot(c.x - p.x, c.y - p.y);
        if (d < cd) { cd = d; cap = c; }
      }
      if (cap && (!best || cd < bd + 30)) { this.nearCapsule = cap; best = null; }
      else this.nearCapsule = null;
    } else {
      this.nearCapsule = null;
    }
    this.nearLoot = best;
    if (best) {
      e.pickupPrompt.hidden = false;
      if (best.kind === 'weapon') {
        const w = WEAPONS[best.weaponId];
        this.setEl(e.pickupName, w.name);
        this.setEl(e.pickupRar, RARITY_NAMES[w.rarity].toUpperCase());
        e.pickupRar.style.color = RARITY_COLORS[w.rarity];
      } else {
        this.setEl(e.pickupName, 'Kit Médico');
        this.setEl(e.pickupRar, 'CURA +40');
        e.pickupRar.style.color = '#4be08a';
      }
    } else if (this.nearCapsule) {
      const ab = ABILITIES[this.nearCapsule.abilityId];
      e.pickupPrompt.hidden = false;
      this.setEl(e.pickupName, `Cápsula: ${ab.name}`);
      this.setEl(e.pickupRar, 'ROUBAR');
      e.pickupRar.style.color = ab.color;
    } else {
      e.pickupPrompt.hidden = true;
    }
  }

  pickupNear() {
    const p = this.player;
    if (!p || !p.alive || this.phase !== 'ground') return;
    if (this.nearCapsule) {
      const c = this.nearCapsule;
      c.taken = true; this.nearCapsule = null;
      this.capsules = this.capsules.filter((x) => !x.taken);
      this.stealAbility(c.abilityId);
      this.updatePickup();
      return;
    }
    const it = this.nearLoot;
    if (!it || it.taken) return;
    it.taken = true;
    if (it.kind === 'weapon') this.pickupWeapon(it.weaponId);
    else {
      p.medkits = Math.min(4, p.medkits + 1);
      this.audio.play('pickup');
      this.floatText(p.x, p.y - 28, '+1 KIT', '#4be08a', 17);
      this.showHint('Kit médico coletado', 1.4);
    }
    this.nearLoot = null;
    this.updatePickup();
  }

  pickupWeapon(wid) {
    const p = this.player, w = WEAPONS[wid];
    if (p.weapons.length < 2) {
      p.weapons.push({ id: wid, mag: w.mag, reserve: w.mag * 2 });
      p.weaponIndex = 1;
    } else {
      const existing = p.weapons.findIndex((x) => x.id === wid);
      if (existing >= 0) { p.weapons[existing].reserve += w.mag * 2; p.weaponIndex = existing; }
      else p.weapons[p.weaponIndex] = { id: wid, mag: w.mag, reserve: w.mag * 2 };
    }
    p.reloadUntil = 0; p.autoReload = 0; p.fireTimer = Math.max(p.fireTimer, 0.25);
    this.audio.play('pickup');
    this.floatText(p.x, p.y - 30, w.name, RARITY_COLORS[w.rarity], 18);
    this.showHint(`${w.name} equipada · ${w.cls}`, 1.7);
  }

  // -------------------------------------------------------------------------
  // Partículas, textos, avisos e feed
  // -------------------------------------------------------------------------
  addParticle(p) {
    if (this.particles.length > 420) return;
    p.max = p.life;
    this.particles.push(p);
  }

  updateParticles(dt) {
    if (!this.particles.length) return;
    for (const p of this.particles) {
      p.life -= dt;
      if (p.vx || p.vy) {
        p.x += p.vx * dt; p.y += p.vy * dt;
        p.vx *= 0.92; p.vy *= 0.92;
        if (p.type === 'smoke') { p.vy -= 12 * dt; p.size += 18 * dt; }
      }
    }
    this.particles = this.particles.filter((p) => p.life > 0);
  }

  spawnDust(x, y, n, color) {
    for (let i = 0; i < n; i++) {
      const a = this.rng() * TAU, sp = 40 + this.rng() * 130;
      this.addParticle({ type: 'dust', x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.35 + this.rng() * 0.3, size: 8 + this.rng() * 9, color });
    }
  }

  spawnDeath(x, y, color) {
    this.ringBurst(x, y, 'rgba(255,255,255,0.55)', 40);
    for (let i = 0; i < 14; i++) {
      const a = this.rng() * TAU, sp = 60 + this.rng() * 240;
      this.addParticle({ type: 'spark', x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.4 + this.rng() * 0.3, size: 5 + this.rng() * 5, color: i % 2 ? '#ffd166' : color });
    }
    this.spawnDust(x, y, 8, 'rgba(214,198,160,0.55)');
  }

  healBurst(x, y, color) {
    for (let i = 0; i < 10; i++) {
      const a = this.rng() * TAU, r = 10 + this.rng() * 24;
      this.addParticle({ type: 'heal', x: x + Math.cos(a) * r, y: y + Math.sin(a) * r, vx: 0, vy: -46 - this.rng() * 30, life: 0.6 + this.rng() * 0.3, size: 6 + this.rng() * 4, color });
    }
  }

  ringBurst(x, y, color, maxR = 55) {
    this.addParticle({ type: 'ring', x, y, vx: 0, vy: 0, life: 0.42, size: maxR, color, max: 0.42 });
  }

  floatText(x, y, text, color = '#fff4d6', size = 16) {
    if (this.texts.length > 40) this.texts.shift();
    this.texts.push({ x, y, text, color, size, life: 0.95, max: 0.95, vy: -42 });
  }

  updateTexts(dt) {
    if (!this.texts.length) return;
    for (const t of this.texts) { t.life -= dt; t.y += t.vy * dt; t.vy *= 0.93; }
    this.texts = this.texts.filter((t) => t.life > 0);
  }

  showHint(text, dur = 2.2) {
    const el = this.el.hintToast;
    el.textContent = text;
    el.classList.add('is-visible');
    this.hintTimer = dur;
  }

  addFeed(src, srcType, weapon, dst) {
    const e = this.el.killFeed;
    const row = document.createElement('div');
    row.className = 'feed-row';
    row.innerHTML = `<span class="feed-src ${srcType === 'player' ? 'is-you' : ''}">${this.esc(src)}</span><span class="feed-gun">${this.esc(weapon)}</span><span class="feed-dst ${dst === 'Você' ? 'is-you' : ''}">${this.esc(dst)}</span>`;
    e.appendChild(row);
    while (e.children.length > 5) e.removeChild(e.firstChild);
    setTimeout(() => { row.classList.add('is-out'); setTimeout(() => row.remove(), 400); }, 4600);
  }

  esc(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  // -------------------------------------------------------------------------
  // HUD (DOM)
  // -------------------------------------------------------------------------
  updateHud(dt) {
    const p = this.player, e = this.el, z = this.zone;
    if (!p || !z) return;
    const now = this.time;

    const hp = Math.max(0, Math.ceil(p.hp));
    if (this._hp !== hp) {
      this._hp = hp;
      e.hpText.textContent = String(hp);
      e.hpFill.style.width = `${clamp(p.hp, 0, 100)}%`;
      e.vitals.classList.toggle('is-low', p.hp <= 30);
      e.dmgVignette.classList.toggle('is-low', p.hp <= 30 && p.alive);
    }
    const sh = Math.ceil(p.shield);
    if (this._sh !== sh) {
      this._sh = sh;
      e.shieldLine.classList.toggle('is-on', sh > 0);
      if (sh > 0) {
        e.shieldFill.style.width = `${clamp((sh / 55) * 100, 0, 100)}%`;
        e.shieldText.textContent = `+${sh}`;
      }
    }

    const { entry, def: w } = this.currentWeapon();
    this.setEl(e.weaponClass, w.cls.toUpperCase());
    this.setEl(e.weaponName, w.name);
    this.setEl(e.ammoMag, String(entry.mag));
    this.setEl(e.ammoReserve, String(entry.reserve));
    this.setEl(e.weaponSlotTag, `ARMA ${p.weaponIndex + 1}`);
    if (e.weaponPanel.dataset.rarity !== w.rarity) e.weaponPanel.dataset.rarity = w.rarity;
    const reloading = p.reloadUntil > 0;
    const rp = reloading ? clamp(1 - (p.reloadUntil - now) / (w.reload || 1), 0, 1) : 0;
    const rpStr = `${(rp * 100).toFixed(1)}%`;
    if (this._rp !== rpStr) { this._rp = rpStr; e.reloadFill.style.width = rpStr; }
    if (this._reloading !== reloading) { this._reloading = reloading; e.weaponPanel.classList.toggle('is-reloading', reloading); }
    this.setEl(e.medkitCount, String(p.medkits));

    let alive = p.alive ? 1 : 0;
    for (const b of this.bots) if (b.alive) alive++;
    this.setEl(e.aliveCount, String(alive));
    this.setEl(e.killCount, String(this.stats.kills));

    this.poiT -= dt;
    if (this.poiT <= 0) {
      this.poiT = 0.35;
      let label = '';
      if (!p.inPlane && p.drop === null) {
        let bd = 330, bp = null;
        for (const poi of this.world.pois) {
          const d = Math.hypot(poi.x - p.x, poi.y - p.y);
          if (d < bd) { bd = d; bp = poi; }
        }
        if (bp) label = bp.name.toUpperCase();
      }
      this.setEl(e.vitalPoi, label);
    }

    for (let i = 0; i < 3; i++) {
      const btn = this.abilityEls[i], slot = p.abilities[i];
      if (!btn || !slot || !slot.id) continue;
      const ab = ABILITIES[slot.id];
      const cooling = slot.cd > 0;
      if (btn._cool !== cooling) { btn._cool = cooling; btn.classList.toggle('is-cooling', cooling); }
      const cdText = cooling ? String(Math.ceil(slot.cd)) : '';
      const cdEl = btn._cdEl || (btn._cdEl = btn.querySelector('.ability-cd'));
      if (cdEl && cdEl._v !== cdText) { cdEl._v = cdText; cdEl.textContent = cdText; }
      const ring = btn._ringEl || (btn._ringEl = btn.querySelector('.ability-ring'));
      const pct = cooling ? clamp(slot.cd / ab.cooldown, 0, 1) : 0;
      const pctStr = pct.toFixed(3);
      if (ring && ring._p !== pctStr) { ring._p = pctStr; ring.style.setProperty('--p', pctStr); }
      let active = false;
      if (slot.id === 'rapid') active = now < p.rapidUntil;
      else if (slot.id === 'rage') active = now < p.rageUntil;
      else if (slot.id === 'ghost') active = now < p.ghostUntil;
      else if (slot.id === 'shield') active = p.shield > 0 && now < p.shieldUntil;
      if (btn._active !== active) { btn._active = active; btn.classList.toggle('is-active', active); }
    }

    let zLabel, zTimer;
    if (z.state === 'final') { zLabel = 'ZONA FINAL'; zTimer = 'AGORA'; }
    else { zLabel = `ZONA ${z.phase + 1}`; zTimer = fmtTime(z.timer); }
    this.setEl(e.zoneState, zLabel);
    this.setEl(e.zoneTimer, zTimer);
    const shrinking = z.state === 'shrink';
    if (this._shrinking !== shrinking) {
      this._shrinking = shrinking;
      e.zoneChip.classList.toggle('is-shrinking', shrinking);
      e.zoneChip.classList.toggle('is-final', z.state === 'final');
    }
    const outside = p.alive && !p.inPlane && p.drop === null && Math.hypot(p.x - z.current.x, p.y - z.current.y) > z.current.r;
    if (this._outside !== outside) {
      this._outside = outside;
      e.zoneVignette.classList.toggle('is-outside', outside);
      e.zoneChip.classList.toggle('is-outside', outside);
    }

    this.dmgFlash = Math.max(0, this.dmgFlash - dt * 1.7);
    const df = this.dmgFlash > 0.01 ? this.dmgFlash.toFixed(2) : '0';
    if (this._df !== df) { this._df = df; e.dmgVignette.style.opacity = df; }

    if (this.planeVisible && this.phase === 'plane') {
      this.dropInfoT -= dt;
      if (this.dropInfoT <= 0) {
        this.dropInfoT = 0.12;
        const left = Math.max(0, PLANE_AUTO_JUMP - this.planeT);
        this.setEl(e.autoJumpNote, `Pulo automático em ${Math.ceil(left)}s perto da Central Cinza`);
        let bp = null, bd = Infinity;
        for (const poi of this.world.pois) {
          const d = Math.hypot(poi.x - this.planePos.x, poi.y - this.planePos.y);
          if (d < bd) { bd = d; bp = poi; }
        }
        let tip = 'Aeronave aproximando-se da ilha';
        if (bp && bd < 460) tip = `Sobre ${bp.name}: ${bp.major ? 'região com muito saque e disputa' : 'posto avançado, menos gente'}`;
        else if (bp) tip = `Próxima região: ${bp.name}`;
        this.setEl(e.dropTip, tip);
      }
    }

    this.miniT -= dt;
    if (this.miniT <= 0) {
      this.miniT = 0.1;
      drawMinimap(this.mctx, 440, this.world, {
        now, zone: { current: z.current, next: z.next }, pings: this.pings,
        player: { x: p.x, y: p.y, angle: p.angle },
        plane: this.planeVisible ? { x: this.planePos.x, y: this.planePos.y, angle: this.planeAngle } : null,
        flightPath: this.planeVisible ? this.flightPath : null,
        labels: 'none',
      });
    }
    if (this.time > 26 && !this._ctrlFaded) { this._ctrlFaded = true; e.controlsHint.classList.add('is-faded'); }
  }

  // =========================================================================
  // Renderização (Canvas 2D)
  // =========================================================================
  render() {
    const ctx = this.ctx, w = this.w, h = this.h, dpr = this.dpr, z = this.zoom;
    const cam = this.cam, t = this.time;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#0a4657';
    ctx.fillRect(0, 0, w, h);
    if (!this.player || !this.world.staticCanvas) return;

    let shx = 0, shy = 0;
    if (this.shake > 0.05) { shx = (Math.random() - 0.5) * this.shake; shy = (Math.random() - 0.5) * this.shake; }
    const cx = cam.x + shx, cy = cam.y + shy;
    ctx.setTransform(dpr * z, 0, 0, dpr * z, dpr * (w / 2 - cx * z), dpr * (h / 2 - cy * z));

    const halfW = w / (2 * z), halfH = h / (2 * z);
    const vx0 = cx - halfW - 70, vx1 = cx + halfW + 70, vy0 = cy - halfH - 90, vy1 = cy + halfH + 70;

    // terreno + objetos estáticos
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'low';
    ctx.drawImage(this.world.staticCanvas, 0, 0, 1800, 1800, 0, 0, WORLD_SIZE, WORLD_SIZE);

    this.renderLoot(ctx, vx0, vy0, vx1, vy1, t);
    this.renderCapsules(ctx, vx0, vy0, vx1, vy1, t);

    const p = this.player;
    if (p.drop) this.drawLandingMarker(ctx, p, t);

    const list = [];
    for (const b of this.bots) {
      if (b.alive && b.x > vx0 && b.x < vx1 && b.y > vy0 - 40 && b.y < vy1 + 80) list.push(b);
    }
    if (p.alive && !p.inPlane) list.push(p);
    list.sort((a, b2) => a.y - b2.y);
    for (const e of list) this.drawEntity(ctx, e, t);

    for (const g of this.grenades) this.drawGrenade(ctx, g, t);
    this.renderBullets(ctx);
    this.renderParticles(ctx);
    this.renderTexts(ctx);
    if (this.planeVisible) this.drawPlane(ctx, t);

    // camada de tela
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.renderZoneOverlay(ctx, w, h, z, cx, cy, t);
    if (!this.touchUsed && this.mouse.hasMoved && this.phase === 'ground' && p.alive) this.drawCrosshair(ctx);
  }

  renderLoot(ctx, vx0, vy0, vx1, vy1, t) {
    ctx.save();
    for (const it of this.loot) {
      if (it.taken || it.x < vx0 || it.x > vx1 || it.y < vy0 || it.y > vy1) continue;
      const bob = Math.sin(t * 2.6 + it.bob) * 2.6;
      const x = it.x, y = it.y + bob;
      ctx.fillStyle = 'rgba(5,12,10,0.28)';
      ctx.beginPath(); ctx.ellipse(it.x + 1, it.y + 8, 11, 5.5, 0, 0, TAU); ctx.fill();
      if (it.kind === 'weapon') {
        const w = WEAPONS[it.weaponId];
        const col = RARITY_COLORS[w.rarity];
        ctx.save();
        ctx.translate(x, y);
        ctx.globalAlpha = 0.22 + 0.08 * Math.sin(t * 3 + it.bob);
        ctx.fillStyle = col;
        ctx.beginPath(); ctx.arc(0, 0, 17, 0, TAU); ctx.fill();
        ctx.globalAlpha = 1;
        ctx.save(); ctx.rotate(Math.PI / 4);
        ctx.fillStyle = 'rgba(8,20,17,0.92)';
        rr(ctx, -10.5, -10.5, 21, 21, 4); ctx.fill();
        ctx.strokeStyle = col; ctx.lineWidth = 2.4; rr(ctx, -10.5, -10.5, 21, 21, 4); ctx.stroke();
        ctx.restore();
        // silhueta da arma
        ctx.fillStyle = '#f2ecdc';
        if (it.weaponId === 'sniper') { rr(ctx, -10, -2, 22, 3.4, 1.5); ctx.fill(); rr(ctx, -3, -5, 7, 2.6, 1); ctx.fill(); }
        else if (it.weaponId === 'shotgun') { rr(ctx, -10, -2.4, 19, 4.6, 1.5); ctx.fill(); rr(ctx, 7, -3, 5, 2, 1); ctx.fill(); }
        else if (it.weaponId === 'rifle') { rr(ctx, -10, -2.4, 20, 4, 1.5); ctx.fill(); rr(ctx, -4, 1, 4, 5, 1); ctx.fill(); }
        else if (it.weaponId === 'smg') { rr(ctx, -8, -2.6, 15, 4.6, 1.5); ctx.fill(); rr(ctx, -3, 1, 3.4, 6, 1); ctx.fill(); }
        else { rr(ctx, -7, -2.6, 12, 4.2, 1.5); ctx.fill(); rr(ctx, -7, 0, 4, 6, 1.2); ctx.fill(); }
        ctx.fillStyle = col;
        ctx.beginPath(); ctx.arc(0, -15, 2.2, 0, TAU); ctx.fill();
        ctx.restore();
      } else {
        ctx.save();
        ctx.translate(x, y);
        ctx.globalAlpha = 0.18 + 0.06 * Math.sin(t * 3 + it.bob);
        ctx.fillStyle = '#4be08a';
        ctx.beginPath(); ctx.arc(0, 0, 16, 0, TAU); ctx.fill();
        ctx.globalAlpha = 1;
        ctx.fillStyle = '#f4efe2'; rr(ctx, -10, -10, 20, 20, 5); ctx.fill();
        ctx.strokeStyle = '#20332c'; ctx.lineWidth = 2; ctx.stroke();
        ctx.fillStyle = '#2fae6a'; rr(ctx, -2.6, -6.5, 5.2, 13, 1.5); ctx.fill(); rr(ctx, -6.5, -2.6, 13, 5.2, 1.5); ctx.fill();
        ctx.restore();
      }
    }
    ctx.restore();
  }

  renderCapsules(ctx, vx0, vy0, vx1, vy1, t) {
    for (const c of this.capsules) {
      if (c.taken || c.x < vx0 || c.x > vx1 || c.y < vy0 || c.y > vy1) continue;
      const ab = ABILITIES[c.abilityId];
      const col = ab ? ab.color : '#ffb21e';
      const bob = Math.sin(t * 4 + c.bob) * 3;
      const x = c.x, y = c.y + bob;
      ctx.save();
      // feixe de luz
      const grd = ctx.createLinearGradient(0, y - 80, 0, y - 8);
      grd.addColorStop(0, 'rgba(255,255,255,0)');
      ctx.globalAlpha = 0.22;
      grd.addColorStop(1, col);
      ctx.fillStyle = grd;
      ctx.beginPath(); ctx.moveTo(x - 8, y); ctx.lineTo(x - 20, y - 84); ctx.lineTo(x + 20, y - 84); ctx.lineTo(x + 8, y); ctx.closePath(); ctx.fill();
      ctx.globalAlpha = 1;
      // sombra
      ctx.fillStyle = 'rgba(5,12,10,0.3)';
      ctx.beginPath(); ctx.ellipse(c.x + 1, c.y + 10, 12, 6, 0, 0, TAU); ctx.fill();
      // anel de pulso
      const ph = ((t * 1.2 + c.bob) % 1);
      ctx.globalAlpha = (1 - ph) * 0.65;
      ctx.strokeStyle = col; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.arc(x, y, 16 + ph * 26, 0, TAU); ctx.stroke();
      ctx.globalAlpha = 1;
      // halo
      ctx.globalAlpha = 0.28;
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.arc(x, y, 23, 0, TAU); ctx.fill();
      ctx.globalAlpha = 1;
      // cápsula
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(Math.PI / 4);
      const sc = 1 + 0.08 * Math.sin(t * 5 + c.bob);
      ctx.scale(sc, sc);
      ctx.fillStyle = 'rgba(8,18,16,0.94)';
      rr(ctx, -11, -11, 22, 22, 5); ctx.fill();
      ctx.strokeStyle = col; ctx.lineWidth = 3; rr(ctx, -11, -11, 22, 22, 5); ctx.stroke();
      ctx.fillStyle = col;
      rr(ctx, -5.5, -5.5, 11, 11, 3); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      rr(ctx, -4.5, -4.5, 4, 4, 1.5); ctx.fill();
      ctx.restore();
      ctx.restore();
    }
  }

  drawLandingMarker(ctx, p, t) {
    const d = p.drop;
    if (!d) return;
    const pulse = 0.5 + 0.5 * Math.sin(t * 7);
    ctx.save();
    ctx.translate(d.tx, d.ty);
    ctx.fillStyle = `rgba(255,178,30,${0.1 + pulse * 0.08})`;
    ctx.beginPath(); ctx.arc(0, 0, 22 + pulse * 7, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(255,178,30,0.95)'; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.arc(0, 0, 20 + pulse * 7, 0, TAU); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,244,214,0.9)'; ctx.lineWidth = 2;
    for (let i = 0; i < 4; i++) {
      ctx.save(); ctx.rotate(i * Math.PI / 2);
      ctx.beginPath(); ctx.moveTo(0, -30); ctx.lineTo(0, -17); ctx.stroke();
      ctx.restore();
    }
    ctx.fillStyle = '#fff3d6';
    ctx.beginPath(); ctx.arc(0, 0, 3, 0, TAU); ctx.fill();
    ctx.restore();
  }

  drawEntity(ctx, e, t) {
    if (e.drop) { this.drawDropEntity(ctx, e, t); return; }
    const now = this.time;
    const isGhost = e.isPlayer && now < e.ghostUntil;
    ctx.save();

    // sombra
    ctx.globalAlpha = isGhost ? 0.35 : 1;
    ctx.fillStyle = 'rgba(6,14,11,0.34)';
    ctx.beginPath(); ctx.ellipse(e.x + 3, e.y + 7, 18, 11.5, 0, 0, TAU); ctx.fill();
    ctx.globalAlpha = 1;

    // auras de chão
    if (now < e.rageUntil) {
      const r = 25 + Math.sin(t * 12 + e.x) * 2;
      ctx.fillStyle = 'rgba(255,80,40,0.14)';
      ctx.beginPath(); ctx.arc(e.x, e.y, r, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(255,110,60,0.65)'; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.arc(e.x, e.y, r, t * 3, t * 3 + 1.4); ctx.stroke();
      ctx.beginPath(); ctx.arc(e.x, e.y, r, t * 3 + Math.PI, t * 3 + Math.PI + 1.4); ctx.stroke();
    }
    if (e.shield > 0) {
      ctx.fillStyle = 'rgba(75,200,255,0.14)';
      ctx.beginPath(); ctx.arc(e.x, e.y, 27, 0, TAU); ctx.fill();
    }

    // corpo
    ctx.save();
    ctx.translate(e.x, e.y);
    if (isGhost) ctx.globalAlpha = 0.42;
    ctx.rotate(e.angle);
    this.drawCharacter(ctx, e, t);
    ctx.restore();

    // bolha de escudo
    if (e.shield > 0 && !isGhost) {
      ctx.strokeStyle = 'rgba(110,220,255,0.88)'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.arc(e.x, e.y, 25, 0, TAU); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(e.x, e.y, 25, -2.3, -1.25); ctx.stroke();
    }
    // rajada
    if (now < e.rapidUntil) {
      ctx.strokeStyle = 'rgba(255,211,77,0.8)'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
      for (let i = 0; i < 3; i++) {
        const a = t * 6 + i * 2.1;
        ctx.beginPath(); ctx.arc(e.x, e.y, 23, a, a + 0.55); ctx.stroke();
      }
    }
    // contorno fantasma
    if (isGhost) {
      ctx.strokeStyle = 'rgba(179,155,255,0.75)'; ctx.lineWidth = 2; ctx.setLineDash([6, 5]); ctx.lineDashOffset = -t * 20;
      ctx.beginPath(); ctx.arc(e.x, e.y, 22, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
    }
    // flash de dano
    if (e.hitFlash > 0) {
      ctx.globalAlpha = Math.min(0.5, e.hitFlash * 2.4);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(e.x, e.y, 19, 0, TAU); ctx.fill();
      ctx.globalAlpha = 1;
    }
    // clarão do disparo
    if (e.muzzle > 0) {
      const gx = e.x + Math.cos(e.angle) * 43, gy = e.y + Math.sin(e.angle) * 43;
      const gr = 10 + e.muzzle * 130;
      const g = ctx.createRadialGradient(gx, gy, 0, gx, gy, gr);
      g.addColorStop(0, 'rgba(255,246,210,0.95)'); g.addColorStop(0.45, 'rgba(255,196,90,0.6)'); g.addColorStop(1, 'rgba(255,150,50,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(gx, gy, gr, 0, TAU); ctx.fill();
    }
    ctx.restore();

    if (!e.isPlayer) this.drawBotPlate(ctx, e);
  }

  drawCharacter(ctx, e, t) {
    const look = e.look;
    // pernas / pés para trás
    ctx.fillStyle = look.pants || '#1c2b2a';
    rr(ctx, -17, -10, 13, 8, 4); ctx.fill();
    rr(ctx, -17, 2, 13, 8, 4); ctx.fill();
    // cachecol do jogador
    if (e.isPlayer) {
      const w1 = Math.sin(t * 8 + 0.5) * 5, w2 = Math.cos(t * 7) * 5;
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#d9441c'; ctx.lineWidth = 6.5;
      ctx.beginPath(); ctx.moveTo(-8, 5); ctx.quadraticCurveTo(-23, 10 + w1, -37, 8 + w2); ctx.stroke();
      ctx.strokeStyle = '#ffb85c'; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.moveTo(-8, 4); ctx.quadraticCurveTo(-23, 8 + w1, -36, 6 + w2); ctx.stroke();
    }
    // ombros
    ctx.fillStyle = look.shirtDark || look.shirt;
    ctx.beginPath(); ctx.arc(-1, -11, 5.8, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(-1, 11, 5.8, 0, TAU); ctx.fill();
    // arma
    const wid = e.isPlayer ? this.currentWeapon().entry.id : e.weaponId;
    this.drawGun(ctx, wid, e);
    // mãos
    ctx.fillStyle = '#243330';
    ctx.beginPath(); ctx.arc(15, -7, 4.6, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(21, 3, 4.6, 0, TAU); ctx.fill();
    // tronco
    ctx.fillStyle = look.shirt;
    rr(ctx, -12, -11, 25, 22, 9); ctx.fill();
    ctx.strokeStyle = 'rgba(8,14,12,0.55)'; ctx.lineWidth = 2; ctx.stroke();
    if (e.isPlayer) {
      ctx.strokeStyle = 'rgba(255,244,222,0.9)'; ctx.lineWidth = 1.8;
      rr(ctx, -12, -11, 25, 22, 9); ctx.stroke();
    }
    // colete
    ctx.fillStyle = look.vest || 'rgba(15,26,24,0.9)';
    rr(ctx, -7, -8, 15, 16, 5); ctx.fill();
    // faixa de destaque
    ctx.fillStyle = look.accent || '#fff';
    rr(ctx, 2, -7.5, 4, 15, 1.5); ctx.fill();
    // cabeça
    ctx.fillStyle = look.skin;
    ctx.beginPath(); ctx.arc(3, 0, 8.4, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(20,14,10,0.5)'; ctx.lineWidth = 1.6; ctx.stroke();
    // cabelo / boné (metade de trás)
    ctx.fillStyle = look.hair || '#1c2b28';
    ctx.beginPath(); ctx.arc(2, 0, 8.4, Math.PI * 0.5, Math.PI * 1.5); ctx.closePath(); ctx.fill();
    // viseira
    rr(ctx, 8, -6, 5, 12, 2.5); ctx.fill();
    // fones / detalhe
    ctx.fillStyle = look.accent || '#ffb21e';
    ctx.beginPath(); ctx.arc(1, -8.2, 2.2, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(1, 8.2, 2.2, 0, TAU); ctx.fill();
  }

  drawGun(ctx, wid, e) {
    if (wid === 'sniper') {
      ctx.fillStyle = '#1b2629'; rr(ctx, 4, 1, 40, 4.6, 2); ctx.fill();
      ctx.fillStyle = '#33454a'; rr(ctx, 2, -0.6, 15, 6.6, 2); ctx.fill();
      ctx.fillStyle = '#0f1718'; rr(ctx, 16, -3, 13, 3, 1.5); ctx.fill();
      ctx.fillStyle = e.look.accent || '#ffb21e'; rr(ctx, 40, 1.6, 6, 2.6, 1); ctx.fill();
    } else if (wid === 'shotgun') {
      ctx.fillStyle = '#5b3c22'; rr(ctx, -4, 3, 15, 5.5, 2); ctx.fill();
      ctx.fillStyle = '#263236'; rr(ctx, 8, 0, 28, 9, 2.5); ctx.fill();
      ctx.fillStyle = '#9aa6a3'; rr(ctx, 34, 1, 6, 3, 1); ctx.fill(); rr(ctx, 34, 5.4, 6, 3, 1); ctx.fill();
    } else if (wid === 'rifle') {
      ctx.fillStyle = '#1d292c'; rr(ctx, -2, 3, 14, 5, 2); ctx.fill();
      ctx.fillStyle = '#2c3b3f'; rr(ctx, 8, 0, 30, 7.5, 2.5); ctx.fill();
      ctx.fillStyle = '#131c1e'; rr(ctx, 18, 6, 7, 9.5, 2); ctx.fill();
      ctx.fillStyle = e.look.accent || '#ffb21e'; rr(ctx, 28, 1.4, 9, 2.6, 1); ctx.fill();
      ctx.fillStyle = '#8d9a98'; rr(ctx, 36, 2, 7, 2.8, 1); ctx.fill();
    } else if (wid === 'smg') {
      ctx.fillStyle = '#232f33'; rr(ctx, 2, 0, 24, 8, 2.5); ctx.fill();
      ctx.fillStyle = '#131c1e'; rr(ctx, 10, 6, 6, 10.5, 2); ctx.fill();
      ctx.fillStyle = e.look.accent || '#ffb21e'; rr(ctx, 4, 1.6, 8, 2.4, 1); ctx.fill();
      ctx.fillStyle = '#9aa6a3'; rr(ctx, 25, 2.4, 5, 3.2, 1); ctx.fill();
    } else {
      ctx.fillStyle = '#263236'; rr(ctx, 8, 1, 18, 6, 2); ctx.fill();
      ctx.fillStyle = '#162022'; rr(ctx, 8, 5, 7, 8.5, 2); ctx.fill();
      ctx.fillStyle = '#9aa6a3'; rr(ctx, 24, 2.6, 4, 2.8, 1); ctx.fill();
    }
  }

  drawBotPlate(ctx, e) {
    if (e.state !== 'ground') return;
    const d = Math.hypot(e.x - this.player.x, e.y - this.player.y);
    if (d > 760) return;
    const w = 44, x = e.x - w / 2, y = e.y - 36;
    ctx.save();
    ctx.font = '700 12px "Barlow Condensed", "Arial Narrow", sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'bottom'; ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(4,12,10,0.88)'; ctx.lineWidth = 3.2;
    ctx.strokeText(e.name, e.x, y - 4);
    ctx.fillStyle = e.targetId === 0 ? '#ffb3a8' : '#f4f1e6';
    ctx.fillText(e.name, e.x, y - 4);
    ctx.fillStyle = 'rgba(5,12,10,0.74)'; rr(ctx, x - 1, y - 1, w + 2, 6, 3); ctx.fill();
    const ratio = clamp(e.hp / e.maxHp, 0, 1);
    ctx.fillStyle = ratio > 0.55 ? '#5fe08c' : ratio > 0.28 ? '#ffd166' : '#ff5a5a';
    if (ratio > 0) { rr(ctx, x, y, w * ratio, 4, 2); ctx.fill(); }
    if (e.shield > 0) { ctx.fillStyle = '#63d2ff'; rr(ctx, x, y - 4.5, w * clamp(e.shield / 55, 0, 1), 3, 1.5); ctx.fill(); }
    ctx.restore();
  }

  drawDropEntity(ctx, e, t) {
    const d = e.drop;
    const k = clamp(d.t / d.dur, 0, 1);
    const alt = Math.max(0, 1 - k);
    const x = e.x, y = e.y;
    ctx.save();
    // sombra no chão
    ctx.fillStyle = 'rgba(5,12,10,0.28)';
    const ss = 1 - alt * 0.35;
    ctx.beginPath(); ctx.ellipse(x + 2, y + 5, 15 * ss, 9.5 * ss, 0, 0, TAU); ctx.fill();
    const oy = -alt * 150;
    const sc = 1 + alt * 0.5;
    ctx.save();
    ctx.translate(x, y + oy); ctx.scale(sc, sc); ctx.rotate(e.angle);
    this.drawCharacter(ctx, e, t);
    ctx.restore();
    if (alt > 0.06) {
      const cy = y + oy - 42 * sc;
      const rw = 34 * (0.8 + alt * 0.4);
      ctx.strokeStyle = 'rgba(240,230,210,0.65)'; ctx.lineWidth = 1.4;
      ctx.beginPath();
      for (const dx of [-rw * 0.85, -rw * 0.4, 0, rw * 0.4, rw * 0.85]) {
        ctx.moveTo(x + dx, cy); ctx.lineTo(x + dx * 0.25, y + oy - 8 * sc);
      }
      ctx.stroke();
      const cols = e.isPlayer ? ['#ff8a1f', '#fff1cf'] : [e.look.shirt, e.look.accent || '#fff1cf'];
      for (let i = 0; i < 6; i++) {
        const a0 = Math.PI + (i / 6) * Math.PI, a1 = Math.PI + ((i + 1) / 6) * Math.PI;
        ctx.beginPath(); ctx.moveTo(x, cy - 4); ctx.arc(x, cy, rw, a0, a1); ctx.closePath();
        ctx.fillStyle = cols[i % 2]; ctx.globalAlpha = 0.94; ctx.fill();
        ctx.strokeStyle = 'rgba(10,16,14,0.32)'; ctx.lineWidth = 1; ctx.stroke();
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#26342f'; ctx.beginPath(); ctx.arc(x, cy, 4.5, 0, TAU); ctx.fill();
    }
    ctx.restore();
  }

  drawGrenade(ctx, g, t) {
    ctx.save();
    ctx.fillStyle = 'rgba(5,10,8,0.3)';
    ctx.beginPath(); ctx.ellipse(g.tx + 2, g.ty + 4, 8, 5, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(255,138,61,0.7)'; ctx.lineWidth = 2; ctx.setLineDash([5, 4]);
    ctx.beginPath(); ctx.arc(g.tx, g.ty, 13, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
    const air = g.t < g.fly ? Math.sin((g.t / g.fly) * Math.PI) * 36 : 0;
    ctx.translate(g.x, g.y - air);
    ctx.fillStyle = '#27322f'; ctx.beginPath(); ctx.arc(0, 0, 6.5, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#0c1412'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#ffb21e'; ctx.beginPath(); ctx.arc(2, -6, 2.6, 0, TAU); ctx.fill();
    ctx.restore();
  }

  drawPlaneShape(ctx) {
    // asas
    ctx.beginPath();
    ctx.moveTo(22, -6); ctx.lineTo(-4, -52); ctx.lineTo(-18, -52); ctx.lineTo(-8, -6); ctx.closePath();
    ctx.moveTo(22, 6); ctx.lineTo(-4, 52); ctx.lineTo(-18, 52); ctx.lineTo(-8, 6); ctx.closePath();
    ctx.fillStyle = '#cfc7b5'; ctx.fill();
    ctx.strokeStyle = '#1b2528'; ctx.lineWidth = 2.5; ctx.stroke();
    // estabilizador traseiro
    ctx.beginPath();
    ctx.moveTo(-46, -8); ctx.lineTo(-60, -26); ctx.lineTo(-70, -26); ctx.lineTo(-64, -6); ctx.closePath();
    ctx.moveTo(-46, 8); ctx.lineTo(-60, 26); ctx.lineTo(-70, 26); ctx.lineTo(-64, 6); ctx.closePath();
    ctx.fillStyle = '#c4bca9'; ctx.fill(); ctx.stroke();
    // fuselagem
    ctx.beginPath();
    ctx.moveTo(68, 0);
    ctx.quadraticCurveTo(54, -10, 30, -11);
    ctx.lineTo(-46, -10);
    ctx.lineTo(-64, -22); ctx.lineTo(-70, -20); ctx.lineTo(-62, -4);
    ctx.lineTo(-70, 0); ctx.lineTo(-62, 4);
    ctx.lineTo(-70, 20); ctx.lineTo(-64, 22); ctx.lineTo(-46, 10);
    ctx.lineTo(30, 11);
    ctx.quadraticCurveTo(54, 10, 68, 0);
    ctx.closePath();
    ctx.fillStyle = '#ece5d4'; ctx.fill();
    ctx.strokeStyle = '#1b2528'; ctx.lineWidth = 2.6; ctx.stroke();
    // faixa laranja
    ctx.fillStyle = '#ff8a1f';
    ctx.beginPath(); ctx.moveTo(68, 0); ctx.quadraticCurveTo(58, -8, 46, -10); ctx.lineTo(42, -10); ctx.quadraticCurveTo(52, -5, 54, 0); ctx.quadraticCurveTo(52, 5, 42, 10); ctx.lineTo(46, 10); ctx.quadraticCurveTo(58, 8, 68, 0); ctx.closePath(); ctx.fill();
    // cabine
    ctx.fillStyle = '#27424b';
    ctx.beginPath(); ctx.ellipse(34, 0, 11, 4.6, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(160,225,235,0.5)';
    ctx.beginPath(); ctx.ellipse(31, -1, 5, 2, 0, 0, TAU); ctx.fill();
    // linha lateral
    ctx.strokeStyle = '#26373c'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-44, -5); ctx.lineTo(24, -5); ctx.moveTo(-44, 5); ctx.lineTo(24, 5); ctx.stroke();
  }

  drawPlane(ctx, t) {
    const x = this.planePos.x, y = this.planePos.y;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(this.planeAngle);
    const sc = 1.45;
    ctx.save();
    ctx.translate(30, 46); ctx.scale(sc, sc);
    ctx.globalAlpha = 0.18; ctx.fillStyle = '#000';
    ctx.beginPath(); ctx.ellipse(0, 0, 66, 44, 0, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(0, 0, 36, 60, 0, 0, TAU); ctx.fill();
    ctx.restore();
    ctx.scale(sc, sc);
    this.drawPlaneShape(ctx);
    // hélices
    for (const wy of [-50, 50]) {
      ctx.save(); ctx.translate(-6, wy);
      ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
      ctx.rotate(t * 36);
      ctx.beginPath(); ctx.moveTo(-13, 0); ctx.lineTo(13, 0); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, -13); ctx.lineTo(0, 13); ctx.stroke();
      ctx.restore();
      ctx.fillStyle = '#33454a'; ctx.beginPath(); ctx.arc(-6, wy, 4.2, 0, TAU); ctx.fill();
    }
    ctx.restore();
  }

  renderBullets(ctx) {
    ctx.save();
    ctx.lineCap = 'round';
    for (const b of this.bullets) {
      const tx = b.x - b.vx * 0.024, ty = b.y - b.vy * 0.024;
      ctx.globalAlpha = 0.32; ctx.strokeStyle = b.color; ctx.lineWidth = b.width + 2.6;
      ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(b.x, b.y); ctx.stroke();
      ctx.globalAlpha = 0.95; ctx.lineWidth = b.width;
      ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(b.x, b.y); ctx.stroke();
      ctx.fillStyle = '#fff6d8';
      ctx.beginPath(); ctx.arc(b.x, b.y, b.width * 0.72, 0, TAU); ctx.fill();
    }
    ctx.restore();
  }

  renderParticles(ctx) {
    if (!this.particles.length) return;
    ctx.save();
    for (const p of this.particles) {
      const lifeK = clamp(p.life / p.max, 0, 1);
      if (p.type === 'ring') {
        const k = 1 - lifeK;
        ctx.globalAlpha = lifeK * 0.9;
        ctx.strokeStyle = p.color; ctx.lineWidth = 1.5 + lifeK * 3.5;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (0.25 + k * 0.75), 0, TAU); ctx.stroke();
      } else if (p.type === 'muzzle') {
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = lifeK;
        const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.size);
        g.addColorStop(0, 'rgba(255,248,220,0.95)'); g.addColorStop(0.5, 'rgba(255,196,90,0.55)'); g.addColorStop(1, 'rgba(255,140,40,0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, TAU); ctx.fill();
        ctx.globalCompositeOperation = 'source-over';
      } else if (p.type === 'spark' || p.type === 'hit') {
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = lifeK;
        ctx.fillStyle = p.color;
        ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(0.5, p.size * (0.4 + lifeK * 0.6)), 0, TAU); ctx.fill();
        ctx.globalCompositeOperation = 'source-over';
      } else if (p.type === 'heal') {
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = lifeK;
        ctx.fillStyle = p.color;
        const s = p.size;
        ctx.fillRect(p.x - s / 2, p.y - 2, s, 4);
        ctx.fillRect(p.x - 2, p.y - s / 2, 4, s);
        ctx.globalCompositeOperation = 'source-over';
      } else {
        // dust, smoke, trail
        ctx.globalAlpha = lifeK * (p.type === 'trail' ? 0.8 : 0.75);
        ctx.fillStyle = p.color;
        const sz = p.type === 'trail' ? p.size * (1 - lifeK * 0.5) : p.type === 'smoke' ? p.size : p.size * (1.25 - lifeK * 0.45);
        ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(0.5, sz), 0, TAU); ctx.fill();
      }
    }
    ctx.restore();
  }

  renderTexts(ctx) {
    if (!this.texts.length) return;
    ctx.save();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
    for (const tx of this.texts) {
      const k = clamp(tx.life / tx.max, 0, 1);
      ctx.globalAlpha = clamp(k * 1.8, 0, 1);
      ctx.font = `800 ${tx.size}px "Barlow Condensed", "Arial Narrow", sans-serif`;
      ctx.strokeStyle = 'rgba(4,12,10,0.88)'; ctx.lineWidth = 4;
      ctx.strokeText(tx.text, tx.x, tx.y);
      ctx.fillStyle = tx.color;
      ctx.fillText(tx.text, tx.x, tx.y);
    }
    ctx.restore();
  }

  renderZoneOverlay(ctx, w, h, z, camX, camY, t) {
    const zone = this.zone;
    if (!zone) return;
    const sx = w / 2 + (zone.current.x - camX) * z;
    const sy = h / 2 + (zone.current.y - camY) * z;
    const sr = Math.max(0.1, zone.current.r * z);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, w, h);
    ctx.arc(sx, sy, sr, 0, TAU, true);
    ctx.fillStyle = 'rgba(26,76,255,0.22)';
    ctx.fill('evenodd');
    ctx.beginPath(); ctx.arc(sx, sy, sr, 0, TAU);
    ctx.strokeStyle = 'rgba(130,232,255,0.9)'; ctx.lineWidth = 3.5;
    ctx.shadowColor = 'rgba(80,200,255,0.9)'; ctx.shadowBlur = 16;
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.beginPath(); ctx.arc(sx, sy, Math.max(0.1, sr - 4), 0, TAU);
    ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.lineWidth = 1.5; ctx.stroke();
    if (zone.next) {
      const nx = w / 2 + (zone.next.x - camX) * z;
      const ny = h / 2 + (zone.next.y - camY) * z;
      const nr = Math.max(0.1, zone.next.r * z);
      ctx.beginPath(); ctx.arc(nx, ny, nr, 0, TAU);
      ctx.strokeStyle = 'rgba(255,255,255,0.88)'; ctx.lineWidth = 2.2;
      ctx.setLineDash([9, 7]); ctx.lineDashOffset = -((t * 16) % 16);
      ctx.stroke(); ctx.setLineDash([]);
    }
    ctx.restore();
  }

  drawCrosshair(ctx) {
    const mx = this.mouse.x, my = this.mouse.y;
    const hit = this.hitMarker > 0;
    const col = hit ? '#ff5f5f' : '#fff3d6';
    const gap = hit ? 12 : 8, len = hit ? 7 : 6;
    ctx.save();
    ctx.translate(mx, my);
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(4,10,8,0.8)'; ctx.lineWidth = 4;
    for (let i = 0; i < 4; i++) {
      ctx.save(); ctx.rotate((i * Math.PI) / 2);
      ctx.beginPath(); ctx.moveTo(0, -gap - len); ctx.lineTo(0, -gap); ctx.stroke();
      ctx.restore();
    }
    ctx.strokeStyle = col; ctx.lineWidth = 2;
    for (let i = 0; i < 4; i++) {
      ctx.save(); ctx.rotate((i * Math.PI) / 2);
      ctx.beginPath(); ctx.moveTo(0, -gap - len); ctx.lineTo(0, -gap); ctx.stroke();
      ctx.restore();
    }
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.arc(0, 0, 1.8, 0, TAU); ctx.fill();
    ctx.restore();
  }
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}
