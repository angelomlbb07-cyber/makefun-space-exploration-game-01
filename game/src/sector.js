// The Veyr Sector: every place worth reaching, and the dressing around it.
// One small job: define the star map — its bodies, asteroid belts, nebulae and
// starfield — from a fixed seed, so every player surveys the same sector.
import { makeRng, range, pick } from './random.js';

export const WORLD_W = 4200;
export const WORLD_H = 3200;
export const SECTOR_SEED = 20261204;

// Each body is a destination: fly close, press E to scan it, hold E to mine it.
// `ore` is how much can still be pulled out of it; `price` is credits per unit.
export const BODIES = [
  {
    id: 'harbor', name: 'Veyr Harbor', kind: 'station',
    x: 620, y: 620, r: 46, color: '#7fd4ff',
    resource: 'Refuel & trade', price: 0, ore: 0,
    blurb: 'Home station. Dock here to refuel and sell ore.',
  },
  {
    id: 'veyr', name: 'Veyr Prime', kind: 'gas giant',
    x: 780, y: 860, r: 132, color: '#e8a34c',
    resource: 'Helium-3 gas', price: 6, ore: 80,
    blurb: 'A banded gas giant. Skim helium-3 from its upper clouds.',
  },
  {
    id: 'kethra', name: 'Kethra', kind: 'rocky planet',
    x: 1560, y: 520, r: 72, color: '#c96f4a',
    resource: 'Iron ore', price: 4, ore: 70,
    blurb: 'Rust-red and cratered. Rich in surface iron.',
  },
  {
    id: 'ilun', name: 'Ilun', kind: 'moon',
    x: 2380, y: 940, r: 42, color: '#b9c4d6',
    resource: 'Lumen crystals', price: 9, ore: 40,
    blurb: 'A pale moon. Crystal veins glow in its canyons.',
  },
  {
    id: 'reef', name: 'Ember Reef', kind: 'asteroid belt',
    x: 1820, y: 1960, r: 150, color: '#ff8c5a',
    resource: 'Dense ore', price: 5, ore: 120,
    blurb: 'A shattered world. The richest ore in the sector — and the roughest flying.',
  },
  {
    id: 'sarnok', name: 'Sarnok', kind: 'ice world',
    x: 3120, y: 2140, r: 86, color: '#9fd8ef',
    resource: 'Water ice', price: 3, ore: 70,
    blurb: 'Frozen seas under a thin sky. Ice sells to the dry colonies.',
  },
  {
    id: 'nyx', name: 'Nyx Derelict', kind: 'derelict',
    x: 3620, y: 720, r: 54, color: '#a78bfa',
    resource: 'Salvage', price: 8, ore: 45,
    blurb: 'A dead freighter, dark for forty years. Its holds are still full.',
  },
  {
    id: 'aurelia', name: 'Aurelia', kind: 'lush world',
    x: 3300, y: 2760, r: 96, color: '#5ec98a',
    resource: 'Bio samples', price: 10, ore: 35,
    blurb: 'Green and breathing. The survey prize every crew wants.',
  },
];

export function freshBodyState() {
  return BODIES.map((b) => ({
    ...b,
    scanned: false,
    oreLeft: b.ore,
    mined: 0,
  }));
}

export function buildSector() {
  const rng = makeRng(SECTOR_SEED);

  const stars = [];
  for (let layer = 0; layer < 3; layer++) {
    const count = [700, 450, 250][layer];
    for (let i = 0; i < count; i++) {
      stars.push({
        x: rng() * WORLD_W,
        y: rng() * WORLD_H,
        layer,
        size: range(rng, 0.6, 1.4 + layer * 0.5),
        tint: pick(rng, ['#ffffff', '#cfe4ff', '#ffe9c4', '#ffd2d2']),
        twinkle: rng() * Math.PI * 2,
      });
    }
  }

  const nebulae = [];
  const nebulaColors = [
    ['138, 92, 246', 'violet'], ['45, 160, 180', 'teal'],
    ['230, 120, 60', 'ember'], ['60, 110, 220', 'blue'],
    ['200, 60, 120', 'rose'],
  ];
  for (let i = 0; i < 9; i++) {
    const [rgb] = pick(rng, nebulaColors);
    nebulae.push({
      x: rng() * WORLD_W,
      y: rng() * WORLD_H,
      r: range(rng, 320, 640),
      rgb,
      alpha: range(rng, 0.08, 0.16),
    });
  }

  // Drifting rocks: thick in the Ember Reef, scattered elsewhere.
  const rocks = [];
  const reef = BODIES.find((b) => b.id === 'reef');
  for (let i = 0; i < 46; i++) {
    const a = rng() * Math.PI * 2;
    const d = Math.sqrt(rng()) * (reef.r + 120);
    rocks.push({
      x: reef.x + Math.cos(a) * d,
      y: reef.y + Math.sin(a) * d,
      r: range(rng, 8, 26),
      vx: range(rng, -9, 9),
      vy: range(rng, -9, 9),
      rot: rng() * Math.PI * 2,
      vr: range(rng, -0.25, 0.25),
      shade: pick(rng, ['#8a6f5c', '#7a6a58', '#96806a']),
    });
  }
  for (let i = 0; i < 22; i++) {
    rocks.push({
      x: rng() * WORLD_W,
      y: rng() * WORLD_H,
      r: range(rng, 6, 18),
      vx: range(rng, -6, 6),
      vy: range(rng, -6, 6),
      rot: rng() * Math.PI * 2,
      vr: range(rng, -0.2, 0.2),
      shade: pick(rng, ['#6f6258', '#7d6f60']),
    });
  }

  return { stars, nebulae, rocks };
}
