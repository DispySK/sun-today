import fs from 'node:fs';
import path from 'node:path';
import { gzipSync } from 'node:zlib';
import { deserialize } from 'flatgeobuf/lib/mjs/geojson.js';
import { triangulate } from './triangulate.js';

const INDEX = 'https://data.3dbag.nl/latest/tile_index.fgb';
const DEVENTER = { minX: 204500, minY: 469500, maxX: 216500, maxY: 478000 };
const SIZE = 250;
const CACHE = new URL('./cache/', import.meta.url).pathname;
const OUT = new URL('../tiles/', import.meta.url).pathname;

async function download(url) {
  const file = path.join(CACHE, path.basename(url, '.gz'));
  if (!fs.existsSync(file)) {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`${response.status} ${url}`);
    fs.writeFileSync(file, Buffer.from(await response.arrayBuffer()));
  }
  return fs.readFileSync(file);
}

function touchesDeventer(feature) {
  const points = feature.geometry.coordinates.flat(feature.geometry.type === 'MultiPolygon' ? 2 : 1);
  const xs = points.map(p => p[0]);
  const ys = points.map(p => p[1]);
  return Math.min(...xs) < DEVENTER.maxX && Math.max(...xs) > DEVENTER.minX
    && Math.min(...ys) < DEVENTER.maxY && Math.max(...ys) > DEVENTER.minY;
}

function readBuilding(id, city) {
  const { scale, translate } = city.transform;
  const pointAt = i => city.vertices[i].map((k, axis) => k * scale[axis] + translate[axis]);
  const building = city.CityObjects[id];
  const walls = [];
  const roofs = [];
  for (const part of [building, ...(building.children ?? []).map(child => city.CityObjects[child])]) {
    for (const geometry of part.geometry ?? []) {
      if (geometry.lod !== '2.2') continue;
      geometry.boundaries.forEach((shell, s) => shell.forEach((rings, i) => {
        const type = geometry.semantics.surfaces[geometry.semantics.values[s][i]]?.type;
        if (type === 'GroundSurface') return;
        (type === 'RoofSurface' ? roofs : walls).push(...triangulate(rings, pointAt));
      }));
    }
  }
  if (!roofs.length) return null;
  const used = [...new Set([...walls, ...roofs])];
  const points = used.map(pointAt);
  const middle = axis => (Math.min(...points.map(p => p[axis])) + Math.max(...points.map(p => p[axis]))) / 2;
  const tile = [Math.floor(middle(0) / SIZE), Math.floor(middle(1) / SIZE)];
  const place = new Map(used.map((i, n) => [i, n]));
  const facts = building.attributes;
  return {
    tile: tile.join('_'),
    row: {
      id: id.split('.').pop(),
      year: facts.oorspronkelijkbouwjaar ?? null,
      floors: facts.b3_bouwlagen ?? null,
      ground: facts.b3_h_maaiveld ?? Math.min(...points.map(p => p[2])),
      points: points.flatMap(p => [p[0] - tile[0] * SIZE, p[1] - tile[1] * SIZE, p[2]].map(k => Math.round(k * 100))),
      walls: walls.map(i => place.get(i)),
      roofs: roofs.map(i => place.get(i))
    }
  };
}

fs.mkdirSync(CACHE, { recursive: true });
const sources = [];
for await (const feature of deserialize(new Uint8Array(await download(INDEX)))) {
  if (touchesDeventer(feature)) sources.push(feature.properties.cj_download);
}

const tiles = new Map();
const seen = new Set();
let skipped = 0;
for (const url of sources) {
  const city = JSON.parse(await download(url));
  for (const [id, object] of Object.entries(city.CityObjects)) {
    if (object.type !== 'Building' || seen.has(id)) continue;
    seen.add(id);
    const building = readBuilding(id, city);
    if (!building) { skipped++; continue; }
    if (!tiles.has(building.tile)) tiles.set(building.tile, []);
    tiles.get(building.tile).push(building.row);
  }
}

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT);
let bytes = 0;
for (const [name, rows] of tiles) {
  const file = gzipSync(JSON.stringify(rows), { level: 9 });
  bytes += file.length;
  fs.writeFileSync(path.join(OUT, `${name}.json.gz`), file);
}
console.log({ sources: sources.length, buildings: seen.size - skipped, skipped, tiles: tiles.size, megabytes: +(bytes / 1e6).toFixed(1) });
