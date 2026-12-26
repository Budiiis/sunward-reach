// Chained quest system, live objective progression, and road-network shortest-path route planner.

import { QUEST_CATALOG, ROAD_NETWORK, SEA_ROUTES } from './config.js';
import { dist } from './random.js';
import { getLandmarkById } from './landmarks.js';

export function createQuestState() {
  return {
    quests: QUEST_CATALOG.map((q, idx) => ({
      ...q,
      status: idx === 0 ? 'active' : 'locked',
      progress: 0,
    })),
    trackedId: QUEST_CATALOG[0].id,
  };
}

export function getTrackedQuest(questState) {
  return questState.quests.find((q) => q.id === questState.trackedId && q.status === 'active')
    || questState.quests.find((q) => q.status === 'active')
    || null;
}

export function syncQuestProgress(questState, player, landmarks, callbacks) {
  for (let i = 0; i < questState.quests.length; i++) {
    const q = questState.quests[i];
    if (q.status !== 'active') continue;
    const lm = getLandmarkById(landmarks, q.targetLandmark);
    let done = false;

    if (q.type === 'activate_landmark') {
      q.progress = lm && lm.activated ? 1 : 0;
      done = q.progress >= 1;
    } else if (q.type === 'shards_and_landmark') {
      q.progress = Math.min(q.targetCount, player.shards);
      done = player.shards >= q.targetCount && Boolean(lm?.activated);
    } else if (q.type === 'herbs_and_landmark') {
      q.progress = Math.min(q.targetCount, player.herbs);
      done = player.herbs >= q.targetCount && Boolean(lm?.activated);
    }

    if (done) {
      q.status = 'done';
      player.coins += q.rewardCoins;
      player.shards += q.rewardShards;
      player.relics += q.rewardRelics;

      // Unlock next quest in chain
      const next = questState.quests.find((item) => item.status === 'locked');
      if (next) {
        next.status = 'active';
        questState.trackedId = next.id;
      }
      if (callbacks?.onComplete) callbacks.onComplete(q, next || null);
    }
  }
}

export function buildRouteGraph(landmarks, terrain) {
  const byId = new Map(landmarks.map((l) => [l.id, l]));
  const adj = new Map();
  for (const lm of landmarks) adj.set(lm.id, []);

  function addEdge(fromId, toId, points, isSea) {
    let length = 0;
    for (let i = 0; i < points.length - 1; i++) {
      length += dist(points[i][0], points[i][1], points[i + 1][0], points[i + 1][1]);
    }
    adj.get(fromId).push({ to: toId, weight: length, points, isSea });
    adj.get(toId).push({ to: fromId, weight: length, points: [...points].reverse(), isSea });
  }

  for (const spline of terrain.roadSplines) {
    addEdge(spline.from, spline.to, spline.points, false);
  }

  for (const sea of SEA_ROUTES) {
    const a = byId.get(sea.from);
    const b = byId.get(sea.to);
    const pts = [[a.x, a.y], ...sea.via, [b.x, b.y]];
    addEdge(sea.from, sea.to, pts, true);
  }

  return adj;
}

/** Computes a smooth road- and sea-guided waypoint polyline from the player to the active target. */
export function computeRoutePolyline(player, target, landmarks, routeGraph) {
  if (!target) return [];
  const directDist = dist(player.x, player.y, target.x, target.y);
  if (directDist < 420 && !target.landmarkId) {
    return [[player.x, player.y], [target.x, target.y]];
  }

  // Find closest landmark to start & target
  let startLm = landmarks[0];
  let bestStart = Infinity;
  let endLm = target.landmarkId ? getLandmarkById(landmarks, target.landmarkId) : landmarks[0];
  let bestEnd = Infinity;

  for (const lm of landmarks) {
    const ds = dist(player.x, player.y, lm.x, lm.y);
    if (ds < bestStart) {
      bestStart = ds;
      startLm = lm;
    }
    if (!target.landmarkId) {
      const de = dist(target.x, target.y, lm.x, lm.y);
      if (de < bestEnd) {
        bestEnd = de;
        endLm = lm;
      }
    }
  }

  if (!endLm || startLm.id === endLm.id) {
    return [[player.x, player.y], [target.x, target.y]];
  }

  // Dijkstra across landmark road/sea network
  const cost = new Map([[startLm.id, 0]]);
  const prev = new Map();
  const visited = new Set();

  while (visited.size < landmarks.length) {
    let cur = null;
    let curCost = Infinity;
    for (const [id, c] of cost.entries()) {
      if (!visited.has(id) && c < curCost) {
        cur = id;
        curCost = c;
      }
    }
    if (!cur || cur === endLm.id) break;
    visited.add(cur);

    for (const edge of routeGraph.get(cur) || []) {
      const nextCost = curCost + edge.weight;
      if (nextCost < (cost.get(edge.to) ?? Infinity)) {
        cost.set(edge.to, nextCost);
        prev.set(edge.to, { from: cur, edge });
      }
    }
  }

  if (!prev.has(endLm.id)) {
    return [[player.x, player.y], [target.x, target.y]];
  }

  // Reconstruct full spline chain
  const segments = [];
  let walk = endLm.id;
  while (walk !== startLm.id) {
    const step = prev.get(walk);
    segments.push(step.edge.points);
    walk = step.from;
  }
  segments.reverse();

  const fullPath = [];
  for (const seg of segments) {
    for (const pt of seg) fullPath.push(pt);
  }

  // Trim prefix behind the player so the route smoothly begins at the player's closest road point
  let closestIdx = 0;
  let closestD = Infinity;
  for (let i = 0; i < fullPath.length; i++) {
    const d = dist(player.x, player.y, fullPath[i][0], fullPath[i][1]);
    if (d < closestD) {
      closestD = d;
      closestIdx = i;
    }
  }

  const trimmed = [[player.x, player.y], ...fullPath.slice(closestIdx)];
  if (!target.landmarkId) trimmed.push([target.x, target.y]);
  return trimmed;
}

export function getActiveObjectiveTarget(player, questState, landmarks) {
  if (player.customWaypoint) {
    return {
      x: player.customWaypoint.x,
      y: player.customWaypoint.y,
      label: player.customWaypoint.label || 'Custom Waypoint',
      landmarkId: player.customWaypoint.landmarkId || null,
      isCustom: true,
    };
  }
  const q = getTrackedQuest(questState);
  if (!q) return null;
  const lm = getLandmarkById(landmarks, q.targetLandmark);
  if (!lm) return null;
  return {
    x: lm.x,
    y: lm.y,
    label: lm.name,
    landmarkId: lm.id,
    isCustom: false,
  };
}
