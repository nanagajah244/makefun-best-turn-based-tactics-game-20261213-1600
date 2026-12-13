// main.js — Lantern Wardens game state, input and turn flow.
// Player phase: select a warden, move on blue tiles, preview a shot on a
// raider in red range, confirm or cancel. Enemy phase: raiders act one by
// one with a readable pause between each. Win by defeating every raider;
// lose if the wardens fall or the lantern shrine's light goes out.

import { MAPS, TERRAIN, terrainCodeAt } from './maps.js';
import { makeUnit, resetUnitIds } from './units.js';
import { makeRng, reachableTiles, pathTo, attackTiles, inAttackRange, unitAt, manhattan, key } from './board.js';
import { previewAttack, resolveAttack, resolveHeal } from './combat.js';
import { planRaiderTurn } from './ai.js';
import { drawBoard, TILE } from './render.js';
import { sfx, setMuted, isMuted } from './audio.js';

const canvas = document.getElementById('board');
const ctx = canvas.getContext('2d');
const el = (id) => document.getElementById(id);

const params = new URLSearchParams(location.search);
const state = {
  mode: 'start', // start | player | enemy | over
  mapIndex: Math.min(MAPS.length - 1, Math.max(0, Number(params.get('map') || 0))),
  difficulty: 'standard',
  seed: Number(params.get('seed') || 20261213),
  map: null, units: [], shrine: null, rng: null, turn: 1,
  selected: null, reachable: null, attack: null, preview: null,
  movedFrom: null, hover: null, cursor: { x: 2, y: 3 }, path: null,
  floaters: [], shake: 0, overview: false, logLines: [],
};

function log(line) {
  state.logLines.push(line);
  if (state.logLines.length > 60) state.logLines.shift();
  const list = el('log');
  list.innerHTML = state.logLines.slice(-7).map((l) => '<li>' + l + '</li>').join('');
  list.scrollTop = list.scrollHeight;
}

function addFloater(unit, text, color) {
  state.floaters.push({ x: unit.x, y: unit.y, text, color, life: 1.5, rise: 0 });
}

const hooks = {
  onHit(unit, isCrit) {
    state.shake = isCrit ? 1 : 0.55;
    if (isCrit) sfx.crit(); else sfx.hit();
  },
  onMiss() { sfx.miss(); },
};

function applyEvents(events) {
  for (const event of events) {
    log(event.log);
    const color = event.kind === 'miss' ? '#cfd8c9'
      : event.kind === 'heal' ? '#69d66f'
      : event.kind === 'crit' || event.kind === 'ko' ? '#ff8a80' : '#ffd66e';
    addFloater(event.unit, event.text, color);
  }
}

function setupBattle() {
  resetUnitIds();
  state.map = MAPS[state.mapIndex];
  state.rng = makeRng(state.seed);
  state.turn = 1;
  state.units = [
    ...state.map.wardens.map(([c, x, y]) => makeUnit(c, x, y, state.difficulty)),
    ...state.map.raiders.map(([c, x, y]) => makeUnit(c, x, y, state.difficulty)),
  ];
  state.shrine = {
    isShrine: true, name: 'Lantern Shrine', side: 'warden',
    x: state.map.shrine.x, y: state.map.shrine.y,
    hp: state.map.shrine.hp, maxHp: state.map.shrine.hp, alive: true,
  };
  state.selected = null;
  state.preview = null;
  state.reachable = null;
  state.attack = null;
  state.movedFrom = null;
  state.path = null;
  state.floaters = [];
  state.logLines = [];
  el('log').innerHTML = '';
  log(state.map.name + ' — raiders are coming up the causeway. Seed ' + state.seed + '.');
  log('Select a warden: blue is movement, red is attack range.');
  updateUi();
}

function wardens() { return state.units.filter((u) => u.side === 'warden'); }
function raiders() { return state.units.filter((u) => u.side === 'raider'); }

function refreshOverlays() {
  const unit = state.selected;
  if (!unit) { state.reachable = null; state.attack = null; state.path = null; return; }
  state.reachable = unit.moved
    ? new Map([[key(unit.x, unit.y), { x: unit.x, y: unit.y, cost: 0, from: null }]])
    : reachableTiles(state.map, state.units, unit);
  state.attack = attackTiles(state.map, unit);
}

function selectUnit(unit) {
  state.selected = unit;
  state.preview = null;
  state.movedFrom = unit.moved ? state.movedFrom : null;
  state.cursor = { x: unit.x, y: unit.y };
  refreshOverlays();
  sfx.select();
  updateUi();
}

function clearSelection() {
  state.selected = null;
  state.preview = null;
  state.movedFrom = null;
  refreshOverlays();
  updateUi();
}

function finishUnitAction(unit) {
  unit.acted = true;
  state.preview = null;
  state.movedFrom = null;
  if (checkEnd()) return;
  const next = wardens().find((u) => u.alive && !u.acted);
  if (next) selectUnit(next);
  else {
    clearSelection();
    log('All wardens have acted. End the turn (E) when ready.');
  }
  updateUi();
}

function openAttackPreview(attacker, defender) {
  state.path = null;
  state.preview = { kind: 'attack', forecast: previewAttack(state, attacker, defender) };
  state.cursor = { x: defender.x, y: defender.y };
  updateUi();
}

function openHealPreview(mender, ally) {
  state.path = null;
  state.preview = {
    kind: 'heal', mender, ally,
    amount: Math.min(mender.healAmount, ally.maxHp - ally.hp),
  };
  state.cursor = { x: ally.x, y: ally.y };
  updateUi();
}

function confirmPreview() {
  if (!state.preview || state.mode !== 'player') return;
  const preview = state.preview;
  state.preview = null;
  if (preview.kind === 'heal') {
    applyEvents([resolveHeal(state, preview.mender, preview.ally)]);
    sfx.heal();
    finishUnitAction(preview.mender);
  } else {
    const { attacker, defender } = preview.forecast;
    applyEvents(resolveAttack(state, attacker, defender, hooks));
    finishUnitAction(attacker);
  }
  updateUi();
}

function clickTile(x, y) {
  state.cursor = { x, y };
  if (state.mode !== 'player' || state.preview) { updateUi(); return; }
  const clicked = unitAt(state.units, x, y);
  const selected = state.selected;

  if (clicked && clicked.side === 'warden') {
    if (selected && selected.classId === 'mender' && clicked.id !== selected.id
        && clicked.hp < clicked.maxHp
        && manhattan(selected.x, selected.y, clicked.x, clicked.y) <= selected.healRange) {
      openHealPreview(selected, clicked);
      return;
    }
    if (!clicked.acted) { selectUnit(clicked); return; }
    inspect(clicked);
    return;
  }

  if (clicked && clicked.side === 'raider') {
    if (selected && inAttackRange(state.map, selected, clicked.x, clicked.y)) {
      openAttackPreview(selected, clicked);
    } else {
      inspect(clicked);
      if (selected) log(clicked.name + ' is out of ' + selected.name + "'s range from here.");
    }
    updateUi();
    return;
  }

  if (x === state.shrine.x && y === state.shrine.y && !clicked) {
    el('unit-card-title').textContent = '🏮 Lantern Shrine — ' + state.shrine.hp + '/' + state.shrine.maxHp + ' HP';
    el('unit-card-body').textContent = 'If its light goes out, the causeway falls. '
      + 'Wardens beside it mend 3 HP at the start of each player phase.';
    updateUi(false);
    return;
  }

  if (selected && !selected.moved && state.reachable) {
    const tile = state.reachable.get(key(x, y));
    if (tile && tile.cost > 0) {
      state.movedFrom = { x: selected.x, y: selected.y };
      selected.x = x;
      selected.y = y;
      selected.moved = true;
      log(selected.name + ' moved to the ' + TERRAIN[terrainCodeAt(state.map, x, y)].name
        + ' (cost ' + tile.cost + '). Now attack, heal, wait, or undo.');
      sfx.move();
      refreshOverlays();
      updateUi();
      return;
    }
  }
  updateUi();
}

function inspect(unit) {
  el('unit-card-title').textContent = unit.name + ' — ' + Math.max(0, unit.hp) + '/' + unit.maxHp + ' HP';
  el('unit-card-body').textContent = 'Move ' + unit.move + ' · Range '
    + (unit.minRange === unit.maxRange ? unit.maxRange : unit.minRange + '-' + unit.maxRange)
    + ' · Damage ' + unit.damage + ' · Hit ' + unit.hit + '% · Crit ' + unit.crit + '%. '
    + unit.ability;
}

function undoMove() {
  const unit = state.selected;
  if (!unit || !state.movedFrom || unit.acted || state.mode !== 'player') return;
  unit.x = state.movedFrom.x;
  unit.y = state.movedFrom.y;
  unit.moved = false;
  state.movedFrom = null;
  state.preview = null;
  log(unit.name + ' stepped back. Move undone.');
  refreshOverlays();
  updateUi();
}

function waitSelected() {
  if (!state.selected || state.mode !== 'player') return;
  log(state.selected.name + ' waits, lantern raised.');
  finishUnitAction(state.selected);
}

function checkEnd() {
  const raidersAlive = raiders().filter((u) => u.alive).length;
  const wardensAlive = wardens().filter((u) => u.alive).length;
  let result = null;
  if (raidersAlive === 0) result = 'victory';
  else if (wardensAlive === 0 || state.shrine.hp <= 0) result = 'defeat';
  if (!result) return false;
  state.mode = 'over';
  state.selected = null;
  state.preview = null;
  refreshOverlays();
  el('end-title').textContent = result === 'victory' ? '🏮 Victory — the lantern still burns' : '🌑 Defeat — the light went out';
  el('end-stats').innerHTML = state.map.name + ' · ' + state.difficulty + ' · seed ' + state.seed
    + '<br>Turns taken: <strong>' + state.turn + '</strong>'
    + ' · Wardens standing: <strong>' + wardensAlive + '/5</strong>'
    + ' · Raiders defeated: <strong>' + (7 - raidersAlive) + '/7</strong>'
    + ' · Shrine HP: <strong>' + Math.max(0, state.shrine.hp) + '</strong>';
  el('end-overlay').classList.remove('hidden');
  if (result === 'victory') sfx.win(); else sfx.lose();
  log(result === 'victory' ? 'Victory! Every raider is down.' : 'Defeat. The marsh takes the causeway.');
  updateUi();
  return true;
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function endTurn() {
  if (state.mode !== 'player') return;
  state.mode = 'enemy';
  state.selected = null;
  state.preview = null;
  state.movedFrom = null;
  refreshOverlays();
  for (const raider of raiders()) raider.acted = false;
  log('— Enemy phase, turn ' + state.turn + ' —');
  sfx.phase();
  updateUi();
  await sleep(450);

  for (const raider of raiders()) {
    if (!raider.alive || state.mode !== 'enemy') continue;
    const plan = planRaiderTurn(state, raider);
    if (plan.moveTo) {
      raider.x = plan.moveTo.x;
      raider.y = plan.moveTo.y;
      raider.moved = true;
      log(raider.name + ' advanced to the ' + TERRAIN[terrainCodeAt(state.map, raider.x, raider.y)].name + '.');
      sfx.move();
      updateUi();
      await sleep(380);
    }
    const target = plan.target;
    if (target && target.hp > 0 && (target.isShrine || target.alive)
        && inAttackRange(state.map, raider, target.x, target.y)) {
      applyEvents(resolveAttack(state, raider, target, hooks));
      updateUi();
      await sleep(520);
    } else if (!plan.moveTo) {
      log(raider.name + ' held its ground in the reeds.');
      await sleep(220);
    }
    raider.acted = true;
    updateUi();
    if (checkEnd()) return;
  }

  state.turn += 1;
  state.mode = 'player';
  for (const warden of wardens()) { warden.acted = false; warden.moved = false; }
  for (const raider of raiders()) { raider.acted = false; raider.moved = false; }
  // Shrine aura: wardens beside the lantern mend at phase start.
  for (const warden of wardens()) {
    if (warden.alive && warden.hp < warden.maxHp
        && manhattan(warden.x, warden.y, state.shrine.x, state.shrine.y) === 1) {
      const amount = Math.min(3, warden.maxHp - warden.hp);
      warden.hp += amount;
      addFloater(warden, 'SHRINE +' + amount, '#69d66f');
      log('The shrine mended ' + warden.name + ' for ' + amount + ' HP.');
    }
  }
  log('— Player phase, turn ' + state.turn + ' —');
  sfx.phase();
  const first = wardens().find((u) => u.alive && !u.acted);
  if (first) selectUnit(first);
  updateUi();
}

function updateUi(refreshCard = true) {
  const raidersAlive = raiders().filter((u) => u.alive).length;
  el('raiders-left').textContent = 'Raiders left: ' + raidersAlive;
  el('shrine-hp').textContent = 'Shrine HP: ' + Math.max(0, state.shrine.hp) + '/' + state.shrine.maxHp;
  el('seed-label').textContent = state.map.name + ' · Seed ' + state.seed;
  el('turn-label').textContent = 'Turn ' + state.turn + ' · ' + state.difficulty;
  const banner = el('phase-banner');
  if (state.mode === 'enemy') {
    el('phase-label').textContent = '🌑 Enemy Phase';
    banner.classList.add('enemy');
  } else if (state.mode === 'over') {
    el('phase-label').textContent = 'Battle over';
    banner.classList.remove('enemy');
  } else {
    el('phase-label').textContent = '🏮 Player Phase';
    banner.classList.remove('enemy');
  }

  const chip = (unit) => '<span class="strip-chip ' + unit.side
    + (state.selected && state.selected.id === unit.id ? ' selected' : '')
    + (!unit.alive ? ' dead' : unit.acted ? ' acted' : '') + '">'
    + '<span class="dot" style="background:' + unit.color + '">' + unit.letter + '</span>'
    + unit.name + ' ' + Math.max(0, unit.hp) + (unit.acted && unit.alive ? ' ✓' : '') + '</span>';
  el('turn-strip').innerHTML = '<span class="strip-label">TURN ORDER</span>'
    + wardens().map(chip).join('')
    + '<span class="strip-arrow">▶ then ▶</span>'
    + raiders().map(chip).join('');

  if (refreshCard) {
    if (state.selected) inspect(state.selected);
    else if (state.mode === 'player') {
      el('unit-card-title').textContent = 'No unit selected';
      el('unit-card-body').textContent = 'Select a gold-ringed warden, or press Tab. '
        + 'Blue tiles are movement, red diamonds are attack range.';
    }
  }

  const previewCard = el('preview-card');
  if (state.preview && state.preview.kind === 'attack') {
    const f = state.preview.forecast;
    el('preview-title').textContent = '⚔ ' + f.attacker.name + ' → ' + f.defender.name;
    el('preview-body').innerHTML =
      '<span class="big-numbers">Damage ' + f.damage + ' · Hit ' + f.hit + '% · Crit '
      + f.crit + '% (' + f.critDamage + ')</span>'
      + (f.ko ? ' <span class="ko">KO!</span>' : '')
      + '<br>Target HP ' + Math.max(0, f.defender.hp) + '/' + f.defender.maxHp
      + (f.counter
        ? '<br>Counter: ' + f.defender.name + ' hits back for ' + f.counter.damage
          + ' at ' + f.counter.hit + '% if it survives.'
        : '<br>No counterattack possible.')
      + (f.splash.length
        ? '<br>Ember splash: 2 damage to ' + f.splash.map((u) => u.name).join(', ') + '.'
        : '')
      + (f.attacker.classId === 'lancer' ? '<br>Lantern Charge will shove the target back a tile.' : '')
      + (f.mods.length ? '<br><span class="mods">Modifiers: ' + f.mods.join(' · ') + '</span>' : '');
    el('confirm-btn').textContent = '⚔ Confirm attack';
    previewCard.classList.remove('hidden');
  } else if (state.preview && state.preview.kind === 'heal') {
    const p = state.preview;
    el('preview-title').textContent = '✚ ' + p.mender.name + ' → ' + p.ally.name;
    el('preview-body').innerHTML = '<span class="big-numbers">Heal +' + p.amount + ' HP</span>'
      + '<br>' + p.ally.name + ' HP ' + p.ally.hp + ' → ' + (p.ally.hp + p.amount)
      + '/' + p.ally.maxHp + '. Kindle never misses.';
    el('confirm-btn').textContent = '✚ Confirm heal';
    previewCard.classList.remove('hidden');
  } else {
    previewCard.classList.add('hidden');
  }

  el('wait-btn').disabled = !(state.mode === 'player' && state.selected && !state.preview);
  el('undo-btn').disabled = !(state.mode === 'player' && state.selected && state.movedFrom && !state.preview);
  el('end-turn-btn').disabled = state.mode !== 'player';
}

function startBattle() {
  el('start-overlay').classList.add('hidden');
  el('end-overlay').classList.add('hidden');
  setupBattle();
  state.mode = 'player';
  const first = wardens().find((u) => u.alive);
  if (first) selectUnit(first);
  log('Player phase, turn 1. ' + (first ? first.name : 'A warden') + ' is selected.');
  updateUi();
}

function tileFromEvent(event) {
  const rect = canvas.getBoundingClientRect();
  const x = Math.floor(((event.clientX - rect.left) / rect.width) * canvas.width / TILE);
  const y = Math.floor(((event.clientY - rect.top) / rect.height) * canvas.height / TILE);
  if (x < 0 || y < 0 || x >= state.map.rows[0].length || y >= state.map.rows.length) return null;
  return { x, y };
}

canvas.addEventListener('click', (event) => {
  const tile = tileFromEvent(event);
  if (tile) clickTile(tile.x, tile.y);
});

canvas.addEventListener('mousemove', (event) => {
  const tile = tileFromEvent(event);
  state.hover = tile;
  state.path = null;
  if (tile && state.selected && !state.selected.moved && !state.preview && state.reachable
      && state.reachable.has(key(tile.x, tile.y))) {
    state.path = pathTo(state.reachable, tile.x, tile.y);
  }
  if (tile && state.mode === 'player' && !state.preview) {
    const hovered = unitAt(state.units, tile.x, tile.y);
    if (hovered && (!state.selected || hovered.id !== state.selected.id)) inspect(hovered);
    else if (state.selected) inspect(state.selected);
  }
});

document.addEventListener('keydown', (event) => {
  const k = event.key;
  if (k === 'Tab') {
    event.preventDefault();
    if (state.mode !== 'player') return;
    const ready = wardens().filter((u) => u.alive && !u.acted);
    if (!ready.length) return;
    const index = state.selected ? ready.findIndex((u) => u.id === state.selected.id) : -1;
    selectUnit(ready[(index + 1) % ready.length]);
    return;
  }
  if (k.startsWith('Arrow')) {
    event.preventDefault();
    const dx = k === 'ArrowLeft' ? -1 : k === 'ArrowRight' ? 1 : 0;
    const dy = k === 'ArrowUp' ? -1 : k === 'ArrowDown' ? 1 : 0;
    state.cursor = {
      x: Math.max(0, Math.min(state.map.rows[0].length - 1, state.cursor.x + dx)),
      y: Math.max(0, Math.min(state.map.rows.length - 1, state.cursor.y + dy)),
    };
    state.hover = state.cursor;
    state.path = null;
    if (state.selected && !state.selected.moved && state.reachable
        && state.reachable.has(key(state.cursor.x, state.cursor.y))) {
      state.path = pathTo(state.reachable, state.cursor.x, state.cursor.y);
    }
    return;
  }
  if (k === 'Enter' || k === ' ') {
    event.preventDefault();
    if (state.mode === 'start') { startBattle(); return; }
    if (state.preview) confirmPreview();
    else clickTile(state.cursor.x, state.cursor.y);
    return;
  }
  if (k === 'Escape') {
    if (state.preview) { state.preview = null; updateUi(); }
    else if (state.selected && !state.selected.moved) clearSelection();
    return;
  }
  const lower = k.toLowerCase();
  if (lower === 'e') endTurn();
  else if (lower === 'w') waitSelected();
  else if (lower === 'u') undoMove();
  else if (lower === 'o') toggleOverview();
  else if (lower === 'm') toggleMute();
  else if (lower === 'h') el('help-overlay').classList.toggle('hidden');
});

function toggleOverview() {
  state.overview = !state.overview;
  el('overview-btn').textContent = state.overview ? '◎ Overview ON (O)' : '◎ Overview (O)';
  if (state.overview) log('Overview: terrain letters shown; legend explains each code.');
}

function toggleMute() {
  setMuted(!isMuted());
  el('mute-btn').textContent = isMuted() ? '🔇 Muted (M)' : '🔊 Sound (M)';
}

el('start-btn').addEventListener('click', startBattle);
el('confirm-btn').addEventListener('click', confirmPreview);
el('cancel-btn').addEventListener('click', () => { state.preview = null; updateUi(); });
el('wait-btn').addEventListener('click', waitSelected);
el('undo-btn').addEventListener('click', undoMove);
el('end-turn-btn').addEventListener('click', endTurn);
el('overview-btn').addEventListener('click', toggleOverview);
el('mute-btn').addEventListener('click', toggleMute);
el('help-btn').addEventListener('click', () => el('help-overlay').classList.remove('hidden'));
el('help-close').addEventListener('click', () => el('help-overlay').classList.add('hidden'));
el('restart-btn').addEventListener('click', startBattle);
el('restart2-btn').addEventListener('click', startBattle);
el('newmap-btn').addEventListener('click', () => {
  state.mapIndex = (state.mapIndex + 1) % MAPS.length;
  state.seed += 1;
  startBattle();
});
for (const button of document.querySelectorAll('.diff-btn')) {
  button.addEventListener('click', () => {
    state.difficulty = button.dataset.diff;
    for (const b of document.querySelectorAll('.diff-btn')) {
      b.classList.toggle('selected', b === button);
    }
    setupBattle();
  });
}

let lastFrame = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastFrame) / 1000);
  lastFrame = now;
  for (const unit of state.units) {
    unit.displayHp += (Math.max(0, unit.hp) - unit.displayHp) * Math.min(1, dt * 7);
    if (Math.abs(unit.displayHp - Math.max(0, unit.hp)) < 0.05) unit.displayHp = Math.max(0, unit.hp);
    if (unit.flash > 0) unit.flash = Math.max(0, unit.flash - dt * 2.4);
  }
  for (const floater of state.floaters) {
    floater.life -= dt;
    floater.rise += dt * 34;
  }
  state.floaters = state.floaters.filter((f) => f.life > 0);
  if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 2.2);
  drawBoard(ctx, state, {
    phase: state.mode,
    selectedId: state.selected ? state.selected.id : null,
    previewTargetId: state.preview && state.preview.kind === 'attack'
      ? state.preview.forecast.defender.id : null,
    reachable: state.mode === 'player' ? state.reachable : null,
    attackTiles: state.mode === 'player' ? state.attack : null,
    cursor: state.mode === 'player' ? state.cursor : null,
    hover: state.hover,
    path: state.path,
    floaters: state.floaters,
    shake: state.shake,
    overview: state.overview,
  });
  requestAnimationFrame(frame);
}

setupBattle();
requestAnimationFrame(frame);

// Small public handle for accessibility tooling and automated play-tests.
window.LanternWardens = {
  state, clickTile, startBattle, endTurn, confirmPreview, selectUnit,
  wardens, raiders,
};
