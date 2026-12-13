// units.js — the five warden classes and three raider classes of Lantern Wardens.
// Every class has a distinct silhouette (drawn in render.js), colour and letter,
// so the board reads at a glance even when the screenshot is shrunk.

export const CLASSES = {
  lancer: {
    name: 'Lancer', letter: 'L', side: 'warden', hp: 24, move: 5,
    minRange: 1, maxRange: 1, damage: 8, hit: 88, crit: 10, color: '#f2b544',
    ability: 'Lantern Charge: a hit shoves the raider one tile back.',
  },
  archer: {
    name: 'Archer', letter: 'A', side: 'warden', hp: 17, move: 4,
    minRange: 2, maxRange: 3, damage: 7, hit: 85, crit: 15, color: '#7fd069',
    ability: 'Longbow: range 2-3 (never adjacent); hills extend it to 4.',
  },
  warden: {
    name: 'Warden', letter: 'W', side: 'warden', hp: 30, move: 4,
    minRange: 1, maxRange: 1, damage: 6, hit: 90, crit: 5, color: '#5aa9e6',
    ability: 'Bulwark Aura: adjacent allies take 2 less damage.',
  },
  mage: {
    name: 'Ember Mage', letter: 'E', side: 'warden', hp: 15, move: 4,
    minRange: 2, maxRange: 2, damage: 8, hit: 82, crit: 10, color: '#ef6461',
    ability: 'Ember Burst: splash deals 2 damage to raiders beside the target.',
  },
  mender: {
    name: 'Mender', letter: 'M', side: 'warden', hp: 18, move: 5,
    minRange: 1, maxRange: 1, damage: 4, hit: 85, crit: 5, color: '#f7f3e9',
    ability: 'Kindle: heal an ally within 2 tiles for 8 HP instead of attacking.',
    healRange: 2, healAmount: 8,
  },
  brute: {
    name: 'Brute', letter: 'B', side: 'raider', hp: 25, move: 4,
    minRange: 1, maxRange: 1, damage: 9, hit: 78, crit: 5, color: '#b565d8',
    ability: 'A wall of marsh-iron. Slow, hits like a falling gate.',
  },
  skirmisher: {
    name: 'Skirmisher', letter: 'K', side: 'raider', hp: 17, move: 5,
    minRange: 1, maxRange: 1, damage: 6, hit: 88, crit: 15, color: '#e07a5f',
    ability: 'Fast knife-work; hunts wounded wardens first.',
  },
  slinger: {
    name: 'Slinger', letter: 'S', side: 'raider', hp: 15, move: 4,
    minRange: 2, maxRange: 3, damage: 6, hit: 80, crit: 10, color: '#c9a227',
    ability: 'Stones from the reeds, range 2-3; loves a hill.',
  },
};

let nextUnitId = 1;

export function makeUnit(classId, x, y, difficulty) {
  const base = CLASSES[classId];
  let hp = base.hp;
  let damage = base.damage;
  if (base.side === 'raider' && difficulty === 'story') { hp -= 4; damage -= 2; }
  if (base.side === 'raider' && difficulty === 'hard') { hp += 4; damage += 2; }
  return {
    id: nextUnitId++,
    classId,
    name: base.name,
    letter: base.letter,
    side: base.side,
    x, y,
    hp, maxHp: hp, displayHp: hp,
    move: base.move,
    minRange: base.minRange, maxRange: base.maxRange,
    damage, hit: base.hit, crit: base.crit,
    color: base.color, ability: base.ability,
    healRange: base.healRange || 0, healAmount: base.healAmount || 0,
    acted: false, moved: false, alive: true, flash: 0,
  };
}

export function resetUnitIds() { nextUnitId = 1; }
