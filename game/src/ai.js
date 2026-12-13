// ai.js — raider decision-making for Lantern Wardens.
// Readable on purpose: a raider scores every tile it can reach against every
// target it could hit from there (wardens and the shrine), prefers kills and
// wounded wardens, and otherwise advances on the nearest lantern light.

import { reachableTiles, manhattan, inAttackRange } from './board.js';
import { previewAttack } from './combat.js';
import { terrainCodeAt } from './maps.js';

function scoreShot(state, raider, fromX, fromY, target) {
  const ghost = { ...raider, x: fromX, y: fromY };
  const forecast = previewAttack(state, ghost, target);
  let score = forecast.damage * (forecast.hit / 100) * 10;
  if (forecast.ko) score += 120;
  if (!target.isShrine) {
    score += (1 - target.hp / target.maxHp) * 35; // hunt the wounded
    if (target.classId === 'mender') score += 12;
    if (target.classId === 'mage') score += 8;
  } else {
    score += 26; // the shrine is always tempting
  }
  if (forecast.counter) score -= forecast.counter.damage * (forecast.counter.hit / 100) * 4;
  const code = terrainCodeAt(state.map, fromX, fromY);
  if (code === 'F') score += 6;  // raiders like cover too
  if (code === 'H' && raider.maxRange > 1) score += 8;
  if (code === 'M') score -= 6;
  return score;
}

// Returns { moveTo: {x,y} | null, target: unitOrShrine | null }.
export function planRaiderTurn(state, raider) {
  const targets = state.units.filter((u) => u.alive && u.side === 'warden');
  if (state.shrine.hp > 0) targets.push(state.shrine);
  const reachable = reachableTiles(state.map, state.units, raider);

  let best = null;
  for (const tile of reachable.values()) {
    for (const target of targets) {
      const ghost = { ...raider, x: tile.x, y: tile.y };
      if (!inAttackRange(state.map, ghost, target.x, target.y)) continue;
      const score = scoreShot(state, raider, tile.x, tile.y, target) - tile.cost * 0.4;
      if (!best || score > best.score) {
        best = { score, moveTo: { x: tile.x, y: tile.y }, target };
      }
    }
  }
  if (best) {
    if (best.moveTo.x === raider.x && best.moveTo.y === raider.y) best.moveTo = null;
    return best;
  }

  // Nothing in reach: close on the nearest warden, shrine as tiebreak,
  // ending on the reachable tile that minimises the remaining distance.
  let nearest = null;
  for (const target of targets) {
    const d = manhattan(raider.x, raider.y, target.x, target.y)
      - (target.isShrine ? 0.5 : 0);
    if (!nearest || d < nearest.d) nearest = { target, d };
  }
  let bestTile = null;
  for (const tile of reachable.values()) {
    const remaining = manhattan(tile.x, tile.y, nearest.target.x, nearest.target.y);
    const cover = terrainCodeAt(state.map, tile.x, tile.y) === 'F' ? 0.3 : 0;
    const value = remaining - cover + tile.cost * 0.05;
    if (!bestTile || value < bestTile.value) bestTile = { tile, value };
  }
  const moveTo = bestTile && (bestTile.tile.x !== raider.x || bestTile.tile.y !== raider.y)
    ? { x: bestTile.tile.x, y: bestTile.tile.y } : null;
  return { moveTo, target: null };
}
