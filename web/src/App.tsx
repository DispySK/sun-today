import { lazy, Suspense, useEffect, useState } from 'react'
import { getSun, type Address, type SunAnswer } from './api'
import { Answer } from './page/Answer'
import { littleSun } from './format'
import { SearchBar } from './page/SearchBar'
import { StageGuard } from './scene/StageGuard'

const Explore = lazy(() => import('./start/Explore'))

export function App() {
  const [address, setAddress] = useState<Address | null>(null)
  const [floor, setFloor] = useState(0)
  const [dayIndex, setDayIndex] = useState(0)
  const [answer, setAnswer] = useState<SunAnswer | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!address) return
    const request = new AbortController()
    getSun(address.id, floor, request.signal)
      .then(setAnswer)
      .catch((e: Error) => {
        if (request.signal.aborted) return
        setAnswer(null)
        setError(e.message)
      })
    return () => request.abort()
  }, [address, floor])

  function chooseAddress(next: Address | null) {
    setAddress(next && { ...next })
    setFloor(0)
    setDayIndex(0)
    setAnswer(null)
    setError('')
  }

  const day = answer?.days[dayIndex]
  const sky = !day ? 'start' : day.expectedMinutes >= littleSun ? 'sunny' : 'grey'

  return (
    <div className={`page ${sky}`}>
      <main>
        <header className={address ? 'small' : ''}>
          <h1>Will your home get sun today?</h1>
          <SearchBar address={address} onChoose={chooseAddress} />
          {address && <button className="back" onClick={() => chooseAddress(null)}>Back to the map</button>}
        </header>

        {!address && (
          <div className="explore">
            <StageGuard message="The 3D map doesn’t work here, but you can still search.">
              <Suspense>
                <Explore onChoose={chooseAddress} />
              </Suspense>
            </StageGuard>
          </div>
        )}

        <div aria-live="polite">
          {error && <p className="message">{error}</p>}
          {address && !answer && !error && <p className="message">Following the sun around your home…</p>}
        </div>

        {answer && (
          <Answer
            answer={answer}
            floor={floor}
            dayIndex={dayIndex}
            onFloor={setFloor}
            onDay={setDayIndex}
          />
        )}
      </main>
      <footer>
        Deventer only, for now. Trees and balconies are not counted. Buildings{' '}
        <a href="https://docs.3dbag.nl/en/copyright">© 3DBAG by tudelft3d and 3DGI</a>, weather by{' '}
        <a href="https://open-meteo.com/">Open-Meteo</a>, addresses and map by <a href="https://www.pdok.nl/">PDOK</a>.
      </footer>
    </div>
  )
}
