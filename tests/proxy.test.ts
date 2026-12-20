import { test } from 'node:test'
import assert from 'node:assert/strict'
import { NextRequest } from 'next/server'
import { proxy } from '@/proxy'
import { SESSION_COOKIE } from '@/lib/session-cookie'

test('a first visit gets one httpOnly session cookie, also visible to the handler', () => {
  const res = proxy(new NextRequest('http://localhost/guides'))
  const set = res.cookies.get(SESSION_COOKIE)
  assert.match(set?.value ?? '', /^[0-9a-f-]{36}$/)
  assert.equal(set?.httpOnly, true)
  // Forwarded to the page/API handler in the same request, so it doesn't mint another
  assert.match(res.headers.get('x-middleware-request-cookie') ?? '', new RegExp(`${SESSION_COOKIE}=${set?.value}`))
})

test('an existing session is left alone', () => {
  const req = new NextRequest('http://localhost/guides', { headers: { cookie: `${SESSION_COOKIE}=abc` } })
  assert.equal(proxy(req).cookies.get(SESSION_COOKIE), undefined)
})

test('the proxy runs on the routes that use the session, and not on cached public pages', async () => {
  const { unstable_doesMiddlewareMatch: matches } = await import('next/experimental/testing/server')
  const { config } = await import('@/proxy')
  const on = [
    '/api/guides', '/api/choices?guideId=x', '/api/auth/me', '/api/quiz/next',
    '/elections/wa-general-2026-11-03', '/elections/wa-general-2026-11-03?city=x',
    '/elections/wa-general-2026-11-03/quiz', '/elections/wa-general-2026-11-03/quiz/results',
    '/guide/abc', '/guide/new', '/guides', '/signin', '/signin/verify',
  ]
  const off = [
    '/', '/issues/housing', '/candidates/abc', '/elections/wa-general-2026-11-03/offices/gov',
    '/glossary', '/how-we-score', '/privacy', '/demo/past-ballot.mp4', '/robots.txt',
    '/_next/static/chunks/main.js', '/moleses.png',
  ]
  for (const url of on) assert.equal(matches({ config, url }), true, url)
  for (const url of off) assert.equal(matches({ config, url }), false, url)
})
