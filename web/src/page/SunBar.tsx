import type { MouseEvent } from 'react'
import type { Light, Period, WindowDay } from '../api'
import { clock, duration } from '../format'

const names: Record<Light, string> = {
  sun: 'Sun',
  maybe: 'Sun and clouds',
  cloud: 'Clouds',
  shade: 'Shade',
}

function minutes(period: Period) {
  return (Date.parse(period.to) - Date.parse(period.from)) / 60000
}

function describe(period: Period) {
  return `${names[period.light]} ${clock(period.from)}–${clock(period.to)}`
}

interface Props {
  window: WindowDay
  now: number
  onPick: (time: number) => void
}

export function SunBar({ window, now, onPick }: Props) {
  const { periods } = window
  if (periods.length === 0) return null
  const start = Date.parse(periods[0].from)
  const length = Date.parse(periods[periods.length - 1].to) - start
  const part = (now - start) / length

  function pick(event: MouseEvent<HTMLDivElement>) {
    const box = event.currentTarget.getBoundingClientRect()
    onPick(start + ((event.clientX - box.left) / box.width) * length)
  }

  return (
    <div className="side">
      <div className="side-top">
        <span>{window.side}</span>
        <strong>{window.expectedMinutes > 0 ? duration(window.expectedMinutes) : 'No sun'}</strong>
      </div>
      <div className="bar" role="img" aria-label={periods.map(describe).join(', ')} onClick={pick}>
        {periods.map((period) => (
          <div
            key={period.from}
            className={`${period.light}-light`}
            style={{ flexGrow: minutes(period) }}
            title={describe(period)}
          />
        ))}
        {part >= 0 && part <= 1 && <i className="now-line" style={{ left: `${part * 100}%` }} />}
      </div>
      <div className="times">
        <span>{clock(periods[0].from)}</span>
        <span>{clock(periods[periods.length - 1].to)}</span>
      </div>
    </div>
  )
}
