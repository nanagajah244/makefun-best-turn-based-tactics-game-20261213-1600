// main.ts — Lantern Wardens hand-in for make.fun (Node 22, standard library only).
//
// Copies the static game (game/) and its screenshots (screenshots/) from this
// entry root into the output directory, then writes dossier.json there using
// buildDossier from the vendored make.fun game library. The grader's output
// directory is /output; MAKEFUN_OUTPUT_DIR stands in for it anywhere else.
// Output is deterministic: the same entry files always produce the same
// bytes, with no timestamps or randomness involved.

import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const entryRoot = dirname(fileURLToPath(import.meta.url));
const outputDir = resolve(process.env.MAKEFUN_OUTPUT_DIR || '/output');

for (const required of ['game', 'screenshots']) {
  if (!existsSync(join(entryRoot, required))) {
    throw new Error('main.ts: missing ' + required + '/ beside main.ts');
  }
}

mkdirSync(outputDir, { recursive: true });

// Clear only the paths this hand-in owns, so a re-run into the same output
// directory cannot leave stale files behind.
for (const owned of ['game', 'screenshots', 'dossier.json']) {
  rmSync(join(outputDir, owned), { recursive: true, force: true });
}

cpSync(join(entryRoot, 'game'), join(outputDir, 'game'), { recursive: true });
cpSync(join(entryRoot, 'screenshots'), join(outputDir, 'screenshots'), { recursive: true });

const dossier = buildDossier(outputDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
});
writeFileSync(join(outputDir, 'dossier.json'), dossier);

console.log('Lantern Wardens hand-in written to ' + outputDir
  + ' (game/, screenshots/, dossier.json ' + dossier.length + ' bytes)');
