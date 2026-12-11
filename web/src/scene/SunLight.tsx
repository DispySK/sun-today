import { useEffect, useRef, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Color, MathUtils, Object3D } from 'three'
import type { SunPoint } from '../api'

const lowSun = new Color('#ff9d5c')
const highSun = new Color('#fff1d6')
const daySky = new Color('#8fd0f5')
const duskSky = new Color('#f2ae86')
const nightSky = new Color('#16244a')
const greySky = new Color('#b9c6d3')
const dayLight = new Color('#e4f1ff')
const nightLight = new Color('#7088c8')

interface Props {
  sun: SunPoint
  radius: number
  scenery: unknown
  middle?: [number, number]
  onSlow: () => void
}

export function place(point: { x: number; y: number; z: number }, distance: number): [number, number, number] {
  return [point.x * distance, point.z * distance, -point.y * distance]
}

export function darkness(height: number) {
  return MathUtils.clamp((0.03 - height) / 0.11, 0, 1)
}

export function skyColor(height: number) {
  const dark = darkness(height)
  return daySky.clone().lerp(duskSky, Math.min(1, dark * 2)).lerp(nightSky, Math.max(0, dark * 2 - 1))
}

export function usePageSky(sun: SunPoint) {
  const sky = skyColor(sun.z).lerp(greySky, (1 - sun.sunshine) * 0.45).getStyle()
  const night = darkness(sun.z) > 0.6

  useEffect(() => {
    const root = document.documentElement
    root.style.setProperty('--sky', sky)
    root.classList.toggle('night', night)
    return () => {
      root.style.removeProperty('--sky')
      root.classList.remove('night')
    }
  }, [sky, night])
}

export function SunLight({ sun, radius, scenery, middle = [0, 0], onSlow }: Props) {
  const gl = useThree((state) => state.gl)
  const invalidate = useThree((state) => state.invalidate)
  const [target] = useState(() => new Object3D())
  const [middleX, middleZ] = middle

  useEffect(() => {
    gl.shadowMap.autoUpdate = false
    gl.shadowMap.needsUpdate = true
    invalidate()
  }, [gl, invalidate, scenery, middleX, middleZ, sun.x, sun.y, sun.z])

  const slowFrames = useRef(0)
  useFrame((_, seconds) => {
    if (seconds < 0.035 || seconds > 0.3) return
    slowFrames.current++
    if (slowFrames.current === 15) onSlow()
  })

  const color = lowSun.clone().lerp(highSun, MathUtils.clamp(sun.z / 0.35, 0, 1))
  const dark = darkness(sun.z)
  const [x, y, z] = place(sun, 600)

  return (
    <>
      <hemisphereLight
        color={dayLight.clone().lerp(nightLight, dark)}
        groundColor="#b9cf9a"
        intensity={(2.1 - sun.sunshine * 0.6) * (1 - dark * 0.6)}
      />
      <primitive object={target} position={[middleX, 0, middleZ]} />
      <directionalLight
        castShadow
        target={target}
        position={[middleX + x, y, middleZ + z]}
        color={color}
        intensity={(0.4 + sun.sunshine * 3.2) * (1 - dark)}
        shadow-mapSize={[2048, 2048]}
        shadow-normalBias={0.4}
        shadow-camera-left={-radius}
        shadow-camera-right={radius}
        shadow-camera-top={radius}
        shadow-camera-bottom={-radius}
        shadow-camera-near={1}
        shadow-camera-far={1200}
      />
    </>
  )
}
