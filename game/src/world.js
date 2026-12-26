// World prop population: trees, rocks, wildflowers, sea buoys, road lanterns, collectibles, and spatial culling.

import { SEA_ROUTES, WORLD_SIZE } from './config.js';
import { createRng, dist } from './random.js';

export function createWorldProps(terrain, landmarks, seed = 42) {
  const rng = createRng(seed + 109);
  const props = [];
  const collectibles = [];
  const seaBuoys = [];
  const lanterns = [];

  function nearLandmark(x, y, pad = 120) {
    for (const lm of landmarks) {
      if (dist(x, y, lm.x, lm.y) < lm.radius * 0.8 + pad) return true;
    }
    return false;
  }

  // 1. Place scenic roadside lantern posts along paved highways
  for (const spline of terrain.roadSplines) {
    const pts = spline.points;
    for (let i = 4; i < pts.length - 4; i += 7) {
      const [x, y] = pts[i];
      const [nx, ny] = pts[Math.min(pts.length - 1, i + 1)];
      const ang = Math.atan2(ny - y, nx - x) + Math.PI / 2;
      const side = (i % 14 === 4) ? 1 : -1;
      const lx = x + Math.cos(ang) * 34 * side;
      const ly = y + Math.sin(ang) * 34 * side;
      if (terrain.isWalkable(lx, ly) && !terrain.isRoad(lx, ly)) {
        lanterns.push({ x: lx, y: ly, kind: 'lantern', radius: 8, solid: true });
        props.push({ x: lx, y: ly, kind: 'lantern', scale: 1, radius: 7, solid: true });
      }
    }
  }

  // 2. Place floating sea route lantern buoys connecting Tidecrest & Solspire to Sunken Sun-Ruins
  const lmMap = new Map(landmarks.map((l) => [l.id, l]));
  for (const route of SEA_ROUTES) {
    const a = lmMap.get(route.from);
    const b = lmMap.get(route.to);
    const pts = [[a.x, a.y], ...route.via, [b.x, b.y]];
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, ay] = pts[i];
      const [bx, by] = pts[i + 1];
      const steps = Math.max(2, Math.floor(dist(ax, ay, bx, by) / 230));
      for (let s = 1; s < steps; s++) {
        const t = s / steps;
        const bxPos = ax + (bx - ax) * t;
        const byPos = ay + (by - ay) * t;
        if (terrain.isWater(bxPos, byPos)) {
          seaBuoys.push({ x: bxPos, y: byPos, phase: rng.range(0, Math.PI * 2) });
        }
      }
    }
  }

  // 3. Populate natural biome flora, boulders, wheat patches, crystal clusters, and ruins
  const maxAttempts = 2100;
  for (let i = 0; i < maxAttempts; i++) {
    const x = rng.range(240, WORLD_SIZE - 240);
    const y = rng.range(240, WORLD_SIZE - 240);
    if (!terrain.isWalkable(x, y) || terrain.isRoad(x, y)) continue;
    if (nearLandmark(x, y, 42)) continue;

    const biome = terrain.getBiome(x, y);
    const roll = rng.next();

    if (biome === 'meadow') {
      if (roll < 0.42) {
        props.push({ x, y, kind: 'oak', scale: rng.range(0.85, 1.3), sway: rng.range(0, 6.28), radius: 16, solid: true });
      } else if (roll < 0.56) {
        props.push({ x, y, kind: 'bush', scale: rng.range(0.8, 1.25), sway: rng.range(0, 6.28), radius: 0, solid: false });
      } else if (roll < 0.72) {
        props.push({ x, y, kind: 'flowers', scale: rng.range(0.8, 1.3), hue: rng.pick(['#ffd56b', '#ff8c7a', '#9ee6ff', '#fff2c2']), radius: 0, solid: false });
      } else if (roll < 0.80) {
        props.push({ x, y, kind: 'rock', scale: rng.range(0.75, 1.25), radius: 15, solid: true });
      }
    } else if (biome === 'pine') {
      if (roll < 0.58) {
        props.push({ x, y, kind: 'pine', scale: rng.range(0.9, 1.45), sway: rng.range(0, 6.28), radius: 15, solid: true });
      } else if (roll < 0.70) {
        props.push({ x, y, kind: 'crystal_prop', scale: rng.range(0.85, 1.35), radius: 13, solid: true });
      } else if (roll < 0.80) {
        props.push({ x, y, kind: 'rock', scale: rng.range(0.8, 1.3), radius: 16, solid: true });
      }
    } else if (biome === 'highland') {
      if (roll < 0.34) {
        props.push({ x, y, kind: 'wheat', scale: rng.range(0.9, 1.3), sway: rng.range(0, 6.28), radius: 0, solid: false });
      } else if (roll < 0.54) {
        props.push({ x, y, kind: 'cypress', scale: rng.range(0.9, 1.35), sway: rng.range(0, 6.28), radius: 13, solid: true });
      } else if (roll < 0.68) {
        props.push({ x, y, kind: 'rock', scale: rng.range(0.85, 1.3), radius: 16, solid: true });
      }
    } else if (biome === 'canyon') {
      if (roll < 0.36) {
        props.push({ x, y, kind: 'mesa_rock', scale: rng.range(0.9, 1.45), radius: 18, solid: true });
      } else if (roll < 0.56) {
        props.push({ x, y, kind: 'autumn_tree', scale: rng.range(0.85, 1.25), sway: rng.range(0, 6.28), radius: 15, solid: true });
      } else if (roll < 0.72) {
        props.push({ x, y, kind: 'cactus', scale: rng.range(0.8, 1.2), radius: 10, solid: true });
      }
    } else if (biome === 'alpine') {
      if (roll < 0.42) {
        props.push({ x, y, kind: 'snow_pine', scale: rng.range(0.85, 1.35), sway: rng.range(0, 6.28), radius: 15, solid: true });
      } else if (roll < 0.65) {
        props.push({ x, y, kind: 'rock', scale: rng.range(0.9, 1.4), radius: 17, solid: true });
      }
    } else if (biome === 'beach') {
      if (roll < 0.24) {
        props.push({ x, y, kind: 'palm', scale: rng.range(0.85, 1.25), sway: rng.range(0, 6.28), radius: 12, solid: true });
      } else if (roll < 0.38) {
        props.push({ x, y, kind: 'rock', scale: rng.range(0.65, 1.05), radius: 13, solid: true });
      }
    }
  }

  // 4. Hand-curated scenic collectibles near key routes + procedural scattered Sunshards, Moonherbs & Coin Caches
  const curated = [
    { kind: 'shard', x: 3008, y: 2998 },
    { kind: 'shard', x: 3076, y: 2895 },
    { kind: 'herb', x: 2882, y: 3128 },
    { kind: 'shard', x: 2050, y: 1840 },
    { kind: 'shard', x: 1885, y: 1645 },
    { kind: 'shard', x: 2145, y: 1620 },
    { kind: 'shard', x: 1925, y: 1865 },
    { kind: 'herb', x: 1185, y: 2065 },
    { kind: 'herb', x: 1030, y: 2225 },
    { kind: 'herb', x: 1255, y: 2265 },
    { kind: 'relic', x: 3860, y: 2265 },
    { kind: 'shard', x: 3120, y: 1545 },
    { kind: 'relic', x: 2340, y: 970 },
  ];

  let nextCid = 1;
  for (const item of curated) {
    collectibles.push({
      id: `c_${nextCid++}`,
      kind: item.kind,
      x: item.x,
      y: item.y,
      collected: false,
      phase: rng.range(0, Math.PI * 2),
    });
  }

  let attempts = 0;
  while (collectibles.length < 78 && attempts < 900) {
    attempts++;
    const x = rng.range(420, WORLD_SIZE - 420);
    const y = rng.range(420, WORLD_SIZE - 420);
    if (!terrain.isWalkable(x, y)) continue;
    const biome = terrain.getBiome(x, y);
    if (biome === 'road') continue;

    let kind = 'shard';
    const r = rng.next();
    if (biome === 'canyon' || biome === 'meadow') {
      kind = r < 0.48 ? 'herb' : r < 0.84 ? 'shard' : 'coins';
    } else if (biome === 'pine' || biome === 'alpine') {
      kind = r < 0.62 ? 'shard' : r < 0.85 ? 'herb' : 'coins';
    } else {
      kind = r < 0.5 ? 'shard' : r < 0.78 ? 'coins' : 'herb';
    }

    collectibles.push({
      id: `c_${nextCid++}`,
      kind,
      x,
      y,
      collected: false,
      phase: rng.range(0, Math.PI * 2),
    });
  }

  // Build spatial hash buckets (240px cells) for fast prop rendering & solid collision checks
  const bucketSize = 240;
  const cols = Math.ceil(WORLD_SIZE / bucketSize);
  const buckets = new Map();

  for (const prop of props) {
    const bx = Math.floor(prop.x / bucketSize);
    const by = Math.floor(prop.y / bucketSize);
    const key = by * cols + bx;
    let list = buckets.get(key);
    if (!list) {
      list = [];
      buckets.set(key, list);
    }
    list.push(prop);
  }

  function queryProps(minX, minY, maxX, maxY) {
    const out = [];
    const x0 = Math.max(0, Math.floor(minX / bucketSize));
    const y0 = Math.max(0, Math.floor(minY / bucketSize));
    const x1 = Math.min(cols - 1, Math.floor(maxX / bucketSize));
    const y1 = Math.min(cols - 1, Math.floor(maxY / bucketSize));
    for (let by = y0; by <= y1; by++) {
      for (let bx = x0; bx <= x1; bx++) {
        const list = buckets.get(by * cols + bx);
        if (!list) continue;
        for (let i = 0; i < list.length; i++) {
          const p = list[i];
          if (p.x >= minX && p.x <= maxX && p.y >= minY && p.y <= maxY) out.push(p);
        }
      }
    }
    return out;
  }

  return {
    props,
    collectibles,
    seaBuoys,
    lanterns,
    queryProps,
  };
}
