import { getMembershipStage, serverURL } from './env'

/**
 * Cloudflare Turnstile（ボット対策）のサーバー側の検証。
 *
 * - トークンは1回しか使えない（Cloudflare 側で2回目は拒否される）。
 * - 画面ごとに action を決め、別の画面で取ったトークンを流用できないようにする。
 * - hostname は、この環境の公開ホスト（TURNSTILE_HOSTNAMES、未設定なら NEXT_PUBLIC_SERVER_URL のホスト）と照合する。
 *   本番の値に localhost や 127.0.0.1 を入れない。
 * - 秘密鍵（TURNSTILE_SECRET_KEY）が無いとき、手元の開発では検証を飛ばす。
 *   本番で会員制度を開けている（段階1以上）のに秘密鍵が無いときは、設定漏れなので送信を断る。
 */

export type TurnstileAction = 'signup' | 'contact' | 'password_reset'

const SITEVERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify'

/**
 * Cloudflare が公開している試験用の秘密鍵（1x…=常に成功、2x…=常に失敗、3x…=トークン使用済み）。
 * 試験用の鍵は action と hostname を返さない（hostname は example.com）ので、そのときだけ照合を省く。
 * 試験用の鍵はもともとどのトークンでも結果が決まっているため、照合を省いても弱くはならない。
 */
const TEST_SECRET = /^[123]x0{31}AA$/

const secret = () => process.env.TURNSTILE_SECRET_KEY?.trim() || ''

export const turnstileEnabled = () => Boolean(secret())

/** 秘密鍵が無いのに検証が必要な状態（本番・会員制度が開いている） */
const mustVerify = () => process.env.NODE_ENV === 'production' && getMembershipStage() >= 1

export const expectedHostnames = (): Set<string> => {
  const list = (process.env.TURNSTILE_HOSTNAMES ?? '')
    .split(',')
    .map((h) => h.trim().toLowerCase())
    .filter(Boolean)
  if (list.length) return new Set(list)
  try {
    return new Set([new URL(serverURL).hostname.toLowerCase()])
  } catch {
    return new Set()
  }
}

type SiteverifyResult = { success?: boolean; action?: string; hostname?: string; 'error-codes'?: string[] }

export const verifyTurnstile = async (
  token: unknown,
  { action, ip }: { action: TurnstileAction; ip?: string | null },
): Promise<boolean> => {
  const key = secret()
  if (!key) {
    if (mustVerify()) console.error('[turnstile] TURNSTILE_SECRET_KEY が設定されていないため、送信を断りました。')
    return !mustVerify()
  }
  const hostnames = expectedHostnames()
  if (typeof token !== 'string' || token.length === 0 || token.length > 2048 || hostnames.size === 0) return false

  let result: SiteverifyResult
  try {
    const body = new URLSearchParams({ secret: key, response: token })
    if (ip) body.set('remoteip', ip)
    const res = await fetch(SITEVERIFY_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
      signal: AbortSignal.timeout(10_000),
    })
    if (!res.ok) throw new Error(`siteverify ${res.status}`)
    result = (await res.json()) as SiteverifyResult
  } catch (err) {
    console.error('[turnstile] siteverify に失敗しました:', (err as Error)?.message)
    return false
  }

  if (result.success !== true) return false
  if (TEST_SECRET.test(key)) {
    if (process.env.NODE_ENV === 'production') console.warn('[turnstile] 試験用の秘密鍵が設定されています。本番では本物の鍵を使ってください。')
    return true
  }
  return result.action === action && typeof result.hostname === 'string' && hostnames.has(result.hostname.toLowerCase())
}

/** Netlify では x-nf-client-connection-ip が本当の接続元。それ以外では X-Forwarded-For の先頭 */
export const clientIp = (h: Headers): string | null =>
  h.get('x-nf-client-connection-ip') ?? h.get('x-forwarded-for')?.split(',')[0]?.trim() ?? null
