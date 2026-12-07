import type { PayloadEmailAdapter, SendEmailOptions } from 'payload'

type Address = string | { name?: string; address: string }

const toAddr = (a: Address) => (typeof a === 'string' ? { email: a } : { email: a.address, name: a.name })
const toList = (v: unknown): { email: string; name?: string }[] => {
  if (!v) return []
  const arr = Array.isArray(v) ? v : [v]
  return arr.flatMap((x) =>
    typeof x === 'string' ? x.split(',').map((s) => ({ email: s.trim() })).filter((s) => s.email) : [toAddr(x as Address)],
  )
}

/**
 * Brevo のトランザクションメールAPI（HTTP）で送る最小のメールアダプター。
 * 連絡先（Contacts）への同期は行わない。Brevoに渡す個人情報は宛先アドレスだけにする。
 * BREVO_API_KEY が無い開発環境では送信せず、ログに件名と宛先だけを出す。
 */
export const brevoAdapter =
  ({ apiKey, fromAddress, fromName }: { apiKey?: string; fromAddress: string; fromName: string }): PayloadEmailAdapter =>
  ({ payload }) => ({
    name: 'brevo',
    defaultFromAddress: fromAddress,
    defaultFromName: fromName,
    sendEmail: async (message: SendEmailOptions) => {
      if (!apiKey) {
        payload.logger.info({ msg: '[email:dev] 送信をスキップ', subject: message.subject, to: message.to })
        return { skipped: true }
      }
      const res = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: { 'api-key': apiKey, 'content-type': 'application/json', accept: 'application/json' },
        body: JSON.stringify({
          sender: message.from ? toAddr(message.from as Address) : { email: fromAddress, name: fromName },
          to: toList(message.to),
          ...(message.replyTo ? { replyTo: toList(message.replyTo)[0] } : {}),
          subject: message.subject,
          htmlContent: message.html,
          textContent: typeof message.text === 'string' ? message.text : undefined,
        }),
      })
      if (!res.ok) {
        // 本文や宛先はログに出さない
        payload.logger.error({ msg: 'Brevoへの送信に失敗しました', status: res.status })
        throw new Error(`Brevo send failed: ${res.status}`)
      }
      return res.json()
    },
  })
