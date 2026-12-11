import { use, useEffect, useMemo } from 'react'
import { useThree } from '@react-three/fiber'
import { Html, Line, OrbitControls } from '@react-three/drei'
import type { Spot, SunPoint } from '../api'
import { cityRadius, windowLights, windowTexture, type City } from './city'
import type { Ground } from './ground'
import { Lamps, Traffic } from './Street'
import { darkness, place, SunLight } from './SunLight'
import { Trees } from './Trees'

const sunDistance = cityRadius + 8

interface Props {
  cityPromise: Promise<City>
  groundPromise: Promise<Ground>
  path: SunPoint[]
  sun: SunPoint
  spots: (Spot & { lit: boolean })[]
  homeGround: number
  zoom: number
  onSlow: () => void
}

export function Scene({ cityPromise, groundPromise, path, sun, spots, homeGround, zoom, onSlow }: Props) {
  const city = use(cityPromise)
  const ground = use(groundPromise)
  const camera = useThree((state) => state.camera)
  const size = useThree((state) => state.size)
  const invalidate = useThree((state) => state.invalidate)

  const windows = useMemo(() => windowTexture(), [])
  const glow = useMemo(() => windowLights(true), [])
  const homeLit = spots.some((spot) => spot.lit)
  const pinTop = city.homeTop + 6
  const minutes = Date.parse(sun.time) / 60000
  const arc = useMemo(() => path.map((point) => place(point, sunDistance)), [path])

  useEffect(() => {
    const shift = size.width > 900 ? Math.min(240, size.width * 0.17) : 0
    camera.zoom = zoom
    camera.setViewOffset(size.width, size.height, -shift, 0, size.width, size.height)
    camera.updateProjectionMatrix()
    invalidate()
  }, [camera, invalidate, zoom, size.width, size.height])

  return (
    <>
      <SunLight sun={sun} radius={cityRadius} scenery={city} onSlow={onSlow} />

      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[cityRadius, 128]} />
        <meshLambertMaterial map={ground.map} />
      </mesh>
      <mesh position={[0, -4.1, 0]}>
        <cylinderGeometry args={[cityRadius, cityRadius - 6, 8, 128]} />
        <meshLambertMaterial color="#8a6a4b" />
      </mesh>
      <mesh geometry={city.walls} castShadow receiveShadow>
        <meshLambertMaterial map={windows} vertexColors />
      </mesh>
      <mesh geometry={city.home} castShadow receiveShadow>
        <meshLambertMaterial
          map={windows}
          emissiveMap={glow}
          emissive="#ffae2b"
          emissiveIntensity={homeLit ? 1.2 : 0}
          vertexColors
        />
      </mesh>
      <mesh geometry={city.roofs} castShadow receiveShadow>
        <meshLambertMaterial vertexColors />
      </mesh>
      <Trees places={ground.trees} />
      <Traffic roads={ground.roads} bikes={ground.bikes} minutes={minutes} />
      <Lamps roads={ground.roads} bikes={ground.bikes} glow={darkness(sun.z)} />
      <mesh geometry={city.outside} castShadow>
        <meshBasicMaterial colorWrite={false} depthWrite={false} />
      </mesh>

      <Line points={arc} color="white" lineWidth={2.5} dashed dashSize={5} gapSize={4} />
      <mesh position={place(sun, sunDistance)}>
        <sphereGeometry args={[7, 32, 32]} />
        <meshBasicMaterial color={sun.sunshine > 0.05 ? '#ffc531' : '#eef2f6'} toneMapped={false} />
      </mesh>

      {spots.map((spot) => (
        <mesh key={spot.side} position={[spot.x, spot.z - homeGround, -spot.y]}>
          <sphereGeometry args={[1.6, 24, 24]} />
          <meshBasicMaterial color={spot.lit ? '#ff5a1f' : '#10243e'} toneMapped={false} />
        </mesh>
      ))}

      <mesh position={[0, pinTop + 6, 0]} rotation={[Math.PI, 0, 0]}>
        <coneGeometry args={[3.5, 11, 24]} />
        <meshBasicMaterial color="#ff5a1f" toneMapped={false} />
      </mesh>
      <Html position={[0, pinTop + 13, 0]} center zIndexRange={[1, 0]} pointerEvents="none">
        <div className="home-label">Your home</div>
      </Html>

      <OrbitControls target={[0, -14, 0]} enablePan={false} enableZoom={false} minPolarAngle={0.3} maxPolarAngle={1.4} />
    </>
  )
}
