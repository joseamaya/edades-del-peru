import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const ROOT = process.cwd();
const DIST = path.join(ROOT, 'dist');
// Proposed ADR 0013 limits are currently enforced here pending the project author's decision.
// The earlier accepted limits were 40 MB in ADR 0009 and 28 MB in ADR 0008.
// Proposed ADR 0015 raises 0013's 44 MB total to 48 MB for the sheet heroes of Tambotoco; the caps are 0013's.
// Proposed ADR 0016 raises that total to 56 MB for the campaign scenes.
// Proposed ADR 0017 raises the character cap to 14 MB for the heroes built for close-ups.
// Proposed ADR 0018 raises the total to 64 MB once the eight Ayar siblings are built.
// ADR 0019 raises the character cap to 20 MB for the captains of the Inca missions.
// ADR 0020 raises the total to 68 MB and the character cap to 23 MB for the remaining heroes on foot.
// ADR 0021 raises the total to 72 MB and the building kits to 16 MB for the towns and forts of the republic.
// ADR 0022 raises the total to 76 MB and the character cap to 30 MB for the officers of the republic.
const TOTAL_LIMIT = 76 * 1024 * 1024;
// Proposed ADR 0013 category caps: kits and characters have separate budgets; heroes have a per-file cap.
// Proposed ADR 0014 splits the kit cap: buildings and sites had 12.5 MB, vegetation and props get 2.5 MB.
// 13.5 MB since the Cusco of 1780 and 1814 has its own churches, portales and blocks.
const KIT_LIMIT = 16 * 1024 * 1024;
const LANDSCAPE_KIT_LIMIT = 2.5 * 1024 * 1024;
/** `src/assets/<folder>` of each kit cap (ADR 0014). */
const KIT_FOLDERS = {
  buildings: ['architecture', 'sites', 'cities', 'scenery'],
  landscape: ['vegetation', 'props'],
};
const CHARACTER_LIMIT = 30 * 1024 * 1024;
const HERO_FILE_LIMIT = 1.5 * 1024 * 1024;
// itch.io takes at most 1,000 files in an HTML5 zip (https://itch.io/docs/creators/html5).
const FILE_WARN = 900;
const FILE_LIMIT = 950;
const KIT_PIECE = /_lod[01]-[^/]+\.glb$/;
const HERO_MODEL = /_hero(?:-[^/]+)?\.glb$/;
const ENTRY_GZIP_LIMIT = 600 * 1024;
const REQUIRED_FILES = [
  'LICENSE',
  'ATTRIBUTION.md',
  'favicon.svg',
  'robots.txt',
  'sitemap.xml',
  'og/edades-del-peru.jpg',
  'acerca/index.html',
];

function walk(dir) {
  const files = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) files.push(...walk(full));
    else if (entry.isFile()) files.push(full);
  }
  return files;
}

if (!fs.existsSync(DIST)) {
  console.error('dist/ does not exist; run `yarn build` first');
  process.exit(1);
}

const files = walk(DIST);
const total = files.reduce((sum, file) => sum + fs.statSync(file).size, 0);
const html = fs.readFileSync(path.join(DIST, 'index.html'), 'utf8');
const entry = /<script[^>]+src="\.?\/?([^"]+\.js)"/.exec(html)?.[1];
if (!entry) {
  console.error('dist/index.html has no module entry script');
  process.exit(1);
}
const assetsAt = entry.lastIndexOf('/assets/');
const relativeEntry = assetsAt >= 0 ? entry.slice(assetsAt + 1) : entry.replace(/^\/+/, '');
const entryPath = path.join(DIST, relativeEntry);
if (!fs.existsSync(entryPath)) {
  console.error(`entry script not found in dist: ${entry}`);
  process.exit(1);
}
const entryGzip = zlib.gzipSync(fs.readFileSync(entryPath), { level: 9 }).length;
// The landing page defers the game bundle: index-*.js is a small loader that imports boot-*.js and
// three-*.js. Enforce the 600 KB loader budget, and report the real first-play payload separately so
// the release record shows what the player actually downloads.
const entrySource = fs.readFileSync(entryPath, 'utf8');
const firstPlayFiles = new Set([entryPath]);
for (const match of entrySource.matchAll(/["'`](\.\/[^"'`]+\.js)["'`]/g)) {
  const dep = path.join(path.dirname(entryPath), match[1]);
  if (fs.existsSync(dep)) firstPlayFiles.add(dep);
  else console.warn(`  referenced chunk missing from dist: ${match[1]}`);
}
const firstPlayGzip = [...firstPlayFiles].reduce(
  (sum, file) => sum + zlib.gzipSync(fs.readFileSync(file), { level: 9 }).length,
  0,
);

const mb = (bytes) => (bytes / 1024 / 1024).toFixed(2);
const kb = (bytes) => (bytes / 1024).toFixed(0);
let failed = false;

console.log(`dist total: ${mb(total)} MB (limit ${mb(TOTAL_LIMIT)} MB)`);
if (total > TOTAL_LIMIT) {
  console.error(`  over budget by ${mb(total - TOTAL_LIMIT)} MB`);
  failed = true;
}

console.log(`loader ${entry}: ${kb(entryGzip)} KB gzip (limit ${kb(ENTRY_GZIP_LIMIT)} KB)`);
if (entryGzip > ENTRY_GZIP_LIMIT) {
  console.error(`  over budget by ${kb(entryGzip - ENTRY_GZIP_LIMIT)} KB`);
  failed = true;
}
console.log(
  `first play payload (loader + ${firstPlayFiles.size - 1} chunks): ${mb(firstPlayGzip)} MB gzip (informational)`,
);

// GLB categories (ADR 0013): `*_lod0/1` are kit pieces, every other GLB is a rigged character. A kit piece
// counts against the cap of the `src/assets/` folder its name comes from (ADR 0014); the hashed `dist/` name
// alone cannot tell a tree from a building of the same site.
const glbs = files.filter((file) => file.endsWith('.glb'));
const kitCapOf = new Map();
const SRC_ASSETS = path.join(ROOT, 'src', 'assets');
for (const [cap, folders] of Object.entries(KIT_FOLDERS)) {
  for (const folder of folders) {
    const dir = path.join(SRC_ASSETS, folder);
    if (!fs.existsSync(dir)) continue;
    for (const file of walk(dir).filter((f) => /_lod[01]\.glb$/.test(f))) {
      const name = path.basename(file, '.glb');
      const caps = kitCapOf.get(name) ?? new Set();
      caps.add(cap);
      kitCapOf.set(name, caps);
    }
  }
}
const kitBytes = { buildings: 0, landscape: 0 };
for (const file of glbs.filter((f) => KIT_PIECE.test(f))) {
  const name = /^(.*_lod[01])-[^/]+\.glb$/.exec(path.basename(file))?.[1];
  const caps = name ? kitCapOf.get(name) : undefined;
  if (!caps || caps.size !== 1) {
    console.error(
      `  kit piece ${path.basename(file)} ${caps ? 'is named in both kit caps' : 'has no source in src/assets'} (ADR 0014)`,
    );
    failed = true;
    continue;
  }
  kitBytes[[...caps][0]] += fs.statSync(file).size;
}
const characters = glbs.filter((file) => !KIT_PIECE.test(file));
const characterBytes = characters.reduce((sum, file) => sum + fs.statSync(file).size, 0);
console.log(`building and site kits: ${mb(kitBytes.buildings)} MB (limit ${mb(KIT_LIMIT)} MB)`);
if (kitBytes.buildings > KIT_LIMIT) {
  console.error(
    `  over budget by ${mb(kitBytes.buildings - KIT_LIMIT)} MB (ADR 0013: the next kit needs LOD streaming or a third LOD)`,
  );
  failed = true;
}
console.log(`vegetation and prop kits: ${mb(kitBytes.landscape)} MB (limit ${mb(LANDSCAPE_KIT_LIMIT)} MB)`);
if (kitBytes.landscape > LANDSCAPE_KIT_LIMIT) {
  console.error(`  over budget by ${mb(kitBytes.landscape - LANDSCAPE_KIT_LIMIT)} MB (ADR 0014)`);
  failed = true;
}
console.log(
  `rigged characters: ${mb(characterBytes)} MB in ${characters.length} files (limit ${mb(CHARACTER_LIMIT)} MB)`,
);
if (characterBytes > CHARACTER_LIMIT) {
  console.error(`  over budget by ${mb(characterBytes - CHARACTER_LIMIT)} MB`);
  failed = true;
}
const heroes = characters.filter((file) => HERO_MODEL.test(file));
if (heroes.length === 0) {
  console.error(
    'no hero GLB files found in dist (expected names ending in _hero.glb, optionally followed by a Vite hash)',
  );
  failed = true;
}
for (const file of heroes) {
  const size = fs.statSync(file).size;
  if (size > HERO_FILE_LIMIT) {
    console.error(`hero ${path.basename(file)}: ${mb(size)} MB (limit ${mb(HERO_FILE_LIMIT)} MB per hero)`);
    failed = true;
  }
}
console.log(`files: ${files.length} (itch.io takes at most 1000; warn at ${FILE_WARN}, fail at ${FILE_LIMIT})`);
if (files.length > FILE_LIMIT) {
  console.error(`  ${files.length - FILE_LIMIT} files over the limit`);
  failed = true;
} else if (files.length > FILE_WARN) {
  console.warn(`  warning: ${files.length} files, close to itch.io's 1000-file limit`);
}

for (const required of REQUIRED_FILES) {
  if (!fs.existsSync(path.join(DIST, required))) {
    console.error(`missing ${required} in dist/ (the build must ship its public files)`);
    failed = true;
  }
}

process.exit(failed ? 1 : 0);
