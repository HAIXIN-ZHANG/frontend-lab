import { useEffect, useRef, useState } from 'react'

export function useRun<Result, Progress>(busy: (active: boolean) => void, workload?: number) {
  const [result, setResult] = useState<Result>()
  const [progress, setProgress] = useState<Progress | null>(null)
  const [error, setError] = useState('')
  const active = useRef<AbortController | null>(null)

  useEffect(() => {
    setProgress(null)
    setResult(undefined)
    setError('')
    function stop() {
      if (!active.current) return
      active.current.abort()
      active.current = null
      busy(false)
    }
    function visibility() {
      if (document.hidden && active.current) {
        stop()
        setProgress(null)
        setError('Stopped when the tab became hidden. Keep it visible for reliable timing.')
      }
    }
    document.addEventListener('visibilitychange', visibility)
    return () => {
      document.removeEventListener('visibilitychange', visibility)
      stop()
    }
  }, [busy, workload])

  async function run(
    initial: Progress, section: string, failure: string,
    measure: (signal: AbortSignal, update: (value: Progress) => void) => Promise<Result>,
  ) {
    if (active.current) {
      active.current.abort()
      active.current = null
      setProgress(null)
      busy(false)
      return
    }
    const current = new AbortController()
    active.current = current
    busy(true)
    setError('')
    setProgress(initial)
    setResult(undefined)
    document.getElementById(section)?.scrollIntoView({ block: 'start', behavior: 'instant' })
    try {
      const data = await measure(current.signal, value => {
        if (!current.signal.aborted) setProgress(value)
      })
      if (!current.signal.aborted) setResult(data)
    } catch {
      if (!current.signal.aborted) setError(failure)
    } finally {
      if (active.current === current) {
        active.current = null
        setProgress(null)
        busy(false)
      }
    }
  }
  return { result, progress, error, run }
}
