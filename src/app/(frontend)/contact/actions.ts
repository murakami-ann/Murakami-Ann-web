'use server'

import { headers } from 'next/headers'

import type { ActionState } from '@/components/ActionForm'
import { contactMail, parseContact } from '@/lib/contact'
import { verifyTurnstile } from '@/lib/turnstile'
import { getPayloadClient } from '@/lib/viewer'

/**
 * お問い合わせの送信。内容はDBに保存せず、サイト設定の「問い合わせ先メールアドレス」へメールで届ける。
 * 送信者への自動返信はしない（第三者のアドレスを入れて迷惑メールの踏み台にされるのを防ぐ）。
 */
export async function sendContact(_: ActionState, form: FormData): Promise<ActionState> {
  // ボット用の見えない入力欄。人は空のまま送る
  if (String(form.get('website') ?? '') !== '') return { ok: true, message: '送信しました。' }

  const h = await headers()
  const ip = h.get('x-nf-client-connection-ip') ?? h.get('x-forwarded-for')?.split(',')[0]
  if (!(await verifyTurnstile(form.get('cf-turnstile-response'), ip))) {
    return { ok: false, message: 'ボット対策の確認に失敗しました。もう一度お試しください。' }
  }
  const parsed = parseContact(form)
  if (!parsed.ok) return { ok: false, message: parsed.message }

  const payload = await getPayloadClient()
  const settings = await payload.findGlobal({ slug: 'siteSettings', depth: 0 })
  if (!settings.contactEmail) return { ok: false, message: 'お問い合わせの受付を準備中です。' }

  const mail = contactMail(parsed.value)
  try {
    await payload.sendEmail({ to: settings.contactEmail, replyTo: parsed.value.email, ...mail })
  } catch (err) {
    // 本文やアドレスはログに出さない
    payload.logger.error({ msg: 'お問い合わせの送信に失敗しました', err: (err as Error)?.message })
    return { ok: false, message: '送信に失敗しました。時間をおいてもう一度お試しください。' }
  }
  return { ok: true, message: '送信しました。内容を確認のうえ、必要に応じて入力いただいたメールアドレスへ返信します。' }
}
