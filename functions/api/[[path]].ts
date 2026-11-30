interface Context {
  request: Request
  env: { MAXX_API_ORIGIN: string }
}

export async function onRequest({ request, env }: Context) {
  const url = new URL(request.url)
  const origin = request.headers.get('Origin')
  const reply = (status: number, code: string, message: string) =>
    Response.json({ error: { code, message } }, { status, headers: { 'Cache-Control': 'no-store' } })

  if (origin !== null && origin !== url.origin) {
    return reply(403, 'ORIGIN_DENIED', 'This request came from an unapproved origin.')
  }
  if (!/^\/api\/v1\/(admin\/[^/]+|auth\/(session|signin|signout|staff\/password\/change))(?:\/|$)/.test(url.pathname)) {
    return reply(404, 'NOT_FOUND', 'The requested record was not found.')
  }

  try {
    const upstream = new URL(env.MAXX_API_ORIGIN)
    upstream.pathname = url.pathname
    upstream.search = url.search
    const headers = new Headers()
    for (const name of ['Content-Type', 'Cookie', 'Origin']) {
      const value = request.headers.get(name)
      if (value !== null) headers.set(name, value)
    }
    return await fetch(upstream, { method: request.method, headers, body: request.body, redirect: 'manual' })
  } catch {
    return reply(503, 'API_UNAVAILABLE', 'The booking service is temporarily unavailable.')
  }
}
