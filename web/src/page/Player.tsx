import { useEffect, useState } from 'react'
import type { SunPoint } from '../api'
import { clock } from '../format'

const stepsPerSecond = 9
const nightSteps = 24
const stepMinutes = 5

function startStep(path: SunPoint[]) {
  const now = path.findIndex((point) => Date.parse(point.time) >= Date.now())
  return now > 0 ? now : Math.floor(path.length / 2)
}

function afterSunset(path: SunPoint[], steps: number): SunPoint {
  const before = path[path.length - 2]
  const end = path[path.length - 1]
  const start = Number(end.time.slice(11, 13)) * 60 + Number(end.time.slice(14, 16))
  const minutes = start + Math.floor(steps) * stepMinutes
  const hours = String(Math.floor(minutes / 60) % 24).padStart(2, '0')
  const rest = String(minutes % 60).padStart(2, '0')
  const go = (a: number, b: number) => b + (b - a) * steps
  return {
    time: `${end.time.slice(0, 11)}${hours}:${rest}${end.time.slice(16)}`,
    x: go(before.x, end.x),
    y: go(before.y, end.y),
    z: go(before.z, end.z),
    sunshine: end.sunshine,
  }
}

function between(path: SunPoint[], step: number): SunPoint {
  const end = path.length - 1
  if (step > end) return afterSunset(path, step - end)
  const from = path[Math.floor(step)]
  const to = path[Math.ceil(step)]
  const part = step % 1
  const mix = (a: number, b: number) => a + (b - a) * part
  return {
    time: from.time,
    x: mix(from.x, to.x),
    y: mix(from.y, to.y),
    z: mix(from.z, to.z),
    sunshine: mix(from.sunshine, to.sunshine),
  }
}

export function usePlayer(path: SunPoint[], showcase: boolean) {
  const last = path.length - 1 + (showcase ? nightSteps : 0)
  const [step, setStep] = useState(() => (showcase ? Math.floor(path.length / 2) : startStep(path)))
  const [playing, setPlaying] = useState(false)
  const [clearSky, setClearSky] = useState(showcase)
  const running = playing && step < last

  useEffect(() => {
    if (!running) return
    let before = performance.now()
    let frame = requestAnimationFrame(function move(now) {
      const moved = ((now - before) / 1000) * stepsPerSecond
      before = now
      setStep((current) => Math.min(last, current + moved))
      frame = requestAnimationFrame(move)
    })
    return () => cancelAnimationFrame(frame)
  }, [running, last])

  function play() {
    if (step >= last) setStep(0)
    setPlaying(!running)
  }

  function moveTo(next: number) {
    setPlaying(false)
    setStep(next)
  }

  const shown = Math.min(step, last)
  const forecast = between(path, shown)
  const sun = clearSky ? { ...forecast, sunshine: 1 } : forecast
  return { sun, step: shown, last, playing: running, clearSky, play, moveTo, setClearSky }
}

export function Player({ player }: { player: ReturnType<typeof usePlayer> }) {
  const time = clock(player.sun.time)
  return (
    <div className="player">
      <button onClick={player.play}>{player.playing ? 'Pause' : 'Play the day'}</button>
      <input
        type="range"
        aria-label="Time of day"
        aria-valuetext={time}
        min={0}
        max={player.last}
        step="any"
        value={player.step}
        onChange={(e) => player.moveTo(Number(e.target.value))}
      />
      <output>{time}</output>
      <label>
        <input type="checkbox" checked={player.clearSky} onChange={(e) => player.setClearSky(e.target.checked)} />
        Without clouds
      </label>
    </div>
  )
}
