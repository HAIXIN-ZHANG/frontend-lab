import { ChartNoAxesColumn, Check, Download, Play, Square } from 'lucide-react'
import { compare, samples, statistics, type Comparison } from './measure'
import { methods, type Width } from './grid'
import { download } from './draw'
import { useRun } from './useRun'

type Props = { width: Width; order: Uint16Array; seed: number | null; disabled: boolean; busy: (active: boolean) => void }

export function Benchmark({ width, order, seed, disabled, busy }: Props) {
  const { result, progress, error, run } = useRun<Comparison, number>(busy)

  function save() {
    const report = {
      width, height: width / 2, seed, unit: 'ms',
      measurement: 'Submit times end at draw return. Each withFlushTimes sample includes a 1 × 1 pixel read on the same canvas.',
      workerMethod: 'ImageData', roundTripDefinition: 'Sample request through reply, including readback and excluding full bitmap transfer',
      ...result,
    }
    download(new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' }), 'rendering-results.json')
  }

  const max = result && Math.max(result.stats.ImageData.median, result.stats.fillRect.median, result.stats.Worker?.median ?? 0, .001)
  return <section id="benchmark" tabIndex={-1} className="panel benchmark">
    <div className="bench-head">
      <div>
        <h2><ChartNoAxesColumn />Rendering benchmark</h2>
        <p>Compare fillRect, ImageData and worker-side ImageData on this grid. Each runs {samples} times.</p>
      </div>
      <button className="dark" disabled={disabled} onClick={() => run(0, 'benchmark',
        'The benchmark could not finish. Try running it again.',
        (signal, update) => compare(width, order, signal, update))}>{progress === null
        ? <><Play />Run benchmark</> : <><Square />Stop ({progress}/{samples})</>}</button>
    </div>
    {error && <p role="alert">{error}</p>}
    {result && max && <div className="results">
      <div className="stat-row"><b>Method</b><b className="graph">Median submit time</b><b>Submit median</b><b>Submit P95</b><b>With flush median</b></div>
      {methods.map(method => {
        const stat = result.stats[method]
        return stat && <div key={method} className="stat-row mono">
          <span>{method}</span>
          <span className="graph"><i style={{ width: 100 * stat.median / max + '%' }} /></span>
          <span>{stat.median.toFixed(2)} ms</span>
          <span>{stat.p95.toFixed(2)} ms</span>
          <span>{stat.withFlushMedian.toFixed(2)} ms</span>
        </div>
      })}
      <div className="verification">
        <strong role="status">{result.match ? <><Check /> Pixel match</> : 'Pixel mismatch'}</strong>
        <button onClick={save}><Download />Export JSON</button>
      </div>
      <p>{result.stats.Worker
        ? <>Worker round trip including dispatch and reply had a median of {statistics(result.roundTrips).median.toFixed(2)} ms.</>
        : 'Worker unavailable. Only the two main-thread methods were measured and checked.'}</p>
      <p>Submit ends when the draw call returns. With flush includes reading one pixel to capture deferred work and the cost of the read. Neither measures when the image appears on screen.</p>
    </div>}
  </section>
}
