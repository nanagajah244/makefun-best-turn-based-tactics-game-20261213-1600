// board.js — grid maths for Lantern Wardens: seeded RNG, movement ranges
// (Dijkstra over terrain costs), path reconstruction and line of sight.

import { terrainAt, terrainCodeAt } from './maps.js';

export const key = (x, y) => x + ',' + y;
export const manhattan = (ax, ay, bx, by) => Math.abs(ax - bx) + Math.abs(ay - by);

// Deterministic RNG so a seed always replays the same battle.
export function makeRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function unitAt(units, x, y) {
  return units.find((u) => u.alive && u.x === x && u.y === y) || null;
}

// Every tile a unit can end its move on, with the cheapest cost and parent
// pointer for path drawing. Occupied tiles block movement entirely, which
// keeps chokepoints honest: a brute in the causeway really does plug it.
export function reachableTiles(map, units, unit) {
  const width = map.rows[0].length;
  const height = map.rows.length;
  const best = new Map();
  const start = key(unit.x, unit.y);
  best.set(start, { x: unit.x, y: unit.y, cost: 0, from: null });
  const frontier = [{ x: unit.x, y: unit.y, cost: 0 }];
  while (frontier.length) {
    frontier.sort((a, b) => a.cost - b.cost);
    const cur = frontier.shift();
    if (cur.cost > best.get(key(cur.x, cur.y)).cost) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
      const terrain = terrainAt(map, nx, ny);
      if (!terrain.passable) continue;
      const occupant = unitAt(units, nx, ny);
      if (occupant && occupant.id !== unit.id) continue;
      const cost = cur.cost + terrain.moveCost;
      if (cost > unit.move) continue;
      const k = key(nx, ny);
      if (!best.has(k) || cost < best.get(k).cost) {
        best.set(k, { x: nx, y: ny, cost, from: key(cur.x, cur.y) });
        frontier.push({ x: nx, y: ny, cost });
      }
    }
  }
  return best;
}

export function pathTo(reachable, x, y) {
  const path = [];
  let node = reachable.get(key(x, y));
  while (node) {
    path.unshift({ x: node.x, y: node.y, cost: node.cost });
    node = node.from ? reachable.get(node.from) : null;
  }
  return path;
}

// Bresenham line between tile centres. Returns the codes of the tiles the
// shot passes over (endpoints excluded) so combat can price cover.
export function tilesBetween(map, ax, ay, bx, by) {
  const codes = [];
  let x = ax;
  let y = ay;
  const dx = Math.abs(bx - ax);
  const dy = -Math.abs(by - ay);
  const sx = ax < bx ? 1 : -1;
  const sy = ay < by ? 1 : -1;
  let err = dx + dy;
  for (let guard = 0; guard < 64; guard++) {
    if (x === bx && y === by) break;
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; x += sx; }
    if (e2 <= dx) { err += dx; y += sy; }
    if (x === bx && y === by) break;
    codes.push(terrainCodeAt(map, x, y));
  }
  return codes;
}

export function hasLineOfSight(map, ax, ay, bx, by) {
  return !tilesBetween(map, ax, ay, bx, by).includes('W');
}

// A ranged unit standing on a hill shoots one tile further.
export function effectiveMaxRange(map, unit) {
  const onHill = terrainCodeAt(map, unit.x, unit.y) === 'H';
  return unit.maxRange + (onHill && unit.maxRange > 1 ? 1 : 0);
}

export function inAttackRange(map, unit, tx, ty) {
  const d = manhattan(unit.x, unit.y, tx, ty);
  return d >= unit.minRange && d <= effectiveMaxRange(map, unit)
    && hasLineOfSight(map, unit.x, unit.y, tx, ty);
}

// All tiles the unit could attack from where it stands (red overlay).
export function attackTiles(map, unit) {
  const tiles = [];
  const width = map.rows[0].length;
  const height = map.rows.length;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (inAttackRange(map, unit, x, y)) tiles.push({ x, y });
    }
  }
  return tiles;
}
