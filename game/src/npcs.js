// Landmark villagers (with contextual quest dialogue) and roaming open-world wildlife.

import { WORLD_SIZE } from './config.js';
import { createRng, dist } from './random.js';

const NPC_SPECS = [
  {
    id: 'elder_mara',
    name: 'Elder Mara',
    role: 'Sunhearth Outpost',
    x: 1780,
    y: 2545,
    cloak: '#d87a42',
    hat: '#f4d28b',
    lines: [
      'Welcome to Sunhearth Outpost, Wayfarer! Follow the golden coastal road southeast to Solspire Lighthouse and light its beacon.',
      'Your Wind-Skiff Cart waits just east of the plaza—press E beside it to race along the cobbled highways!',
    ],
  },
  {
    id: 'merchant_orin',
    name: 'Outfitter Orin',
    role: 'Wayfarer Bazaar',
    x: 1868,
    y: 2470,
    cloak: '#469e94',
    hat: '#2c3d4f',
    lines: [
      'Press B anytime to open my Bazaar catalog—Strider Boots and Gale-Silk Sails will carry you across the Reach in half the time!',
    ],
  },
  {
    id: 'keeper_cal',
    name: 'Keeper Cal',
    role: 'Solspire Lighthouse',
    x: 3060,
    y: 2985,
    cloak: '#c84b3c',
    hat: '#f5ead6',
    lines: [
      'You made it along the headland! Ignite the Solspire Sun-Beacon right beside the tower, then head west to Tidecrest Harbor to sail across Azure Sound.',
    ],
  },
  {
    id: 'harbormaster_tavi',
    name: 'Harbormaster Tavi',
    role: 'Tidecrest Harbor',
    x: 2478,
    y: 3305,
    cloak: '#3c7da6',
    hat: '#e6c373',
    lines: [
      'Fair winds, traveler! My Timber Sailboat is moored right off this pier—walk onto the dock and press E to set sail for the Sunken Sun-Ruins!',
    ],
  },
  {
    id: 'miller_bram',
    name: 'Miller Bram',
    role: 'Ambermill Ridge',
    x: 1930,
    y: 1765,
    cloak: '#cfa144',
    hat: '#6e4e2e',
    lines: [
      'The upland breeze keeps our sails turning! Gather Sunshards glowing among the golden wheat and tune the Wind-Vane beside the mill.',
    ],
  },
  {
    id: 'explorer_lin',
    name: 'Scout Lin',
    role: 'Redrock Viaduct',
    x: 1132,
    y: 2152,
    cloak: '#b85c3b',
    hat: '#3b2b23',
    lines: [
      'What a view across the gorge! Moonherbs thrive along these canyon banks—press H to steep one whenever you need a burst of stamina.',
    ],
  },
  {
    id: 'geologist_vera',
    name: 'Geologist Vera',
    role: 'Amethyst Hollow',
    x: 3005,
    y: 1525,
    cloak: '#8e5ec7',
    hat: '#272338',
    lines: [
      'Listen closely—the crystal spires sing in harmony! Touch the Crystal Heart to resonate the cavern, then climb northwest to Starpeak Observatory.',
    ],
  },
  {
    id: 'astronomer_solon',
    name: 'Astronomer Solon',
    role: 'Starpeak Observatory',
    x: 2235,
    y: 965,
    cloak: '#4e77b8',
    hat: '#e8d094',
    lines: [
      'From this summit you can trace every coast and beacon of Sunward Reach! Align the Great Astrolabe to crown your expedition.',
    ],
  },
];

export function createNpcsAndWildlife(terrain, seed = 42) {
  const rng = createRng(seed + 409);

  const npcs = NPC_SPECS.map((n) => ({
    ...n,
    homeX: n.x,
    homeY: n.y,
    facing: Math.PI * 0.5,
    bob: rng.range(0, 6.28),
    talked: false,
  }));

  const wildlife = [];
  // 26 Deer & Highland Foxes roaming meadows/highlands/pines
  let tries = 0;
  while (wildlife.length < 28 && tries < 600) {
    tries++;
    const x = rng.range(500, WORLD_SIZE - 500);
    const y = rng.range(500, WORLD_SIZE - 500);
    if (!terrain.isWalkable(x, y) || terrain.isRoad(x, y)) continue;
    const biome = terrain.getBiome(x, y);
    if (biome === 'beach') continue;
    const kind = (biome === 'highland' || biome === 'canyon') ? 'fox' : 'deer';
    wildlife.push({
      kind,
      x,
      y,
      vx: 0,
      vy: 0,
      angle: rng.range(0, Math.PI * 2),
      timer: rng.range(1, 4),
      phase: rng.range(0, 6.28),
    });
  }

  // 16 Coastal Seagulls soaring gracefully above Azure Sound & headlands
  for (let i = 0; i < 16; i++) {
    wildlife.push({
      kind: 'gull',
      x: rng.range(2100, 4200),
      y: rng.range(1800, 3800),
      vx: 0,
      vy: 0,
      angle: rng.range(0, Math.PI * 2),
      orbitSpeed: rng.range(0.32, 0.58) * (i % 2 === 0 ? 1 : -1),
      phase: rng.range(0, 6.28),
    });
  }

  return { npcs, wildlife };
}

export function findNearestNpc(npcs, player, maxDist = 92) {
  let best = null;
  let bestD = maxDist;
  for (const npc of npcs) {
    const d = dist(player.x, player.y, npc.x, npc.y);
    if (d < bestD) {
      bestD = d;
      best = npc;
    }
  }
  return best;
}

export function updateNpcsAndWildlife(npcs, wildlife, player, terrain, dt) {
  for (const npc of npcs) {
    npc.bob += dt * 2.4;
    const d = dist(player.x, player.y, npc.x, npc.y);
    if (d < 220) {
      npc.facing = Math.atan2(player.y - npc.y, player.x - npc.x);
    }
  }

  for (const w of wildlife) {
    w.phase += dt * 5;
    if (w.kind === 'gull') {
      w.angle += w.orbitSpeed * dt;
      w.x += Math.cos(w.angle) * 64 * dt;
      w.y += Math.sin(w.angle) * 64 * dt;
      if (w.x < 1200 || w.x > WORLD_SIZE - 300 || w.y < 1000 || w.y > WORLD_SIZE - 300) {
        w.angle += Math.PI * 0.65;
      }
      continue;
    }

    const dp = dist(player.x, player.y, w.x, w.y);
    if (dp < 150) {
      // Gently bound away from approaching player/vehicle
      const away = Math.atan2(w.y - player.y, w.x - player.x);
      w.angle = away;
      const spd = w.kind === 'fox' ? 128 : 112;
      w.vx = Math.cos(away) * spd;
      w.vy = Math.sin(away) * spd;
    } else {
      w.timer -= dt;
      if (w.timer <= 0) {
        w.timer = 2 + Math.random() * 3.5;
        if (Math.random() < 0.45) {
          w.vx = 0;
          w.vy = 0;
        } else {
          w.angle += (Math.random() - 0.5) * 2.2;
          const spd = 34;
          w.vx = Math.cos(w.angle) * spd;
          w.vy = Math.sin(w.angle) * spd;
        }
      }
    }

    const nx = w.x + w.vx * dt;
    const ny = w.y + w.vy * dt;
    if (terrain.isWalkable(nx, ny)) {
      w.x = nx;
      w.y = ny;
    } else {
      w.angle += Math.PI * 0.75;
      w.vx = -w.vx * 0.5;
      w.vy = -w.vy * 0.5;
    }
  }
}
