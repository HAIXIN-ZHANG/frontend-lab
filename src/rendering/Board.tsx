import { useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { Check, Copy, Crosshair, Download, Maximize, Minimize, Scan } from 'lucide-react'
import { columns, rows, hex, palette, type Config } from './grid'
import { download, draw, surface } from './draw'
import { createRenderer } from './renderer'

type Props = { config: Config; order: Uint16Array }

export function Board({ config, order }: Props) {
  const { width, method, seed } = config
  const ref = useRef<HTMLCanvasElement>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const expandButton = useRef<HTMLButtonElement>(null)
  const [expanded, setExpanded] = useState(false)
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)
  const [fallback, setFallback] = useState(false)
  const [point, setPoint] = useState({ x: 144, y: 66 })
  const [pinned, setPinned] = useState(false)
  const [copied, setCopied] = useState('')
  const index = order[point.y * columns + point.x]
  const colour = hex[index]
  const rgb = palette.subarray(index * 4, index * 4 + 3).join(', ')

  useLayoutEffect(() => {
    const canvas = ref.current!
    const controller = new AbortController()
    const { signal } = controller
    async function paint() {
      const ctx = surface(canvas, width)
      if (method !== 'Worker') return draw(ctx, order, method)
      const renderer = await createRenderer({ width, order, gridWidth: columns, algorithm: 'ImageData' }, signal)
      try {
        await renderer.draw()
        const pixels = await renderer.pixels()
        signal.throwIfAborted()
        ctx.putImageData(new ImageData(pixels, width), 0, 0)
      } finally {
        renderer.close()
      }
    }
    setPending(method === 'Worker')
    setFallback(false)
    setError('')
    paint().catch(() => {
      if (signal.aborted) return
      if (method === 'Worker') {
        try {
          draw(surface(canvas, width), order, 'ImageData')
          setFallback(true)
          return
        } catch { /* Report the same drawing failure as the other methods. */ }
      }
      setError('Canvas drawing failed. Try reloading this page.')
    }).finally(() => { if (!signal.aborted) setPending(false) })
    return () => controller.abort()
  }, [width, order, method, expanded])

  function inspect(event: PointerEvent<HTMLCanvasElement>) {
    const rect = event.currentTarget.getBoundingClientRect()
    setPoint({
      x: Math.max(0, Math.min(columns - 1, Math.floor((event.clientX - rect.left) / rect.width * columns))),
      y: Math.max(0, Math.min(rows - 1, Math.floor((event.clientY - rect.top) / rect.height * rows))),
    })
  }

  function onKey(event: KeyboardEvent<HTMLCanvasElement>) {
    const { x, y } = point
    switch (event.key) {
      case 'ArrowUp': setPoint({ x, y: Math.max(0, y - 1) }); break
      case 'ArrowDown': setPoint({ x, y: Math.min(rows - 1, y + 1) }); break
      case 'ArrowLeft': setPoint({ x: Math.max(0, x - 1), y }); break
      case 'ArrowRight': setPoint({ x: Math.min(columns - 1, x + 1), y }); break
      case 'Enter': case ' ': setPinned(!pinned); break
      default: return
    }
    event.preventDefault()
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(colour)
      setCopied(colour)
      setTimeout(() => setCopied(''), 1600)
    } catch {
      window.prompt('Copy this colour', colour)
    }
  }

  function exportPng() {
    ref.current?.toBlob(blob => {
      if (blob) download(blob, `colours-${width}-${seed ?? 'ordered'}.png`)
      else setError('PNG export failed. Try a smaller canvas.')
    }, 'image/png')
  }

  const board = <>
    <div className="board-head">
      <h2><Scan />Colour board</h2>
      <div className="row">
        <span className="mono dimensions">{width} × {width / 2} px</span>
        <button className="icon" ref={expandButton} aria-label={expanded ? 'Close expanded board' : 'Expand board'}
          onClick={() => {
            if (expanded) dialog.current?.close()
            else { dialog.current?.showModal(); setExpanded(true); requestAnimationFrame(() => ref.current?.focus()) }
          }}>
          {expanded ? <Minimize /> : <Maximize />}
        </button>
      </div>
    </div>
    <div className="canvas-wrap">
      <canvas ref={ref} aria-busy={pending} tabIndex={0} aria-label="RGB grid. Move the pointer or use arrow keys to inspect. Click or press Enter to pin or unpin."
        onKeyDown={onKey}
        onPointerMove={e => { if (!pinned && e.pointerType !== 'touch') inspect(e) }}
        onPointerDown={e => { inspect(e); setPinned(e.pointerType === 'touch' || !pinned) }}
      />
      <span className={'marker' + (pinned ? ' pinned' : '')} style={{
        left: (point.x + .5) / columns * 100 + '%', top: (point.y + .5) / rows * 100 + '%',
      }} />
    </div>
    {error && <p role="alert">{error}</p>}
    {fallback && <p role="status">Worker unavailable. This board uses ImageData on the main thread.</p>}
    <div className="inspector">
      <div className="readout mono">
        <button className="copy-colour" onClick={copy} title="Copy hex colour" aria-label={'Copy ' + colour}>
          <span className="swatch" style={{ backgroundColor: colour }} />
          {colour}{copied === colour ? <Check /> : <Copy />}
        </button>
        <span className="rgb">rgb({rgb})</span>
        <button className="position" title={pinned ? 'Unpin pixel' : 'Pin pixel'} aria-pressed={pinned}
          aria-label="Pin pixel" onClick={() => setPinned(!pinned)}>
          <Crosshair />{point.x}, {point.y}
        </button>
        <span className="sr-only" aria-live="polite">{colour} at {point.x}, {point.y}</span>
      </div>
      <button className="export" onClick={exportPng} disabled={pending || !!error}><Download /> Export PNG</button>
    </div>
  </>
  return <>
    <section className="panel board">{!expanded && board}</section>
    <dialog ref={dialog} className="panel zoom" aria-label="Expanded colour board" onClose={() => {
      setExpanded(false)
      requestAnimationFrame(() => expandButton.current?.focus({ preventScroll: true }))
    }}>
      {expanded && board}
    </dialog>
  </>
}
