import earcut from 'earcut';

function normalOf(points) {
  const n = [0, 0, 0];
  points.forEach((a, i) => {
    const b = points[(i + 1) % points.length];
    n[0] += (a[1] - b[1]) * (a[2] + b[2]);
    n[1] += (a[2] - b[2]) * (a[0] + b[0]);
    n[2] += (a[0] - b[0]) * (a[1] + b[1]);
  });
  return n;
}

function flattestAxes([x, y, z]) {
  const [ax, ay, az] = [x, y, z].map(Math.abs);
  if (az >= ax && az >= ay) return [0, 1];
  return ay >= ax ? [0, 2] : [1, 2];
}

function facing(a, b, c, normal) {
  const e = b.map((k, i) => k - a[i]);
  const g = c.map((k, i) => k - a[i]);
  return (e[1] * g[2] - e[2] * g[1]) * normal[0]
    + (e[2] * g[0] - e[0] * g[2]) * normal[1]
    + (e[0] * g[1] - e[1] * g[0]) * normal[2];
}

export function triangulate(rings, pointAt) {
  const normal = normalOf(rings[0].map(pointAt));
  const [u, v] = flattestAxes(normal);
  const ids = rings.flat();
  const holes = [];
  let count = 0;
  for (const ring of rings.slice(0, -1)) holes.push(count += ring.length);
  const cut = earcut(ids.flatMap(i => [pointAt(i)[u], pointAt(i)[v]]), holes, 2);
  const triangles = [];
  for (let t = 0; t < cut.length; t += 3) {
    const [a, b, c] = [ids[cut[t]], ids[cut[t + 1]], ids[cut[t + 2]]];
    const flipped = facing(pointAt(a), pointAt(b), pointAt(c), normal) < 0;
    triangles.push(a, flipped ? c : b, flipped ? b : c);
  }
  return triangles;
}
