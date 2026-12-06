// The survey ship: where it is, how it moves, what it carries.
// One small job: thrust physics, fuel, hull and cargo — nothing about drawing
// or about the sector itself.
export const SHIP_START = { x: 620, y: 760 };
export const FUEL_MAX = 100;
export const HULL_MAX = 100;
export const CARGO_MAX = 120;
export const THRUST = 260;
export const DRAG = 0.55;

export function freshShip() {
  return {
    x: SHIP_START.x,
    y: SHIP_START.y,
    vx: 0,
    vy: 0,
    angle: -Math.PI / 2,
    fuel: FUEL_MAX,
    hull: HULL_MAX,
    ore: 0,
    credits: 0,
    delivered: 0,
    thrusting: false,
    thrustDir: 0,
  };
}

// Steer with WASD / arrows. Thrust burns fuel; drifting is free.
export function updateShip(ship, input, dt) {
  let ax = 0;
  let ay = 0;
  if (input.left) ax -= 1;
  if (input.right) ax += 1;
  if (input.up) ay -= 1;
  if (input.down) ay += 1;
  const mag = Math.hypot(ax, ay);
  ship.thrusting = mag > 0 && ship.fuel > 0;
  if (ship.thrusting) {
    ax /= mag;
    ay /= mag;
    ship.vx += ax * THRUST * dt;
    ship.vy += ay * THRUST * dt;
    ship.angle = Math.atan2(ay, ax);
    ship.thrustDir = Math.atan2(ay, ax);
    ship.fuel = Math.max(0, ship.fuel - 2.6 * dt);
  }
  // Gentle drag so the ship glides instead of stopping dead.
  const damp = Math.exp(-DRAG * dt);
  ship.vx *= damp;
  ship.vy *= damp;
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  return ship;
}

export function clampToSector(ship, w, h) {
  const m = 30;
  if (ship.x < m) { ship.x = m; ship.vx = Math.abs(ship.vx) * 0.4; }
  if (ship.x > w - m) { ship.x = w - m; ship.vx = -Math.abs(ship.vx) * 0.4; }
  if (ship.y < m) { ship.y = m; ship.vy = Math.abs(ship.vy) * 0.4; }
  if (ship.y > h - m) { ship.y = h - m; ship.vy = -Math.abs(ship.vy) * 0.4; }
}

export function speedOf(ship) {
  return Math.hypot(ship.vx, ship.vy);
}

export function isStranded(ship) {
  return ship.fuel <= 0 && speedOf(ship) < 12;
}
