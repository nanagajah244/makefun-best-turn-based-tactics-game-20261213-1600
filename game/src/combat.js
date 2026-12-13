// combat.js — damage preview and resolution for Lantern Wardens.
// The preview is the contract: every modifier that will apply is listed
// before the player commits, and a miss always names its reason.

import { terrainAt, terrainCodeAt } from './maps.js';
import { tilesBetween, inAttackRange, manhattan } from './board.js';

function bulwarkReduction(units, defender) {
  if (defender.side !== 'warden') return 0;
  const guarded = units.some((u) => u.alive && u.classId === 'warden'
    && u.id !== defender.id && manhattan(u.x, u.y, defender.x, defender.y) === 1);
  return guarded ? 2 : 0;
}

// Full forecast for attacker -> defender (defender may be the shrine object
// with isShrine set). Pure: reads state, changes nothing.
export function previewAttack(state, attacker, defender) {
  const map = state.map;
  const mods = [];
  let hit = attacker.hit;
  const attackerCode = terrainCodeAt(map, attacker.x, attacker.y);
  const defenderTerrain = terrainAt(map, defender.x, defender.y);
  if (attackerCode === 'H' && attacker.maxRange > 1) {
    hit += 15;
    mods.push('Hill +15 accuracy');
  }
  if (attackerCode === 'M') {
    hit -= 10;
    mods.push('Attacker in marsh -10 accuracy');
  }
  if (defenderTerrain.evade !== 0) {
    hit -= defenderTerrain.evade;
    mods.push(defenderTerrain.name + ' ' + (defenderTerrain.evade > 0 ? '+' : '')
      + defenderTerrain.evade + ' evade');
  }
  const between = tilesBetween(map, attacker.x, attacker.y, defender.x, defender.y);
  if (between.includes('F')) {
    hit -= 15;
    mods.push('Shot through reedwood -15 accuracy');
  }
  hit = Math.max(5, Math.min(100, hit));

  const guard = defender.isShrine ? 0 : bulwarkReduction(state.units, defender);
  if (guard) mods.push('Bulwark Aura -2 damage');
  const damage = Math.max(1, attacker.damage - guard);
  const critDamage = Math.max(1, Math.round(attacker.damage * 1.5) - guard);

  let counter = null;
  if (!defender.isShrine && defender.alive
      && inAttackRange(map, defender, attacker.x, attacker.y)) {
    const counterGuard = bulwarkReduction(state.units, attacker);
    counter = {
      damage: Math.max(1, defender.damage - counterGuard),
      hit: Math.max(5, Math.min(100, defender.hit
        - (terrainAt(map, attacker.x, attacker.y).evade || 0))),
    };
  }

  return {
    attacker, defender, damage, critDamage, hit, crit: attacker.crit,
    counter, mods,
    ko: damage >= defender.hp,
    splash: attacker.classId === 'mage' ? splashTargets(state, attacker, defender) : [],
  };
}

export function splashTargets(state, attacker, defender) {
  return state.units.filter((u) => u.alive && u.side !== attacker.side
    && u.id !== defender.id && manhattan(u.x, u.y, defender.x, defender.y) === 1);
}

// Resolves one attack. Returns an event list for the log / floating text and
// mutates hp/alive. Counterattacks resolve inside, at most once.
export function resolveAttack(state, attacker, defender, hooks) {
  const events = [];
  const forecast = previewAttack(state, attacker, defender);
  const roll = Math.floor(state.rng() * 100) + 1;
  const hitLanded = roll <= forecast.hit;
  if (!hitLanded) {
    const reason = forecast.mods.find((m) => m.includes('evade') || m.includes('reedwood'))
      || 'the blow went wide';
    events.push({ kind: 'miss', unit: defender, text: 'MISS',
      log: attacker.name + ' missed ' + defender.name + ' — ' + reason
        + ' (rolled ' + roll + ' vs ' + forecast.hit + '%).' });
    hooks.onMiss(defender);
    return events;
  }
  const critRoll = Math.floor(state.rng() * 100) + 1;
  const isCrit = critRoll <= forecast.crit;
  const dealt = isCrit ? forecast.critDamage : forecast.damage;
  defender.hp -= dealt;
  defender.flash = 1;
  events.push({ kind: isCrit ? 'crit' : 'hit', unit: defender, amount: dealt,
    text: (isCrit ? 'CRIT ' : '') + '-' + dealt,
    log: attacker.name + (isCrit ? ' CRIT ' : ' hit ') + defender.name
      + ' for ' + dealt + (forecast.mods.length ? ' (' + forecast.mods.join('; ') + ')' : '') + '.' });
  hooks.onHit(defender, isCrit);

  if (attacker.classId === 'mage') {
    for (const splash of forecast.splash) {
      splash.hp -= 2;
      splash.flash = 1;
      events.push({ kind: 'splash', unit: splash, amount: 2, text: 'SPLASH -2',
        log: 'Ember splash scorched ' + splash.name + ' for 2.' });
      if (splash.hp <= 0 && splash.alive) {
        splash.alive = false;
        events.push({ kind: 'ko', unit: splash, text: 'DOWN',
          log: splash.name + ' burned down in the splash.' });
      }
    }
  }

  if (defender.hp <= 0) {
    if (!defender.isShrine) defender.alive = false;
    events.push({ kind: 'ko', unit: defender, text: defender.isShrine ? 'SHRINE FALLS' : 'DOWN',
      log: defender.isShrine ? 'The lantern shrine went dark.'
        : defender.name + ' is down.' });
    return events;
  }

  // Lancer shove: one tile directly away, if that tile can receive them.
  if (attacker.classId === 'lancer' && !defender.isShrine) {
    const dx = Math.sign(defender.x - attacker.x);
    const dy = Math.sign(defender.y - attacker.y);
    const nx = defender.x + dx;
    const ny = defender.y + dy;
    const terrain = terrainAt(state.map, nx, ny);
    const occupied = state.units.some((u) => u.alive && u.x === nx && u.y === ny);
    if (terrain && terrain.passable && !occupied) {
      defender.x = nx;
      defender.y = ny;
      events.push({ kind: 'push', unit: defender, text: 'SHOVED',
        log: 'Lantern Charge shoved ' + defender.name + ' back a tile.' });
    }
  }

  if (forecast.counter) {
    const counterRoll = Math.floor(state.rng() * 100) + 1;
    if (counterRoll <= forecast.counter.hit) {
      attacker.hp -= forecast.counter.damage;
      attacker.flash = 1;
      events.push({ kind: 'counter', unit: attacker, amount: forecast.counter.damage,
        text: 'COUNTER -' + forecast.counter.damage,
        log: defender.name + ' countered ' + attacker.name
          + ' for ' + forecast.counter.damage + '.' });
      hooks.onHit(attacker, false);
      if (attacker.hp <= 0 && attacker.alive) {
        attacker.alive = false;
        events.push({ kind: 'ko', unit: attacker, text: 'DOWN',
          log: attacker.name + ' fell to the counter.' });
      }
    } else {
      events.push({ kind: 'miss', unit: attacker, text: 'COUNTER MISS',
        log: defender.name + "'s counter missed " + attacker.name + '.' });
      hooks.onMiss(attacker);
    }
  }
  return events;
}

export function resolveHeal(state, mender, ally) {
  const amount = Math.min(mender.healAmount, ally.maxHp - ally.hp);
  ally.hp += amount;
  return { kind: 'heal', unit: ally, amount, text: '+' + amount + ' HP',
    log: mender.name + ' kindled ' + ally.name + ' back for ' + amount + ' HP.' };
}
