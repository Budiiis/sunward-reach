// Named landmark state, discovery rewards, beacon activation, and horizon distance queries.

import { LANDMARK_CATALOG } from './config.js';
import { dist } from './random.js';

export function createLandmarks() {
  return LANDMARK_CATALOG.map((spec) => ({
    ...spec,
    discovered: spec.id === 'sunhearth',
    activated: spec.id === 'sunhearth',
    pulse: 0,
  }));
}

export function getLandmarkById(landmarks, id) {
  return landmarks.find((lm) => lm.id === id) || null;
}

export function checkLandmarkDiscoveries(landmarks, player, callbacks) {
  for (const lm of landmarks) {
    const d = dist(player.x, player.y, lm.x, lm.y);
    if (!lm.discovered && d <= lm.radius + 35) {
      lm.discovered = true;
      lm.pulse = 1;
      player.coins += lm.rewardCoins;
      player.shards += lm.rewardShards;
      if (callbacks?.onDiscover) callbacks.onDiscover(lm);
    }
  }
}

export function findInteractableLandmark(landmarks, player, maxDist = 135) {
  let best = null;
  let bestDist = maxDist;
  for (const lm of landmarks) {
    const d = dist(player.x, player.y, lm.x, lm.y);
    if (d < bestDist) {
      bestDist = d;
      best = lm;
    }
  }
  return best;
}

export function activateLandmark(lm, player, callbacks) {
  if (!lm) return false;
  if (!lm.discovered) {
    lm.discovered = true;
    player.coins += lm.rewardCoins;
    player.shards += lm.rewardShards;
  }
  const firstActivation = !lm.activated;
  lm.activated = true;
  lm.pulse = 1.4;
  if (firstActivation) {
    player.coins += 20;
    if (callbacks?.onActivate) callbacks.onActivate(lm);
  } else if (callbacks?.onRevisit) {
    callbacks.onRevisit(lm);
  }
  return firstActivation;
}

export function cardinalDirection(dx, dy) {
  const angle = Math.atan2(dy, dx);
  const dirs = ['E', 'SE', 'S', 'SW', 'W', 'NW', 'N', 'NE'];
  const idx = Math.round(((angle + Math.PI * 2) % (Math.PI * 2)) / (Math.PI / 4)) % 8;
  return dirs[idx];
}

export function formatDistanceMeters(worldDist) {
  return `${Math.max(5, Math.round(worldDist * 0.45))}m`;
}
