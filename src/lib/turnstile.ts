/** Cloudflare Turnstile（ボット対策）。秘密鍵が無い環境では検証しない */
export const turnstileEnabled = () => Boolean(process.env.TURNSTILE_SECRET_KEY)

export const verifyTurnstile = async (token: unknown, ip?: string | null): Promise<boolean> => {
  if (!turnstileEnabled()) return true
  if (typeof token !== 'string' || !token) return false
  const body = new URLSearchParams({ secret: process.env.TURNSTILE_SECRET_KEY!, response: token })
  if (ip) body.set('remoteip', ip)
  const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body })
  if (!res.ok) return false
  const json = (await res.json()) as { success?: boolean }
  return json.success === true
}
