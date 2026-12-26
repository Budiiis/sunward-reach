// LocalStorage save and load system for player state, discovered landmarks, quests, vehicles, and upgrades.

const SAVE_KEY = 'sunward_reach_save_v1';

export function hasSavedJourney() {
  try {
    return Boolean(window.localStorage.getItem(SAVE_KEY));
  } catch {
    return false;
  }
}

export function saveGameState(state) {
  try {
    const payload = {
      version: 1,
      dayTime: state.dayTime,
      player: {
        x: state.player.x,
        y: state.player.y,
        facing: state.player.facing,
        hp: state.player.hp,
        stamina: state.player.stamina,
        coins: state.player.coins,
        shards: state.player.shards,
        herbs: state.player.herbs,
        relics: state.player.relics,
        lanternOn: state.player.lanternOn,
        vehicleId: state.player.vehicleId,
        upgrades: state.player.upgrades,
        customWaypoint: state.player.customWaypoint,
      },
      vehicles: state.vehicles.map((v) => ({ id: v.id, x: v.x, y: v.y, angle: v.angle })),
      landmarks: state.landmarks.map((l) => ({ id: l.id, discovered: l.discovered, activated: l.activated })),
      quests: state.questState.quests.map((q) => ({ id: q.id, status: q.status, progress: q.progress })),
      trackedId: state.questState.trackedId,
      collectedIds: state.world.collectibles.filter((c) => c.collected).map((c) => c.id),
    };
    window.localStorage.setItem(SAVE_KEY, JSON.stringify(payload));
    return true;
  } catch {
    return false;
  }
}

export function loadGameState(state) {
  try {
    const raw = window.localStorage.getItem(SAVE_KEY);
    if (!raw) return false;
    const data = JSON.parse(raw);
    if (!data || data.version !== 1) return false;

    if (typeof data.dayTime === 'number') state.dayTime = data.dayTime;
    if (data.player) {
      Object.assign(state.player, data.player);
      state.player.scarfPoints = Array.from({ length: 5 }, () => ({ x: state.player.x, y: state.player.y }));
    }
    if (Array.isArray(data.vehicles)) {
      for (const saved of data.vehicles) {
        const v = state.vehicles.find((item) => item.id === saved.id);
        if (v) {
          v.x = saved.x;
          v.y = saved.y;
          v.angle = saved.angle;
        }
      }
    }
    if (Array.isArray(data.landmarks)) {
      for (const saved of data.landmarks) {
        const lm = state.landmarks.find((item) => item.id === saved.id);
        if (lm) {
          lm.discovered = Boolean(saved.discovered);
          lm.activated = Boolean(saved.activated);
        }
      }
    }
    if (Array.isArray(data.quests)) {
      for (const saved of data.quests) {
        const q = state.questState.quests.find((item) => item.id === saved.id);
        if (q) {
          q.status = saved.status;
          q.progress = saved.progress;
        }
      }
    }
    if (data.trackedId) state.questState.trackedId = data.trackedId;
    if (Array.isArray(data.collectedIds)) {
      const done = new Set(data.collectedIds);
      for (const c of state.world.collectibles) {
        c.collected = done.has(c.id);
      }
    }
    return true;
  } catch {
    return false;
  }
}

export function clearSavedJourney() {
  try {
    window.localStorage.removeItem(SAVE_KEY);
  } catch {
    // Ignore storage errors in restricted environments
  }
}
