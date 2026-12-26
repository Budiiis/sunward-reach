// Procedural island-continent terrain, smooth organic biomes, river, road splines, and high-res hillshaded map bake.

import {
  BEACH_LEVEL,
  BIOMES,
  CELL_SIZE,
  LANDMARK_CATALOG,
  ROAD_NETWORK,
  SEA_LEVEL,
  SHALLOW_LEVEL,
  TERRAIN_GRID,
  WORLD_SIZE,
} from './config.js';
import { clamp, dist, fbm2D, smoothstep } from './random.js';

function evalSplineChain(points, samplesPerSeg = 24) {
  const out = [];
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(0, i - 1)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(points.length - 1, i + 2)];
    for (let s = 0; s < samplesPerSeg; s++) {
      const t = s / samplesPerSeg;
      const t2 = t * t;
      const t3 = t2 * t;
      const x = 0.5 * (
        (2 * p1[0]) +
        (-p0[0] + p2[0]) * t +
        (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 +
        (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3
      );
      const y = 0.5 * (
        (2 * p1[1]) +
        (-p0[1] + p2[1]) * t +
        (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 +
        (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3
      );
      out.push([x, y]);
    }
  }
  out.push(points[points.length - 1]);
  return out;
}

function pointToSegmentDist(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy || 1;
  const t = clamp(((px - ax) * dx + (py - ay) * dy) / lenSq, 0, 1);
  return Math.hypot(px - (ax + dx * t), py - (ay + dy * t));
}

function distToPolyline(px, py, pts) {
  let best = Infinity;
  for (let i = 0; i < pts.length - 1; i++) {
    const d = pointToSegmentDist(px, py, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]);
    if (d < best) best = d;
  }
  return best;
}

const RIVER_CONTROL = [
  [2150, 1080],
  [1700, 1320],
  [1320, 1680],
  [1080, 2120],
  [880, 2550],
  [540, 2860],
];

function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function createTerrain(seed = 42) {
  const N = TERRAIN_GRID;
  const elevation = new Float32Array(N * N);
  const moisture = new Float32Array(N * N);
  const roadMask = new Uint8Array(N * N);
  const riverMask = new Uint8Array(N * N);
  const biomeIds = new Array(N * N);

  const byId = new Map(LANDMARK_CATALOG.map((lm) => [lm.id, lm]));
  const roadSplines = ROAD_NETWORK.map((edge) => {
    const a = byId.get(edge.from);
    const b = byId.get(edge.to);
    const ctrl = [[a.x, a.y], ...(edge.via || []), [b.x, b.y]];
    return {
      from: edge.from,
      to: edge.to,
      points: evalSplineChain(ctrl, 20),
    };
  });

  const riverLine = evalSplineChain(RIVER_CONTROL, 18);

  // Sculpt elevation & moisture across the 320x320 grid
  for (let gy = 0; gy < N; gy++) {
    const wy = (gy + 0.5) * CELL_SIZE;
    for (let gx = 0; gx < N; gx++) {
      const wx = (gx + 0.5) * CELL_SIZE;
      const idx = gy * N + gx;

      const n1 = fbm2D(wx * 0.00085, wy * 0.00085, seed, 4);
      const n2 = fbm2D(wx * 0.0022, wy * 0.0022, seed + 313, 3);
      const m = fbm2D(wx * 0.0009, wy * 0.0009, seed + 701, 3);

      const dxM = (wx - 2080) / 1540;
      const dyM = (wy - 2060) / 1480;
      const mainFalloff = 1 - Math.hypot(dxM, dyM);

      const headBoost = Math.max(0, 1 - dist(wx, wy, 3050, 2900) / 560) * 0.44;
      const isleBoost = Math.max(0, 1 - dist(wx, wy, 3820, 2320) / 480) * 0.86;
      const tinyIsle = Math.max(0, 1 - dist(wx, wy, 3550, 1820) / 210) * 0.52;
      const peakBoost = Math.max(0, 1 - dist(wx, wy, 2280, 920) / 760) * 0.52;

      const harborCarve = Math.max(0, 1 - dist(wx, wy, 2580, 3480) / 340) * 0.54;
      const straitCarve = Math.max(0, 1 - dist(wx, wy, 3440, 2580) / 360) * 0.44;
      const solspireCove = Math.max(0, 1 - dist(wx, wy, 3365, 2925) / 165) * 0.36;

      let h = 0.24 + mainFalloff * 0.52 + (n1 - 0.5) * 0.28 + (n2 - 0.5) * 0.09;
      h = Math.max(h, 0.14 + isleBoost + (n1 - 0.5) * 0.18);
      h = Math.max(h, 0.14 + tinyIsle + (n2 - 0.5) * 0.14);
      h += headBoost + peakBoost - harborCarve - straitCarve - solspireCove;

      for (const lm of LANDMARK_CATALOG) {
        const d = dist(wx, wy, lm.x, lm.y);
        if (d < lm.radius * 1.15) {
          const w = smoothstep(lm.radius * 1.15, lm.radius * 0.3, d);
          const targetH = lm.id === 'tidecrest'
            ? 0.465
            : lm.id === 'starpeak'
              ? 0.86
              : lm.id === 'ambermill'
                ? 0.65
                : lm.id === 'solspire'
                  ? 0.58
                  : 0.54;
          h = h * (1 - w * 0.72) + targetH * (w * 0.72);
        }
      }

      const rDist = distToPolyline(wx, wy, riverLine);
      if (rDist < 54 && h > SEA_LEVEL) {
        const cut = smoothstep(54, 14, rDist);
        h = h * (1 - cut * 0.68) + (SEA_LEVEL - 0.05) * (cut * 0.68);
        if (rDist < 34) riverMask[idx] = 1;
      }

      if (dist(wx, wy, 2555, 3410) < 95 || dist(wx, wy, 3340, 2905) < 72) {
        h = Math.min(h, SEA_LEVEL - 0.06);
      }

      elevation[idx] = clamp(h, 0.02, 1.0);
      moisture[idx] = clamp(m, 0, 1);
    }
  }

  // Stamp road walkability mask onto grid
  for (const spline of roadSplines) {
    for (let i = 0; i < spline.points.length; i++) {
      const [rx, ry] = spline.points[i];
      const gx0 = clamp(Math.floor(rx / CELL_SIZE), 2, N - 3);
      const gy0 = clamp(Math.floor(ry / CELL_SIZE), 2, N - 3);
      for (let oy = -2; oy <= 2; oy++) {
        for (let ox = -2; ox <= 2; ox++) {
          const d = Math.hypot(ox, oy);
          if (d <= 2.1) {
            const idx = (gy0 + oy) * N + (gx0 + ox);
            roadMask[idx] = d <= 1.25 ? 2 : Math.max(roadMask[idx], 1);
            if (elevation[idx] < BEACH_LEVEL + 0.02 && !riverMask[idx]) {
              elevation[idx] = BEACH_LEVEL + 0.03;
            }
          }
        }
      }
    }
  }

  // Smooth organic biome classifier using noise-warped regional distances (zero hard straight seams!)
  function classifyLandBiome(wx, wy, h, m) {
    const warpX = (m - 0.5) * 340;
    const warpY = (fbm2D(wx * 0.0012, wy * 0.0012, seed + 511, 2) - 0.5) * 340;
    const x = wx + warpX;
    const y = wy + warpY;

    if (y < 1340 && h > 0.61) return 'alpine';
    if (dist(x, y, 1080, 2120) < 580) return 'canyon';
    if (dist(x, y, 3040, 1480) < 640) return 'pine';
    if (dist(x, y, 2000, 1680) < 620 || (wx > 3460 && h > 0.48)) return 'highland';
    return m > 0.68 && wy < 2150 ? 'pine' : 'meadow';
  }

  for (let gy = 0; gy < N; gy++) {
    const wy = (gy + 0.5) * CELL_SIZE;
    for (let gx = 0; gx < N; gx++) {
      const wx = (gx + 0.5) * CELL_SIZE;
      const idx = gy * N + gx;
      const h = elevation[idx];
      const isRoadCell = roadMask[idx] >= 1;
      let biome = 'meadow';
      if (h < SEA_LEVEL && !isRoadCell) biome = 'deep_water';
      else if (h < SHALLOW_LEVEL && !isRoadCell) biome = 'shallow_water';
      else if (isRoadCell) biome = 'road';
      else if (h < BEACH_LEVEL) biome = 'beach';
      else biome = classifyLandBiome(wx, wy, h, moisture[idx]);
      biomeIds[idx] = biome;
    }
  }

  function cellIndex(wx, wy) {
    const gx = clamp(Math.floor(wx / CELL_SIZE), 0, N - 1);
    const gy = clamp(Math.floor(wy / CELL_SIZE), 0, N - 1);
    return gy * N + gx;
  }

  function sampleBilinear(arr, wx, wy) {
    const fx = clamp(wx / CELL_SIZE - 0.5, 0, N - 1.001);
    const fy = clamp(wy / CELL_SIZE - 0.5, 0, N - 1.001);
    const ix = Math.floor(fx);
    const iy = Math.floor(fy);
    const tx = fx - ix;
    const ty = fy - iy;
    const v00 = arr[iy * N + ix];
    const v10 = arr[iy * N + ix + 1];
    const v01 = arr[(iy + 1) * N + ix];
    const v11 = arr[(iy + 1) * N + ix + 1];
    return (v00 + (v10 - v00) * tx) * (1 - ty) + (v01 + (v11 - v01) * tx) * ty;
  }

  function getElevation(wx, wy) {
    return sampleBilinear(elevation, wx, wy);
  }

  function getBiome(wx, wy) {
    return biomeIds[cellIndex(wx, wy)];
  }

  function isRoad(wx, wy) {
    return roadMask[cellIndex(wx, wy)] >= 1;
  }

  function isRiver(wx, wy) {
    return riverMask[cellIndex(wx, wy)] === 1;
  }

  function isWater(wx, wy) {
    const idx = cellIndex(wx, wy);
    if (roadMask[idx] >= 1) return false;
    return elevation[idx] < SEA_LEVEL;
  }

  function isNavigableWater(wx, wy) {
    const idx = cellIndex(wx, wy);
    if (roadMask[idx] >= 1 && !riverMask[idx]) return false;
    return elevation[idx] < SHALLOW_LEVEL + 0.01;
  }

  function isWalkable(wx, wy) {
    if (wx < 80 || wy < 80 || wx > WORLD_SIZE - 80 || wy > WORLD_SIZE - 80) return false;
    const idx = cellIndex(wx, wy);
    if (roadMask[idx] >= 1) return true;
    return elevation[idx] >= SEA_LEVEL + 0.015;
  }

  // Bake high-resolution 1280x1280 smooth terrain canvas with bilinear coasts, blended biomes & vector roads
  const mapCanvas = bakeHighResTerrain(sampleBilinear, elevation, moisture, roadSplines, seed);

  return {
    gridSize: N,
    cellSize: CELL_SIZE,
    elevation,
    moisture,
    roadMask,
    riverMask,
    biomeIds,
    roadSplines,
    riverLine,
    mapCanvas,
    getElevation,
    getBiome,
    isRoad,
    isRiver,
    isWater,
    isNavigableWater,
    isWalkable,
  };
}

function bakeHighResTerrain(sampleBilinear, elevation, moisture, roadSplines, seed) {
  const size = 1280;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(size, size);
  const data = img.data;

  const colDeep = hexToRgb('#17546e');
  const colMidSea = hexToRgb('#24758f');
  const colShallow = hexToRgb('#3fa8ba');
  const colFoam = hexToRgb('#e9f8f5');
  const colSand = hexToRgb('#e8d19c');
  const colMeadow = hexToRgb('#61a158');
  const colMeadowHi = hexToRgb('#79b864');
  const colHighland = hexToRgb('#c5b258');
  const colPine = hexToRgb('#3d7559');
  const colCanyon = hexToRgb('#c26e4a');
  const colAlpine = hexToRgb('#9aa5b2');
  const colSnow = hexToRgb('#dce4ec');

  const stepWorld = WORLD_SIZE / size;
  const eps = stepWorld * 2.2;

  for (let py = 0; py < size; py++) {
    const wy = (py + 0.5) * stepWorld;
    for (let px = 0; px < size; px++) {
      const wx = (px + 0.5) * stepWorld;

      const h = sampleBilinear(elevation, wx, wy);
      const m = sampleBilinear(moisture, wx, wy);

      let r;
      let g;
      let b;

      if (h < SEA_LEVEL) {
        const t = smoothstep(0.06, SEA_LEVEL, h);
        r = colDeep[0] + (colMidSea[0] - colDeep[0]) * t;
        g = colDeep[1] + (colMidSea[1] - colDeep[1]) * t;
        b = colDeep[2] + (colMidSea[2] - colDeep[2]) * t;
        // Soft turquoise glow approaching coastline
        const coastGlow = smoothstep(SEA_LEVEL - 0.06, SEA_LEVEL, h);
        r = r * (1 - coastGlow * 0.6) + colShallow[0] * (coastGlow * 0.6);
        g = g * (1 - coastGlow * 0.6) + colShallow[1] * (coastGlow * 0.6);
        b = b * (1 - coastGlow * 0.6) + colShallow[2] * (coastGlow * 0.6);
      } else if (h < SHALLOW_LEVEL) {
        const t = smoothstep(SEA_LEVEL, SHALLOW_LEVEL, h);
        r = colShallow[0] + (colSand[0] - colShallow[0]) * (t * 0.35);
        g = colShallow[1] + (colSand[1] - colShallow[1]) * (t * 0.35);
        b = colShallow[2] + (colSand[2] - colShallow[2]) * (t * 0.35);
        // Smooth crisp white shoreline surf band
        const foam = 1 - Math.abs(t - 0.14) / 0.14;
        if (foam > 0) {
          const f = foam * 0.65;
          r = r * (1 - f) + colFoam[0] * f;
          g = g * (1 - f) + colFoam[1] * f;
          b = b * (1 - f) + colFoam[2] * f;
        }
      } else {
        // Smooth organic weighted blending between biomes — zero straight seams!
        const warp = (m - 0.5) * 320;
        const x = wx + warp;
        const y = wy - warp * 0.65;

        const wCanyon = smoothstep(690, 390, dist(x, y, 1080, 2120));
        const wPine = smoothstep(740, 420, dist(x, y, 3040, 1480));
        const wHigh = Math.max(
          smoothstep(740, 410, dist(x, y, 2000, 1680)),
          smoothstep(3400, 3620, wx) * 0.9,
        );
        const wAlpine = smoothstep(1420, 1140, y) * smoothstep(0.57, 0.72, h);

        const hiMix = smoothstep(0.45, 0.74, h);
        r = colMeadow[0] + (colMeadowHi[0] - colMeadow[0]) * hiMix;
        g = colMeadow[1] + (colMeadowHi[1] - colMeadow[1]) * hiMix;
        b = colMeadow[2] + (colMeadowHi[2] - colMeadow[2]) * hiMix;

        if (wHigh > 0) {
          r = r * (1 - wHigh) + colHighland[0] * wHigh;
          g = g * (1 - wHigh) + colHighland[1] * wHigh;
          b = b * (1 - wHigh) + colHighland[2] * wHigh;
        }
        if (wPine > 0) {
          r = r * (1 - wPine) + colPine[0] * wPine;
          g = g * (1 - wPine) + colPine[1] * wPine;
          b = b * (1 - wPine) + colPine[2] * wPine;
        }
        if (wCanyon > 0) {
          r = r * (1 - wCanyon) + colCanyon[0] * wCanyon;
          g = g * (1 - wCanyon) + colCanyon[1] * wCanyon;
          b = b * (1 - wCanyon) + colCanyon[2] * wCanyon;
        }
        if (wAlpine > 0) {
          const snow = smoothstep(0.75, 0.87, h);
          const ar = colAlpine[0] + (colSnow[0] - colAlpine[0]) * snow;
          const ag = colAlpine[1] + (colSnow[1] - colAlpine[1]) * snow;
          const ab = colAlpine[2] + (colSnow[2] - colAlpine[2]) * snow;
          r = r * (1 - wAlpine) + ar * wAlpine;
          g = g * (1 - wAlpine) + ag * wAlpine;
          b = b * (1 - wAlpine) + ab * wAlpine;
        }

        // Warm beach sand smoothly transitioning into meadow
        const sandW = 1 - smoothstep(SHALLOW_LEVEL, BEACH_LEVEL + 0.025, h);
        if (sandW > 0) {
          r = r * (1 - sandW) + colSand[0] * sandW;
          g = g * (1 - sandW) + colSand[1] * sandW;
          b = b * (1 - sandW) + colSand[2] * sandW;
        }

        // Smooth directional NW sunlight hillshade + subtle cartographer elevation contours
        const hx = sampleBilinear(elevation, wx + eps, wy) - sampleBilinear(elevation, wx - eps, wy);
        const hy = sampleBilinear(elevation, wx, wy + eps) - sampleBilinear(elevation, wx, wy - eps);
        const shade = clamp(1 - (hx + hy) * 5.6, 0.78, 1.2);
        const contour = Math.abs(((h * 20) % 1) - 0.5) > 0.47 ? 0.94 : 1.0;
        const grain = 0.97 + (((px * 31 + py * 17 + seed) & 15) / 15) * 0.06;

        r *= shade * contour * grain;
        g *= shade * contour * grain;
        b *= shade * contour * grain;
      }

      const off = (py * size + px) * 4;
      data[off] = clamp(Math.round(r), 0, 255);
      data[off + 1] = clamp(Math.round(g), 0, 255);
      data[off + 2] = clamp(Math.round(b), 0, 255);
      data[off + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);

  // Paint crisp smooth vector cobbled highways onto the terrain bake (so minimap, atlas, and world match 1:1!)
  const toMap = size / WORLD_SIZE;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const spline of roadSplines) {
    ctx.beginPath();
    spline.points.forEach(([x, y], i) => {
      if (i === 0) ctx.moveTo(x * toMap, y * toMap);
      else ctx.lineTo(x * toMap, y * toMap);
    });
    // Earthy road shoulder shadow
    ctx.strokeStyle = 'rgba(116, 94, 64, 0.72)';
    ctx.lineWidth = 44 * toMap;
    ctx.stroke();
    // Sunlit cobblestone deck
    ctx.strokeStyle = '#d4c19a';
    ctx.lineWidth = 34 * toMap;
    ctx.stroke();
    // Bright worn wagon track center
    ctx.strokeStyle = '#e5d6b5';
    ctx.lineWidth = 18 * toMap;
    ctx.stroke();
  }
  ctx.restore();

  return canvas;
}
