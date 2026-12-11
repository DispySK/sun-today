import { useCallback, useEffect, useMemo, useRef, useState, type ComponentRef } from 'react'
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import { MapControls } from '@react-three/drei'
import { MathUtils, MeshLambertMaterial, Vector3, type Fog } from 'three'
import type { SunPoint } from '../api'
import { Block } from './Block'
import { tileSize, windowLights, windowTexture } from '../scene/city'
import { darkness, skyColor, SunLight } from '../scene/SunLight'

export const brink = { x: 207785, y: 474105 }
const edges = { west: 205000, east: 216000, south: 470000, north: 477500 }
const steps = [-2, -1, 0, 1, 2]
const around = steps
  .flatMap((c) => steps.map((r) => [c, r]))
  .filter(([c, r]) => Math.hypot(c, r) < 2.1)
  .toSorted((a, b) => Math.hypot(...a) - Math.hypot(...b))
const closeUp = 170

interface Props {
  sun: SunPoint
  pin: Vector3 | null
  onPick: (point: Vector3) => void
  onSlow: () => void
}

export function Town({ sun, pin, onPick, onSlow }: Props) {
  const [column, setColumn] = useState(Math.floor(brink.x / tileSize))
  const [row, setRow] = useState(Math.floor(brink.y / tileSize))
  const [loads, setLoads] = useState(0)
  const invalidate = useThree((state) => state.invalidate)
  const walls = useMemo(
    () => new MeshLambertMaterial({ map: windowTexture(), emissiveMap: windowLights(), emissive: 'white', vertexColors: true }),
    [],
  )
  const controls = useRef<ComponentRef<typeof MapControls>>(null!)
  const fog = useRef<Fog>(null!)
  const flight = useRef<Vector3 | null>(null)
  const countLoad = useCallback(() => setLoads((count) => count + 1), [])

  walls.emissiveIntensity = darkness(sun.z) * 1.4

  useEffect(() => {
    if (!pin) return
    flight.current = pin.clone()
    invalidate()
  }, [pin, invalidate])

  useFrame(({ camera }, seconds) => {
    const target = controls.current.target
    const goal = flight.current
    if (goal) {
      const ease = 1 - Math.exp(-Math.min(seconds, 0.05) * 5)
      const offset = camera.position.clone().sub(target)
      offset.setLength(MathUtils.lerp(offset.length(), Math.min(offset.length(), closeUp), ease))
      target.lerp(goal, ease)
      camera.position.copy(target).add(offset)
      controls.current.update()
      if (target.distanceTo(goal) < 0.5) flight.current = null
      invalidate()
    }
    const distance = camera.position.distanceTo(target)
    fog.current.near = distance + 40
    fog.current.far = distance + 310
  })

  function middleOf(c: number, r: number): [number, number] {
    return [(c + 0.5) * tileSize - brink.x, brink.y - (r + 0.5) * tileSize]
  }

  const stayInTown = useCallback(() => {
    const { target, object: camera } = controls.current
    const x = MathUtils.clamp(target.x, edges.west - brink.x, edges.east - brink.x)
    const z = MathUtils.clamp(target.z, brink.y - edges.north, brink.y - edges.south)
    camera.position.x += x - target.x
    camera.position.z += z - target.z
    target.x = x
    target.z = z
    setColumn(Math.floor((brink.x + x) / tileSize))
    setRow(Math.floor((brink.y - z) / tileSize))
  }, [])

  const stopFlying = useCallback(() => {
    flight.current = null
  }, [])

  function pick(event: ThreeEvent<MouseEvent>) {
    event.stopPropagation()
    if (event.delta < 5) onPick(event.point)
  }

  return (
    <>
      <fog ref={fog} attach="fog" args={['#8fd0f5', 400, 800]} color={skyColor(sun.z)} />
      <SunLight sun={sun} radius={330} scenery={loads} middle={middleOf(column, row)} onSlow={onSlow} />
      {around.map(([c, r]) => {
        const [x, z] = middleOf(column + c, row + r)
        return (
          <Block
            key={`${column + c}_${row + r}`}
            column={column + c}
            row={row + r}
            position={[x, 0, z]}
            walls={walls}
            onLoad={countLoad}
            onPick={pick}
          />
        )
      })}
      {pin && (
        <mesh position={[pin.x, pin.y + 9, pin.z]} rotation={[Math.PI, 0, 0]}>
          <coneGeometry args={[4, 12, 24]} />
          <meshBasicMaterial color="#ff5a1f" />
        </mesh>
      )}
      <MapControls
        ref={controls}
        minDistance={60}
        maxDistance={420}
        minPolarAngle={0.2}
        maxPolarAngle={1.3}
        onChange={stayInTown}
        onStart={stopFlying}
      />
    </>
  )
}
