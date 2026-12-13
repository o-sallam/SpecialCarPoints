'use client'

import { useCallback, useEffect, useState } from 'react'

export const LOAD_ERROR_MESSAGE = 'تعذر الاتصال بالخادم. تحقق من الاتصال ثم أعد المحاولة.'

interface FetchState<T> {
  data: T | null
  loading: boolean
  error: string | null
  notFound: boolean
}

/**
 * Client-side GET with loading, error and not-found state. The admin list and
 * edit pages share it so they all load and retry the same way.
 *
 * - `refresh` re-fetches quietly and keeps the current data on screen
 *   (use after a save or delete).
 * - `retry` shows the loading state again (use from an error state).
 */
export function useAdminFetch<T>(url: string) {
  const [state, setState] = useState<FetchState<T>>({
    data: null,
    loading: true,
    error: null,
    notFound: false,
  })

  const load = useCallback(async () => {
    try {
      const res = await fetch(url, { cache: 'no-store' })
      if (res.status === 404) {
        setState({ data: null, loading: false, error: null, notFound: true })
        return
      }
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const json = (await res.json()) as T
      setState({ data: json, loading: false, error: null, notFound: false })
    } catch {
      setState((prev) => ({ ...prev, loading: false, error: LOAD_ERROR_MESSAGE }))
    }
  }, [url])

  useEffect(() => {
    load()
  }, [load])

  const retry = useCallback(() => {
    setState((prev) => ({ ...prev, loading: true, error: null }))
    return load()
  }, [load])

  const setData = useCallback((next: T | null | ((cur: T | null) => T | null)) => {
    setState((prev) => ({
      ...prev,
      data: typeof next === 'function' ? (next as (cur: T | null) => T | null)(prev.data) : next,
    }))
  }, [])

  return { ...state, refresh: load, retry, setData }
}
