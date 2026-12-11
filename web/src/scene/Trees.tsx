import { useLayoutEffect, useRef } from 'react'
import { useThree } from '@react-three/fiber'
import { Color, Matrix4, type InstancedMesh } from 'three'

const greens = ['#5f9e4c', '#6fae55', '#7fb85a', '#558f4a'].map((green) => new Color(green))

export function Trees({ places }: { places: [number, number][] }) {
  const crowns = useRef<InstancedMesh>(null!)
  const trunks = useRef<InstancedMesh>(null!)
  const invalidate = useThree((state) => state.invalidate)

  useLayoutEffect(() => {
    const matrix = new Matrix4()
    places.forEach(([x, z], i) => {
      const size = 1.7 + (i % 5) * 0.25
      crowns.current.setMatrixAt(i, matrix.makeScale(size, size * 1.25, size).setPosition(x, 3 + size, z))
      crowns.current.setColorAt(i, greens[i % greens.length])
      trunks.current.setMatrixAt(i, matrix.makeTranslation(x, 1.5, z))
    })
    crowns.current.instanceMatrix.needsUpdate = true
    trunks.current.instanceMatrix.needsUpdate = true
    if (crowns.current.instanceColor) crowns.current.instanceColor.needsUpdate = true
    invalidate()
  }, [places, invalidate])

  return (
    <>
      <instancedMesh ref={crowns} args={[undefined, undefined, places.length]}>
        <dodecahedronGeometry />
        <meshLambertMaterial flatShading />
      </instancedMesh>
      <instancedMesh ref={trunks} args={[undefined, undefined, places.length]}>
        <cylinderGeometry args={[0.2, 0.25, 3, 5, 1, true]} />
        <meshLambertMaterial color="#8a6a4d" />
      </instancedMesh>
    </>
  )
}
