import { use, useRef, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import type { Vector3 } from 'three'
import { getNearestAddress, getSky, type Address } from '../api'
import { Player, usePlayer } from '../page/Player'
import { usePageSky } from '../scene/SunLight'
import { brink, Town } from './Town'

const skyPromise = getSky()
const camera = { position: [60, 105, -300] as [number, number, number], fov: 35, near: 5, far: 1500 }

export default function Explore({ onChoose }: { onChoose: (address: Address) => void }) {
  const path = use(skyPromise)
  const player = usePlayer(path, true)
  const [slow, setSlow] = useState(false)
  const [pin, setPin] = useState<Vector3 | null>(null)
  const [picked, setPicked] = useState<Address | null>(null)
  const [message, setMessage] = useState('')
  const lastPick = useRef(0)

  usePageSky(player.sun)

  async function pick(point: Vector3) {
    const number = ++lastPick.current
    setPin(point)
    setPicked(null)
    setMessage('Finding the address…')
    const address = await getNearestAddress(brink.x + point.x, brink.y - point.z).catch(() => null)
    if (number !== lastPick.current) return
    setPicked(address)
    setMessage('No address found here. Try another building.')
  }

  return (
    <>
      <Canvas flat shadows="percentage" frameloop="demand" dpr={slow ? 0.75 : [1, 1.5]} camera={camera} aria-label="3D map of Deventer">
        <Town sun={player.sun} pin={pin} onPick={pick} onSlow={() => setSlow(true)} />
      </Canvas>
      <div className="explore-bottom">
        <div className="explore-panel" aria-live="polite">
          {picked ? (
            <div>
              <strong>{picked.name}</strong>
              <button onClick={() => onChoose(picked)}>See its sun</button>
            </div>
          ) : (
            <p>{message || 'Drag to move around Deventer, scroll or pinch to zoom, and click a house to check its sun.'}</p>
          )}
        </div>
        <Player player={player} />
      </div>
    </>
  )
}
