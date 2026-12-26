// Main 2.5D world renderer: hillshaded terrain, animated ocean, route ribbon, depth-sorted flora/entities, clouds, and day/night lighting.

import { WORLD_SIZE } from './config.js';
import { clamp, dist } from './random.js';
import {
  drawLandmarkSprite,
  drawNpcSprite,
  drawPlayerSprite,
  drawVehicleSprite,
  drawWildlifeSprite,
} from './render-entities.js';
import { hasUpgrade } from './player.js';
import { formatDistanceMeters } from './landmarks.js';

export function renderWorldScene(ctx, state, width, height) {
  const {
    terrain,
    world,
    landmarks,
    player,
    vehicles,
    npcs,
    wildlife,
    particles,
    camera,
    routePoints,
    time,
    dayTime,
  } = state;

  // Compute day-night atmospheric tint (0.0 = midnight, 0.25 = dawn, 0.42 = golden morning, 0.72 = warm dusk)
  const sunAngle = (dayTime - 0.25) * Math.PI * 2;
  const daylight = clamp(Math.sin(sunAngle) * 0.85 + 0.55, 0, 1);
  const duskFactor = clamp(1 - Math.abs(dayTime - 0.74) * 7.5, 0, 1)
    + clamp(1 - Math.abs(dayTime - 0.27) * 7.5, 0, 1);
  const isNight = daylight < 0.42;

  ctx.save();
  ctx.fillStyle = '#18546d';
  ctx.fillRect(0, 0, width, height);

  // Camera world transform
  ctx.translate(width * 0.5 + camera.shakeX, height * 0.5 + camera.shakeY);
  ctx.scale(camera.zoom, camera.zoom);
  ctx.translate(-camera.x, -camera.y);

  const halfW = (width * 0.5) / camera.zoom + 180;
  const halfH = (height * 0.5) / camera.zoom + 180;
  const minX = camera.x - halfW;
  const maxX = camera.x + halfW;
  const minY = camera.y - halfH;
  const maxY = camera.y + halfH;

  // 1. Draw pre-baked hillshaded terrain + coastlines + roads
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(terrain.mapCanvas, 0, 0, WORLD_SIZE, WORLD_SIZE);

  // 2. Animated ocean wave glints across visible water
  drawOceanWaves(ctx, terrain, minX, minY, maxX, maxY, time);

  // 3. Crisp stone cobble dashes along paved roads for extra tactile readability
  drawRoadDetails(ctx, terrain, minX, minY, maxX, maxY);

  // 4. Glowing golden route ribbon along the plotted highway/sea path
  if (routePoints && routePoints.length > 1) {
    drawRouteRibbon(ctx, routePoints, time);
  }

  // 5. Floating sea lantern buoys along maritime channels
  for (const buoy of world.seaBuoys) {
    if (buoy.x < minX || buoy.x > maxX || buoy.y < minY || buoy.y > maxY) continue;
    drawSeaBuoy(ctx, buoy, time);
  }

  // 6. Wake rings & ground particles beneath entities
  for (const r of particles.rings) {
    const a = clamp(r.life / r.maxLife, 0, 1);
    ctx.strokeStyle = r.color;
    ctx.globalAlpha = a * 0.75;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.ellipse(r.x, r.y, r.r, r.r * 0.56, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // 7. Collect visible props, collectibles, landmarks, vehicles, NPCs, wildlife, and player for Y-sorted 2.5D drawing
  const drawables = [];
  const visibleProps = world.queryProps(minX, minY, maxX, maxY);
  for (const p of visibleProps) {
    drawables.push({ y: p.y, kind: 'prop', obj: p });
  }
  for (const item of world.collectibles) {
    if (item.collected || item.x < minX || item.x > maxX || item.y < minY || item.y > maxY) continue;
    drawables.push({ y: item.y, kind: 'collectible', obj: item });
  }
  for (const lm of landmarks) {
    if (lm.x < minX - 200 || lm.x > maxX + 200 || lm.y < minY - 200 || lm.y > maxY + 200) continue;
    drawables.push({ y: lm.y + 8, kind: 'landmark', obj: lm });
  }
  for (const v of vehicles) {
    if (v.x < minX - 80 || v.x > maxX + 80 || v.y < minY - 80 || v.y > maxY + 80) continue;
    drawables.push({ y: v.y + 4, kind: 'vehicle', obj: v });
  }
  for (const npc of npcs) {
    if (npc.x < minX || npc.x > maxX || npc.y < minY || npc.y > maxY) continue;
    drawables.push({ y: npc.y, kind: 'npc', obj: npc });
  }
  for (const w of wildlife) {
    if (w.kind === 'gull') continue;
    if (w.x < minX || w.x > maxX || w.y < minY || w.y > maxY) continue;
    drawables.push({ y: w.y, kind: 'wildlife', obj: w });
  }
  drawables.push({ y: player.y + 2, kind: 'player', obj: player });

  drawables.sort((a, b) => a.y - b.y);

  const lanternBoost = hasUpgrade(player, 'sun_lantern');
  for (const entry of drawables) {
    switch (entry.kind) {
      case 'prop':
        drawWorldProp(ctx, entry.obj, time);
        break;
      case 'collectible':
        drawCollectible(ctx, entry.obj, time, lanternBoost);
        break;
      case 'landmark':
        drawLandmarkSprite(ctx, entry.obj, time, isNight);
        break;
      case 'vehicle':
        drawVehicleSprite(ctx, entry.obj, player, time);
        break;
      case 'npc':
        drawNpcSprite(ctx, entry.obj, time);
        break;
      case 'wildlife':
        drawWildlifeSprite(ctx, entry.obj, time);
        break;
      case 'player':
        drawPlayerSprite(ctx, player, time, Boolean(player.vehicleId));
        break;
    }
  }

  // 8. Soaring seagulls above treetops
  for (const w of wildlife) {
    if (w.kind !== 'gull') continue;
    if (w.x < minX || w.x > maxX || w.y < minY || w.y > maxY) continue;
    drawWildlifeSprite(ctx, w, time);
  }

  // 9. Dust & sparkle particles
  for (const p of particles.dots) {
    ctx.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // 10. Drifting sunlit cloud shadows sweeping softly across the terrain
  drawCloudShadows(ctx, minX, minY, maxX, maxY, time);

  // 11. Floating reward text popups
  ctx.textAlign = 'center';
  ctx.font = '800 14px "Segoe UI", system-ui, sans-serif';
  for (const pop of particles.popups) {
    const a = clamp(pop.life / pop.maxLife, 0, 1);
    ctx.globalAlpha = a;
    ctx.strokeStyle = 'rgba(10, 16, 24, 0.85)';
    ctx.lineWidth = 3.5;
    ctx.strokeText(pop.text, pop.x, pop.y);
    ctx.fillStyle = pop.color;
    ctx.fillText(pop.text, pop.x, pop.y);
  }
  ctx.globalAlpha = 1;

  // 12. Warm point-light glows at twilight/night (player lantern, road lanterns, landmarks)
  if (daylight < 0.72 || duskFactor > 0.2) {
    drawWarmLanternLights(ctx, player, world.lanterns, landmarks, minX, minY, maxX, maxY, daylight, lanternBoost);
  }

  ctx.restore();

  // 13. Screen-space atmospheric grading: golden hour warmth, night tint, horizon aerial haze, wind petals/fireflies
  drawScreenAtmosphere(ctx, width, height, daylight, duskFactor, particles.ambient, isNight);

  // 14. Horizon landmark edge indicators pulling the eye toward distant landmarks
  drawHorizonPullIndicators(ctx, state, width, height);
}

function drawOceanWaves(ctx, terrain, minX, minY, maxX, maxY, time) {
  const step = 92;
  const startX = Math.floor(minX / step) * step;
  const startY = Math.floor(minY / step) * step;
  ctx.strokeStyle = 'rgba(200, 246, 255, 0.32)';
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let y = startY; y <= maxY; y += step) {
    for (let x = startX; x <= maxX; x += step) {
      if (!terrain.isWater(x, y)) continue;
      const shift = Math.sin(time * 1.8 + x * 0.015 + y * 0.012) * 10;
      const wx = x + shift;
      const wy = y + ((x * 17) % 26) - 13;
      ctx.moveTo(wx - 13, wy);
      ctx.quadraticCurveTo(wx, wy - 4, wx + 13, wy);
    }
  }
  ctx.stroke();
}

function drawRoadDetails(ctx, terrain, minX, minY, maxX, maxY) {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const spline of terrain.roadSplines) {
    ctx.beginPath();
    let started = false;
    for (const [x, y] of spline.points) {
      if (x < minX - 180 || x > maxX + 180 || y < minY - 180 || y > maxY + 180) {
        started = false;
        continue;
      }
      if (!started) {
        ctx.moveTo(x, y);
        started = true;
      } else {
        ctx.lineTo(x, y);
      }
    }
    // Crisp high-res cobbled road curb & deck overlay (zero pixelation at any zoom!)
    ctx.strokeStyle = 'rgba(110, 86, 56, 0.58)';
    ctx.lineWidth = 42;
    ctx.stroke();
    ctx.strokeStyle = '#d3bf97';
    ctx.lineWidth = 34;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(246, 234, 204, 0.55)';
    ctx.lineWidth = 2.6;
    ctx.setLineDash([12, 16]);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.restore();
}

function drawRouteRibbon(ctx, points, time) {
  ctx.save();
  // Soft warm under-glow
  ctx.strokeStyle = 'rgba(255, 211, 88, 0.28)';
  ctx.lineWidth = 14;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) ctx.lineTo(points[i][0], points[i][1]);
  ctx.stroke();

  // Animated dashed golden route thread
  ctx.strokeStyle = '#ffd966';
  ctx.lineWidth = 4.5;
  ctx.setLineDash([18, 16]);
  ctx.lineDashOffset = -time * 48;
  ctx.stroke();
  ctx.setLineDash([]);

  // Pulsing target ring at destination end
  const end = points[points.length - 1];
  const pulse = 18 + Math.sin(time * 4) * 5;
  ctx.strokeStyle = '#ffe588';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(end[0], end[1], pulse, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawSeaBuoy(ctx, buoy, time) {
  const bob = Math.sin(time * 2.4 + buoy.phase) * 2.5;
  ctx.save();
  ctx.translate(buoy.x, buoy.y + bob);
  ctx.strokeStyle = 'rgba(215, 248, 255, 0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(0, 6, 13, 6, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#cf4d3d';
  ctx.beginPath();
  ctx.arc(0, 0, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff0a4';
  ctx.beginPath();
  ctx.arc(0, -10, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawWorldProp(ctx, p, time) {
  const s = p.scale || 1;
  const sway = p.sway !== undefined ? Math.sin(time * 1.9 + p.sway) * 2.4 : 0;

  if (p.kind === 'flowers') {
    ctx.fillStyle = p.hue;
    for (let i = 0; i < 4; i++) {
      const ox = Math.cos(i * 1.7 + s) * 8 * s;
      const oy = Math.sin(i * 1.7 + s) * 5 * s;
      ctx.beginPath();
      ctx.arc(p.x + ox, p.y + oy, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
    return;
  }

  if (p.kind === 'wheat') {
    ctx.strokeStyle = '#d9b543';
    ctx.lineWidth = 2;
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(p.x + i * 5, p.y + 3);
      ctx.quadraticCurveTo(p.x + i * 5 + sway, p.y - 8, p.x + i * 5 + sway * 1.4, p.y - 14 * s);
      ctx.stroke();
    }
    return;
  }

  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.scale(s, s);

  if (p.kind === 'oak' || p.kind === 'autumn_tree') {
    ctx.fillStyle = 'rgba(12, 22, 30, 0.25)';
    ctx.beginPath();
    ctx.ellipse(12, 6, 22, 10, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#6c492c';
    ctx.fillRect(-4.5, -18, 9, 22);

    const c1 = p.kind === 'autumn_tree' ? '#c86032' : '#2f7245';
    const c2 = p.kind === 'autumn_tree' ? '#e58e42' : '#4a9854';
    const c3 = p.kind === 'autumn_tree' ? '#f5ba5e' : '#73bd65';
    ctx.fillStyle = c1;
    ctx.beginPath();
    ctx.arc(-8 + sway * 0.5, -26, 17, 0, Math.PI * 2);
    ctx.arc(9 + sway * 0.5, -24, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = c2;
    ctx.beginPath();
    ctx.arc(sway * 0.7, -34, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = c3;
    ctx.beginPath();
    ctx.arc(-4 + sway * 0.8, -39, 9, 0, Math.PI * 2);
    ctx.fill();
  } else if (p.kind === 'pine' || p.kind === 'snow_pine' || p.kind === 'cypress') {
    ctx.fillStyle = 'rgba(12, 20, 28, 0.26)';
    ctx.beginPath();
    ctx.ellipse(11, 5, 16, 8, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#5a3b25';
    ctx.fillRect(-3.5, -14, 7, 17);

    const tiers = p.kind === 'cypress'
      ? ['#366847', '#4a8559']
      : p.kind === 'snow_pine'
        ? ['#2d5654', '#42736e', '#e9f2f7']
        : ['#224e42', '#2f6b56', '#468a6a'];
    for (let t = 0; t < tiers.length; t++) {
      ctx.fillStyle = tiers[t];
      const base = -10 - t * 14;
      const w = (p.kind === 'cypress' ? 12 : 20) - t * 4.2;
      ctx.beginPath();
      ctx.moveTo(-w, base);
      ctx.lineTo(sway * (0.4 + t * 0.25), base - 24);
      ctx.lineTo(w, base);
      ctx.closePath();
      ctx.fill();
    }
  } else if (p.kind === 'palm') {
    ctx.fillStyle = 'rgba(12, 22, 30, 0.22)';
    ctx.beginPath();
    ctx.ellipse(14, 6, 18, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#8b6540';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(0, 2);
    ctx.quadraticCurveTo(6, -18, 4 + sway, -36);
    ctx.stroke();
    ctx.strokeStyle = '#47944f';
    ctx.lineWidth = 4;
    for (let f = 0; f < 5; f++) {
      const ang = (Math.PI * 2 * f) / 5 + 0.3;
      ctx.beginPath();
      ctx.moveTo(4 + sway, -36);
      ctx.quadraticCurveTo(4 + sway + Math.cos(ang) * 14, -40 + Math.sin(ang) * 8, 4 + sway + Math.cos(ang) * 22, -30 + Math.sin(ang) * 12);
      ctx.stroke();
    }
  } else if (p.kind === 'rock' || p.kind === 'mesa_rock') {
    ctx.fillStyle = 'rgba(12, 18, 24, 0.24)';
    ctx.beginPath();
    ctx.ellipse(5, 5, 16, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = p.kind === 'mesa_rock' ? '#9e5339' : '#7b848f';
    ctx.beginPath();
    ctx.moveTo(-14, 4);
    ctx.lineTo(-10, -11);
    ctx.lineTo(4, -14);
    ctx.lineTo(14, -4);
    ctx.lineTo(12, 5);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = p.kind === 'mesa_rock' ? '#c87752' : '#a1aab5';
    ctx.beginPath();
    ctx.moveTo(-10, -11);
    ctx.lineTo(4, -14);
    ctx.lineTo(8, -5);
    ctx.lineTo(-5, -3);
    ctx.closePath();
    ctx.fill();
  } else if (p.kind === 'crystal_prop') {
    ctx.fillStyle = '#9c62e8';
    ctx.beginPath();
    ctx.moveTo(-7, 4); ctx.lineTo(-2, -22); ctx.lineTo(5, 4); ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#d39bff';
    ctx.beginPath();
    ctx.moveTo(1, 5); ctx.lineTo(8, -16); ctx.lineTo(12, 5); ctx.closePath();
    ctx.fill();
  } else if (p.kind === 'bush') {
    ctx.fillStyle = '#3d7d47';
    ctx.beginPath();
    ctx.arc(-5, -2, 8, 0, Math.PI * 2);
    ctx.arc(5, -2, 7, 0, Math.PI * 2);
    ctx.arc(0, -6, 8, 0, Math.PI * 2);
    ctx.fill();
  } else if (p.kind === 'cactus') {
    ctx.fillStyle = '#3d8252';
    ctx.fillRect(-4, -22, 8, 24);
    ctx.fillRect(-11, -15, 7, 4);
    ctx.fillRect(-11, -20, 4, 8);
    ctx.fillRect(4, -12, 7, 4);
    ctx.fillRect(8, -18, 4, 9);
  } else if (p.kind === 'lantern') {
    ctx.fillStyle = 'rgba(10, 18, 24, 0.22)';
    ctx.beginPath();
    ctx.ellipse(4, 3, 7, 3.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#4f3a28';
    ctx.fillRect(-2, -24, 4, 26);
    ctx.fillRect(-2, -24, 9, 3);
    ctx.fillStyle = '#ffdf7e';
    ctx.beginPath();
    ctx.arc(6, -19, 4.2, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawCollectible(ctx, item, time, lanternBoost) {
  const hover = Math.sin(time * 3.4 + item.phase) * 3.5;
  ctx.save();
  ctx.translate(item.x, item.y);

  // Ground shadow
  ctx.fillStyle = 'rgba(10, 18, 28, 0.25)';
  ctx.beginPath();
  ctx.ellipse(0, 7, 10, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();

  const glowColor = item.kind === 'shard'
    ? 'rgba(100, 227, 255, 0.42)'
    : item.kind === 'herb'
      ? 'rgba(119, 223, 115, 0.42)'
      : 'rgba(255, 214, 94, 0.48)';
  const haloR = lanternBoost ? 24 : 16;
  const g = ctx.createRadialGradient(0, -6 + hover, 2, 0, -6 + hover, haloR);
  g.addColorStop(0, glowColor);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, -6 + hover, haloR, 0, Math.PI * 2);
  ctx.fill();

  ctx.translate(0, hover);
  if (item.kind === 'shard') {
    ctx.fillStyle = '#5ee3ff';
    ctx.beginPath();
    ctx.moveTo(0, -18);
    ctx.lineTo(8, -6);
    ctx.lineTo(0, 4);
    ctx.lineTo(-8, -6);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#e5fbff';
    ctx.lineWidth = 1.6;
    ctx.stroke();
  } else if (item.kind === 'herb') {
    ctx.fillStyle = '#6fe06e';
    ctx.beginPath();
    ctx.ellipse(-5, -7, 7, 4, -0.5, 0, Math.PI * 2);
    ctx.ellipse(5, -7, 7, 4, 0.5, 0, Math.PI * 2);
    ctx.ellipse(0, -12, 4.5, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e9ffcf';
    ctx.beginPath();
    ctx.arc(0, -10, 2.6, 0, Math.PI * 2);
    ctx.fill();
  } else if (item.kind === 'relic') {
    ctx.fillStyle = '#ffd55e';
    ctx.beginPath();
    ctx.arc(0, -8, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#fff5cc';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#6ce8ff';
    ctx.beginPath();
    ctx.arc(0, -8, 4, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = '#f4c64b';
    ctx.beginPath();
    ctx.arc(0, -7, 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#8f5d14';
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }

  ctx.restore();
}

function drawCloudShadows(ctx, minX, minY, maxX, maxY, time) {
  ctx.fillStyle = 'rgba(12, 26, 40, 0.08)';
  const spacing = 740;
  const driftX = (time * 18) % spacing;
  const driftY = (time * 7) % spacing;
  const x0 = Math.floor((minX - spacing) / spacing) * spacing + driftX;
  const y0 = Math.floor((minY - spacing) / spacing) * spacing + driftY;
  for (let y = y0; y <= maxY + spacing; y += spacing) {
    for (let x = x0; x <= maxX + spacing; x += spacing) {
      ctx.beginPath();
      ctx.ellipse(x, y, 190, 92, -0.18, 0, Math.PI * 2);
      ctx.ellipse(x + 95, y + 24, 130, 68, -0.18, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawWarmLanternLights(ctx, player, lanterns, landmarks, minX, minY, maxX, maxY, daylight, lanternBoost) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const strength = clamp(0.65 - daylight * 0.55, 0.14, 0.52);

  function addLight(x, y, radius, rgb) {
    const g = ctx.createRadialGradient(x, y, 6, x, y, radius);
    g.addColorStop(0, `rgba(${rgb}, ${strength})`);
    g.addColorStop(1, `rgba(${rgb}, 0)`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
  }

  if (player.lanternOn) {
    addLight(player.x, player.y - 10, lanternBoost ? 230 : 155, '255, 214, 125');
  }
  for (const l of lanterns) {
    if (l.x < minX - 100 || l.x > maxX + 100 || l.y < minY - 100 || l.y > maxY + 100) continue;
    addLight(l.x, l.y - 16, 105, '255, 196, 98');
  }
  for (const lm of landmarks) {
    if (lm.x < minX - 240 || lm.x > maxX + 240 || lm.y < minY - 240 || lm.y > maxY + 240) continue;
    addLight(lm.x, lm.y - 26, lm.activated ? 220 : 130, lm.type === 'cavern' ? '198, 134, 255' : '255, 208, 118');
  }
  ctx.restore();
}

function drawScreenAtmosphere(ctx, width, height, daylight, duskFactor, ambient, isNight) {
  // Subtle horizon atmospheric haze along upper edge to frame open-world distance
  const horizon = ctx.createLinearGradient(0, 0, 0, height * 0.24);
  if (isNight) {
    horizon.addColorStop(0, 'rgba(18, 32, 58, 0.42)');
    horizon.addColorStop(1, 'rgba(18, 32, 58, 0)');
  } else if (duskFactor > 0.25) {
    horizon.addColorStop(0, `rgba(255, 166, 96, ${0.26 * duskFactor})`);
    horizon.addColorStop(1, 'rgba(255, 166, 96, 0)');
  } else {
    horizon.addColorStop(0, 'rgba(176, 224, 240, 0.20)');
    horizon.addColorStop(1, 'rgba(176, 224, 240, 0)');
  }
  ctx.fillStyle = horizon;
  ctx.fillRect(0, 0, width, height * 0.26);

  // Golden-hour / twilight color wash
  if (duskFactor > 0.08) {
    ctx.fillStyle = `rgba(242, 132, 62, ${0.14 * duskFactor})`;
    ctx.fillRect(0, 0, width, height);
  }
  if (daylight < 0.55) {
    const nightAlpha = clamp((0.55 - daylight) * 0.85, 0, 0.44);
    ctx.fillStyle = `rgba(11, 20, 42, ${nightAlpha})`;
    ctx.fillRect(0, 0, width, height);
  }

  // Drifting golden sunlit motes (day) or glowing fireflies (twilight/night)
  for (const a of ambient) {
    const px = (a.x / 1280) * width;
    const py = (a.y / 720) * height;
    const pulse = 0.45 + 0.55 * Math.sin(a.phase);
    ctx.fillStyle = isNight
      ? `rgba(185, 255, 150, ${0.72 * pulse})`
      : `rgba(255, 246, 214, ${0.38 * pulse})`;
    ctx.beginPath();
    ctx.arc(px, py, isNight ? a.size * 1.15 : a.size * 0.85, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawHorizonPullIndicators(ctx, state, width, height) {
  const { landmarks, camera, activeTarget } = state;
  const padX = 84;
  const padY = 128;

  for (const lm of landmarks) {
    const sx = (lm.x - camera.x) * camera.zoom + width * 0.5;
    const sy = (lm.y - camera.y) * camera.zoom + height * 0.5;
    const onScreen = sx > -60 && sx < width + 60 && sy > -70 && sy < height + 70;
    if (onScreen) continue;

    const d = dist(camera.x, camera.y, lm.x, lm.y);
    const isTarget = activeTarget && activeTarget.landmarkId === lm.id;
    if (!isTarget && d > 1250) continue;

    const ang = Math.atan2(sy - height * 0.5, sx - width * 0.5);
    const rx = width * 0.5 - padX;
    const ry = height * 0.5 - padY;
    const scale = Math.min(Math.abs(rx / (Math.cos(ang) || 0.0001)), Math.abs(ry / (Math.sin(ang) || 0.0001)));
    const ex = clamp(width * 0.5 + Math.cos(ang) * scale, padX, width - padX);
    const ey = clamp(height * 0.5 + Math.sin(ang) * scale, padY, height - padY);

    // Avoid overlapping top-center compass/banners, bottom-center toolbar/prompts, or HUD corners
    if (ey < 195 && ex > width * 0.28 && ex < width * 0.72) continue;
    if (ey > height - 150 && ex > width * 0.25 && ex < width * 0.75) continue;
    if (ey < 270 && (ex < 320 || ex > width - 260)) continue;

    ctx.save();
    ctx.translate(ex, ey);
    ctx.fillStyle = isTarget ? 'rgba(26, 36, 48, 0.9)' : 'rgba(16, 25, 36, 0.78)';
    ctx.strokeStyle = isTarget ? '#ffd666' : 'rgba(241, 199, 107, 0.52)';
    ctx.lineWidth = isTarget ? 2 : 1.2;
    ctx.beginPath();
    ctx.roundRect(-64, -15, 128, 30, 15);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = isTarget ? '#ffe89b' : '#dce5ee';
    ctx.font = '700 11px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const shortName = lm.name.split(' ')[0];
    ctx.fillText(`${lm.icon} ${shortName} · ${formatDistanceMeters(d)}`, 0, 0);
    ctx.restore();
  }
}
