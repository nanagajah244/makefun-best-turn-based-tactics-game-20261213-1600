// maps.js — hand-tuned causeway layouts and terrain definitions for Lantern Wardens.
// Terrain codes in the row strings: . plain, F forest, H hill, M marsh,
// W ruined wall, S lantern shrine, ~ deep water.

export const TERRAIN = {
  '.': { name: 'Causeway', moveCost: 1, evade: 0, blocksSight: false, passable: true,
         blurb: 'Firm stone. No modifiers.' },
  'F': { name: 'Reedwood', moveCost: 2, evade: 20, blocksSight: false, passable: true,
         blurb: '+20 evade for the defender; shots through it lose 15 accuracy.' },
  'H': { name: 'Lantern Hill', moveCost: 2, evade: 5, blocksSight: false, passable: true,
         blurb: 'Ranged units here gain +1 range and +15 accuracy.' },
  'M': { name: 'Marsh', moveCost: 3, evade: -10, blocksSight: false, passable: true,
         blurb: 'Costs 3 to enter; a defender here is exposed (-10 evade).' },
  'W': { name: 'Ruined Wall', moveCost: Infinity, evade: 0, blocksSight: true, passable: false,
         blurb: 'Impassable. Blocks line of sight completely.' },
  'S': { name: 'Lantern Shrine', moveCost: 1, evade: 10, blocksSight: false, passable: true,
         blurb: 'The objective. A warden beside it mends 3 HP each round.' },
  '~': { name: 'Deep Water', moveCost: Infinity, evade: 0, blocksSight: false, passable: false,
         blurb: 'Impassable black water.' },
};

export const MAPS = [
  {
    id: 'causeway',
    name: 'The Marsh Causeway',
    rows: [
      '....FF...H..',
      '.F....MM...F',
      '..H..WW..F..',
      '....F....M..',
      '.S....HH....',
      '....F..MM...',
      '..W....F..H.',
      '.F..MM....F.',
      '....FF...H..',
    ],
    wardens: [
      ['lancer', 2, 3], ['archer', 2, 2], ['warden', 2, 5],
      ['mage', 1, 5], ['mender', 1, 3],
    ],
    raiders: [
      ['brute', 9, 3], ['brute', 10, 5], ['skirmisher', 8, 2],
      ['skirmisher', 9, 6], ['skirmisher', 10, 4],
      ['slinger', 11, 2], ['slinger', 11, 6],
    ],
    shrine: { x: 1, y: 4, hp: 30 },
  },
  {
    id: 'flooded-steps',
    name: 'The Flooded Steps',
    rows: [
      '..F..~~..F..',
      '.H...MM...H.',
      '....F..W....',
      '.F....MM..F.',
      '..S.H....W..',
      '.F....MM..F.',
      '....W..F....',
      '.H...MM...H.',
      '..F..~~..F..',
    ],
    wardens: [
      ['lancer', 3, 4], ['archer', 1, 1], ['warden', 3, 3],
      ['mage', 1, 5], ['mender', 2, 5],
    ],
    raiders: [
      ['brute', 8, 4], ['brute', 9, 3], ['skirmisher', 8, 2],
      ['skirmisher', 8, 6], ['skirmisher', 10, 4],
      ['slinger', 11, 1], ['slinger', 11, 7],
    ],
    shrine: { x: 2, y: 4, hp: 30 },
  },
];

export function terrainAt(map, x, y) {
  if (y < 0 || y >= map.rows.length || x < 0 || x >= map.rows[0].length) return null;
  return TERRAIN[map.rows[y][x]];
}

export function terrainCodeAt(map, x, y) {
  if (y < 0 || y >= map.rows.length || x < 0 || x >= map.rows[0].length) return null;
  return map.rows[y][x];
}
