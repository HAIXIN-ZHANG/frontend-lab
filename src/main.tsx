import { StrictMode, useEffect, useMemo, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Check, Link2, Menu, X } from 'lucide-react'
import '@fontsource-variable/inter'
import { Board } from './rendering/Board'
import { Controls } from './rendering/Controls'
import { Benchmark } from './rendering/Benchmark'
import { StressTest } from './rendering/StressTest'
import { Notes } from './Notes'
import { experimentLink, makeOrder, readConfig, type Config } from './rendering/grid'
import './styles.css'

const sections = { experiment: 'Playground', benchmark: 'Benchmark', stress: 'Stress test', notes: 'Engineering notes' }

function Header() {
  const [open, setOpen] = useState(false)
  const [current, setCurrent] = useState('experiment')
  const requested = useRef<string | null>(null)
  useEffect(() => {
    function update() {
      if (requested.current) return
      const bottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2
      const visible = Object.keys(sections).reverse().find(id => document.getElementById(id)!.getBoundingClientRect().top < 110)
      setCurrent(bottom ? 'notes' : visible ?? 'experiment')
    }
    function release() { requested.current = null }
    window.addEventListener('scroll', update)
    window.addEventListener('scrollend', release)
    window.addEventListener('wheel', release)
    window.addEventListener('touchstart', release)
    return () => {
      window.removeEventListener('scroll', update)
      window.removeEventListener('scrollend', release)
      window.removeEventListener('wheel', release)
      window.removeEventListener('touchstart', release)
    }
  }, [])
  function goTo(id: string) {
    setOpen(false)
    requested.current = id
    setCurrent(id)
    const target = document.getElementById(id)
    target?.focus({ preventScroll: true })
    target?.scrollIntoView({ block: 'start' })
  }
  return <header onKeyDown={e => { if (e.key === 'Escape') setOpen(false) }}>
    <div className="wrap header-inner">
      <button className="brand" onClick={() => goTo('experiment')}><img src="./mark.svg" alt="" />Frontend Lab</button>
      <button className="icon menu" aria-label="Navigation" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? <X /> : <Menu />}</button>
      <nav className={open ? 'open' : ''}>
        {Object.entries(sections).map(([id, label]) =>
          <button key={id} aria-current={current === id ? 'location' : undefined} onClick={() => goTo(id)}>{label}</button>)}
      </nav>
    </div>
  </header>
}

function App() {
  const [config, setConfig] = useState(() => readConfig(location.hash))
  const [shared, setShared] = useState(false)
  const [benchmarking, setBenchmarking] = useState(false)
  const [stressing, setStressing] = useState(false)
  const order = useMemo(() => makeOrder(config.seed), [config.seed])

  useEffect(() => {
    function update() { setConfig(readConfig(location.hash)); setShared(false) }
    window.addEventListener('hashchange', update)
    return () => window.removeEventListener('hashchange', update)
  }, [])

  function change(next: Config) {
    history.replaceState(null, '', experimentLink(next))
    setConfig(next)
    setShared(false)
  }

  async function share() {
    const link = new URL(experimentLink(config), location.href).href
    try {
      await navigator.clipboard.writeText(link)
      setShared(true)
      setTimeout(() => setShared(false), 2000)
    } catch {
      window.prompt('Copy this experiment link', link)
    }
  }

  return <>
    <a className="skip" href="#experiment" onClick={e => { e.preventDefault(); document.getElementById('experiment')?.focus() }}>Skip to experiment</a>
    <Header />
    <main className="wrap" id="experiment" tabIndex={-1}>
      <div className="intro">
        <div>
          <div className="eyebrow mono"><span>Experiment 01</span><i />Canvas 2D</div>
          <h1>32,768 Colours</h1>
          <p>Draw a 256 × 128 RGB grid and test how rendering affects responsiveness.</p>
        </div>
        <button className="share" onClick={share} aria-live="polite">{shared ? <><Check />Link copied</> : <><Link2 />Share experiment</>}</button>
      </div>
      <div className="workspace">
        <Board config={config} order={order} />
        <Controls config={config} change={change} />
      </div>
      <Benchmark key={config.width + '-' + config.seed} order={order} width={config.width} seed={config.seed}
        disabled={stressing} busy={setBenchmarking} />
      <StressTest key={config.seed} order={order} seed={config.seed}
        load={config.load ?? 4} select={load => change({ ...config, load })} disabled={benchmarking} busy={setStressing} />
      <Notes />
    </main>
  </>
}

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
