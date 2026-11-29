// Crashyard — a physics sandbox game (Node 22, standard library only).
// The game is this directory's game/ folder: plain static files a desktop
// browser loads offline (game/index.html and its ES modules, no library and
// no network request). This program hands it in: it copies game/ and
// screenshots/ from beside this file to /output and writes
// /output/dossier.json, the summary the judge reads, with the vendored
// make.fun library.
//
// Serve it locally with `node serve.ts`, then open http://localhost:8080.
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The scorer's own caps: only text_max_bytes shapes the bytes; the others
// refuse an entry the scorer would refuse (more than 4 screenshots or one
// over 256 KiB; more than 993 files in game/ or 48 MiB of game files in all,
// or a path under game/ over 1000 bytes).
const caps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  for (const reason of listRefusals(out)) console.error(`  ${reason}`);
  process.exitCode = 1;
}

// Every refusal buildDossier could make of this directory, one line each,
// so a local run shows them all instead of stopping at the first.
function listRefusals(dir) {
  const found = [];
  const gameDir = join(dir, 'game');
  const shotsDir = join(dir, 'screenshots');
  const countEntries = (path) => {
    let n = 0;
    let bytes = 0;
    const walk = (p) => {
      for (const e of readdirSync(p, { withFileTypes: true })) {
        n += 1;
        const full = join(p, e.name);
        if (e.isDirectory()) walk(full);
        else if (e.isFile()) bytes += lstatSync(full).size;
        else found.push(`dossier: game/${full.slice(gameDir.length + 1)} is not a plain file`);
      }
    };
    if (!existsSync(path)) {
      found.push('dossier: game/ is missing or not a directory');
      return { n, bytes };
    }
    walk(path);
    return { n, bytes };
  };
  const game = countEntries(gameDir);
  if (game.n > caps.game_max_files) found.push(`dossier cap: game/ has ${game.n} entries (max ${caps.game_max_files})`);
  if (game.bytes > caps.game_max_bytes) found.push(`dossier cap: game/ is ${game.bytes} bytes (max ${caps.game_max_bytes})`);
  if (!existsSync(join(gameDir, 'index.html'))) found.push('dossier: game/index.html is missing');
  if (!existsSync(shotsDir)) {
    found.push('dossier: screenshots/ is missing or not a directory');
  } else {
    const shots = readdirSync(shotsDir, { withFileTypes: true })
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
    if (shots.length === 0) found.push('dossier: screenshots/ holds no image');
    if (shots.length > caps.screenshots.max) found.push(`dossier cap: screenshots/ has ${shots.length} files (max ${caps.screenshots.max})`);
    for (const name of shots) {
      if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) found.push(`dossier: screenshots/${name}: bad name`);
      if (lstatSync(join(shotsDir, name)).size > caps.screenshots.max_bytes) {
        found.push(`dossier cap: screenshots/${name} is over ${caps.screenshots.max_bytes} bytes`);
      }
    }
  }
  return found;
}
