import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { gzipSync } from 'node:zlib';

const SITE = 'https://api.pdok.nl';
const DEVENTER = 'POLYGON((204500 469500,216500 469500,216500 478000,204500 478000,204500 469500))';
const LAYERS = ['wegdeel', 'ondersteunendwegdeel', 'waterdeel', 'vegetatieobject', 'begroeidterreindeel', 'onbegroeidterreindeel'];
const SIZE = 250;
const CACHE = new URL('./cache/', import.meta.url).pathname;
const TILES = new URL('../tiles/', import.meta.url).pathname;
const OUT = new URL('../ground/', import.meta.url).pathname;
const ZIP = path.join(CACHE, 'ground.zip');

async function download() {
  const requests = `${SITE}/lv/bgt/download/v1_0/full/custom`;
  const body = JSON.stringify({ featuretypes: LAYERS, format: 'gmllight', geofilter: DEVENTER });
  const request = await fetch(requests, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body });
  const { downloadRequestId } = await request.json();
  while (true) {
    const answer = await (await fetch(`${requests}/${downloadRequestId}/status`)).json();
    if (answer.status === 'COMPLETED') {
      const file = await fetch(SITE + answer._links.download.href);
      fs.writeFileSync(ZIP, Buffer.from(await file.arrayBuffer()));
      return;
    }
    if (answer.status !== 'PENDING' && answer.status !== 'RUNNING') throw new Error(answer.status);
    await new Promise(resolve => setTimeout(resolve, 5000));
  }
}

function kindOf(layer, { use, surface, plant }) {
  if (layer === 'waterdeel') return 'water';
  if (layer === 'vegetatieobject') return plant === 'boom' ? 'trees' : null;
  if (layer === 'begroeidterreindeel') return /bos|struiken|houtwal/.test(surface) ? 'wood' : 'grass';
  if (layer === 'onbegroeidterreindeel') return surface === 'erf' ? 'yard' : surface === 'zand' ? 'sand' : 'path';
  if (layer === 'ondersteunendwegdeel') return surface === 'groenvoorziening' ? 'grass' : 'path';
  if (/rijbaan|overweg/.test(use)) return 'road';
  if (use === 'fietspad') return 'bike';
  if (use === 'parkeervlak') return 'parking';
  if (use === 'spoorbaan') return 'rail';
  return 'path';
}

async function* readLayer(layer) {
  const unzip = spawn('unzip', ['-p', ZIP, `bgt_${layer}.gml`]);
  let lines = [];
  for await (const line of createInterface({ input: unzip.stdout })) {
    lines.push(line);
    if (!line.includes('</gml:featureMember>')) continue;
    const text = lines.join('');
    lines = [line.split('</gml:featureMember>')[1]];
    const value = name => text.match(new RegExp(`<imgeo-s:${name}>([^<]*)<`))?.[1];
    if (value('eindRegistratie') || value('objectEindTijd') || Number(value('relatieveHoogteligging')) < 0) continue;
    const kind = kindOf(layer, { use: value('bgt-functie'), surface: value('bgt-fysiekVoorkomen'), plant: value('plus-type') });
    if (!kind) continue;
    const shapes = kind === 'trees' ? [text] : text.match(/<gml:Polygon.*?<\/gml:Polygon>/g) ?? [];
    for (const shape of shapes) {
      const rings = [...shape.matchAll(/<gml:pos(?:List)?[^>]*>([^<]*)</g)].map(match => match[1].trim().split(/\s+/).map(Number));
      if (rings.length) yield { kind, rings };
    }
  }
}

function tilesUnder([outer]) {
  const range = axis => {
    const places = outer.filter((_, i) => i % 2 === axis).map(k => Math.floor(k / SIZE));
    const first = places.reduce((a, b) => Math.min(a, b));
    const last = places.reduce((a, b) => Math.max(a, b));
    return Array.from({ length: last - first + 1 }, (_, i) => first + i);
  };
  return range(0).flatMap(column => range(1).map(row => [column, row]));
}

fs.mkdirSync(CACHE, { recursive: true });
if (!fs.existsSync(ZIP)) await download();

const nearHomes = new Set();
for (const file of fs.readdirSync(TILES)) {
  const [column, row] = file.split('.')[0].split('_').map(Number);
  for (const c of [-1, 0, 1]) for (const r of [-1, 0, 1]) nearHomes.add(`${column + c}_${row + r}`);
}

const tiles = new Map();
const counts = {};
for (const layer of LAYERS) {
  for await (const { kind, rings } of readLayer(layer)) {
    counts[kind] = (counts[kind] ?? 0) + 1;
    for (const [column, row] of tilesUnder(rings)) {
      const name = `${column}_${row}`;
      if (!nearHomes.has(name)) continue;
      const corner = [column * SIZE, row * SIZE];
      if (!tiles.has(name)) tiles.set(name, []);
      tiles.get(name).push({ kind, rings: rings.map(ring => ring.map((k, i) => Math.round((k - corner[i % 2]) * 10))) });
    }
  }
}

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT);
let bytes = 0;
for (const [name, shapes] of tiles) {
  const file = gzipSync(JSON.stringify(shapes), { level: 9 });
  bytes += file.length;
  fs.writeFileSync(path.join(OUT, `${name}.json.gz`), file);
}
console.log({ ...counts, tiles: tiles.size, megabytes: +(bytes / 1e6).toFixed(1) });
