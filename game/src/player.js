// Wayfarer player state, weighted foot movement, stamina, upgrades, collectible pickup, and scarf trail.

import { BIOMES, PLAYER_CONFIG } from './config.js';
import { clamp, dist } from './random.js';

export function createPlayer() {
  return {
    x: 1860,
    y: 2565,
    vx: 0,
    vy: 0,
    facing: 0.35,
    stridePhase: 0,
    hp: PLAYER_CONFIG.maxHp,
    maxHp: PLAYER_CONFIG.maxHp,
    stamina: PLAYER_CONFIG.maxStamina,
    maxStamina: PLAYER_CONFIG.maxStamina,
    coins: 45,
    shards: 0,
    herbs: 2,
    relics: 0,
    lanternOn: true,
    sprinting: false,
    vehicleId: null,
    upgrades: {},
    stepTimer: 0,
    scarfPoints: Array.from({ length: 5 }, () => ({ x: 1860, y: 2565 })),
    biome: 'meadow',
    onRoad: true,
    customWaypoint: null,
  };
}

export function hasUpgrade(player, id) {
  return Boolean(player.upgrades[id]);
}

export function applyUpgradeStats(player) {
  player.maxStamina = hasUpgrade(player, 'strider_boots')
    ? Math.round(PLAYER_CONFIG.maxStamina * 1.35)
    : PLAYER_CONFIG.maxStamina;
  player.stamina = Math.min(player.stamina, player.maxStamina);
}

export function updatePlayerOnFoot(player, input, terrain, world, particles, audio, dt) {
  let mx = input.moveX;
  let my = input.moveY;
  const mag = Math.hypot(mx, my);
  if (mag > 0.01) {
    mx /= mag;
    my /= mag;
  }

  const wantsSprint = input.sprint && mag > 0.1 && player.stamina > 6;
  player.sprinting = wantsSprint;

  const biomeKey = terrain.getBiome(player.x, player.y);
  player.biome = biomeKey;
  player.onRoad = biomeKey === 'road';
  const terrainSpeed = (BIOMES[biomeKey]?.speed ?? 1.0) || 0.7;

  let topSpeed = PLAYER_CONFIG.baseSpeed * terrainSpeed;
  if (hasUpgrade(player, 'strider_boots')) topSpeed *= 1.28;
  if (wantsSprint) {
    topSpeed *= PLAYER_CONFIG.sprintMult;
    player.stamina = Math.max(0, player.stamina - PLAYER_CONFIG.staminaDrain * dt);
  } else {
    const regen = mag < 0.1 ? PLAYER_CONFIG.staminaRegen * 1.45 : PLAYER_CONFIG.staminaRegen;
    player.stamina = Math.min(player.maxStamina, player.stamina + regen * dt);
  }

  const targetVx = mx * topSpeed;
  const targetVy = my * topSpeed;
  const blend = 1 - Math.exp(-(mag > 0.05 ? PLAYER_CONFIG.accel : PLAYER_CONFIG.friction) * dt);
  player.vx += (targetVx - player.vx) * blend;
  player.vy += (targetVy - player.vy) * blend;

  const speed = Math.hypot(player.vx, player.vy);
  if (speed > 8) {
    const targetAng = Math.atan2(player.vy, player.vx);
    let diff = targetAng - player.facing;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    player.facing += diff * Math.min(1, dt * 12);
    player.stridePhase += speed * dt * 0.068;
  }

  // Try X then Y movement with terrain water check & solid prop pushback
  const nx = player.x + player.vx * dt;
  const ny = player.y + player.vy * dt;

  if (terrain.isWalkable(nx, player.y)) {
    player.x = nx;
  } else {
    player.vx *= -0.15;
  }
  if (terrain.isWalkable(player.x, ny)) {
    player.y = ny;
  } else {
    player.vy *= -0.15;
  }

  // Soft collision against solid trees/rocks/lanterns
  const nearby = world.queryProps(player.x - 42, player.y - 42, player.x + 42, player.y + 42);
  for (const prop of nearby) {
    if (!prop.solid || prop.radius <= 0) continue;
    const dx = player.x - prop.x;
    const dy = player.y - prop.y;
    const d = Math.hypot(dx, dy);
    const minD = prop.radius + 13;
    if (d > 0.001 && d < minD) {
      const push = minD - d;
      player.x += (dx / d) * push;
      player.y += (dy / d) * push;
    }
  }

  // Footstep dust/ripples and synthesized footsteps
  if (speed > 38) {
    player.stepTimer -= dt * (wantsSprint ? 1.45 : 1.0);
    if (player.stepTimer <= 0) {
      player.stepTimer = 0.28;
      if (biomeKey === 'shallow_water') {
        particles.spawnWake(player.x, player.y + 6, 10);
        audio.playStep('water');
      } else {
        particles.spawnDust(player.x, player.y + 8, biomeKey === 'road' ? '#ded2b8' : '#c6be9e');
        audio.playStep(biomeKey === 'road' ? 'stone' : 'grass');
      }
    }
  }

  updateScarfTrail(player, dt);
}

export function updateScarfTrail(player, dt) {
  const pts = player.scarfPoints;
  if (!pts || pts.length === 0) return;
  pts[0].x = player.x - Math.cos(player.facing) * 6;
  pts[0].y = player.y - 14 - Math.sin(player.facing) * 3;
  const breeze = Math.sin(performance.now() * 0.004) * 14;
  for (let i = 1; i < pts.length; i++) {
    const prev = pts[i - 1];
    const cur = pts[i];
    const targetX = prev.x - Math.cos(player.facing) * 6 + breeze * 0.14 * dt * 60;
    const targetY = prev.y - Math.sin(player.facing) * 3 + 2.2;
    const k = clamp(dt * 16, 0.1, 0.85);
    cur.x += (targetX - cur.x) * k;
    cur.y += (targetY - cur.y) * k;
  }
}

export function checkCollectibles(player, world, particles, audio, callbacks) {
  const pickupRadius = player.vehicleId ? 44 : 32;
  for (const item of world.collectibles) {
    if (item.collected) continue;
    if (dist(player.x, player.y, item.x, item.y) <= pickupRadius) {
      item.collected = true;
      if (item.kind === 'shard') {
        player.shards += 1;
        player.coins += 10;
        particles.spawnBurst(item.x, item.y, '#64e3ff', 14);
        particles.spawnPopup(item.x, item.y - 20, '+1 Sunshard · +10g', '#7beeff');
      } else if (item.kind === 'herb') {
        player.herbs += 1;
        particles.spawnBurst(item.x, item.y, '#77df73', 12);
        particles.spawnPopup(item.x, item.y - 20, '+1 Moonherb', '#90f28c');
      } else if (item.kind === 'relic') {
        player.relics += 1;
        player.coins += 50;
        particles.spawnBurst(item.x, item.y, '#ffd86b', 20);
        particles.spawnPopup(item.x, item.y - 24, '+1 Ancient Relic · +50g', '#ffe07d');
      } else {
        player.coins += 20;
        particles.spawnBurst(item.x, item.y, '#f4c64b', 12);
        particles.spawnPopup(item.x, item.y - 20, '+20 Coins', '#ffd766');
      }
      audio.playPickup(item.kind);
      if (callbacks?.onCollect) callbacks.onCollect(item);
    }
  }
}

export function useMoonherb(player, particles, audio) {
  if (player.herbs <= 0) return false;
  if (player.hp >= player.maxHp && player.stamina >= player.maxStamina * 0.95) return false;
  player.herbs -= 1;
  player.hp = Math.min(player.maxHp, player.hp + 38);
  player.stamina = player.maxStamina;
  particles.spawnBurst(player.x, player.y - 8, '#7cf086', 16);
  particles.spawnPopup(player.x, player.y - 26, 'Restored Vitals!', '#8ff796');
  audio.playHeal();
  return true;
}
