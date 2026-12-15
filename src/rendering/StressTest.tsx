import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { Activity, Check, Download, MousePointerClick, Play, Square } from 'lucide-react'
import { columns, count, loads, type Load } from './grid'
import { download } from './draw'
import { rounds, stressTest, threads, type StressResult, type Thread } from './stress'
import { useRun } from './useRun'
import { stressIssue, subscribeToSupport } from './renderer'

const names = ['Original', 'Medium', 'Large', 'Stress']
const labels = { Main: 'Main thread', Worker: 'Web Worker' }
type Progress = { thread: Thread | null; completed: number }
type Props = {
  order: Uint16Array; seed: number | null; load: Load; select: (n: Load) => void
  disabled: boolean; busy: (active: boolean) => void
}

function Probe({ progress }: { progress: Progress | null }) {
  const dot = useRef<HTMLSpanElement>(null)
  const [tap, setTap] = useState<number>()
  const running = progress !== null
  useEffect(() => {
    if (!running) return
    setTap(undefined)
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let id: number
    function step(now: number) {
      if (dot.current) dot.current.style.left = (50 - 49 * Math.cos(now / 320)) + '%'
      id = requestAnimationFrame(step)
    }
    id = requestAnimationFrame(step)
    return () => cancelAnimationFrame(id)
  }, [running])
  const phase = !progress ? 'Main thread probe' : !progress.thread ? 'Preparing worker'
    : progress.completed === rounds * 2 ? 'Checking pixels' : labels[progress.thread] + ' · ' + progress.completed + '/' + (rounds * 2)
  return <div className="probe">
    <strong>{phase}</strong>
    <div className="track" aria-hidden="true"><span ref={dot} /></div>
    <button onClick={event => setTap(Math.max(0, performance.now() - event.timeStamp))}>
      <MousePointerClick />Test input
    </button>
    <output className="mono">{tap === undefined ? '— ms' : tap.toFixed(1) + ' ms'}</output>
  </div>
}

function StressResults({ result, seed }: { result: StressResult; seed: number | null }) {
  const peak = Math.max(result.Main.maxGap, result.Worker.maxGap, 0.01)
  function save() {
    const report = {
      seed, unit: 'ms', ...result,
      definitions: {
        drawMs: 'Synchronous fillRect loop', elapsedMs: 'Dispatch through completion, including worker messaging',
        gaps: 'Intervals between main-thread animation callbacks during the draw through the next frame',
      },
    }
    download(new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' }), 'stress-results.json')
  }
  return <div className="stress-results">
    <table>
      <thead><tr><th>Thread</th><th>Median draw</th><th>Median elapsed</th><th>Longest frame gap</th></tr></thead>
      <tbody>{threads.map(thread => {
        const values = result[thread]
        return <tr key={thread}>
          <th scope="row">{labels[thread]}</th>
          <td data-label="Median draw">{values.draw.median.toFixed(2)} ms</td>
          <td data-label="Median elapsed">{values.elapsed.median.toFixed(2)} ms</td>
          <td data-label="Longest frame gap"><div className="gap"><span className="graph"><i style={{ width: 100 * values.maxGap / peak + '%' }} /></span>
            {values.maxGap.toFixed(1)} ms</div></td>
        </tr>
      })}</tbody>
    </table>
    <div className="verification">
      <strong role="status">{result.match ? <><Check /> Pixel match</> : 'Pixel mismatch'}</strong>
      <button onClick={save}><Download />Export JSON</button>
    </div>
    <p>Elapsed time includes the worker message round trip. A longer frame gap means the main thread waited longer between animation callbacks. Tab activity and display refresh rate can affect these values.</p>
  </div>
}

export function StressTest({ order, seed, load, select, disabled, busy }: Props) {
  const { result, progress, error, run } = useRun<StressResult, Progress>(busy, load)
  const width = columns * Math.sqrt(load)
  const issue = useSyncExternalStore(subscribeToSupport, stressIssue)
  return <section id="stress" tabIndex={-1} className="panel benchmark stress">
    <div className="bench-head">
      <div>
        <h2><Activity />Thread stress test</h2>
        <p>Run the same fillRect loop on the main thread and in a Web Worker with OffscreenCanvas.</p>
      </div>
      <button className="dark" disabled={disabled || (!!issue && !progress)} onClick={() =>
        run({ thread: null, completed: 0 }, 'stress',
          'The worker or canvas failed. Try a lighter load or a browser with OffscreenCanvas 2D support.',
          (signal, update) => stressTest(order, load, signal, (thread, completed) => update({ thread, completed })))}>
        {progress ? <><Square />Stop stress test</> : <><Play />Run stress test</>}
      </button>
    </div>
    <fieldset disabled={!!progress}>
      <legend className="sr-only">Cell workload</legend>
      <div className="load-options">
        {loads.map((n, i) => <label key={n}>
          <input type="radio" name="workload" value={n} checked={n === load} onChange={() => select(n)} />
          <span>{names[i]}</span><b>{(n * count).toLocaleString('en-US')} cells</b>
        </label>)}
      </div>
    </fieldset>
    <p><strong>{width} × {width / 2} px</strong> · 32,768 unique colours · {load}× the original grid · {rounds} timed draws per thread.</p>
    {load >= 16 && <p className="warning">Heavy load. The page may pause during a main-thread draw. Stop takes effect between draws.</p>}
    <Probe key={load} progress={progress} />
    <p>Try Test input during a run to see the delay from click timestamp to handler. The dot follows main-thread animation frames.</p>
    {issue ? <p role="status">Stress test unavailable. {issue} Reload to retry.</p>
      : error && <p role="alert">{error}</p>}
    {result && <StressResults result={result} seed={seed} />}
  </section>
}
