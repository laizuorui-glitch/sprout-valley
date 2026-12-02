// Sprout Valley — make.fun entry program (Node 22, standard library only).
// Hands the game in: copies this directory's game/ and screenshots/ to
// /output and writes /output/dossier.json, the summary the judge reads,
// with the vendored make.fun library. Outside the grader's container,
// MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's own caps: more than 4 screenshots or one over 256 KiB, more
// than 993 files in game/ or 48 MiB of game files in all, or a path under
// game/ over 1000 bytes, is an entry the scorer would refuse.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  // buildDossier stops at its first refusal; list every problem found so
  // the local run (above) shows it all before the entry is handed in.
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  console.error(listProblems(out).join('\n'));
  process.exitCode = 1;
}

/** Every plain problem in the handed-in tree: missing pieces and cap overruns. */
function listProblems(dir: string): string[] {
  const found: string[] = [];
  const gameDir = join(dir, 'game');
  const shotsDir = join(dir, 'screenshots');
  const walk = (d: string, rel: string): { path: string; bytes: number }[] => {
    const outList: { path: string; bytes: number }[] = [];
    for (const e of readdirSync(d, { withFileTypes: true })) {
      const p = rel === '' ? e.name : `${rel}/${e.name}`;
      if (e.isDirectory()) outList.push(...walk(join(d, e.name), p));
      else if (e.isFile()) outList.push({ path: p, bytes: lstatSync(join(d, e.name)).size });
      else found.push(`dossier: game/${p} is not a plain file`);
    }
    return outList;
  };
  if (!existsSync(join(gameDir, 'index.html'))) found.push('dossier: game/index.html is missing');
  if (existsSync(gameDir)) {
    const files = walk(gameDir, '');
    if (files.length > 993) found.push(`dossier cap: game/ has ${files.length} files (max 993)`);
    const total = files.reduce((s, f) => s + f.bytes, 0);
    if (total > 50331648) found.push(`dossier cap: game/ files come to ${total} bytes (max 50331648)`);
  } else {
    found.push('dossier: game/ is missing');
  }
  if (!existsSync(shotsDir)) {
    found.push('dossier: screenshots/ is missing');
  } else {
    const shots = readdirSync(shotsDir).filter((n) => !n.startsWith('.')).sort();
    if (shots.length === 0) found.push('dossier: screenshots/ holds no image');
    if (shots.length > 4) found.push(`dossier cap: screenshots/ has ${shots.length} files (max 4)`);
    for (const name of shots) {
      const bytes = lstatSync(join(shotsDir, name)).size;
      if (bytes > 262144) found.push(`dossier cap: screenshots/${name} is ${bytes} bytes (max 262144)`);
    }
  }
  return found.length === 0 ? ['main.ts: no further problems found locally'] : found;
}
