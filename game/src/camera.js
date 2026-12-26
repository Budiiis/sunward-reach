// Spring-damped camera with velocity lookahead, dynamic speed/vehicle zoom framing, and subtle shake.

import { WORLD_SIZE } from './config.js';
import { clamp } from './random.js';
import { hasUpgrade } from './player.js';

export function createCamera() {
  return {
    x: 1860,
    y: 2565,
    zoom: 1.0,
    targetZoom: 1.0,
    lookX: 0,
    lookY: 0,
    shakeTime: 0,
    shakePower: 0,
    shakeX: 0,
    shakeY: 0,
    override: null, // Used by title flyover or deterministic screenshot framing
  };
}

export function triggerCameraShake(camera, power = 6, duration = 0.28) {
  camera.shakePower = Math.max(camera.shakePower, power);
  camera.shakeTime = Math.max(camera.shakeTime, duration);
}

export function updateCamera(camera, player, activeVehicle, dt) {
  if (camera.override) {
    camera.x = camera.override.x;
    camera.y = camera.override.y;
    camera.zoom = camera.override.zoom ?? 1.0;
    camera.shakeX = 0;
    camera.shakeY = 0;
    return;
  }

  const speed = Math.hypot(player.vx, player.vy);
  const leadScale = activeVehicle ? 0.34 : 0.24;
  const desiredLookX = clamp(player.vx * leadScale, -110, 110);
  const desiredLookY = clamp(player.vy * leadScale, -85, 85);

  const lookK = 1 - Math.exp(-3.4 * dt);
  camera.lookX += (desiredLookX - camera.lookX) * lookK;
  camera.lookY += (desiredLookY - camera.lookY) * lookK;

  const targetX = clamp(player.x + camera.lookX, 240, WORLD_SIZE - 240);
  const targetY = clamp(player.y + camera.lookY, 180, WORLD_SIZE - 180);

  const followK = 1 - Math.exp(-6.2 * dt);
  camera.x += (targetX - camera.x) * followK;
  camera.y += (targetY - camera.y) * followK;

  // Frame more horizon distance when sprinting, riding vehicles, or holding Spyglass
  let desiredZoom = 1.02;
  if (activeVehicle) {
    desiredZoom = activeVehicle.type === 'boat' ? 0.84 : 0.87;
  } else if (player.sprinting || speed > 210) {
    desiredZoom = 0.93;
  }
  if (hasUpgrade(player, 'spyglass')) desiredZoom *= 0.91;

  camera.targetZoom = desiredZoom;
  camera.zoom += (camera.targetZoom - camera.zoom) * (1 - Math.exp(-3.0 * dt));

  if (camera.shakeTime > 0) {
    camera.shakeTime = Math.max(0, camera.shakeTime - dt);
    const mag = camera.shakePower * (camera.shakeTime / 0.3);
    camera.shakeX = (Math.random() - 0.5) * mag * 2;
    camera.shakeY = (Math.random() - 0.5) * mag * 2;
  } else {
    camera.shakeX = 0;
    camera.shakeY = 0;
    camera.shakePower = 0;
  }
}

export function worldToScreen(camera, canvasW, canvasH, wx, wy) {
  return {
    x: (wx - camera.x) * camera.zoom + canvasW * 0.5 + camera.shakeX,
    y: (wy - camera.y) * camera.zoom + canvasH * 0.5 + camera.shakeY,
  };
}

export function screenToWorld(camera, canvasW, canvasH, sx, sy) {
  return {
    x: (sx - canvasW * 0.5) / camera.zoom + camera.x,
    y: (sy - canvasH * 0.5) / camera.zoom + camera.y,
  };
}
