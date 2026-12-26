// Enterable land & sea vehicles: Wind-Skiff Cart (cobbled highway speedster) and Timber Sailboat (Azure Sound).

import { BIOMES, VEHICLE_SPAWNS } from './config.js';
import { clamp, dist } from './random.js';
import { hasUpgrade, updateScarfTrail } from './player.js';

export function createVehicles() {
  return VEHICLE_SPAWNS.map((spec) => ({
    ...spec,
    vx: 0,
    vy: 0,
    speed: 0,
    steer: 0,
    wakeTimer: 0,
    sailFill: 0.4,
  }));
}

export function getVehicleById(vehicles, id) {
  return vehicles.find((v) => v.id === id) || null;
}

export function findNearestVehicle(vehicles, player, maxDist = 94) {
  let best = null;
  let bestD = maxDist;
  for (const v of vehicles) {
    const d = dist(player.x, player.y, v.x, v.y);
    if (d < bestD) {
      bestD = d;
      best = v;
    }
  }
  return best;
}

export function boardVehicle(player, vehicle, audio, particles) {
  player.vehicleId = vehicle.id;
  player.x = vehicle.x;
  player.y = vehicle.y;
  player.vx = 0;
  player.vy = 0;
  player.facing = vehicle.angle;
  particles.spawnBurst(vehicle.x, vehicle.y, vehicle.type === 'boat' ? '#8ce8ff' : '#ffd884', 10);
  audio.playUi(true);
}

export function exitVehicle(player, vehicle, terrain, audio) {
  // Search concentric ring for clean walkable shore/ground next to vehicle
  const offsets = [0, 0.8, -0.8, 1.57, -1.57, 2.35, -2.35, Math.PI];
  let landX = vehicle.x;
  let landY = vehicle.y;
  let found = false;

  const radii = vehicle.type === 'boat' ? [48, 72, 98, 128, 160] : [36, 54, 76];
  for (const r of radii) {
    for (const ang of offsets) {
      const tx = vehicle.x + Math.cos(vehicle.angle + ang) * r;
      const ty = vehicle.y + Math.sin(vehicle.angle + ang) * r;
      if (terrain.isWalkable(tx, ty)) {
        landX = tx;
        landY = ty;
        found = true;
        break;
      }
    }
    if (found) break;
  }

  if (!found && vehicle.type === 'boat') {
    return false; // Stay aboard when far out in deep ocean
  }

  player.vehicleId = null;
  player.x = landX;
  player.y = landY;
  player.vx = 0;
  player.vy = 0;
  vehicle.vx *= 0.25;
  vehicle.vy *= 0.25;
  vehicle.speed *= 0.25;
  audio.playUi(false);
  return true;
}

export function summonSkiffToPlayer(vehicles, player, terrain, particles, audio) {
  if (player.vehicleId) return false;
  if (!terrain.isWalkable(player.x, player.y)) return false;
  const skiff = vehicles.find((v) => v.type === 'skiff');
  if (!skiff) return false;
  for (const ang of [0, 1.2, -1.2, 2.4, -2.4, 3.14]) {
    const tx = player.x + Math.cos(player.facing + ang) * 58;
    const ty = player.y + Math.sin(player.facing + ang) * 58;
    if (terrain.isWalkable(tx, ty)) {
      skiff.x = tx;
      skiff.y = ty;
      skiff.angle = player.facing;
      skiff.vx = 0;
      skiff.vy = 0;
      particles.spawnBurst(tx, ty, '#ffe082', 18);
      particles.spawnPopup(tx, ty - 28, 'Wind-Skiff Summoned!', '#ffe28c');
      audio.playDiscovery();
      return true;
    }
  }
  return false;
}

export function updateVehicles(vehicles, player, input, terrain, world, particles, audio, dt) {
  for (const v of vehicles) {
    const active = player.vehicleId === v.id;
    if (!active) {
      // Gentle resting drag and soft bob for moored boats
      v.vx *= Math.exp(-5 * dt);
      v.vy *= Math.exp(-5 * dt);
      v.x += v.vx * dt;
      v.y += v.vy * dt;
      v.speed = Math.hypot(v.vx, v.vy);
      v.sailFill += (0.28 - v.sailFill) * Math.min(1, dt * 3);
      continue;
    }

    const sailUpgrade = hasUpgrade(player, 'gale_sail') ? 1.35 : 1.0;
    const mx = input.moveX;
    const my = input.moveY;
    const mag = Math.hypot(mx, my);
    const boosting = input.sprint && mag > 0.1 && player.stamina > 8;

    if (boosting) {
      player.stamina = Math.max(0, player.stamina - 18 * dt);
    } else {
      player.stamina = Math.min(player.maxStamina, player.stamina + 22 * dt);
    }

    const biome = terrain.getBiome(v.x, v.y);
    player.biome = biome;
    player.onRoad = biome === 'road';

    if (v.type === 'skiff') {
      const roadBonus = biome === 'road' ? 1.28 : (BIOMES[biome]?.speed ?? 0.94);
      const topSpeed = 355 * roadBonus * sailUpgrade * (boosting ? 1.28 : 1.0);
      const desiredVx = mag > 0.05 ? (mx / mag) * topSpeed : 0;
      const desiredVy = mag > 0.05 ? (my / mag) * topSpeed : 0;
      const accel = mag > 0.05 ? 4.4 : 3.2;
      v.vx += (desiredVx - v.vx) * (1 - Math.exp(-accel * dt));
      v.vy += (desiredVy - v.vy) * (1 - Math.exp(-accel * dt));

      const spd = Math.hypot(v.vx, v.vy);
      v.speed = spd;
      if (spd > 14) {
        const targetAng = Math.atan2(v.vy, v.vx);
        let diff = targetAng - v.angle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        v.angle += diff * Math.min(1, dt * 7.5);
      }
      v.sailFill += ((boosting ? 1.0 : clamp(spd / 300, 0.25, 0.85)) - v.sailFill) * Math.min(1, dt * 5);

      const nx = v.x + v.vx * dt;
      const ny = v.y + v.vy * dt;
      if (terrain.isWalkable(nx, v.y)) v.x = nx; else v.vx *= -0.3;
      if (terrain.isWalkable(v.x, ny)) v.y = ny; else v.vy *= -0.3;

      // Soft prop collisions for Wind-Skiff
      const nearby = world.queryProps(v.x - 52, v.y - 52, v.x + 52, v.y + 52);
      for (const prop of nearby) {
        if (!prop.solid || prop.radius <= 0) continue;
        const dx = v.x - prop.x;
        const dy = v.y - prop.y;
        const d = Math.hypot(dx, dy);
        const minD = prop.radius + 20;
        if (d > 0.001 && d < minD) {
          v.x += (dx / d) * (minD - d);
          v.y += (dy / d) * (minD - d);
          v.vx *= 0.84;
          v.vy *= 0.84;
        }
      }

      if (spd > 65) {
        v.wakeTimer -= dt;
        if (v.wakeTimer <= 0) {
          v.wakeTimer = boosting ? 0.045 : 0.08;
          const bx = v.x - Math.cos(v.angle) * 20;
          const by = v.y - Math.sin(v.angle) * 20;
          particles.spawnDust(bx, by + 6, biome === 'road' ? '#e5d4b2' : '#c9bc95');
        }
      }
    } else {
      // Timber Sailboat: smooth maritime gliding with bow wake
      const topSpeed = 305 * sailUpgrade * (boosting ? 1.32 : 1.0);
      const desiredVx = mag > 0.05 ? (mx / mag) * topSpeed : 0;
      const desiredVy = mag > 0.05 ? (my / mag) * topSpeed : 0;
      const accel = mag > 0.05 ? 2.8 : 1.7;
      v.vx += (desiredVx - v.vx) * (1 - Math.exp(-accel * dt));
      v.vy += (desiredVy - v.vy) * (1 - Math.exp(-accel * dt));

      const spd = Math.hypot(v.vx, v.vy);
      v.speed = spd;
      if (spd > 10) {
        const targetAng = Math.atan2(v.vy, v.vx);
        let diff = targetAng - v.angle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        v.angle += diff * Math.min(1, dt * 4.8);
      }
      v.sailFill += ((boosting ? 1.0 : clamp(spd / 250, 0.35, 0.9)) - v.sailFill) * Math.min(1, dt * 4);

      const nx = v.x + v.vx * dt;
      const ny = v.y + v.vy * dt;
      if (terrain.isNavigableWater(nx, v.y)) v.x = nx; else v.vx *= -0.22;
      if (terrain.isNavigableWater(v.x, ny)) v.y = ny; else v.vy *= -0.22;

      if (spd > 36) {
        v.wakeTimer -= dt;
        if (v.wakeTimer <= 0) {
          v.wakeTimer = boosting ? 0.055 : 0.095;
          const sternX = v.x - Math.cos(v.angle) * 26;
          const sternY = v.y - Math.sin(v.angle) * 26;
          particles.spawnWake(sternX, sternY, boosting ? 20 : 15);
        }
      }
    }

    player.x = v.x;
    player.y = v.y;
    player.vx = v.vx;
    player.vy = v.vy;
    player.facing = v.angle;
    updateScarfTrail(player, dt);
    audio.setVehicleHum(v.type, clamp(v.speed / 320, 0, 1));
  }

  if (!player.vehicleId) {
    audio.setVehicleHum(null, 0);
  }
}
