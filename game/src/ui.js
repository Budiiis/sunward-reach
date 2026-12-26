// HUD updates, discovery banners, dialogue box, Quest Journal, Outfitter Bazaar, and World Atlas sidebar.

import { BIOMES, UPGRADE_CATALOG } from './config.js';
import { dist } from './random.js';
import { cardinalDirection, formatDistanceMeters } from './landmarks.js';
import { getTrackedQuest } from './quests.js';
import { hasUpgrade } from './player.js';

export function createUiController(handlers) {
  const els = {
    hud: document.getElementById('hud'),
    titleScreen: document.getElementById('title-screen'),
    btnPlay: document.getElementById('btn-play'),
    btnContinue: document.getElementById('btn-continue'),
    hudBiome: document.getElementById('hud-biome'),
    hudTime: document.getElementById('hud-time'),
    barHp: document.getElementById('bar-hp'),
    barStamina: document.getElementById('bar-stamina'),
    resCoins: document.getElementById('res-coins'),
    resShards: document.getElementById('res-shards'),
    resHerbs: document.getElementById('res-herbs'),
    resLandmarks: document.getElementById('res-landmarks'),
    questCategory: document.getElementById('quest-category'),
    questDistance: document.getElementById('quest-distance'),
    questTitle: document.getElementById('quest-title'),
    questObjective: document.getElementById('quest-objective'),
    questProgress: document.getElementById('quest-progress'),
    questReward: document.getElementById('quest-reward'),
    modePill: document.getElementById('mode-pill'),
    bannerToast: document.getElementById('banner-toast'),
    bannerEyebrow: document.getElementById('banner-eyebrow'),
    bannerTitle: document.getElementById('banner-title'),
    bannerSub: document.getElementById('banner-sub'),
    interactPill: document.getElementById('interact-pill'),
    interactKey: document.getElementById('interact-key'),
    interactText: document.getElementById('interact-text'),
    dialogueBox: document.getElementById('dialogue-box'),
    dialogueSpeaker: document.getElementById('dialogue-speaker'),
    dialogueRole: document.getElementById('dialogue-role'),
    dialogueBody: document.getElementById('dialogue-body'),
    btnDialogueClose: document.getElementById('btn-dialogue-close'),
    modalAtlas: document.getElementById('modal-atlas'),
    modalJournal: document.getElementById('modal-journal'),
    modalShop: document.getElementById('modal-shop'),
    modalHelp: document.getElementById('modal-help'),
    atlasDiscCount: document.getElementById('atlas-disc-count'),
    atlasLandmarkList: document.getElementById('atlas-landmark-list'),
    journalList: document.getElementById('journal-list'),
    shopCoins: document.getElementById('shop-coins'),
    shopUpgradeList: document.getElementById('shop-upgrade-list'),
    satchelGrid: document.getElementById('satchel-grid'),
    btnAudio: document.getElementById('btn-audio'),
    btnLantern: document.getElementById('btn-lantern'),
    status: document.getElementById('status'),
  };

  let bannerTimer = 0;
  let activeModal = null;
  let dialogueOpen = false;

  // Bind buttons
  els.btnPlay.addEventListener('click', () => handlers.onStartGame(false));
  els.btnContinue.addEventListener('click', () => handlers.onStartGame(true));
  els.btnDialogueClose.addEventListener('click', () => closeDialogue());

  document.getElementById('btn-open-map').addEventListener('click', () => toggleModal('atlas'));
  document.getElementById('minimap-canvas').addEventListener('click', () => toggleModal('atlas'));
  document.getElementById('btn-atlas').addEventListener('click', () => toggleModal('atlas'));
  document.getElementById('btn-journal').addEventListener('click', () => toggleModal('journal'));
  document.getElementById('btn-shop').addEventListener('click', () => toggleModal('shop'));
  document.getElementById('btn-help').addEventListener('click', () => toggleModal('help'));
  document.getElementById('btn-heal').addEventListener('click', () => handlers.onHeal());
  document.getElementById('btn-lantern').addEventListener('click', () => handlers.onToggleLantern());
  document.getElementById('btn-time').addEventListener('click', () => handlers.onRestTime());
  document.getElementById('btn-audio').addEventListener('click', () => handlers.onToggleMute());
  document.getElementById('btn-save-now').addEventListener('click', () => handlers.onSaveNow());
  document.getElementById('btn-reset-save').addEventListener('click', () => handlers.onResetSave());

  document.querySelectorAll('[data-close]').forEach((btn) => {
    btn.addEventListener('click', () => closeModals());
  });

  function showTitle(hasSave) {
    els.titleScreen.classList.remove('hidden');
    els.hud.classList.add('hidden');
    els.btnContinue.classList.toggle('hidden', !hasSave);
  }

  function showHud() {
    els.titleScreen.classList.add('hidden');
    els.hud.classList.remove('hidden');
  }

  function showBanner(eyebrow, title, sub, duration = 3.6) {
    els.bannerEyebrow.textContent = eyebrow;
    els.bannerTitle.textContent = title;
    els.bannerSub.textContent = sub;
    els.bannerToast.classList.remove('hidden');
    bannerTimer = duration;
    els.status.textContent = `${eyebrow}: ${title}. ${sub}`;
  }

  function showDialogue(speaker, role, text) {
    dialogueOpen = true;
    els.dialogueSpeaker.textContent = speaker;
    els.dialogueRole.textContent = role;
    els.dialogueBody.textContent = text;
    els.dialogueBox.classList.remove('hidden');
  }

  function closeDialogue() {
    dialogueOpen = false;
    els.dialogueBox.classList.add('hidden');
  }

  function toggleModal(name) {
    if (activeModal === name) {
      closeModals();
      return;
    }
    closeDialogue();
    closeModals();
    activeModal = name;
    if (name === 'atlas') els.modalAtlas.classList.remove('hidden');
    if (name === 'journal') els.modalJournal.classList.remove('hidden');
    if (name === 'shop') els.modalShop.classList.remove('hidden');
    if (name === 'help') els.modalHelp.classList.remove('hidden');
    handlers.onModalChange(name);
  }

  function closeModals() {
    activeModal = null;
    els.modalAtlas.classList.add('hidden');
    els.modalJournal.classList.add('hidden');
    els.modalShop.classList.add('hidden');
    els.modalHelp.classList.add('hidden');
    handlers.onModalChange(null);
  }

  function formatDayClock(dayTime) {
    const totalHours = (dayTime * 24) % 24;
    const hh = Math.floor(totalHours);
    const mm = Math.floor((totalHours - hh) * 60);
    const phase = hh >= 6 && hh < 10
      ? 'Golden'
      : hh >= 10 && hh < 16
        ? 'Sunlit'
        : hh >= 16 && hh < 20
          ? 'Sunset'
          : 'Starlight';
    return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')} · ${phase}`;
  }

  function updateHud(state, prompt, dt) {
    const { player, landmarks, questState, activeTarget, activeVehicle, dayTime } = state;

    if (bannerTimer > 0) {
      bannerTimer -= dt;
      if (bannerTimer <= 0) els.bannerToast.classList.add('hidden');
    }

    els.hudBiome.textContent = BIOMES[player.biome]?.name || 'Sunward Reach';
    els.hudTime.textContent = formatDayClock(dayTime);
    els.barHp.style.width = `${Math.round((player.hp / player.maxHp) * 100)}%`;
    els.barStamina.style.width = `${Math.round((player.stamina / player.maxStamina) * 100)}%`;

    els.resCoins.textContent = String(player.coins);
    els.resShards.textContent = String(player.shards);
    els.resHerbs.textContent = String(player.herbs);
    const discCount = landmarks.filter((l) => l.discovered).length;
    els.resLandmarks.textContent = `${discCount}/${landmarks.length}`;

    if (activeVehicle) {
      const bonus = activeVehicle.type === 'boat' ? 'Azure Sound Sail' : player.onRoad ? 'Highway Speed Bonus' : 'Off-Road';
      els.modePill.textContent = `${activeVehicle.name} · ${bonus}`;
    } else if (player.onRoad) {
      els.modePill.textContent = 'On Foot · Cobbled Road (+24%)';
    } else {
      els.modePill.textContent = `On Foot · ${BIOMES[player.biome]?.name || 'Wilds'}`;
    }

    const q = getTrackedQuest(questState);
    if (q) {
      els.questCategory.textContent = player.customWaypoint ? 'WAYPOINT + QUEST' : 'ACTIVE QUEST';
      els.questTitle.textContent = q.title;
      els.questObjective.textContent = q.objective;
      els.questProgress.textContent = `${q.progress} / ${q.targetCount}`;
      els.questReward.textContent = `Reward: ${q.rewardCoins}g · ${q.rewardShards} Shards`;
    } else {
      els.questCategory.textContent = 'EXPEDITION COMPLETE';
      els.questTitle.textContent = 'Master of Sunward Reach';
      els.questObjective.textContent = 'All 6 beacons and relics awakened! Continue roaming freely.';
      els.questProgress.textContent = '6 / 6';
      els.questReward.textContent = 'Crown Earned';
    }

    if (activeTarget) {
      const d = dist(player.x, player.y, activeTarget.x, activeTarget.y);
      const dir = cardinalDirection(activeTarget.x - player.x, activeTarget.y - player.y);
      els.questDistance.textContent = `${formatDistanceMeters(d)} ${dir}`;
    } else {
      els.questDistance.textContent = 'Open Roam';
    }

    if (prompt && !dialogueOpen && !activeModal) {
      els.interactKey.textContent = prompt.key || 'E';
      els.interactText.textContent = prompt.text;
      els.interactPill.classList.remove('hidden');
    } else {
      els.interactPill.classList.add('hidden');
    }

    els.btnLantern.classList.toggle('active', player.lanternOn);
  }

  function renderAtlasSidebar(state) {
    const { landmarks, player } = state;
    const discCount = landmarks.filter((l) => l.discovered).length;
    els.atlasDiscCount.textContent = `${discCount}/${landmarks.length}`;
    els.atlasLandmarkList.innerHTML = '';

    for (const lm of landmarks) {
      const d = dist(player.x, player.y, lm.x, lm.y);
      const revealed = lm.discovered || hasUpgrade(player, 'spyglass');
      const div = document.createElement('div');
      div.className = `lm-item ${lm.discovered ? 'discovered' : ''}`;
      div.innerHTML = `
        <div class="lm-item-top">
          <span>${lm.icon} ${revealed ? lm.name : 'Uncharted Landmark'}</span>
          <span>${formatDistanceMeters(d)}</span>
        </div>
        <div class="lm-item-sub">${lm.activated ? 'Beacon Awakened' : lm.discovered ? lm.subtitle : 'Click to plot route'}</div>
      `;
      div.addEventListener('click', () => handlers.onPlotLandmark(lm));
      els.atlasLandmarkList.appendChild(div);
    }
  }

  function renderJournalModal(state) {
    const { questState } = state;
    els.journalList.innerHTML = '';
    for (const q of questState.quests) {
      const row = document.createElement('div');
      row.className = `q-row ${q.status}`;
      const badgeLabel = q.status === 'active' ? 'Active' : q.status === 'done' ? 'Completed' : 'Upcoming';
      row.innerHTML = `
        <div class="q-row-head">
          <span class="q-row-title">${q.title}</span>
          <span class="q-badge ${q.status}">${badgeLabel}</span>
        </div>
        <p class="q-row-desc">${q.objective}</p>
        <div class="quest-footer">
          <span class="quest-progress">Progress: ${q.status === 'done' ? q.targetCount : q.progress} / ${q.targetCount}</span>
          <span class="quest-reward">Reward: ${q.rewardCoins} Coins · ${q.rewardShards} Sunshards${q.rewardRelics ? ` · ${q.rewardRelics} Relic` : ''}</span>
        </div>
      `;
      els.journalList.appendChild(row);
    }
  }

  function renderShopModal(state) {
    const { player, landmarks } = state;
    els.shopCoins.textContent = String(player.coins);
    els.shopUpgradeList.innerHTML = '';

    for (const upg of UPGRADE_CATALOG) {
      const owned = hasUpgrade(player, upg.id);
      const card = document.createElement('div');
      card.className = `upg-card ${owned ? 'owned' : ''}`;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'action-btn';
      btn.textContent = owned ? 'Equipped' : `Buy ${upg.cost}g`;
      btn.disabled = owned || player.coins < upg.cost;
      btn.addEventListener('click', () => handlers.onBuyUpgrade(upg));

      const info = document.createElement('div');
      info.innerHTML = `<div class="upg-name">${upg.name}</div><div class="upg-desc">${upg.desc}</div>`;
      card.append(info, btn);
      els.shopUpgradeList.appendChild(card);
    }

    const discCount = landmarks.filter((l) => l.discovered).length;
    const actCount = landmarks.filter((l) => l.activated).length;
    els.satchelGrid.innerHTML = `
      <div class="satchel-item"><div class="satchel-val">${player.shards}</div><div class="satchel-lbl">Sunshards</div></div>
      <div class="satchel-item"><div class="satchel-val">${player.herbs}</div><div class="satchel-lbl">Moonherbs (H)</div></div>
      <div class="satchel-item"><div class="satchel-val">${player.relics}</div><div class="satchel-lbl">Ancient Relics</div></div>
      <div class="satchel-item"><div class="satchel-val">${actCount}/${landmarks.length}</div><div class="satchel-lbl">Beacons Lit (${discCount} Found)</div></div>
    `;
  }

  function setMuteLabel(muted) {
    els.btnAudio.innerHTML = `<kbd>V</kbd> Sound: ${muted ? 'Off' : 'On'}`;
  }

  return {
    showTitle,
    showHud,
    showBanner,
    showDialogue,
    closeDialogue,
    toggleModal,
    closeModals,
    updateHud,
    renderAtlasSidebar,
    renderJournalModal,
    renderShopModal,
    setMuteLabel,
    getActiveModal: () => activeModal,
    isDialogueOpen: () => dialogueOpen,
  };
}
