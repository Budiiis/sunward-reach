// Live cartographer Minimap, Horizon Compass Ribbon, and interactive full-screen World Atlas.

import { WORLD_SIZE } from './config.js';
import { clamp, dist } from './random.js';
import { hasUpgrade } from './player.js';

export function renderMinimap(canvas, state) {
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  const { terrain, landmarks, vehicles, player, routePoints, activeTarget } = state;

  ctx.clearRect(0, 0, w, h);

  // Zoomed local terrain window centered smoothly on player (shows ~2300 world units across)
  const viewSpan = 2350;
  const halfSpan = viewSpan * 0.5;
  const srcSize = terrain.mapCanvas.width;
  const sx = clamp((player.x - halfSpan) / WORLD_SIZE, 0, 1 - viewSpan / WORLD_SIZE) * srcSize;
  const sy = clamp((player.y - halfSpan) / WORLD_SIZE, 0, 1 - viewSpan / WORLD_SIZE) * srcSize;
  const sw = (viewSpan / WORLD_SIZE) * srcSize;

  const worldLeft = (sx / srcSize) * WORLD_SIZE;
  const worldTop = (sy / srcSize) * WORLD_SIZE;

  const toMiniX = (wx) => ((wx - worldLeft) / viewSpan) * w;
  const toMiniY = (wy) => ((wy - worldTop) / viewSpan) * h;

  ctx.drawImage(terrain.mapCanvas, sx, sy, sw, sw, 0, 0, w, h);

  // Subtle parchment map grid
  ctx.strokeStyle = 'rgba(255, 245, 220, 0.14)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(w * 0.5, 0); ctx.lineTo(w * 0.5, h);
  ctx.moveTo(0, h * 0.5); ctx.lineTo(w, h * 0.5);
  ctx.stroke();

  // Golden route path matching the world route ribbon 1:1
  if (routePoints && routePoints.length > 1) {
    ctx.strokeStyle = '#ffd55a';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(toMiniX(routePoints[0][0]), toMiniY(routePoints[0][1]));
    for (let i = 1; i < routePoints.length; i++) {
      ctx.lineTo(toMiniX(routePoints[i][0]), toMiniY(routePoints[i][1]));
    }
    ctx.stroke();
  }

  // Vehicles (cyan diamonds)
  for (const v of vehicles) {
    const vx = toMiniX(v.x);
    const vy = toMiniY(v.y);
    if (vx < -6 || vx > w + 6 || vy < -6 || vy > h + 6) continue;
    ctx.fillStyle = '#5ee6d8';
    ctx.strokeStyle = '#0c262c';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(vx, vy - 5);
    ctx.lineTo(vx + 5, vy);
    ctx.lineTo(vx, vy + 5);
    ctx.lineTo(vx - 5, vy);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Named landmarks
  for (const lm of landmarks) {
    const lx = toMiniX(lm.x);
    const ly = toMiniY(lm.y);
    if (lx < -8 || lx > w + 8 || ly < -8 || ly > h + 8) continue;
    const isTarget = activeTarget && activeTarget.landmarkId === lm.id;
    ctx.fillStyle = lm.activated ? '#6ef2df' : isTarget ? '#ffd659' : '#ff8552';
    ctx.strokeStyle = '#141e29';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(lx, ly, isTarget ? 6 : 4.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Custom waypoint star
  if (player.customWaypoint) {
    const cx = toMiniX(player.customWaypoint.x);
    const cy = toMiniY(player.customWaypoint.y);
    ctx.strokeStyle = '#ffe585';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, 6.5, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Player heading cone & crisp directional arrow
  const px = toMiniX(player.x);
  const py = toMiniY(player.y);
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(player.facing);
  ctx.fillStyle = 'rgba(255, 240, 175, 0.25)';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.arc(0, 0, 22, -0.45, 0.45);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#121b26';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(8.5, 0);
  ctx.lineTo(-5.5, -5.5);
  ctx.lineTo(-2.5, 0);
  ctx.lineTo(-5.5, 5.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // North compass badge
  ctx.fillStyle = 'rgba(13, 21, 31, 0.8)';
  ctx.beginPath();
  ctx.arc(16, 16, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffd56b';
  ctx.font = '800 11px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('N', 16, 16.5);
}

export function renderCompassRibbon(canvas, state) {
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  const { player, landmarks, activeTarget } = state;

  ctx.clearRect(0, 0, w, h);

  // Horizontal horizon scale centered on player's facing angle
  const fov = Math.PI * 1.15;
  const pxPerRad = (w - 40) / fov;
  const cardinals = [
    { label: 'N', ang: -Math.PI / 2 },
    { label: 'NE', ang: -Math.PI / 4 },
    { label: 'E', ang: 0 },
    { label: 'SE', ang: Math.PI / 4 },
    { label: 'S', ang: Math.PI / 2 },
    { label: 'SW', ang: (Math.PI * 3) / 4 },
    { label: 'W', ang: Math.PI },
    { label: 'NW', ang: (-Math.PI * 3) / 4 },
  ];

  function wrapAngle(a) {
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return a;
  }

  // Horizon baseline
  ctx.strokeStyle = 'rgba(241, 199, 107, 0.25)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(16, 29);
  ctx.lineTo(w - 16, 29);
  ctx.stroke();

  // Cardinal ticks
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const c of cardinals) {
    const diff = wrapAngle(c.ang - player.facing);
    if (Math.abs(diff) > fov * 0.52) continue;
    const x = w * 0.5 + diff * pxPerRad;
    const major = c.label.length === 1;
    ctx.fillStyle = major ? '#f5d27b' : 'rgba(210, 222, 232, 0.65)';
    ctx.font = major ? '800 12px "Segoe UI", system-ui, sans-serif' : '600 10px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(c.label, x, 13);
  }

  // Landmarks projected onto horizon compass bar
  for (const lm of landmarks) {
    const ang = Math.atan2(lm.y - player.y, lm.x - player.x);
    const diff = wrapAngle(ang - player.facing);
    if (Math.abs(diff) > fov * 0.5) continue;
    const x = w * 0.5 + diff * pxPerRad;
    const isTarget = activeTarget && activeTarget.landmarkId === lm.id;
    ctx.fillStyle = isTarget ? '#ffe27a' : lm.discovered ? '#7ee9db' : '#ff8c5a';
    ctx.beginPath();
    ctx.arc(x, 30, isTarget ? 6 : 4.2, 0, Math.PI * 2);
    ctx.fill();
    if (isTarget) {
      ctx.strokeStyle = '#15202d';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }

  // Center caret
  ctx.fillStyle = '#fff8df';
  ctx.beginPath();
  ctx.moveTo(w * 0.5, 42);
  ctx.lineTo(w * 0.5 - 5, 36);
  ctx.lineTo(w * 0.5 + 5, 36);
  ctx.closePath();
  ctx.fill();
}

export function renderWorldAtlas(canvas, state) {
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  const { terrain, landmarks, vehicles, world, player, routePoints, activeTarget } = state;

  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = '#164d66';
  ctx.fillRect(0, 0, w, h);

  // Fit square world cleanly into 560x440 canvas with cartographer ocean border
  const mapSize = Math.min(w, h) - 16;
  const ox = (w - mapSize) * 0.5;
  const oy = (h - mapSize) * 0.5;

  const toX = (wx) => ox + (wx / WORLD_SIZE) * mapSize;
  const toY = (wy) => oy + (wy / WORLD_SIZE) * mapSize;

  ctx.drawImage(terrain.mapCanvas, ox, oy, mapSize, mapSize);

  // Nautical latitude/longitude lines
  ctx.strokeStyle = 'rgba(255, 240, 200, 0.14)';
  ctx.lineWidth = 1;
  for (let i = 1; i < 6; i++) {
    const p = (mapSize * i) / 6;
    ctx.beginPath();
    ctx.moveTo(ox + p, oy); ctx.lineTo(ox + p, oy + mapSize);
    ctx.moveTo(ox, oy + p); ctx.lineTo(ox + mapSize, oy + p);
    ctx.stroke();
  }

  // Highlight sea lanes to Sunken Sun-Ruins
  ctx.strokeStyle = 'rgba(130, 232, 240, 0.42)';
  ctx.lineWidth = 1.6;
  ctx.setLineDash([5, 6]);
  for (const buoy of world.seaBuoys) {
    ctx.fillStyle = 'rgba(255, 235, 160, 0.65)';
    ctx.beginPath();
    ctx.arc(toX(buoy.x), toY(buoy.y), 2.1, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.setLineDash([]);

  // Active golden route line across the entire continent
  if (routePoints && routePoints.length > 1) {
    ctx.strokeStyle = '#ffd659';
    ctx.lineWidth = 3.6;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(toX(routePoints[0][0]), toY(routePoints[0][1]));
    for (let i = 1; i < routePoints.length; i++) {
      ctx.lineTo(toX(routePoints[i][0]), toY(routePoints[i][1]));
    }
    ctx.stroke();
  }

  // Collectibles revealed if Cartographer's Spyglass is owned
  if (hasUpgrade(player, 'spyglass')) {
    for (const item of world.collectibles) {
      if (item.collected) continue;
      ctx.fillStyle = item.kind === 'shard' ? '#6be8ff' : item.kind === 'herb' ? '#84ee7f' : '#ffda6b';
      ctx.beginPath();
      ctx.arc(toX(item.x), toY(item.y), 2.3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Vehicles
  for (const v of vehicles) {
    const vx = toX(v.x);
    const vy = toY(v.y);
    ctx.fillStyle = '#5ee6d8';
    ctx.strokeStyle = '#0d1d24';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(vx, vy - 6);
    ctx.lineTo(vx + 6, vy);
    ctx.lineTo(vx, vy + 6);
    ctx.lineTo(vx - 6, vy);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // All 8 Landmarks with readable labels
  ctx.font = '700 11px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  for (const lm of landmarks) {
    const lx = toX(lm.x);
    const ly = toY(lm.y);
    const isTarget = activeTarget && activeTarget.landmarkId === lm.id;
    const revealed = lm.discovered || hasUpgrade(player, 'spyglass') || isTarget;

    ctx.fillStyle = lm.activated ? '#6ef2df' : isTarget ? '#ffd659' : revealed ? '#ff8854' : '#8b99a8';
    ctx.strokeStyle = '#111a24';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(lx, ly, isTarget ? 8 : 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    const text = revealed ? lm.name : 'Undiscovered';
    const tw = ctx.measureText(text).width + 10;
    const labelOffsetY = lm.id === 'solspire' ? -24 : 10;
    ctx.fillStyle = 'rgba(13, 21, 31, 0.86)';
    ctx.beginPath();
    ctx.roundRect(lx - tw / 2, ly + labelOffsetY, tw, 16, 6);
    ctx.fill();
    ctx.fillStyle = isTarget ? '#ffe896' : '#f4eee0';
    ctx.fillText(text, lx, ly + labelOffsetY + 11);
  }

  // Player marker
  const px = toX(player.x);
  const py = toY(player.y);
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(player.facing);
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#111924';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(10, 0);
  ctx.lineTo(-6, -6);
  ctx.lineTo(-3, 0);
  ctx.lineTo(-6, 6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Compass rose in corner
  ctx.fillStyle = 'rgba(15, 24, 34, 0.84)';
  ctx.beginPath();
  ctx.arc(ox + 28, oy + 28, 18, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#f1c76b';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#ffe599';
  ctx.font = '800 12px Georgia, serif';
  ctx.fillText('N', ox + 28, oy + 26);

  return { ox, oy, mapSize };
}

export function atlasClickToWorld(canvas, clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  const x = ((clientX - rect.left) / rect.width) * canvas.width;
  const y = ((clientY - rect.top) / rect.height) * canvas.height;
  const mapSize = Math.min(canvas.width, canvas.height) - 16;
  const ox = (canvas.width - mapSize) * 0.5;
  const oy = (canvas.height - mapSize) * 0.5;
  const wx = clamp(((x - ox) / mapSize) * WORLD_SIZE, 120, WORLD_SIZE - 120);
  const wy = clamp(((y - oy) / mapSize) * WORLD_SIZE, 120, WORLD_SIZE - 120);
  return { x: wx, y: wy };
}
