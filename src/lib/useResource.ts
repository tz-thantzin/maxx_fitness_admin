import { useCallback, useEffect, useState } from 'react'
import { messageOf } from './api/client'

export function useResource<T>(load: () => Promise<T> | undefined) {
  const [version, setVersion] = useState(0)
  const reload = useCallback(() => setVersion((current) => current + 1), [])
  const [result, setResult] = useState<{ load: typeof load; version: number; data?: T; error?: string }>()
  useEffect(() => {
    let active = true
    load()?.then(
      (data) => { if (active) setResult({ load, version, data }) },
      (error: unknown) => { if (active) setResult({ load, version, error: messageOf(error) }) },
    )
    return () => { active = false }
  }, [load, version])
  const current = result?.load === load && result.version === version ? result : undefined
  return { data: current?.data, error: current?.error, loading: !current, reload }
}
