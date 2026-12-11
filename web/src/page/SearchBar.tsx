import { useEffect, useState, type FormEvent } from 'react'
import { searchAddresses, type Address } from '../api'

interface Props {
  address: Address | null
  onChoose: (address: Address) => void
}

function street(name: string) {
  return name.split(',')[0].trim().toLowerCase()
}

export function SearchBar({ address, onChoose }: Props) {
  const [text, setText] = useState('')
  const [typing, setTyping] = useState(false)
  const [results, setResults] = useState<Address[]>([])
  const [message, setMessage] = useState('')

  const [shownAddress, setShownAddress] = useState(address)

  if (address !== shownAddress) {
    setShownAddress(address)
    setText(address?.name ?? '')
  }

  useEffect(() => {
    if (!typing || text.trim().length < 3) return
    const request = new AbortController()
    const timer = setTimeout(() => {
      searchAddresses(text, request.signal)
        .then(show)
        .catch((e: Error) => {
          if (!request.signal.aborted) setMessage(e.message)
        })
    }, 200)
    return () => {
      clearTimeout(timer)
      request.abort()
    }
  }, [text, typing])

  function show(found: Address[]) {
    setResults(found)
    setMessage(found.length === 0 ? 'No address found in Deventer.' : '')
  }

  function type(value: string) {
    setText(value)
    setTyping(true)
    setMessage('')
    if (value.trim().length < 3) setResults([])
  }

  function choose(picked: Address) {
    setText(picked.name)
    setTyping(false)
    setResults([])
    setMessage('')
    onChoose(picked)
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (text.trim().length < 3) {
      setMessage('Type a street and house number.')
      return
    }
    try {
      const found = await searchAddresses(text)
      const exact = found.find((result) => street(result.name) === street(text))
      if (exact) choose(exact)
      else show(found)
    } catch (e) {
      setMessage((e as Error).message)
    }
  }

  return (
    <form className="search" role="search" onSubmit={submit}>
      <div className="search-bar">
        <input
          value={text}
          onChange={(e) => type(e.target.value)}
          onFocus={(e) => e.target.select()}
          placeholder="Street and house number"
          aria-label="Your address in Deventer"
          autoComplete="off"
          maxLength={100}
          autoFocus
        />
        <button type="submit">Check</button>
      </div>
      {results.length > 0 && (
        <ul className="results">
          {results.map((result) => (
            <li key={result.id}>
              <button type="button" onClick={() => choose(result)}>
                {result.name}
              </button>
            </li>
          ))}
        </ul>
      )}
      {message && <p className="search-message" role="status">{message}</p>}
    </form>
  )
}
