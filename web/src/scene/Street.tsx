import { useLayoutEffect, useMemo, useRef } from 'react'
import { useThree } from '@react-three/fiber'
import { Color, Euler, Matrix4, Quaternion, Vector3, type InstancedMesh } from 'three'
import { cityRadius } from './city'

export interface Route {
  points: [number, number][]
  ends: number[]
  side: number
  shape: [number, number][][]
}

interface Spot {
  x: number
  z: number
  angle: number
}

export function routesIn(shapes: { kind: string; rings: [number, number][][] }[], kind: string) {
  return shapes
    .filter((shape) => shape.kind === kind)
    .flatMap((shape) => shape.rings.map((ring, i) => makeRoute(ring, i === 0, shape.rings)))
    .filter((route) => route.ends.at(-1)! > 30 && route.points.some(([x, z]) => Math.hypot(x, z) < cityRadius))
}

function makeRoute(points: [number, number][], outer: boolean, shape: [number, number][][]): Route {
  let area = 0
  let length = 0
  const ends = [0]
  points.forEach(([x, z], i) => {
    const [nx, nz] = points[(i + 1) % points.length]
    area += x * nz - nx * z
    length += Math.hypot(nx - x, nz - z)
    ends.push(length)
  })
  return { points, ends, side: (area > 0) === outer ? 1 : -1, shape }
}

function spotOn(route: Route, distance: number, inset: number): Spot {
  const total = route.ends.at(-1)!
  const d = ((distance % total) + total) % total
  const i = Math.max(0, route.ends.findIndex((end) => end > d) - 1)
  const [x, z] = route.points[i]
  const [nx, nz] = route.points[(i + 1) % route.points.length]
  const part = (d - route.ends[i]) / (route.ends[i + 1] - route.ends[i] || 1)
  const length = Math.hypot(nx - x, nz - z) || 1
  const dx = (nx - x) / length
  const dz = (nz - z) / length
  return {
    x: x + (nx - x) * part - dz * inset * route.side,
    z: z + (nz - z) * part + dx * inset * route.side,
    angle: Math.atan2(dx, dz),
  }
}

function inside(shape: [number, number][][], x: number, z: number) {
  let hit = false
  for (const ring of shape) {
    ring.forEach(([ax, az], i) => {
      const [bx, bz] = ring[(i + 1) % ring.length]
      if (az > z !== bz > z && x < ax + ((z - az) * (bx - ax)) / (bz - az)) hit = !hit
    })
  }
  return hit
}

function fits(route: Route, spot: Spot, reach: number) {
  const dx = Math.sin(spot.angle) * reach
  const dz = Math.cos(spot.angle) * reach
  return [0, 1, -1].every((k) => inside(route.shape, spot.x + dx * k, spot.z + dz * k))
}

const matrix = new Matrix4()
const turn = new Quaternion()
const hidden = new Vector3(0, 0, 0)
const grow = new Vector3(1, 1, 1)

function useSpots(mesh: React.RefObject<InstancedMesh>, spots: (Spot | null)[], lift: number, colors?: Color[]) {
  const invalidate = useThree((state) => state.invalidate)
  useLayoutEffect(() => {
    spots.forEach((spot, i) => {
      const shown = spot && Math.hypot(spot.x, spot.z) < cityRadius - 4
      turn.setFromEuler(new Euler(0, spot?.angle ?? 0, 0))
      matrix.compose(new Vector3(spot?.x ?? 0, lift, spot?.z ?? 0), turn, shown ? grow : hidden)
      mesh.current.setMatrixAt(i, matrix)
      if (colors) mesh.current.setColorAt(i, colors[i % colors.length])
    })
    mesh.current.instanceMatrix.needsUpdate = true
    if (mesh.current.instanceColor) mesh.current.instanceColor.needsUpdate = true
    invalidate()
  })
}

const carColors = ['#e8412c', '#2f6fd6', '#f4f1ea', '#ffc531', '#1f9e8f', '#3a3f4a', '#f08a2c'].map((c) => new Color(c))
const bikeColors = ['#1d2433', '#c2382a', '#2f6fd6', '#f4f1ea'].map((c) => new Color(c))

interface MoverProps {
  routes: Route[]
  minutes: number
  count: number
  speed: number
  inset: number
  size: [number, number, number]
  colors: Color[]
}

function Movers({ routes, minutes, count, speed, inset, size, colors }: MoverProps) {
  const mesh = useRef<InstancedMesh>(null!)
  const total = routes.length ? count : 0
  const spots = Array.from({ length: total }, (_, i) => {
    const route = routes[i % routes.length]
    const spot = spotOn(route, i * 47.3 + minutes * speed * (1 + (i % 3) * 0.2), inset)
    return fits(route, spot, size[2] / 2) ? spot : null
  })
  useSpots(mesh, spots, size[1] / 2 + 0.1, colors)
  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, total]} castShadow>
      <boxGeometry args={size} />
      <meshLambertMaterial />
    </instancedMesh>
  )
}

export function Traffic({ roads, bikes, minutes }: { roads: Route[]; bikes: Route[]; minutes: number }) {
  return (
    <>
      <Movers routes={roads} minutes={minutes} count={Math.min(45, roads.length * 3)} speed={9} inset={2.2} size={[2.4, 1.9, 5.2]} colors={carColors} />
      <Movers routes={bikes} minutes={minutes} count={Math.min(30, bikes.length * 2)} speed={4} inset={0.8} size={[0.7, 2, 2.1]} colors={bikeColors} />
    </>
  )
}

export function Lamps({ roads, bikes, glow }: { roads: Route[]; bikes: Route[]; glow: number }) {
  const poles = useRef<InstancedMesh>(null!)
  const heads = useRef<InstancedMesh>(null!)
  const spots = useMemo(() => {
    const paths = [...roads, ...bikes]
    return roads
      .flatMap((route) => Array.from({ length: Math.floor(route.ends.at(-1)! / 28) }, (_, i) => spotOn(route, i * 28 + 10, -0.8)))
      .filter((spot) => !paths.some((route) => inside(route.shape, spot.x, spot.z)))
      .slice(0, 150)
  }, [roads, bikes])
  useSpots(poles, spots, 2.6)
  useSpots(heads, spots, 5.4)
  const head = new Color('#5b6472').lerp(new Color('#ffd27a'), glow)
  return (
    <>
      <instancedMesh ref={poles} args={[undefined, undefined, spots.length]}>
        <cylinderGeometry args={[0.12, 0.16, 5.2, 5]} />
        <meshLambertMaterial color="#3a4150" />
      </instancedMesh>
      <instancedMesh ref={heads} args={[undefined, undefined, spots.length]}>
        <sphereGeometry args={[0.55, 8, 8]} />
        <meshBasicMaterial color={head} toneMapped={false} />
      </instancedMesh>
    </>
  )
}
