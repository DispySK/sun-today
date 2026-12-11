import { useEffect, useState } from 'react'
import type { ThreeEvent } from '@react-three/fiber'
import type { BufferGeometry, Material } from 'three'
import { getGround, getTile } from '../api'
import { addBuilding, pointsOf, Shape, tileSize } from '../scene/city'
import { paintGround, placeShapes, treesIn, type Ground } from '../scene/ground'
import { Trees } from '../scene/Trees'

interface Props {
  column: number
  row: number
  position: [number, number, number]
  walls: Material
  onLoad: () => void
  onPick: (event: ThreeEvent<MouseEvent>) => void
}

interface Loaded extends Pick<Ground, 'map' | 'trees'> {
  walls: BufferGeometry
  roofs: BufferGeometry
}

async function loadBlock(column: number, row: number): Promise<Loaded> {
  const [buildings, tile] = await Promise.all([getTile(column, row), getGround(column, row)])
  const corner = -tileSize / 2
  const walls = new Shape()
  const roofs = new Shape()
  for (const building of buildings) addBuilding(walls, roofs, building, pointsOf(building, corner, corner), false)
  const shapes = placeShapes(tile, corner, corner)
  const trees = treesIn(shapes)
  return { walls: walls.build(), roofs: roofs.build(), map: paintGround(shapes, trees, tileSize, 1024), trees }
}

export function Block({ column, row, position, walls, onLoad, onPick }: Props) {
  const [block, setBlock] = useState<Loaded | null>(null)

  useEffect(() => {
    let gone = false
    loadBlock(column, row)
      .then((loaded) => {
        if (!gone) setBlock(loaded)
      })
      .catch(() => {})
    return () => {
      gone = true
    }
  }, [column, row])

  useEffect(() => {
    if (!block) return
    onLoad()
    return () => {
      block.walls.dispose()
      block.roofs.dispose()
      block.map.dispose()
    }
  }, [block, onLoad])

  if (!block) return null
  return (
    <group position={position}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[tileSize, tileSize]} />
        <meshLambertMaterial map={block.map} />
      </mesh>
      <mesh geometry={block.walls} material={walls} castShadow receiveShadow onClick={onPick} />
      <mesh geometry={block.roofs} castShadow receiveShadow onClick={onPick}>
        <meshLambertMaterial vertexColors />
      </mesh>
      <Trees places={block.trees} />
    </group>
  )
}
