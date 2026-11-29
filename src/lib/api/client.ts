const base = (import.meta.env.VITE_API_BASE_URL || (import.meta.env.DEV ? 'http://127.0.0.1:8788/api/v1' : '/api/v1')).replace(/\/$/, '')

export class ApiError extends Error {
  constructor(readonly status: number, readonly code: string, message: string) {
    super(message)
  }
}

export async function api<T>(path: string, options: { method?: 'POST' | 'PATCH'; body?: unknown } = {}): Promise<T> {
  const binary = options.body instanceof Blob ? options.body : undefined
  let response: Response
  try {
    response = await fetch(`${base}${path}`, {
      method: options.method ?? 'GET',
      credentials: 'include',
      headers: options.body === undefined ? undefined : { 'Content-Type': binary?.type ?? 'application/json' },
      body: binary ?? (options.body === undefined ? undefined : JSON.stringify(options.body)),
    })
  } catch {
    throw new ApiError(0, 'CONNECTION_ERROR', 'Could not connect to MAXX Fitness. Check your connection and try again.')
  }

  const result = await response.json().catch(() => null) as (T & { error?: { code: string; message: string } }) | null
  if (!response.ok || !result) {
    if (path.startsWith('/admin/') && (response.status === 401 || response.status === 403)) {
      window.dispatchEvent(new CustomEvent('staff-session-error', { detail: response.status }))
    }
    throw new ApiError(response.status, result?.error?.code ?? 'API_UNAVAILABLE',
      result?.error?.message ?? 'The booking service is temporarily unavailable.')
  }
  return result
}

export const messageOf = (error: unknown) => error instanceof Error ? error.message : 'Something went wrong. Try again.'
