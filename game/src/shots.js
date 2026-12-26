// Deterministic scene presets (?shot=cover|sailing|atlas|highlands) for authentic live-engine captures.

import { getLandmarkById } from './landmarks.js';
import { getVehicleById } from './vehicles.js';

export function readShotParams() {
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  const seedRaw = Number(params.get('seed'));
  const seed = Number.isFinite(seedRaw) && seedRaw > 0 ? Math.floor(seedRaw) : 42;
  return { shot, seed };
}

export function applyShotScene(shot, state, ui) {
  const { player, vehicles, landmarks, questState, particles, camera } = state;
  state.started = true;
  ui.showHud();

  if (shot === 'cover') {
    // Cover: Wayfarer on cobbled coastal highway approaching Solspire Lighthouse beside Wind-Skiff Cart
    state.dayTime = 0.37; // Crisp golden morning
    state.time = 11.4;
    player.x = 2948;
    player.y = 3032;
    player.facing = -0.44;
    player.vx = 140;
    player.vy = -66;
    player.stridePhase = 1.4;
    player.coins = 85;
    player.shards = 3;
    player.herbs = 3;
    player.biome = 'road';
    player.onRoad = true;
    player.vehicleId = null;
    player.scarfPoints = [
      { x: 2942, y: 3018 },
      { x: 2933, y: 3022 },
      { x: 2924, y: 3026 },
      { x: 2915, y: 3029 },
      { x: 2906, y: 3033 },
    ];

    const skiff = getVehicleById(vehicles, 'skiff_outpost');
    if (skiff) {
      skiff.x = 2856;
      skiff.y = 3076;
      skiff.angle = -0.42;
      skiff.sailFill = 0.72;
    }

    const tide = getLandmarkById(landmarks, 'tidecrest');
    if (tide) tide.discovered = true;

    camera.override = { x: 3015, y: 2962, zoom: 1.04 };
    particles.spawnDust(2934, 3042, '#e3d5b7');
    particles.spawnDust(2922, 3046, '#dfd0b0');
    return { key: 'E', text: 'Board Wind-Skiff Cart · Head to Solspire Beacon' };
  }

  if (shot === 'sailing') {
    // Sailing Timber Sailboat across Azure Sound toward Sunken Sun-Ruins
    state.dayTime = 0.48; // Bright sunlit sea
    state.time = 24.8;
    const boat = getVehicleById(vehicles, 'boat_harbor');
    if (boat) {
      boat.x = 3592;
      boat.y = 2642;
      boat.angle = -0.92;
      boat.vx = 145;
      boat.vy = -195;
      boat.speed = 242;
      boat.sailFill = 0.96;
      player.vehicleId = boat.id;
      player.x = boat.x;
      player.y = boat.y;
      player.facing = boat.angle;
    }
    player.coins = 145;
    player.shards = 5;
    player.herbs = 4;
    player.biome = 'deep_water';
    player.onRoad = false;

    for (const id of ['sunhearth', 'solspire', 'tidecrest']) {
      const lm = getLandmarkById(landmarks, id);
      if (lm) {
        lm.discovered = true;
        lm.activated = id !== 'tidecrest';
      }
    }
    questState.quests[0].status = 'done';
    questState.quests[0].progress = 1;
    questState.quests[1].status = 'active';
    questState.trackedId = questState.quests[1].id;

    // Crisp trailing wake rings behind boat
    for (let i = 1; i <= 5; i++) {
      particles.rings.push({
        x: 3592 - Math.cos(-0.92) * (i * 34),
        y: 2642 - Math.sin(-0.92) * (i * 34),
        r: 12 + i * 7,
        grow: 0,
        life: 0.9 - i * 0.14,
        maxLife: 0.9,
        color: 'rgba(235, 250, 255, 0.78)',
      });
    }

    camera.override = { x: 3695, y: 2492, zoom: 0.88 };
    return null;
  }

  if (shot === 'atlas') {
    // Cartographer's World Atlas open over twilight Amethyst Hollow
    state.dayTime = 0.79; // Atmospheric twilight
    state.time = 39.2;
    player.x = 3010;
    player.y = 1545;
    player.facing = -1.2;
    player.coins = 265;
    player.shards = 8;
    player.herbs = 5;
    player.relics = 2;
    player.upgrades.spyglass = true;
    player.upgrades.strider_boots = true;
    player.biome = 'pine';

    for (const id of ['sunhearth', 'solspire', 'tidecrest', 'sunken_ruins', 'ambermill', 'amethyst']) {
      const lm = getLandmarkById(landmarks, id);
      if (lm) {
        lm.discovered = true;
        lm.activated = id !== 'amethyst';
      }
    }
    for (let i = 0; i < 4; i++) {
      questState.quests[i].status = 'done';
      questState.quests[i].progress = questState.quests[i].targetCount;
    }
    questState.quests[4].status = 'active';
    questState.trackedId = questState.quests[4].id;

    camera.override = { x: 3045, y: 1500, zoom: 1.0 };
    ui.toggleModal('atlas');
    return null;
  }

  if (shot === 'highlands') {
    // Golden sunset Wind-Skiff crossing at Ambermill Ridge with spinning windmills & discovery toast
    state.dayTime = 0.71; // Rich golden sunset
    state.time = 17.6;
    const skiff = getVehicleById(vehicles, 'skiff_mill');
    if (skiff) {
      skiff.x = 1915;
      skiff.y = 1852;
      skiff.angle = -1.15;
      skiff.vx = 110;
      skiff.vy = -235;
      skiff.speed = 260;
      skiff.sailFill = 0.94;
      player.vehicleId = skiff.id;
      player.x = skiff.x;
      player.y = skiff.y;
      player.facing = skiff.angle;
    }
    player.coins = 215;
    player.shards = 3;
    player.herbs = 4;
    player.relics = 1;
    player.upgrades.gale_sail = true;
    player.biome = 'road';
    player.onRoad = true;

    for (const id of ['sunhearth', 'solspire', 'tidecrest', 'sunken_ruins', 'ambermill']) {
      const lm = getLandmarkById(landmarks, id);
      if (lm) {
        lm.discovered = true;
        lm.activated = id !== 'ambermill';
      }
    }
    questState.quests[0].status = 'done';
    questState.quests[0].progress = 1;
    questState.quests[1].status = 'done';
    questState.quests[1].progress = 1;
    questState.quests[2].status = 'active';
    questState.quests[2].progress = 3;
    questState.trackedId = questState.quests[2].id;

    for (let i = 1; i <= 7; i++) {
      particles.dots.push({
        x: 1915 - Math.cos(-1.15) * (20 + i * 11) + (i % 2 === 0 ? 5 : -5),
        y: 1852 - Math.sin(-1.15) * (20 + i * 11),
        vx: 0,
        vy: 0,
        r: 4 + (i % 3) * 1.6,
        life: 0.7 - i * 0.06,
        maxLife: 0.7,
        color: '#ebdab7',
      });
    }

    camera.override = { x: 1968, y: 1768, zoom: 0.96 };
    ui.showBanner('LANDMARK DISCOVERED', 'Ambermill Ridge', '+45 Coins · +1 Sunshard · Golden Windmill Highlands', 12);
    return null;
  }

  return null;
}
