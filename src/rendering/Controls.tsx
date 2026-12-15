import { useEffect, useState } from 'react'
import { Check, RotateCcw, Shuffle, SlidersHorizontal } from 'lucide-react'
import { methods, sizes, parseSeed, type Config } from './grid'

type Props = { config: Config; change: (next: Config) => void }

export function Controls({ config, change }: Props) {
  const { width, method, seed } = config
  const [value, setValue] = useState(seed?.toString() ?? '')
  useEffect(() => setValue(seed?.toString() ?? ''), [seed])
  const next = parseSeed(value)
  const invalid = value !== '' && next === null
  const dirty = value !== (seed?.toString() ?? '')

  function applySeed() {
    if (invalid) return
    setValue(next?.toString() ?? '')
    change({ ...config, seed: next })
  }

  function shuffle() {
    let random: number
    do {
      random = crypto.getRandomValues(new Uint32Array(1))[0]
    } while (random === seed)
    setValue(String(random))
    change({ ...config, seed: random })
  }

  return <section className="panel controls">
    <h2><SlidersHorizontal /> Controls</h2>
    <fieldset>
      <legend>Canvas width <span>px</span></legend>
      <div className="segments">
        {sizes.map(n => <label key={n}>
          <input type="radio" name="width" checked={width === n} onChange={() => change({ ...config, width: n })} />
          {n}
        </label>)}
      </div>
    </fieldset>
    <fieldset>
      <legend>Render method</legend>
      <div className="segments">
        {methods.map(m => <label key={m}>
          <input type="radio" name="method" checked={method === m} onChange={() => change({ ...config, method: m })} />
          {m}
        </label>)}
      </div>
    </fieldset>
    <form onSubmit={e => {
      e.preventDefault()
      applySeed()
    }}>
      <label htmlFor="seed">Shuffle seed</label>
      <div className="seed">
        <input id="seed" className="mono" inputMode="numeric" value={value} placeholder="Ordered"
          onChange={e => setValue(e.target.value)} aria-invalid={invalid} />
      </div>
      {invalid && <small role="alert">Enter an integer from 0 to 4294967295.</small>}
    </form>
    <div className="actions">
      <button type="button" className="primary" disabled={invalid} onClick={dirty ? applySeed : shuffle}>
        {dirty ? <><Check />Apply seed</> : <><Shuffle />Shuffle</>}
      </button>
      <button onClick={() => { setValue(''); change({ ...config, seed: null }) }}><RotateCcw />Reset</button>
    </div>
  </section>
}
