// Drawing: everything the player sees, on one canvas.
// One small job: turn the game state into pixels — space, bodies, the ship,
// the HUD (fuel / ore / credits), the discovery log, the minimap and every
// screen (title, pause, stranded, victory). No game logic lives here.
import { WORLD_W, WORLD_H } from './sector.js';
import { CARGO_MAX, FUEL_MAX, HULL_MAX, speedOf } from './ship.js';

const FONT = "'Segoe UI', system-ui, sans-serif";

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function bar(ctx, x, y, w, h, frac, fill, bg) {
  ctx.fillStyle = bg;
  rr(ctx, x, y, w, h, 3);
  ctx.fill();
  if (frac > 0) {
    ctx.fillStyle = fill;
    rr(ctx, x, y, Math.max(4, w * Math.min(1, frac)), h, 3);
    ctx.fill();
  }
}

function panel(ctx, x, y, w, h, alpha) {
  ctx.fillStyle = `rgba(8, 14, 26, ${alpha ?? 0.78})`;
  rr(ctx, x, y, w, h, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(127, 212, 255, 0.25)';
  ctx.lineWidth = 1;
  ctx.stroke();
}

function label(ctx, text, x, y, size, color, weight) {
  ctx.fillStyle = color;
  ctx.font = `${weight ?? 600} ${size}px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(text, x, y);
}

function fmtClock(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `T+${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function drawGame(ctx, game, view) {
  const { w, h } = view;
  const cam = game.camera;
  const t = game.time;

  // Deep space.
  ctx.fillStyle = '#04060d';
  ctx.fillRect(0, 0, w, h);

  drawNebulae(ctx, game, cam, w, h);
  drawStars(ctx, game, cam, w, h, t);
  drawBodies(ctx, game, cam, t);
  drawRocks(ctx, game, cam, t);
  drawShip(ctx, game, cam, t);
  drawRangeHint(ctx, game, cam);

  if (game.state === 'playing' || game.state === 'paused') {
    drawHud(ctx, game, w);
    drawObjective(ctx, game, w);
    drawLog(ctx, game, w);
    drawMinimap(ctx, game, w, h);
    drawScanPanel(ctx, game, w, h);
    drawControlsHint(ctx, w, h);
    drawBanner(ctx, game, w);
  }
  if (game.state === 'title') drawTitle(ctx, game, w, h);
  if (game.state === 'paused') drawPaused(ctx, w, h);
  if (game.state === 'over') drawEndScreen(ctx, game, w, h, false);
  if (game.state === 'win') drawEndScreen(ctx, game, w, h, true);
}

function toScreen(cam, x, y) {
  return [x - cam.x, y - cam.y];
}

function drawNebulae(ctx, game, cam, w, h) {
  for (const n of game.sector.nebulae) {
    const [sx, sy] = toScreen(cam, n.x, n.y);
    if (sx < -n.r || sx > w + n.r || sy < -n.r || sy > h + n.r) continue;
    const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, n.r);
    g.addColorStop(0, `rgba(${n.rgb}, ${n.alpha})`);
    g.addColorStop(1, `rgba(${n.rgb}, 0)`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(sx, sy, n.r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawStars(ctx, game, cam, w, h, t) {
  for (const s of game.sector.stars) {
    const par = 0.25 + s.layer * 0.3;
    let sx = (s.x - cam.x * par) % WORLD_W;
    let sy = (s.y - cam.y * par) % WORLD_H;
    if (sx < 0) sx += WORLD_W;
    if (sy < 0) sy += WORLD_H;
    if (sx > w || sy > h) continue;
    const tw = 0.55 + 0.45 * Math.sin(t * 1.7 + s.twinkle);
    ctx.globalAlpha = tw * (0.5 + s.layer * 0.25);
    ctx.fillStyle = s.tint;
    ctx.beginPath();
    ctx.arc(sx, sy, s.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawBodies(ctx, game, cam, t) {
  for (const b of game.bodies) {
    const [sx, sy] = toScreen(cam, b.x, b.y);
    const r = b.r;
    if (sx < -r - 80 || sx > ctx.canvas.width + r + 80 || sy < -r - 80 || sy > ctx.canvas.height + r + 80) continue;
    if (b.kind === 'station') drawStation(ctx, sx, sy, r, t, b);
    else if (b.kind === 'derelict') drawDerelict(ctx, sx, sy, r, t, b);
    else if (b.kind === 'asteroid belt') drawBelt(ctx, sx, sy, r, t, b);
    else drawPlanet(ctx, sx, sy, r, b, t);
    // Name tag.
    ctx.fillStyle = b.scanned ? '#aee6ff' : '#8fa3b8';
    ctx.font = `600 12px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(b.scanned ? b.name : '??? — unscanned', sx, sy + r + 18);
    if (!b.scanned) {
      ctx.fillStyle = '#ffd166';
      ctx.beginPath();
      ctx.arc(sx + r * 0.7, sy - r * 0.7, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawPlanet(ctx, sx, sy, r, b, t) {
  const g = ctx.createRadialGradient(sx - r * 0.35, sy - r * 0.4, r * 0.1, sx, sy, r);
  g.addColorStop(0, lighten(b.color, 70));
  g.addColorStop(0.55, b.color);
  g.addColorStop(1, darken(b.color, 55));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(sx, sy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.beginPath();
  ctx.arc(sx, sy, r, 0, Math.PI * 2);
  ctx.clip();
  if (b.kind === 'gas giant') {
    for (let i = -3; i <= 3; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 220, 160, 0.20)' : 'rgba(120, 70, 20, 0.18)';
      ctx.fillRect(sx - r, sy + i * r * 0.28 - r * 0.1, r * 2, r * 0.2);
    }
    ctx.strokeStyle = 'rgba(240, 200, 130, 0.55)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(sx, sy, r * 1.45, r * 0.32, -0.28, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    // Craters and patches give each world a face.
    ctx.fillStyle = 'rgba(0, 0, 0, 0.16)';
    const spots = [[-0.3, -0.2, 0.2], [0.25, 0.3, 0.16], [0.05, -0.45, 0.12], [-0.45, 0.35, 0.14]];
    for (const [dx, dy, dr] of spots) {
      ctx.beginPath();
      ctx.arc(sx + dx * r, sy + dy * r, dr * r, 0, Math.PI * 2);
      ctx.fill();
    }
    if (b.kind === 'lush world') {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
      ctx.beginPath();
      ctx.ellipse(sx - r * 0.2, sy - r * 0.55, r * 0.5, r * 0.16, 0.2, 0, Math.PI * 2);
      ctx.fill();
    }
    if (b.kind === 'ice world') {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
      ctx.beginPath();
      ctx.ellipse(sx, sy - r * 0.82, r * 0.55, r * 0.2, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(sx, sy, r, 0, Math.PI * 2);
  ctx.stroke();
}

function drawStation(ctx, sx, sy, r, t, b) {
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(t * 0.25);
  ctx.strokeStyle = '#7fd4ff';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.78, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 2;
  for (let i = 0; i < 4; i++) {
    ctx.rotate(Math.PI / 2);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -r * 0.78);
    ctx.stroke();
  }
  ctx.restore();
  ctx.fillStyle = '#dfe9f5';
  ctx.beginPath();
  ctx.arc(sx, sy, r * 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1c2c44';
  ctx.beginPath();
  ctx.arc(sx, sy, r * 0.16, 0, Math.PI * 2);
  ctx.fill();
  const blink = Math.sin(t * 4) > 0;
  ctx.fillStyle = blink ? '#ff5a5a' : '#7a2020';
  ctx.beginPath();
  ctx.arc(sx + r * 0.78, sy, 3.5, 0, Math.PI * 2);
  ctx.fill();
}

function drawDerelict(ctx, sx, sy, r, t, b) {
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(-0.5);
  ctx.fillStyle = '#5d6472';
  rr(ctx, -r * 0.9, -r * 0.28, r * 1.8, r * 0.56, 6);
  ctx.fill();
  ctx.fillStyle = '#3a4150';
  rr(ctx, -r * 0.3, -r * 0.5, r * 0.6, r * 0.3, 4);
  ctx.fill();
  ctx.strokeStyle = '#8b93a5';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(r * 0.7, -r * 0.2);
  ctx.lineTo(r * 1.25, -r * 0.7);
  ctx.stroke();
  ctx.fillStyle = Math.sin(t * 2) > 0.6 ? '#ffd166' : '#5a4a22';
  ctx.beginPath();
  ctx.arc(r * 1.25, -r * 0.7, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawBelt(ctx, sx, sy, r, t, b) {
  ctx.strokeStyle = 'rgba(255, 140, 90, 0.25)';
  ctx.setLineDash([2, 9]);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(sx, sy, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = 'rgba(255, 140, 90, 0.9)';
  ctx.font = `600 12px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('EMBER REEF', sx, sy - r - 8);
}

function drawRocks(ctx, game, cam, t) {
  for (const rock of game.sector.rocks) {
    const [sx, sy] = toScreen(cam, rock.x, rock.y);
    if (sx < -40 || sx > ctx.canvas.width + 40 || sy < -40 || sy > ctx.canvas.height + 40) continue;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(rock.rot);
    ctx.fillStyle = rock.shade;
    ctx.beginPath();
    const n = 7;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const rr2 = rock.r * (0.75 + 0.25 * Math.sin(i * 2.7 + rock.rot));
      const px = Math.cos(a) * rr2;
      const py = Math.sin(a) * rr2;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
  }
}

function drawShip(ctx, game, cam, t) {
  const ship = game.ship;
  const [sx, sy] = toScreen(cam, ship.x, ship.y);
  const shakeX = game.shake > 0 ? (Math.random() - 0.5) * game.shake : 0;
  const shakeY = game.shake > 0 ? (Math.random() - 0.5) * game.shake : 0;
  ctx.save();
  ctx.translate(sx + shakeX, sy + shakeY);
  ctx.rotate(ship.angle + Math.PI / 2);
  if (ship.thrusting) {
    const flick = 14 + Math.random() * 10;
    const g = ctx.createLinearGradient(0, 12, 0, 12 + flick + 14);
    g.addColorStop(0, '#ffd166');
    g.addColorStop(0.5, '#ff7b3d');
    g.addColorStop(1, 'rgba(255, 80, 40, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-5, 12);
    ctx.lineTo(0, 12 + flick + 12);
    ctx.lineTo(5, 12);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#e8eef7';
  ctx.beginPath();
  ctx.moveTo(0, -16);
  ctx.lineTo(11, 12);
  ctx.lineTo(4, 8);
  ctx.lineTo(-4, 8);
  ctx.lineTo(-11, 12);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ff8c5a';
  ctx.beginPath();
  ctx.moveTo(0, -16);
  ctx.lineTo(5, 6);
  ctx.lineTo(-5, 6);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#7fd4ff';
  ctx.beginPath();
  ctx.arc(0, -4, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // Soft engine glow on the map so the ship reads at a glance.
  ctx.fillStyle = 'rgba(127, 212, 255, 0.12)';
  ctx.beginPath();
  ctx.arc(sx, sy, 26, 0, Math.PI * 2);
  ctx.fill();
}

function drawRangeHint(ctx, game, cam) {
  const target = game.nearestBody;
  if (!target || game.state !== 'playing') return;
  const [sx, sy] = toScreen(cam, target.x, target.y);
  const r = target.r + 78;
  ctx.strokeStyle = target.scanned ? 'rgba(127, 212, 255, 0.7)' : 'rgba(255, 209, 102, 0.8)';
  ctx.setLineDash([6, 6]);
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(sx, sy, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawHud(ctx, game, w) {
  const ship = game.ship;
  panel(ctx, 0, 0, w, 58, 0.85);
  label(ctx, 'STELLAR HARVEST', 16, 24, 15, '#aee6ff', 800);
  label(ctx, 'VEYR SECTOR SURVEY', 16, 42, 10, '#7fa3bd', 600);

  let x = 250;
  label(ctx, 'FUEL', x, 22, 11, '#9fb6cc', 700);
  bar(ctx, x, 28, 130, 10, ship.fuel / FUEL_MAX, ship.fuel < 25 ? '#ff5a5a' : '#ffb347', 'rgba(255,255,255,0.12)');
  label(ctx, `${Math.ceil(ship.fuel)}`, x + 136, 38, 12, '#fff', 700);

  x = 440;
  label(ctx, 'HULL', x, 22, 11, '#9fb6cc', 700);
  bar(ctx, x, 28, 110, 10, ship.hull / HULL_MAX, '#7fd4ff', 'rgba(255,255,255,0.12)');
  label(ctx, `${Math.ceil(ship.hull)}`, x + 116, 38, 12, '#fff', 700);

  x = 610;
  label(ctx, 'ORE', x, 22, 11, '#9fb6cc', 700);
  bar(ctx, x, 28, 110, 10, ship.ore / CARGO_MAX, '#c98bff', 'rgba(255,255,255,0.12)');
  label(ctx, `${Math.floor(ship.ore)}/${CARGO_MAX}`, x + 116, 38, 12, '#fff', 700);

  x = 800;
  label(ctx, 'CREDITS', x, 22, 11, '#9fb6cc', 700);
  label(ctx, `${ship.credits} cr`, x, 42, 15, '#ffd166', 800);

  x = 940;
  label(ctx, 'CHARTED', x, 22, 11, '#9fb6cc', 700);
  const charted = game.bodies.filter((b) => b.scanned).length;
  label(ctx, `${charted}/8`, x, 42, 15, '#aee6ff', 800);

  x = 1050;
  label(ctx, 'DELIVERED', x, 22, 11, '#9fb6cc', 700);
  bar(ctx, x, 28, 150, 10, ship.delivered / 100, '#5ec98a', 'rgba(255,255,255,0.12)');
  label(ctx, `${ship.delivered}/100`, x + 156, 38, 12, '#fff', 700);
}

function drawObjective(ctx, game, w) {
  const charted = game.bodies.filter((b) => b.scanned).length;
  let text;
  if (charted < 8) text = `OBJECTIVE — Chart the sector: scan every body (${charted}/8). Fly close, press E to scan.`;
  else if (game.ship.delivered < 100) text = `OBJECTIVE — Sector charted! Deliver 100 ore to Veyr Harbor (${game.ship.delivered}/100).`;
  else text = 'OBJECTIVE — Complete!';
  ctx.fillStyle = 'rgba(8, 14, 26, 0.7)';
  ctx.font = `600 13px ${FONT}`;
  rr(ctx, 12, 66, ctx.measureText(text).width + 28, 26, 6);
  ctx.fill();
  label(ctx, text, 22, 84, 13, '#e8f4ff', 600);
}

function drawLog(ctx, game, w) {
  const x = w - 292;
  const y = 100;
  const lineH = 19;
  const rows = game.log.slice(-7);
  const h = 34 + rows.length * lineH;
  panel(ctx, x, y, 280, h, 0.8);
  label(ctx, 'DISCOVERY LOG', x + 12, y + 21, 12, '#ffd166', 800);
  ctx.fillStyle = 'rgba(127, 212, 255, 0.4)';
  ctx.fillRect(x + 12, y + 28, 256, 1);
  rows.forEach((entry, i) => {
    const yy = y + 48 + i * lineH;
    label(ctx, entry.t, x + 12, yy, 11, '#7fa3bd', 600);
    label(ctx, entry.text, x + 62, yy, 11, '#dfe9f5', 500);
  });
}

function drawMinimap(ctx, game, w, h) {
  const mw = 200;
  const mh = 150;
  const x = w - mw - 12;
  const y = h - mh - 12;
  panel(ctx, x, y, mw, mh, 0.8);
  label(ctx, 'SECTOR MAP', x + 10, y + 17, 10, '#7fa3bd', 700);
  const sx = mw / WORLD_W;
  const sy = mh / WORLD_H;
  for (const b of game.bodies) {
    const bx = x + b.x * sx;
    const by = y + 24 + b.y * (sy * 0.85);
    ctx.fillStyle = b.scanned ? b.color : '#5a6b7d';
    ctx.beginPath();
    ctx.arc(bx, by, b.scanned ? 4 : 3, 0, Math.PI * 2);
    ctx.fill();
    if (b.scanned) {
      ctx.strokeStyle = 'rgba(255,255,255,0.6)';
      ctx.beginPath();
      ctx.arc(bx, by, 6.5, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  const px = x + game.ship.x * sx;
  const py = y + 24 + game.ship.y * (sy * 0.85);
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.moveTo(px, py - 5);
  ctx.lineTo(px + 4, py + 4);
  ctx.lineTo(px - 4, py + 4);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(127, 212, 255, 0.5)';
  ctx.strokeRect(x + game.camera.x * sx, y + 24 + game.camera.y * (sy * 0.85), ctx.canvas.width * sx, ctx.canvas.height * (sy * 0.85));
}

function drawScanPanel(ctx, game, w, h) {
  const b = game.nearestBody;
  if (!b || game.state !== 'playing') return;
  const x = 12;
  const y = h - 168;
  panel(ctx, x, y, 340, 156, 0.85);
  label(ctx, b.scanned ? b.name.toUpperCase() : '???  —  UNSCANNED BODY', x + 14, y + 24, 14, '#aee6ff', 800);
  label(ctx, b.kind, x + 14, y + 44, 12, '#7fa3bd', 600);
  if (b.scanned) {
    label(ctx, `Resource: ${b.resource}`, x + 14, y + 66, 12, '#dfe9f5', 600);
    label(ctx, `Value: ${b.price} cr / unit`, x + 14, y + 86, 12, '#ffd166', 600);
    label(ctx, `Ore left: ${Math.floor(b.oreLeft)} units`, x + 14, y + 106, 12, '#dfe9f5', 600);
    label(ctx, b.id === 'harbor' ? 'E — DOCK: refuel + sell ore' : 'HOLD E — MINE   (fuel drains while mining)', x + 14, y + 132, 12, game.mining ? '#ff8c5a' : '#5ec98a', 700);
  } else {
    label(ctx, b.blurb, x + 14, y + 66, 12, '#dfe9f5', 500);
    label(ctx, 'Press E — SCAN this body', x + 14, y + 96, 13, '#ffd166', 700);
  }
  if (game.mining) label(ctx, '● MINING', x + 252, y + 24, 12, '#ff8c5a', 800);
}

function drawControlsHint(ctx, w, h) {
  ctx.fillStyle = 'rgba(223, 233, 245, 0.55)';
  ctx.font = `500 11px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText('WASD / arrows — thrust    E — scan / mine    P — pause    M — mute    R — restart', 368, h - 18);
}

function drawBanner(ctx, game, w) {
  if (!game.banner || game.bannerUntil < game.time) return;
  ctx.font = `700 16px ${FONT}`;
  const tw = ctx.measureText(game.banner).width;
  panel(ctx, (w - tw) / 2 - 18, 96, tw + 36, 34, 0.85);
  label(ctx, game.banner, (w - tw) / 2, 119, 16, '#ffd166', 700);
}

function dim(ctx, w, h, alpha) {
  ctx.fillStyle = `rgba(3, 6, 12, ${alpha})`;
  ctx.fillRect(0, 0, w, h);
}

function centerText(ctx, text, cx, y, size, color, weight) {
  ctx.fillStyle = color;
  ctx.font = `${weight ?? 700} ${size}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(text, cx, y);
}

function drawTitle(ctx, game, w, h) {
  dim(ctx, w, h, 0.55);
  centerText(ctx, 'STELLAR HARVEST', w / 2, h / 2 - 110, 54, '#aee6ff', 800);
  centerText(ctx, '— Survey of the Veyr Sector —', w / 2, h / 2 - 72, 18, '#ffd166', 600);
  centerText(ctx, 'Chart all 8 bodies and deliver 100 ore to Veyr Harbor.', w / 2, h / 2 - 30, 16, '#dfe9f5', 500);
  centerText(ctx, 'WASD / arrows — thrust      E — scan, hold E — mine      Dock at Harbor to refuel & sell', w / 2, h / 2 + 2, 14, '#9fb6cc', 500);
  centerText(ctx, 'Fuel burns when you thrust. The Ember Reef is rich — and rough.', w / 2, h / 2 + 28, 14, '#9fb6cc', 500);
  const pulse = 0.6 + 0.4 * Math.sin(game.time * 3);
  ctx.globalAlpha = pulse;
  centerText(ctx, 'CLICK OR PRESS ENTER TO LAUNCH', w / 2, h / 2 + 86, 18, '#fff', 800);
  ctx.globalAlpha = 1;
  centerText(ctx, 'P pause   ·   M mute   ·   R restart', w / 2, h / 2 + 120, 12, '#7fa3bd', 500);
}

function drawPaused(ctx, w, h) {
  dim(ctx, w, h, 0.5);
  centerText(ctx, 'PAUSED', w / 2, h / 2 - 10, 40, '#aee6ff', 800);
  centerText(ctx, 'Press P to resume', w / 2, h / 2 + 28, 15, '#dfe9f5', 500);
}

function drawEndScreen(ctx, game, w, h, won) {
  dim(ctx, w, h, 0.62);
  const ship = game.ship;
  const charted = game.bodies.filter((b) => b.scanned).length;
  if (won) {
    centerText(ctx, 'SECTOR CHARTED', w / 2, h / 2 - 90, 48, '#5ec98a', 800);
    centerText(ctx, 'All 8 bodies surveyed. 100 ore delivered to Veyr Harbor.', w / 2, h / 2 - 52, 16, '#dfe9f5', 500);
  } else {
    centerText(ctx, game.overReason === 'hull' ? 'HULL BREACH' : 'STRANDED', w / 2, h / 2 - 90, 48, '#ff5a5a', 800);
    centerText(ctx, game.overReason === 'hull'
      ? 'The Reef took your ship apart. The survey is over.'
      : 'Out of fuel, adrift between the stars. The survey is over.', w / 2, h / 2 - 52, 16, '#dfe9f5', 500);
  }
  centerText(ctx, `Charted ${charted}/8 bodies   ·   Ore delivered ${ship.delivered}/100   ·   Credits ${ship.credits}   ·   Time ${fmtClock(game.clock)}`, w / 2, h / 2 - 8, 15, '#aee6ff', 600);
  centerText(ctx, 'Press R to fly again', w / 2, h / 2 + 44, 16, '#fff', 700);
}

function lighten(hex, amt) {
  return shade(hex, amt);
}

function darken(hex, amt) {
  return shade(hex, -amt);
}

function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, Math.max(0, (n >> 16) + amt));
  const g = Math.min(255, Math.max(0, ((n >> 8) & 0xff) + amt));
  const b = Math.min(255, Math.max(0, (n & 0xff) + amt));
  return `rgb(${r}, ${g}, ${b})`;
}
