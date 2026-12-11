import { BufferGeometry, CanvasTexture, Color, Float32BufferAttribute, RepeatWrapping, SRGBColorSpace } from 'three'
import { getTile, type Building } from '../api'

export const cityRadius = 130

export const tileSize = 250
const wallColors = ['#f4ead8', '#c4694b', '#e9c896', '#e7b48a', '#efe0c2', '#d79a72', '#f2d6aa', '#f0e6d6']
const roofColors = ['#c4512f', '#a8432c', '#55606e', '#d0703f', '#5d8a74', '#b54a30']
const shadowReach = 4
const homeWall = '#ffc531'
const homeRoof = '#f0a400'

export interface City {
  walls: BufferGeometry
  roofs: BufferGeometry
  outside: BufferGeometry
  home: BufferGeometry
  homeTop: number
}

export class Shape {
  positions: number[] = []
  uvs: number[] = []
  colors: number[] = []

  add(points: number[][], triangles: number[], color: string, windows: boolean) {
    const { r, g, b } = new Color(color)
    for (let i = 0; i < triangles.length; i += 3) {
      const corners = [points[triangles[i]], points[triangles[i + 1]], points[triangles[i + 2]]]
      const [alongX, alongZ] = wallDirection(corners)
      for (const [x, y, z] of corners) {
        this.positions.push(x, y, z)
        this.uvs.push(windows ? (x * alongX + z * alongZ) / 3 : 0, windows ? y / 3 : 0)
        this.colors.push(r, g, b)
      }
    }
  }

  build() {
    const geometry = new BufferGeometry()
    geometry.setAttribute('position', new Float32BufferAttribute(this.positions, 3))
    geometry.setAttribute('uv', new Float32BufferAttribute(this.uvs, 2))
    geometry.setAttribute('color', new Float32BufferAttribute(this.colors, 3))
    geometry.computeVertexNormals()
    return geometry
  }
}

function wallDirection([a, b, c]: number[][]) {
  const normalX = (b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1])
  const normalZ = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
  const length = Math.hypot(normalX, normalZ) || 1
  return [normalZ / length, -normalX / length]
}

export function pointsOf(building: Building, cornerX: number, cornerY: number) {
  const points: number[][] = []
  for (let i = 0; i < building.points.length; i += 3) {
    const [x, y, z] = building.points.slice(i, i + 3)
    points.push([cornerX + x / 100, z / 100 - building.ground, -(cornerY + y / 100)])
  }
  return points
}

export function addBuilding(walls: Shape, roofs: Shape, building: Building, points: number[][], isHome: boolean) {
  const height = Math.max(...points.map((p) => p[1]))
  const number = Number(building.id.slice(-6))
  walls.add(points, building.walls, isHome ? homeWall : wallColors[number % wallColors.length], height > 4)
  roofs.add(points, building.roofs, isHome ? homeRoof : roofColors[number % roofColors.length], false)
}

export async function loadCity(middleX: number, middleY: number, homeId: string): Promise<City> {
  const column = Math.floor(middleX / tileSize)
  const row = Math.floor(middleY / tileSize)
  const steps = [-1, 0, 1]
  const places = steps.flatMap((c) => steps.map((r) => [column + c, row + r]))
  const tiles = await Promise.all(places.map(([c, r]) => getTile(c, r)))

  const walls = new Shape()
  const roofs = new Shape()
  const outside = new Shape()
  const home = new Shape()
  let homeTop = 0

  tiles.forEach((buildings, i) => {
    const cornerX = places[i][0] * tileSize - middleX
    const cornerY = places[i][1] * tileSize - middleY
    for (const building of buildings) {
      const points = pointsOf(building, cornerX, cornerY)
      const isHome = building.id === homeId
      const isInside = isHome || points.every(([x, , z]) => Math.hypot(x, z) < cityRadius)
      if (isInside) {
        addBuilding(isHome ? home : walls, roofs, building, points, isHome)
        if (isHome) homeTop = Math.max(...points.map((p) => p[1]))
      } else if (points.some(([x, y, z]) => Math.hypot(x, z) - y * shadowReach < cityRadius * 0.5)) {
        outside.add(points, [...building.walls, ...building.roofs], homeWall, false)
      }
    }
  })

  return { walls: walls.build(), roofs: roofs.build(), outside: outside.build(), home: home.build(), homeTop }
}

export function windowTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const pen = canvas.getContext('2d')!
  pen.fillStyle = 'white'
  pen.fillRect(0, 0, 128, 128)
  pen.fillStyle = '#fffdf8'
  pen.fillRect(34, 30, 60, 66)
  pen.fillStyle = '#6f8ba6'
  pen.fillRect(39, 35, 23, 56)
  pen.fillRect(66, 35, 23, 56)
  const texture = new CanvasTexture(canvas)
  texture.wrapS = texture.wrapT = RepeatWrapping
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 2
  return texture
}

export function windowLights(all = false) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 512
  const pen = canvas.getContext('2d')!
  pen.fillStyle = 'black'
  pen.fillRect(0, 0, 512, 512)
  pen.fillStyle = '#ffc46b'
  for (let cell = 0; cell < 16; cell++) {
    if (!all && (cell * 7) % 5 > 2) continue
    const x = (cell % 4) * 128
    const y = Math.floor(cell / 4) * 128
    pen.fillRect(x + 39, y + 35, 23, 56)
    pen.fillRect(x + 66, y + 35, 23, 56)
  }
  const texture = new CanvasTexture(canvas)
  texture.wrapS = texture.wrapT = RepeatWrapping
  texture.repeat.set(0.25, 0.25)
  texture.colorSpace = SRGBColorSpace
  return texture
}
