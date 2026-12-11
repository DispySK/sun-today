import { Suspense, useMemo, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import type { Day, SunAnswer } from '../api'
import { loadCity } from './city'
import { loadGround } from './ground'
import { isLit, lightAt } from '../format'
import { Player, type usePlayer } from '../page/Player'
import { usePageSky } from './SunLight'
import { Scene } from './Scene'

const sides = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west']

interface Props {
  answer: SunAnswer
  day: Day
  player: ReturnType<typeof usePlayer>
}

function cameraPosition(side: string): [number, number, number] {
  const angle = ((sides.indexOf(side) * 45 + 20) * Math.PI) / 180
  return [Math.sin(angle) * 480, 330, -Math.cos(angle) * 480]
}

export default function Stage({ answer, day, player }: Props) {
  const { address, home, spots } = answer
  const path = day.sun
  const { sun, clearSky } = player
  const [zoom, setZoom] = useState(window.innerWidth < 600 ? 1.5 : 1.8)
  const [slow, setSlow] = useState(false)
  const [camera] = useState(() => ({ position: cameraPosition(day.windows[0]?.side ?? 'south'), fov: 32, near: 10, far: 2000 }))
  const cityPromise = useMemo(() => loadCity(address.x, address.y, home.buildingId), [address.x, address.y, home.buildingId])
  const groundPromise = useMemo(() => loadGround(address.x, address.y), [address.x, address.y])

  const time = Date.parse(sun.time)
  usePageSky(sun)

  const litSpots = spots.map((spot) => {
    const window = day.windows.find((w) => w.side === spot.side)
    return { ...spot, lit: !!window && isLit(lightAt(window, time), clearSky) }
  })

  return (
    <>
      <Suspense fallback={<p className="message">Building your neighbourhood…</p>}>
        <Canvas flat shadows="percentage" frameloop="demand" dpr={slow ? 0.75 : [1, 1.5]} camera={camera} aria-label="3D view of your neighbourhood">
          <Scene
            cityPromise={cityPromise}
            groundPromise={groundPromise}
            path={path}
            sun={sun}
            spots={litSpots}
            homeGround={home.ground}
            zoom={zoom}
            onSlow={() => setSlow(true)}
          />
        </Canvas>
      </Suspense>

      <div className="zoom">
        <button aria-label="Zoom in" onClick={() => setZoom(Math.min(6, zoom * 1.4))}>+</button>
        <button aria-label="Zoom out" onClick={() => setZoom(Math.max(0.8, zoom / 1.4))}>−</button>
      </div>

      <Player player={player} />
    </>
  )
}
