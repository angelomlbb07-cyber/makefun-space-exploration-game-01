// Screenshot staging: fixed, photogenic game states for the entry's photos.
// One small job: given a ?shot= name, arrange a real game state — ship
// position, cargo, scanned bodies and log entries — so the screenshots show
// genuine gameplay. Staging never changes score, lives or progress; it only
// poses the camera for a photo, the way a photographer poses a scene.
export function applyShotState(game, name) {
  const ship = game.ship;
  const byId = (id) => game.bodies.find((b) => b.id === id);
  const scan = (id) => {
    const b = byId(id);
    if (b) b.scanned = true;
  };

  if (name === 'start') {
    game.state = 'playing';
    ship.x = 1080;
    ship.y = 980;
    ship.vx = 120;
    ship.vy = -40;
    ship.angle = -0.4;
    ship.thrusting = true;
    ship.fuel = 82;
    ship.hull = 100;
    ship.ore = 12;
    ship.credits = 48;
    ship.delivered = 0;
    scan('harbor');
    scan('veyr');
    game.log = [
      { t: 'T+00:41', text: 'Launched from Veyr Harbor' },
      { t: 'T+02:10', text: 'Scanned Veyr Prime — Helium-3 gas' },
      { t: 'T+03:26', text: 'Mined 12 ore from Veyr Prime' },
      { t: 'T+04:02', text: 'Kethra ahead — iron signatures' },
    ];
    game.banner = 'SCANNED: Veyr Prime — Helium-3 gas revealed';
    game.bannerUntil = 99999;
    return true;
  }

  if (name === 'play') {
    game.state = 'playing';
    const k = byId('kethra');
    ship.x = k.x - 190;
    ship.y = k.y + 120;
    ship.vx = 8;
    ship.vy = -6;
    ship.angle = 0.6;
    ship.thrusting = false;
    ship.fuel = 64;
    ship.hull = 92;
    ship.ore = 34;
    ship.credits = 126;
    ship.delivered = 0;
    scan('harbor');
    scan('veyr');
    scan('kethra');
    game.log = [
      { t: 'T+02:10', text: 'Scanned Veyr Prime — Helium-3 gas' },
      { t: 'T+04:02', text: 'Scanned Kethra — Iron ore' },
      { t: 'T+06:44', text: 'Mined 22 ore from Kethra' },
      { t: 'T+08:15', text: 'Ilun ahead — crystal glints' },
      { t: 'T+09:31', text: 'Asteroid graze — hull 92' },
    ];
    game.nearestBody = k;
    return true;
  }

  if (name === 'mine') {
    game.state = 'playing';
    const reef = byId('reef');
    ship.x = reef.x + 60;
    ship.y = reef.y - 40;
    ship.vx = 0;
    ship.vy = 0;
    ship.angle = -2.2;
    ship.thrusting = false;
    ship.fuel = 47;
    ship.hull = 78;
    ship.ore = 96;
    ship.credits = 210;
    ship.delivered = 40;
    scan('harbor');
    scan('veyr');
    scan('kethra');
    scan('ilun');
    scan('reef');
    scan('sarnok');
    game.mining = true;
    game.log = [
      { t: 'T+06:44', text: 'Mined 22 ore from Kethra' },
      { t: 'T+11:20', text: 'Scanned Ilun — Lumen crystals' },
      { t: 'T+14:05', text: 'Sold 40 ore at Harbor — 210 cr' },
      { t: 'T+18:32', text: 'Scanned Ember Reef — Dense ore' },
      { t: 'T+19:10', text: 'Mining the Reef — hold steady' },
      { t: 'T+21:47', text: 'Cargo 96/120 — nearly full' },
      { t: 'T+22:03', text: 'Hull 78 — the rocks bite back' },
    ];
    game.nearestBody = reef;
    game.banner = 'MINING THE EMBER REEF — ore flowing in';
    game.bannerUntil = 99999;
    return true;
  }

  if (name === 'win') {
    game.state = 'win';
    ship.x = 620;
    ship.y = 760;
    ship.vx = 0;
    ship.vy = 0;
    ship.fuel = 38;
    ship.hull = 81;
    ship.ore = 0;
    ship.credits = 486;
    ship.delivered = 100;
    for (const b of game.bodies) b.scanned = true;
    game.clock = 1743;
    game.log = [
      { t: 'T+24:11', text: 'Scanned Aurelia — Bio samples' },
      { t: 'T+26:40', text: 'Sector fully charted — 8/8' },
      { t: 'T+29:03', text: 'Delivered 100 ore to Harbor' },
      { t: 'T+29:03', text: 'SECTOR CHARTED — survey complete' },
    ];
    return true;
  }

  return false;
}
