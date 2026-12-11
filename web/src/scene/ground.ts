import { CanvasTexture, SRGBColorSpace } from 'three'
import { getGround, type GroundShape } from '../api'
import { cityRadius, tileSize } from './city'
import { routesIn, type Route } from './Street'

const colors: Record<string, string> = {
  grass: '#8fcf5f',
  wood: '#5fa64a',
  yard: '#b3d98a',
  sand: '#f0dfae',
  water: '#3fa4e0',
  path: '#e9e2d6',
  parking: '#cfcac4',
  rail: '#b3a598',
  road: '#a3a7b1',
  bike: '#dd8f78',
}

export interface Ground {
  map: CanvasTexture
  trees: [number, number][]
  roads: Route[]
  bikes: Route[]
}

interface Shape {
  kind: string
  rings: [number, number][][]
}

function tilesAround(middle: number) {
  const first = Math.floor((middle - cityRadius) / tileSize)
  const last = Math.floor((middle + cityRadius) / tileSize)
  return Array.from({ length: last - first + 1 }, (_, i) => first + i)
}

export function placeShapes(tile: GroundShape[], cornerX: number, cornerY: number): Shape[] {
  return tile.map(({ kind, rings }) => ({
    kind,
    rings: rings.map((ring) => pairs(ring).map(([x, y]): [number, number] => [cornerX + x / 10, -(cornerY + y / 10)])),
  }))
}

export async function loadGround(middleX: number, middleY: number): Promise<Ground> {
  const places = tilesAround(middleX).flatMap((c) => tilesAround(middleY).map((r) => [c, r]))
  const tiles = await Promise.all(places.map(([c, r]) => getGround(c, r)))
  const shapes = tiles.flatMap((tile, i) =>
    placeShapes(tile, places[i][0] * tileSize - middleX, places[i][1] * tileSize - middleY),
  )
  const trees = treesIn(shapes).filter(([x, z]) => Math.hypot(x, z) < cityRadius - 3)
  return {
    map: paintGround(shapes, trees, cityRadius * 2, 2048),
    trees,
    roads: routesIn(shapes, 'road'),
    bikes: routesIn(shapes, 'bike'),
  }
}

export function treesIn(shapes: Shape[]) {
  return shapes.filter((shape) => shape.kind === 'trees').map((shape) => shape.rings[0][0])
}

export function paintGround(shapes: Shape[], trees: [number, number][], size: number, pixels: number) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = pixels
  const pen = canvas.getContext('2d')!
  const scale = pixels / size
  pen.fillStyle = colors.yard
  pen.fillRect(0, 0, pixels, pixels)
  pen.setTransform(scale, 0, 0, scale, pixels / 2, pixels / 2)

  for (const [kind, color] of Object.entries(colors)) {
    pen.fillStyle = color
    for (const shape of shapes.filter((s) => s.kind === kind)) {
      pen.beginPath()
      for (const ring of shape.rings) {
        ring.forEach(([x, z], i) => (i === 0 ? pen.moveTo(x, z) : pen.lineTo(x, z)))
        pen.closePath()
      }
      pen.fill('evenodd')
    }
  }

  pen.fillStyle = 'rgb(40 80 50 / 0.25)'
  for (const [x, z] of trees) {
    pen.beginPath()
    pen.arc(x, z, 2.2, 0, Math.PI * 2)
    pen.fill()
  }

  const map = new CanvasTexture(canvas)
  map.colorSpace = SRGBColorSpace
  map.anisotropy = 4
  return map
}

function pairs(numbers: number[]) {
  return Array.from({ length: numbers.length / 2 }, (_, i) => [numbers[i * 2], numbers[i * 2 + 1]])
}
