export type Light = 'sun' | 'maybe' | 'cloud' | 'shade'

export interface Address {
  id: string
  name: string
  x: number
  y: number
}

export interface Period {
  from: string
  to: string
  light: Light
}

export interface WindowDay {
  side: string
  expectedMinutes: number
  clearSkyMinutes: number
  periods: Period[]
}

export interface SunPoint {
  time: string
  x: number
  y: number
  z: number
  sunshine: number
}

export interface Spot {
  side: string
  x: number
  y: number
  z: number
}

export interface Building {
  id: string
  ground: number
  points: number[]
  walls: number[]
  roofs: number[]
}

export interface GroundShape {
  kind: string
  rings: number[][]
}

export interface Day {
  date: string
  expectedMinutes: number
  clearSkyMinutes: number
  windows: WindowDay[]
  sun: SunPoint[]
}

export interface SunAnswer {
  address: Address
  home: { buildingId: string; year: number | null; floors: number; floor: number; ground: number }
  spots: Spot[]
  days: Day[]
  weather: boolean
}

async function get<T>(url: string, signal?: AbortSignal): Promise<T> {
  const response = await fetch(url, { signal })
  if (response.status === 404) throw new Error('We have no 3D building for this address yet. Try a neighbour’s house number.')
  if (!response.ok) throw new Error('We can’t reach the sun data right now. Try again in a minute.')
  return response.json()
}

export function searchAddresses(text: string, signal?: AbortSignal) {
  return get<Address[]>(`/api/addresses?q=${encodeURIComponent(text)}`, signal)
}

export function getSun(addressId: string, floor: number, signal?: AbortSignal) {
  return get<SunAnswer>(`/api/sun?address=${encodeURIComponent(addressId)}&floor=${floor}`, signal)
}

export function getNearestAddress(x: number, y: number) {
  return get<Address>(`/api/addresses/nearest?x=${x}&y=${y}`)
}

export function getSky() {
  return get<SunPoint[]>('/api/sky')
}

export function getTile(column: number, row: number) {
  return get<Building[]>(`/api/tiles/${column}/${row}`)
}

export function getGround(column: number, row: number) {
  return get<GroundShape[]>(`/api/ground/${column}/${row}`)
}
