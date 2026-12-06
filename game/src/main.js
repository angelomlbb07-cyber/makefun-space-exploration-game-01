// STELLAR HARVEST: Survey of the Veyr Sector.
// Entry point: wires the canvas, the loop and the rules together.
// One small job: own the game state — title, playing, paused, stranded, won —
// and the interactions (scan, mine, dock, sell, collide, win, lose).
import { buildSector, freshBodyState, WORLD_W, WORLD_H } from './sector.js';
import { freshShip, updateShip, clampToSector, isStranded, speedOf, CARGO_MAX } from './ship.js';
import { freshInput, bindInput, endFrame } from './input.js';
import { drawGame } from './render.js';
import { applyShotState } from './shots.js';
import {
  initAudio, setMuted, isMuted,
  beepScan, beepMine, beepDock, beepSell, beepAlarm, beepWin, beepClick,
} from './audio.js';

const WIN_ORE = 100;
const INTERACT_RANGE = 78;

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusLine = document.getElementById('status');

const game = freshGame();

// Debug handle for play-testing (lets a test drive the ship and read state).
window.__game = game;

function freshGame() {
  const ship = freshShip();
  ship.cargoValue = 0;
  return {
    state: 'title',
    time: 0,
    clock: 0,
    ship,
    bodies: freshBodyState(),
    sector: buildSector(),
    log: [{ t: 'T+00:00', text: 'Survey briefing: chart 8 bodies, deliver 100 ore.' }],
    camera: { x: 0, y: 0 },
    shake: 0,
    banner: '',
    bannerUntil: 0,
    nearestBody: null,
    mining: false,
    docked: false,
    dockedSold: 0,
    overReason: '',
    strandedTimer: 0,
    frozen: false,
  };
}

function resetGame() {
  const fresh = freshGame();
  Object.assign(game, fresh);
  game.state = 'playing';
}

function fmtClock(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `T+${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function addLog(text) {
  game.log.push({ t: fmtClock(game.clock), text });
  if (game.log.length > 30) game.log.shift();
}

function showBanner(text, seconds) {
  game.banner = text;
  game.bannerUntil = game.time + (seconds ?? 3.5);
}

function distTo(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function nearestBodyInRange() {
  let best = null;
  let bestD = Infinity;
  for (const b of game.bodies) {
    const d = distTo(game.ship, b) - b.r;
    if (d < INTERACT_RANGE && d < bestD) {
      best = b;
      bestD = d;
    }
  }
  return best;
}

function scanBody(b) {
  b.scanned = true;
  game.ship.credits += 5;
  addLog(`Scanned ${b.name} — ${b.resource}`);
  showBanner(`SCANNED: ${b.name} — ${b.resource} revealed`);
  beepScan();
}

function mineBody(b, dt) {
  const ship = game.ship;
  if (ship.ore >= CARGO_MAX || b.oreLeft <= 0) return;
  const rate = b.id === 'reef' ? 2.2 : 1.3;
  const amount = Math.min(rate * dt, b.oreLeft, CARGO_MAX - ship.ore);
  b.oreLeft -= amount;
  b.mined += amount;
  ship.ore += amount;
  ship.cargoValue += amount * b.price;
  ship.fuel = Math.max(0, ship.fuel - 0.35 * dt);
  game.mining = true;
  if (Math.random() < dt * 6) beepMine();
  if (b.oreLeft <= 0) {
    addLog(`${b.name} depleted — nothing left to mine`);
    showBanner(`${b.name.toUpperCase()} DEPLETED`);
  }
}

function dockAtHarbor(b, dt) {
  const ship = game.ship;
  game.docked = true;
  const before = ship.fuel;
  ship.fuel = Math.min(100, ship.fuel + 34 * dt);
  if (before < 100 && ship.fuel >= 100) {
    addLog('Tanks full — Harbor refuel complete');
    beepDock();
  }
  if (ship.ore > 0.5) {
    // Sell the tail in one go so no ore vanishes in the rounding.
    let sell = Math.min(ship.ore, 14 * dt);
    let value;
    if (ship.ore - sell < 0.5) {
      sell = ship.ore;
      value = Math.round(ship.cargoValue);
    } else {
      value = Math.round((sell / ship.ore) * ship.cargoValue);
    }
    ship.ore -= sell;
    ship.cargoValue -= value;
    ship.credits += value;
    ship.delivered += sell;
    game.dockedSold += sell;
    if (Math.random() < dt * 3) beepSell();
    if (ship.ore <= 0.5) {
      ship.ore = 0;
      ship.cargoValue = 0;
      const total = Math.floor(game.dockedSold);
      if (total > 0) addLog(`Sold ${total} ore at Harbor — ${ship.credits} cr total`);
      game.dockedSold = 0;
    }
  }
}

function collideWithRocks(dt) {
  const ship = game.ship;
  for (const rock of game.sector.rocks) {
    const d = distTo(ship, rock);
    const min = rock.r + 14;
    if (d < min && d > 0.01) {
      const nx = (ship.x - rock.x) / d;
      const ny = (ship.y - rock.y) / d;
      ship.x = rock.x + nx * min;
      ship.y = rock.y + ny * min;
      const vn = ship.vx * nx + ship.vy * ny;
      if (vn < 0) {
        ship.vx -= 1.6 * vn * nx;
        ship.vy -= 1.6 * vn * ny;
        ship.hull = Math.max(0, ship.hull - 8);
        game.shake = 9;
        beepAlarm();
        addLog(`Asteroid impact — hull ${Math.ceil(ship.hull)}`);
        if (ship.hull <= 0) {
          game.overReason = 'hull';
          game.state = 'over';
        }
      }
    }
    rock.x += rock.vx * dt;
    rock.y += rock.vy * dt;
    rock.rot += rock.vr * dt;
    if (rock.x < 0) rock.x += WORLD_W;
    if (rock.x > WORLD_W) rock.x -= WORLD_W;
    if (rock.y < 0) rock.y += WORLD_H;
    if (rock.y > WORLD_H) rock.y -= WORLD_H;
  }
}

function updateCamera(view) {
  const ship = game.ship;
  const tx = ship.x - view.w / 2;
  const ty = ship.y - view.h / 2;
  game.camera.x += (tx - game.camera.x) * 0.12;
  game.camera.y += (ty - game.camera.y) * 0.12;
  game.camera.x = Math.max(0, Math.min(WORLD_W - view.w, game.camera.x));
  game.camera.y = Math.max(0, Math.min(WORLD_H - view.h, game.camera.y));
  if (WORLD_W < view.w) game.camera.x = (WORLD_W - view.w) / 2;
  if (WORLD_H < view.h) game.camera.y = (WORLD_H - view.h) / 2;
}

function checkWin() {
  const charted = game.bodies.filter((b) => b.scanned).length;
  if (charted === 8 && game.ship.delivered >= WIN_ORE && game.state === 'playing') {
    game.state = 'win';
    beepWin();
    addLog('SECTOR CHARTED — survey complete');
  }
}

function update(dt, input, view) {
  if (game.state !== 'playing') return;
  game.clock += dt;

  updateShip(game.ship, input, dt);
  clampToSector(game.ship, WORLD_W, WORLD_H);
  collideWithRocks(dt);

  game.nearestBody = nearestBodyInRange();
  game.mining = false;
  game.docked = false;
  const target = game.nearestBody;

  if (target) {
    if (input.interactPressed && !target.scanned) scanBody(target);
    if (target.id === 'harbor' && speedOf(game.ship) < 70) {
      dockAtHarbor(target, dt);
    } else if (target.scanned && target.id !== 'harbor' && input.interact) {
      mineBody(target, dt);
    }
  }

  // Click a nearby body to scan it, too.
  if (input.mousePressed && target && !target.scanned) {
    scanBody(target);
  }

  if (isStranded(game.ship)) {
    const harbor = game.bodies.find((b) => b.id === 'harbor');
    if (distTo(game.ship, harbor) - harbor.r > INTERACT_RANGE) {
      game.strandedTimer += dt;
      if (game.strandedTimer > 1) showBanner('FUEL EMPTY — drifting…', 1.2);
      if (game.strandedTimer > 3) {
        game.overReason = 'fuel';
        game.state = 'over';
      }
    } else {
      game.strandedTimer = 0;
    }
  } else {
    game.strandedTimer = 0;
  }

  if (game.ship.fuel < 25 && Math.floor(game.clock) % 10 === 0 && game.clock % 1 < dt) {
    showBanner('LOW FUEL — return to Veyr Harbor', 2);
  }

  checkWin();
  updateCamera(view);
  game.shake = Math.max(0, game.shake - dt * 22);
}

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const w = window.innerWidth;
  const h = window.innerHeight;
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  canvas.style.width = `${w}px`;
  canvas.style.height = `${h}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { w, h, dpr };
}

let view = resize();
window.addEventListener('resize', () => {
  view = resize();
});

const input = freshInput();

function onKey(code) {
  initAudio();
  if (code === 'Enter' || code === 'Space') {
    if (game.state === 'title') {
      game.state = 'playing';
      beepClick();
      addLog('Launched from Veyr Harbor');
    }
  } else if (code === 'KeyP') {
    if (game.state === 'playing') game.state = 'paused';
    else if (game.state === 'paused') game.state = 'playing';
  } else if (code === 'KeyM') {
    setMuted(!isMuted());
    showBanner(isMuted() ? 'SOUND OFF' : 'SOUND ON', 1.5);
  } else if (code === 'KeyR') {
    if (game.state !== 'title') {
      resetGame();
      beepClick();
    }
  }
}

bindInput(input, canvas, onKey);
canvas.addEventListener('mousedown', () => {
  initAudio();
  if (game.state === 'title') {
    game.state = 'playing';
    beepClick();
    addLog('Launched from Veyr Harbor');
  }
});

// Staged screenshot states: ?shot=start|play|mine|win — real game states,
// posed for the camera. They freeze the simulation so the photo is stable.
const shot = new URLSearchParams(location.search).get('shot');
if (shot) {
  game.frozen = true;
  game.clock = 561;
  if (!applyShotState(game, shot)) {
    game.frozen = false;
  }
  // Snap the camera straight onto the ship: the lerp in updateCamera never
  // runs while frozen, so one call would leave the view near the origin.
  game.camera.x = Math.max(0, Math.min(WORLD_W - view.w, game.ship.x - view.w / 2));
  game.camera.y = Math.max(0, Math.min(WORLD_H - view.h, game.ship.y - view.h / 2));
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  game.time += dt;
  if (!game.frozen) update(dt, input, view);
  drawGame(ctx, game, view);
  if (statusLine && Math.floor(game.time * 2) !== Math.floor((game.time - dt) * 2)) {
    const charted = game.bodies.filter((b) => b.scanned).length;
    statusLine.textContent = `Stellar Harvest. Fuel ${Math.ceil(game.ship.fuel)}, ore ${Math.floor(game.ship.ore)}, credits ${game.ship.credits}, charted ${charted} of 8, delivered ${Math.floor(game.ship.delivered)} of 100.`;
  }
  endFrame(input);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
