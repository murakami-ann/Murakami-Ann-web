'use client'

import Link from 'next/link'
import Script from 'next/script'
import { useActionState, useEffect } from 'react'

import { FormMessage } from '@/components/ActionForm'
import { CONTACT_KINDS } from '@/lib/contact'

import { sendContact } from './actions'

export const ContactForm = ({ turnstileSiteKey }: { turnstileSiteKey?: string }) => {
  const [state, action, pending] = useActionState(sendContact, null)
  // ボット対策のトークンは1回しか使えないので、送信のたびに作り直す
  useEffect(() => {
    if (state) (window as { turnstile?: { reset: () => void } }).turnstile?.reset()
  }, [state])

  if (state?.ok) return <FormMessage ok>{state.message}</FormMessage>
  return (
    <form action={action} className="grid gap-5">
      <label className="field">
        <span>
          お名前 <span className="hint">（任意・ペンネーム可）</span>
        </span>
        <input className="input" type="text" name="name" maxLength={50} autoComplete="nickname" />
      </label>
      <label className="field">
        返信先のメールアドレス
        <input className="input" type="email" name="email" required maxLength={254} autoComplete="email" />
      </label>
      <label className="field">
        お問い合わせの種類
        <select className="input" name="kind" required defaultValue="">
          <option value="" disabled>
            選んでください
          </option>
          {Object.entries(CONTACT_KINDS).map(([v, label]) => (
            <option key={v} value={v}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <label className="field">
        お問い合わせ内容
        <textarea className="input min-h-48" name="message" required minLength={10} maxLength={4000} />
        <span className="hint">10〜4000文字。個別のフライトや訓練の相談には応じていません。</span>
      </label>
      {/* ボット用の入力欄（画面にもスクリーンリーダーにも出さない） */}
      <div aria-hidden className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label>
          Website
          <input type="text" name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>
      <label className="flex min-h-11 items-start gap-3 text-sm text-ink">
        <input className="mt-1 size-5 shrink-0 accent-brown" type="checkbox" name="agree" required />
        <span>
          <Link className="link" href="/privacy" target="_blank">
            プライバシーポリシー
          </Link>
          に同意します
        </span>
      </label>
      {turnstileSiteKey ? (
        <>
          <Script src="https://challenges.cloudflare.com/turnstile/v0/api.js" async defer />
          <div className="cf-turnstile" data-sitekey={turnstileSiteKey} data-language="ja" />
        </>
      ) : null}
      <div>
        <button type="submit" className="btn" disabled={pending}>
          {pending ? '送信中…' : '送信する'}
        </button>
      </div>
      {state?.message ? <FormMessage ok={state.ok}>{state.message}</FormMessage> : null}
    </form>
  )
}
