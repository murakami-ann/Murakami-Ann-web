import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { verifyTurnstile } from '@/lib/turnstile'

const REAL_SECRET = '0x4AAAAAAA-not-a-real-secret-for-tests'
const ok = (body: Record<string, unknown>) => new Response(JSON.stringify(body), { status: 200 })

describe('Turnstile のサーバー側の検証', () => {
  let fetchMock: ReturnType<typeof vi.fn>

  beforeEach(() => {
    fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    vi.stubEnv('TURNSTILE_SECRET_KEY', REAL_SECRET)
    vi.stubEnv('TURNSTILE_HOSTNAMES', 'murakami-ann.fly')
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.spyOn(console, 'warn').mockImplementation(() => {})
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
    vi.restoreAllMocks()
  })

  it('success・action・hostname がすべて合うときだけ通す', async () => {
    fetchMock.mockResolvedValue(ok({ success: true, action: 'signup', hostname: 'murakami-ann.fly' }))
    expect(await verifyTurnstile('tok', { action: 'signup', ip: '203.0.113.1' })).toBe(true)

    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe('https://challenges.cloudflare.com/turnstile/v0/siteverify')
    const sent = new URLSearchParams(String(init.body))
    expect(sent.get('secret')).toBe(REAL_SECRET)
    expect(sent.get('response')).toBe('tok')
    expect(sent.get('remoteip')).toBe('203.0.113.1')
    expect(init.signal).toBeInstanceOf(AbortSignal)
  })

  it('別の画面で取ったトークン（action 違い）を断る', async () => {
    fetchMock.mockResolvedValue(ok({ success: true, action: 'contact', hostname: 'murakami-ann.fly' }))
    expect(await verifyTurnstile('tok', { action: 'signup' })).toBe(false)
  })

  it('許可していないホストで取ったトークンを断る', async () => {
    fetchMock.mockResolvedValue(ok({ success: true, action: 'signup', hostname: 'evil.example' }))
    expect(await verifyTurnstile('tok', { action: 'signup' })).toBe(false)
  })

  it('success が false（使用済み・期限切れなど）なら断る', async () => {
    fetchMock.mockResolvedValue(ok({ success: false, 'error-codes': ['timeout-or-duplicate'] }))
    expect(await verifyTurnstile('tok', { action: 'signup' })).toBe(false)
  })

  it('トークンが無い・長すぎるときは Cloudflare に問い合わせずに断る', async () => {
    expect(await verifyTurnstile(undefined, { action: 'signup' })).toBe(false)
    expect(await verifyTurnstile('', { action: 'signup' })).toBe(false)
    expect(await verifyTurnstile('x'.repeat(2049), { action: 'signup' })).toBe(false)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('Cloudflare への通信が失敗・異常応答のときは断る（例外にしない）', async () => {
    fetchMock.mockRejectedValueOnce(new Error('network'))
    expect(await verifyTurnstile('tok', { action: 'signup' })).toBe(false)
    fetchMock.mockResolvedValueOnce(new Response('oops', { status: 500 }))
    expect(await verifyTurnstile('tok', { action: 'signup' })).toBe(false)
  })

  it('秘密鍵が無いとき: 開発では通し、本番で会員制度が開いていれば断る', async () => {
    vi.stubEnv('TURNSTILE_SECRET_KEY', '')
    vi.stubEnv('NODE_ENV', 'development')
    expect(await verifyTurnstile(undefined, { action: 'signup' })).toBe(true)

    vi.stubEnv('NODE_ENV', 'production')
    vi.stubEnv('MEMBERSHIP_STAGE', '1')
    expect(await verifyTurnstile('tok', { action: 'signup' })).toBe(false)

    vi.stubEnv('MEMBERSHIP_STAGE', '0')
    expect(await verifyTurnstile(undefined, { action: 'contact' })).toBe(true)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('Cloudflare の試験用の鍵では action・hostname の照合を省く（結果は鍵で決まっている）', async () => {
    vi.stubEnv('TURNSTILE_SECRET_KEY', '1x0000000000000000000000000000000AA')
    fetchMock.mockResolvedValue(ok({ success: true, hostname: 'example.com' }))
    expect(await verifyTurnstile('XXXX.DUMMY.TOKEN.XXXX', { action: 'signup' })).toBe(true)

    vi.stubEnv('TURNSTILE_SECRET_KEY', '2x0000000000000000000000000000000AA')
    fetchMock.mockResolvedValue(ok({ success: false, 'error-codes': ['invalid-input-response'] }))
    expect(await verifyTurnstile('XXXX.DUMMY.TOKEN.XXXX', { action: 'signup' })).toBe(false)
  })
})
