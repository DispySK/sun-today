import type { Light, WindowDay } from './api'

export const littleSun = 30

export function duration(minutes: number) {
  const rounded = Math.max(5, Math.round(minutes / 5) * 5)
  const hours = Math.floor(rounded / 60)
  const rest = rounded % 60
  if (hours === 0) return `${rest}\u00a0min`
  return rest === 0 ? `${hours}\u00a0h` : `${hours}\u00a0h\u00a0${rest}\u00a0min`
}

export function clock(time: string) {
  return time.slice(11, 16)
}

export function dayName(date: string, index: number) {
  if (index === 0) return 'Today'
  if (index === 1) return 'Tomorrow'
  return new Date(`${date}T12:00`).toLocaleDateString('en-GB', { weekday: 'long' })
}

export function floorName(floor: number) {
  return floor === 0 ? 'Ground floor' : `Floor ${floor}`
}

export function lightAt(window: WindowDay, time: number): Light {
  return window.periods.find((p) => Date.parse(p.from) <= time && time < Date.parse(p.to))?.light ?? 'shade'
}

export function isLit(light: Light, clearSky: boolean) {
  return clearSky ? light !== 'shade' : light === 'sun' || light === 'maybe'
}
