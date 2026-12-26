// Sunward Reach: main entry point, game loop, world orchestration, interactions, and modal wiring.

import { DAY_LENGTH_SECONDS, PLAYER_CONFIG } from './config.js';
import { dist } from './random.js';
import { createTerrain } from './terrain.js';
import {
  activateLandmark,
  checkLandmarkDiscoveries,
  createLandmarks,
  findInteractableLandmark,
} from './landmarks.js';
import { createWorldProps } from './world.js';
import {
  applyUpgradeStats,
  checkCollectibles,
  createPlayer,
  hasUpgrade,
  updatePlayerOnFoot,
  useMoonherb,
} from './player.js';
import {
  boardVehicle,
  createVehicles,
  exitVehicle,
  findNearestVehicle,
  getVehicleById,
  summonSkiffToPlayer,
  updateVehicles,
} from './vehicles.js';
import {
  buildRouteGraph,
  computeRoutePolyline,
  createQuestState,
  getActiveObjectiveTarget,
  syncQuestProgress,
} from './quests.js';
import { createNpcsAndWildlife, findNearestNpc, updateNpcsAndWildlife } from './npcs.js';
import { createParticles } from './particles.js';
import { createCamera, screenToWorld, triggerCameraShake, updateCamera } from './camera.js';
import { renderWorldScene } from './render-world.js';
import { atlasClickToWorld, renderCompassRibbon, renderMinimap, renderWorldAtlas } from './minimap.js';
import { createAudio } from './audio.js';
import { createInput } from './input.js';
import { clearSavedJourney, hasSavedJourney, loadGameState, saveGameState } from './save.js';
import { createUiController } from './ui.js';
import { applyShotScene, readShotParams } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const minimapCanvas = document.getElementById('minimap-canvas');
const compassCanvas = document.getElementById('compass-canvas');
const atlasCanvas = document.getElementById('atlas-canvas');

const { shot, seed } = readShotParams();

const terrain = createTerrain(seed);
const landmarks = createLandmarks();
const world = createWorldProps(terrain, landmarks, seed);
const player = createPlayer();
const vehicles = createVehicles();
const questState = createQuestState();
const routeGraph = buildRouteGraph(landmarks, terrain);
const { npcs, wildlife } = createNpcsAndWildlife(terrain, seed);
const particles = createParticles();
const camera = createCamera();
const audio = createAudio();

const state = {
  seed,
  terrain,
  landmarks,
  world,
  player,
  vehicles,
  questState,
  npcs,
  wildlife,
  particles,
  camera,
  routePoints: [],
  activeTarget: null,
  activeVehicle: null,
  started: false,
  time: 0,
  dayTime: 0.38, // Start in warm golden morning
  forcedPrompt: null,
};

const ui = createUiController({
  onStartGame(useSave) {
    audio.unlock();
    if (useSave) {
      loadGameState(state);
      applyUpgradeStats(player);
    } else {
      clearSavedJourney();
    }
    state.started = true;
    camera.override = null;
    camera.x = player.x;
    camera.y = player.y;
    ui.showHud();
    audio.playDiscovery();
    ui.showBanner(
      'EXPEDITION BEGINS',
      'Sunward Reach',
      'Follow the golden highway east or board the Wind-Skiff [E]',
      4.2,
    );
  },
  onModalChange(modalName) {
    audio.playUi(Boolean(modalName));
    if (modalName === 'atlas') {
      ui.renderAtlasSidebar(state);
      renderWorldAtlas(atlasCanvas, state);
    } else if (modalName === 'journal') {
      ui.renderJournalModal(state);
    } else if (modalName === 'shop') {
      ui.renderShopModal(state);
    }
  },
  onPlotLandmark(lm) {
    player.customWaypoint = { x: lm.x, y: lm.y, label: lm.name, landmarkId: lm.id };
    refreshRoute();
    ui.renderAtlasSidebar(state);
    renderWorldAtlas(atlasCanvas, state);
    audio.playUi(true);
    ui.showBanner('ROUTE PLOTTED', lm.name, 'Golden route updated on world & minimap', 2.4);
  },
  onBuyUpgrade(upg) {
    if (hasUpgrade(player, upg.id) || player.coins < upg.cost) return;
    player.coins -= upg.cost;
    player.upgrades[upg.id] = true;
    applyUpgradeStats(player);
    audio.playQuestComplete();
    particles.spawnBurst(player.x, player.y, '#ffe082', 18);
    ui.renderShopModal(state);
    saveGameState(state);
    ui.showBanner('GEAR EQUIPPED', upg.name, upg.desc, 3.0);
  },
  onHeal() {
    if (useMoonherb(player, particles, audio)) {
      saveGameState(state);
    }
  },
  onToggleLantern() {
    player.lanternOn = !player.lanternOn;
    audio.playUi(player.lanternOn);
  },
  onRestTime() {
    state.dayTime = (state.dayTime + 0.24) % 1;
    player.hp = player.maxHp;
    player.stamina = player.maxStamina;
    audio.playHeal();
    ui.showBanner('CAMP REST', 'Time Advances', 'Vitals restored · Sky shifts across the Reach', 2.5);
    saveGameState(state);
  },
  onToggleMute() {
    const muted = audio.toggleMute();
    ui.setMuteLabel(muted);
  },
  onSaveNow() {
    saveGameState(state);
    audio.playUi(true);
    ui.showBanner('JOURNAL SAVED', 'Progress Stored', 'Saved locally to your browser', 2.2);
  },
  onResetSave() {
    clearSavedJourney();
    window.location.reload();
  },
});

// Atlas canvas click to drop custom route waypoint anywhere on the continent
atlasCanvas.addEventListener('click', (e) => {
  const pos = atlasClickToWorld(atlasCanvas, e.clientX, e.clientY);
  let matchedLm = null;
  for (const lm of landmarks) {
    if (dist(pos.x, pos.y, lm.x, lm.y) < 180) {
      matchedLm = lm;
      break;
    }
  }
  player.customWaypoint = matchedLm
    ? { x: matchedLm.x, y: matchedLm.y, label: matchedLm.name, landmarkId: matchedLm.id }
    : { x: pos.x, y: pos.y, label: 'Custom Waypoint', landmarkId: null };
  refreshRoute();
  renderWorldAtlas(atlasCanvas, state);
  audio.playUi(true);
});

function refreshRoute() {
  state.activeTarget = getActiveObjectiveTarget(player, questState, landmarks);
  state.routePoints = computeRoutePolyline(player, state.activeTarget, landmarks, routeGraph);
}

function getContextPrompt() {
  if (state.forcedPrompt) return state.forcedPrompt;
  const activeV = getVehicleById(vehicles, player.vehicleId);
  if (activeV) {
    const lmNear = findInteractableLandmark(landmarks, player, 130);
    if (lmNear && !lmNear.activated) {
      return { key: 'E', text: `${lmNear.beaconText} (or dismount)` };
    }
    return { key: 'E', text: activeV.type === 'boat' ? 'Moor & Step Ashore' : 'Dismount Wind-Skiff' };
  }

  const nearVehicle = findNearestVehicle(vehicles, player, PLAYER_CONFIG.interactRadius);
  const nearLandmark = findInteractableLandmark(landmarks, player, 128);
  const nearNpc = findNearestNpc(npcs, player, 88);

  if (nearLandmark && !nearLandmark.activated) {
    return { key: 'E', text: nearLandmark.beaconText };
  }
  if (nearVehicle) {
    return { key: 'E', text: `Board ${nearVehicle.name}` };
  }
  if (nearNpc) {
    return { key: 'E', text: `Speak with ${nearNpc.name}` };
  }
  if (nearLandmark) {
    return { key: 'E', text: `Inspect ${nearLandmark.name}` };
  }
  return null;
}

function handleInteract() {
  audio.unlock();
  if (ui.isDialogueOpen()) {
    ui.closeDialogue();
    return;
  }
  if (ui.getActiveModal()) return;

  const activeV = getVehicleById(vehicles, player.vehicleId);
  const nearLandmark = findInteractableLandmark(landmarks, player, 132);

  if (nearLandmark && !nearLandmark.activated) {
    triggerLandmarkActivation(nearLandmark);
    return;
  }

  if (activeV) {
    const exited = exitVehicle(player, activeV, terrain, audio);
    if (!exited) {
      ui.showBanner('DEEP WATER', 'Sail Closer to Shore', 'Steer near a beach or pier to disembark', 2.3);
    }
    return;
  }

  const nearVehicle = findNearestVehicle(vehicles, player, PLAYER_CONFIG.interactRadius);
  if (nearVehicle) {
    boardVehicle(player, nearVehicle, audio, particles);
    return;
  }

  const nearNpc = findNearestNpc(npcs, player, 90);
  if (nearNpc) {
    const line = nearNpc.talked && nearNpc.lines.length > 1 ? nearNpc.lines[1] : nearNpc.lines[0];
    nearNpc.talked = true;
    ui.showDialogue(nearNpc.name, nearNpc.role, line);
    audio.playUi(true);
    return;
  }

  if (nearLandmark) {
    triggerLandmarkActivation(nearLandmark);
  }
}

function triggerLandmarkActivation(lm) {
  activateLandmark(lm, player, {
    onActivate(activatedLm) {
      particles.spawnRing(activatedLm.x, activatedLm.y, '#ffe58f', 165);
      particles.spawnBurst(activatedLm.x, activatedLm.y - 25, activatedLm.color, 26);
      triggerCameraShake(camera, 7, 0.34);
      audio.playDiscovery();
      ui.showBanner('BEACON AWAKENED', activatedLm.name, `+20 Coins · ${activatedLm.lore}`, 4.0);
    },
    onRevisit(visitedLm) {
      ui.showDialogue(visitedLm.name, visitedLm.subtitle, visitedLm.lore);
      audio.playUi(true);
    },
  });
  checkQuestsAndSave();
}

function checkQuestsAndSave() {
  syncQuestProgress(questState, player, landmarks, {
    onComplete(doneQuest, nextQuest) {
      particles.spawnRing(player.x, player.y, '#7ee9db', 150);
      audio.playQuestComplete();
      const sub = nextQuest
        ? `+${doneQuest.rewardCoins}g · Next: ${nextQuest.title}`
        : `+${doneQuest.rewardCoins}g · All Sunward Reach Expeditions Complete!`;
      ui.showBanner('QUEST COMPLETE', doneQuest.title, sub, 4.5);
    },
  });
  refreshRoute();
  saveGameState(state);
}

const input = createInput(canvas, {
  onKey(code, key) {
    if (!state.started) {
      if (code === 'Enter' || code === 'Space') {
        document.getElementById('btn-play').click();
      }
      return;
    }
    audio.unlock();

    if (code === 'Escape') {
      ui.closeDialogue();
      ui.closeModals();
      return;
    }
    if (code === 'KeyE') {
      handleInteract();
    } else if (code === 'KeyM') {
      ui.toggleModal('atlas');
    } else if (code === 'KeyJ') {
      ui.toggleModal('journal');
    } else if (code === 'KeyB') {
      ui.toggleModal('shop');
    } else if (code === 'KeyH') {
      if (useMoonherb(player, particles, audio)) saveGameState(state);
    } else if (code === 'KeyL') {
      player.lanternOn = !player.lanternOn;
      audio.playUi(player.lanternOn);
    } else if (code === 'KeyT') {
      state.dayTime = (state.dayTime + 0.24) % 1;
      player.hp = player.maxHp;
      player.stamina = player.maxStamina;
      audio.playHeal();
      ui.showBanner('CAMP REST', 'Time Advances', 'Vitals restored · Sky shifts across the Reach', 2.4);
    } else if (code === 'KeyV') {
      ui.setMuteLabel(audio.toggleMute());
    } else if (code === 'KeyR' && hasUpgrade(player, 'whistle')) {
      summonSkiffToPlayer(vehicles, player, terrain, particles, audio);
    } else if (key === '?' || code === 'Slash') {
      ui.toggleModal('help');
    }
  },
  onCanvasClick(mx, my) {
    if (!state.started || ui.getActiveModal()) return;
    audio.unlock();
    if (ui.isDialogueOpen()) {
      ui.closeDialogue();
      return;
    }
    const worldPos = screenToWorld(camera, canvas.clientWidth, canvas.clientHeight, mx, my);
    player.facing = Math.atan2(worldPos.y - player.y, worldPos.x - player.x);
    if (dist(worldPos.x, worldPos.y, player.x, player.y) < 120) {
      handleInteract();
    }
  },
});

function resizeCanvas() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = window.innerWidth;
  const h = window.innerHeight;
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resizeCanvas);
resizeCanvas();

// Initialize either deterministic screenshot scene or interactive title screen
if (shot) {
  state.forcedPrompt = applyShotScene(shot, state, ui);
  refreshRoute();
  if (ui.getActiveModal() === 'atlas') {
    ui.renderAtlasSidebar(state);
    renderWorldAtlas(atlasCanvas, state);
  }
} else {
  ui.showTitle(hasSavedJourney());
  refreshRoute();
}

let lastNow = performance.now();
let routeRefreshTimer = 0;

function frame(now) {
  const dt = Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
  lastNow = now;

  if (!shot) {
    state.time += dt;
    if (state.started && !ui.getActiveModal()) {
      state.dayTime = (state.dayTime + dt / DAY_LENGTH_SECONDS) % 1;
      state.activeVehicle = getVehicleById(vehicles, player.vehicleId);

      if (!ui.isDialogueOpen()) {
        if (state.activeVehicle) {
          updateVehicles(vehicles, player, input, terrain, world, particles, audio, dt);
        } else {
          updatePlayerOnFoot(player, input, terrain, world, particles, audio, dt);
          updateVehicles(vehicles, player, input, terrain, world, particles, audio, dt);
        }
      }

      checkCollectibles(player, world, particles, audio, {
        onCollect() {
          checkQuestsAndSave();
        },
      });

      checkLandmarkDiscoveries(landmarks, player, {
        onDiscover(lm) {
          particles.spawnRing(lm.x, lm.y, '#ffe58f', 150);
          particles.spawnBurst(lm.x, lm.y - 24, lm.color, 22);
          triggerCameraShake(camera, 5.5, 0.28);
          audio.playDiscovery();
          ui.showBanner(
            'LANDMARK DISCOVERED',
            lm.name,
            `+${lm.rewardCoins} Coins${lm.rewardShards ? ` · +${lm.rewardShards} Sunshard` : ''} · ${lm.subtitle}`,
            4.2,
          );
          if (player.customWaypoint && player.customWaypoint.landmarkId === lm.id) {
            player.customWaypoint = null;
          }
          checkQuestsAndSave();
        },
      });

      if (player.customWaypoint && dist(player.x, player.y, player.customWaypoint.x, player.customWaypoint.y) < 85) {
        player.customWaypoint = null;
        refreshRoute();
      }

      updateNpcsAndWildlife(npcs, wildlife, player, terrain, dt);
      particles.update(dt);
      updateCamera(camera, player, state.activeVehicle, dt);

      routeRefreshTimer -= dt;
      if (routeRefreshTimer <= 0) {
        routeRefreshTimer = 0.35;
        refreshRoute();
      }
    } else if (!state.started) {
      // Live scenic flyover behind Title Screen
      const orbit = state.time * 0.14;
      camera.override = {
        x: 2560 + Math.cos(orbit) * 640,
        y: 2580 + Math.sin(orbit * 0.8) * 520,
        zoom: 0.92,
      };
      updateCamera(camera, player, null, dt);
      updateNpcsAndWildlife(npcs, wildlife, player, terrain, dt);
      particles.update(dt);
    }
  } else {
    state.activeVehicle = getVehicleById(vehicles, player.vehicleId);
    updateCamera(camera, player, state.activeVehicle, dt);
  }

  // Render live 2.5D open world
  renderWorldScene(ctx, state, canvas.clientWidth, canvas.clientHeight);

  // Render live HUD, Minimap, Horizon Compass, and Atlas if open
  if (state.started) {
    renderMinimap(minimapCanvas, state);
    renderCompassRibbon(compassCanvas, state);
    if (ui.getActiveModal() === 'atlas') {
      renderWorldAtlas(atlasCanvas, state);
    }
    ui.updateHud(state, getContextPrompt(), shot ? 0 : dt);
  }

  window.__sunwardReady = true;
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
