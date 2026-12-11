import { lazy, Suspense, useEffect, useState } from 'react'
import type { Day, SunAnswer } from '../api'
import { clock, dayName, duration, floorName, isLit, lightAt, littleSun } from '../format'
import { usePlayer } from './Player'
import { SunBar } from './SunBar'
import { StageGuard } from '../scene/StageGuard'

const Stage = lazy(() => import('../scene/Stage'))
const stepTime = 5 * 60000

interface Props {
  answer: SunAnswer
  floor: number
  dayIndex: number
  onFloor: (floor: number) => void
  onDay: (index: number) => void
}

function headline(day: Day, when: string, shown: number) {
  if (day.expectedMinutes === 0) return `No sun ${when}`
  const start = day.expectedMinutes < littleSun ? 'Only' : 'Yes,'
  return `${start} about ${duration(shown)} ${when}`
}

function reason(day: Day, weather: boolean) {
  if (day.clearSkyMinutes === 0) return 'The sun stays behind buildings all day on this floor.'
  if (!weather) return `Best side: ${day.windows[0].side}. There is no weather forecast right now, so this is for a clear sky.`
  if (day.expectedMinutes > 0) return `Best side: ${day.windows[0].side}. With a clear sky it would be ${duration(day.clearSkyMinutes)}.`
  return `It’s the clouds. With a clear sky you would get ${duration(day.clearSkyMinutes)}.`
}

function useCountUp(target: number) {
  const [shown, setShown] = useState(target)
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches

  useEffect(() => {
    if (still) return
    const start = performance.now()
    let frame = requestAnimationFrame(function tick(now) {
      const part = Math.min(1, (now - start) / 900)
      setShown(target * (1 - (1 - part) ** 3))
      if (part < 1) frame = requestAnimationFrame(tick)
    })
    return () => cancelAnimationFrame(frame)
  }, [target, still])

  return still ? target : shown
}

function rightNow(day: Day, time: number, clearSky: boolean) {
  const lit = day.windows.find((w) => isLit(lightAt(w, time), clearSky))
  if (lit) return { light: 'sun', text: `Sun on the ${lit.side} side` }
  if (day.windows.some((w) => lightAt(w, time) === 'cloud')) return { light: 'cloud', text: 'Sun is behind clouds' }
  return { light: 'shade', text: 'Your home is in the shade' }
}

export function Answer({ answer, floor, dayIndex, onFloor, onDay }: Props) {
  const day = answer.days[dayIndex]
  const player = usePlayer(day.sun, false)
  const shown = useCountUp(day.expectedMinutes)
  const waiting = answer.home.floor !== floor
  const name = dayName(day.date, dayIndex)
  const when = dayIndex < 2 ? name.toLowerCase() : `on ${name}`
  const floors = Array.from({ length: answer.home.floors }, (_, i) => i)
  const time = Date.parse(player.sun.time)
  const now = rightNow(day, time, player.clearSky)

  function jumpTo(next: number) {
    const first = Date.parse(day.sun[0].time)
    player.moveTo(Math.min(player.last, Math.max(0, (next - first) / stepTime)))
  }

  return (
    <section className={waiting ? 'answer waiting' : 'answer'} aria-busy={waiting}>
      <div className="hero">
        <div className="verdict">
          <label className="floor">
            Your floor
            <select value={floor} onChange={(e) => onFloor(Number(e.target.value))}>
              {floors.map((f) => (
                <option key={f} value={f}>{floorName(f)}</option>
              ))}
            </select>
          </label>
          <h2 aria-label={headline(day, when, day.expectedMinutes)}>{headline(day, when, shown)}</h2>
          <p className="reason">{reason(day, answer.weather)}</p>
          <p className={`now ${now.light}-light`} aria-live="polite">
            <b>{clock(player.sun.time)}</b> {now.text}
          </p>
          <p className="stage-note">
            Pin: your home. Dots: <b className="lit">in the sun</b>, <b>not in the sun</b>. Drag to turn.
          </p>
        </div>

        <div className="stage">
          <StageGuard key={answer.address.id} message="The 3D view doesn’t work here, but your answer is still right.">
            <Suspense fallback={<p className="message">Building your neighbourhood…</p>}>
              <Stage answer={answer} day={day} player={player} />
            </Suspense>
          </StageGuard>
        </div>
      </div>

      <div className="days">
        {answer.days.map((d, i) => (
          <button key={d.date} aria-pressed={i === dayIndex} onClick={() => onDay(i)}>
            <span>{dayName(d.date, i)}</span>
            <strong>{d.expectedMinutes > 0 ? duration(d.expectedMinutes) : 'No sun'}</strong>
          </button>
        ))}
      </div>

      <div className="panel">
        <h3>Sun on each side</h3>
        <p className="hint">Click a bar to see that moment in 3D.</p>
        {day.windows.map((window) => (
          <SunBar key={window.side} window={window} now={time} onPick={jumpTo} />
        ))}
        <ul className="legend">
          <li className="sun-light">Sun</li>
          <li className="maybe-light">Sun and clouds</li>
          <li className="cloud-light">Clouds</li>
          <li className="shade-light">Shade</li>
        </ul>
      </div>
    </section>
  )
}
