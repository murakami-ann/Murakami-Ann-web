'use client'

import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { useEffect, useRef, useState, type FormEvent } from 'react'

import { FormMessage } from '@/components/ActionForm'
import { TurnstileWidget, type TurnstileHandle } from '@/components/TurnstileWidget'

const post = async (url: string, body: unknown) => {
  const res = await fetch(url, {
    method: 'POST',
    credentials: 'include',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  })
  const json = (await res.json().catch(() => ({}))) as { message?: string; error?: string; errors?: { message?: string }[] }
  return { ok: res.ok, json }
}

const errorText = (json: { error?: string; errors?: { message?: string }[]; message?: string }, fallback: string) =>
  json.error || json.errors?.[0]?.message || fallback

const useSubmit = () => {
  const [pending, setPending] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  return { pending, setPending, msg, setMsg }
}

const Msg = ({ msg }: { msg: { ok: boolean; text: string } | null }) =>
  msg ? <FormMessage ok={msg.ok}>{msg.text}</FormMessage> : null

/** 戻り先はサイト内のパスだけを許可する（外部サイトへのリダイレクトを防ぐ） */
const safeNext = (v: string | null) => (v && v.startsWith('/') && !v.startsWith('//') ? v : '/account')

export const LoginForm = () => {
  const router = useRouter()
  const params = useSearchParams()
  const { pending, setPending, msg, setMsg } = useSubmit()
  const onSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    setPending(true)
    const { ok, json } = await post('/api/members/login', { email: f.get('email'), password: f.get('password') })
    setPending(false)
    if (!ok) return setMsg({ ok: false, text: errorText(json, 'ログインできませんでした。メールアドレスの確認が済んでいるかもご確認ください。') })
    router.push(safeNext(params.get('next')))
    router.refresh()
  }
  return (
    <form className="grid gap-5" onSubmit={onSubmit}>
      <label className="field">
        メールアドレス
        <input className="input" type="email" name="email" autoComplete="email" required />
      </label>
      <label className="field">
        パスワード
        <input className="input" type="password" name="password" autoComplete="current-password" required />
      </label>
      <div>
        <button className="btn" disabled={pending}>{pending ? '確認中…' : 'ログイン'}</button>
      </div>
      <Msg msg={msg} />
      <p className="hint">
        <Link className="link" href="/account/forgot-password">パスワードを忘れた場合</Link>
        <span aria-hidden className="mx-2 text-line">/</span>
        <Link className="link" href="/account/register">会員登録</Link>
      </p>
    </form>
  )
}

export const RegisterForm = ({ turnstileSiteKey }: { turnstileSiteKey?: string }) => {
  const { pending, setPending, msg, setMsg } = useSubmit()
  const turnstile = useRef<TurnstileHandle>(null)
  const [done, setDone] = useState(false)
  const onSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    setPending(true)
    const { ok, json } = await post('/api/members/register', {
      email: f.get('email'),
      password: f.get('password'),
      displayName: f.get('displayName'),
      agree: f.get('agree') === 'on',
      ageConfirmed: f.get('ageConfirmed') === 'on',
      turnstileToken: f.get('cf-turnstile-response'),
    })
    setPending(false)
    if (!ok) {
      turnstile.current?.reset()
      return setMsg({ ok: false, text: errorText(json, '登録できませんでした。') })
    }
    setDone(true)
    setMsg({ ok: true, text: json.message ?? '確認メールを送りました。' })
  }
  if (done) return <Msg msg={msg} />
  return (
    <form className="grid gap-5" onSubmit={onSubmit}>
      <label className="field">
        メールアドレス
        <input className="input" type="email" name="email" autoComplete="email" required maxLength={254} />
      </label>
      <label className="field">
        <span>
          パスワード <span className="hint">（10文字以上）</span>
        </span>
        <input className="input" type="password" name="password" autoComplete="new-password" required minLength={10} maxLength={128} />
      </label>
      <label className="field">
        表示名
        <input className="input" type="text" name="displayName" required minLength={2} maxLength={20} />
        <span className="hint">2〜20文字。コメントに表示されます。実名・Discord名・CIDは使わないでください。</span>
      </label>
      <label className="flex min-h-11 items-start gap-3 text-sm text-ink">
        <input className="mt-1 size-5 shrink-0 accent-brown" type="checkbox" name="agree" required />
        <span>
          <Link className="link" href="/terms" target="_blank">利用規約</Link>と<Link className="link" href="/privacy" target="_blank">プライバシーポリシー</Link>に同意します
        </span>
      </label>
      <label className="flex min-h-11 items-start gap-3 text-sm text-ink">
        <input className="mt-1 size-5 shrink-0 accent-brown" type="checkbox" name="ageConfirmed" required />
        <span>18歳以上です。または、18歳未満で保護者の同意を得ています</span>
      </label>
      {turnstileSiteKey ? <TurnstileWidget ref={turnstile} siteKey={turnstileSiteKey} action="signup" /> : null}
      <div>
        <button className="btn" disabled={pending}>{pending ? '送信中…' : '登録する'}</button>
      </div>
      <Msg msg={msg} />
    </form>
  )
}

export const VerifyEmail = () => {
  const params = useSearchParams()
  const token = params.get('token')
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(
    token ? null : { ok: false, text: 'リンクが正しくありません。' },
  )
  useEffect(() => {
    if (!token) return
    void post(`/api/members/verify/${encodeURIComponent(token)}`, {}).then(({ ok }) =>
      setMsg(
        ok
          ? { ok: true, text: 'メールアドレスを確認しました。ログインできます。' }
          : { ok: false, text: 'リンクの有効期限が切れているか、すでに確認済みです。' },
      ),
    )
  }, [token])
  return (
    <>
      <Msg msg={msg ?? { ok: true, text: '確認しています…' }} />
      {msg?.ok ? (
        <Link className="btn mt-4" href="/account/login">
          ログイン
        </Link>
      ) : null}
    </>
  )
}

export const ForgotPasswordForm = ({ turnstileSiteKey }: { turnstileSiteKey?: string }) => {
  const { pending, setPending, msg, setMsg } = useSubmit()
  const turnstile = useRef<TurnstileHandle>(null)
  const onSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    setPending(true)
    const { ok, json } = await post('/api/members/forgot-password', {
      email: f.get('email'),
      turnstileToken: f.get('cf-turnstile-response'),
    })
    setPending(false)
    // ボット対策で断られたときだけ知らせる。登録の有無は知らせない
    if (!ok && json.errors?.[0]?.message?.includes('ボット対策')) {
      turnstile.current?.reset()
      return setMsg({ ok: false, text: errorText(json, 'ボット対策の確認に失敗しました。') })
    }
    setMsg({ ok: true, text: '登録されているメールアドレスであれば、再設定用のメールを送りました。' })
  }
  return (
    <form className="grid gap-5" onSubmit={onSubmit}>
      <label className="field">
        登録したメールアドレス
        <input className="input" type="email" name="email" autoComplete="email" required />
      </label>
      {turnstileSiteKey ? <TurnstileWidget ref={turnstile} siteKey={turnstileSiteKey} action="password_reset" /> : null}
      <div>
        <button className="btn" disabled={pending}>送信</button>
      </div>
      <Msg msg={msg} />
    </form>
  )
}

export const ResetPasswordForm = () => {
  const params = useSearchParams()
  const router = useRouter()
  const { pending, setPending, msg, setMsg } = useSubmit()
  const onSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const password = String(f.get('password') ?? '')
    if (password.length < 10) return setMsg({ ok: false, text: 'パスワードは10文字以上にしてください。' })
    setPending(true)
    const { ok, json } = await post('/api/members/reset-password', { token: params.get('token'), password })
    setPending(false)
    if (!ok) return setMsg({ ok: false, text: errorText(json, 'リンクの有効期限が切れています。もう一度お試しください。') })
    router.push('/account')
    router.refresh()
  }
  return (
    <form className="grid gap-5" onSubmit={onSubmit}>
      <label className="field">
        <span>
          新しいパスワード <span className="hint">（10文字以上）</span>
        </span>
        <input className="input" type="password" name="password" autoComplete="new-password" required minLength={10} maxLength={128} />
      </label>
      <div>
        <button className="btn" disabled={pending}>変更する</button>
      </div>
      <Msg msg={msg} />
    </form>
  )
}

export const LogoutButton = () => {
  const router = useRouter()
  return (
    <button
      className="btn-secondary"
      onClick={async () => {
        await post('/api/members/logout', {})
        router.push('/')
        router.refresh()
      }}
    >
      ログアウト
    </button>
  )
}

export const WithdrawForm = () => {
  const router = useRouter()
  const { pending, setPending, msg, setMsg } = useSubmit()
  const onSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!window.confirm('退会すると元に戻せません。退会しますか？')) return
    const f = new FormData(e.currentTarget)
    setPending(true)
    const { ok, json } = await post('/api/members/withdraw', { password: f.get('password') })
    setPending(false)
    if (!ok) return setMsg({ ok: false, text: errorText(json, '退会できませんでした。') })
    router.push('/?withdrawn=1')
    router.refresh()
  }
  return (
    <form className="grid gap-5" onSubmit={onSubmit}>
      <p className="hint">
        退会すると、メールアドレス・表示名・ログイン日・読了の記録・ダイヤモンド申請を削除します。公開済みのコメントは「退会した会員」と表示して残ります。消したいコメントは先に削除してください。
      </p>
      <label className="field">
        確認のためパスワードを入力
        <input className="input" type="password" name="password" autoComplete="current-password" required />
      </label>
      <div>
        <button className="btn-danger" disabled={pending}>
          退会する
        </button>
      </div>
      <Msg msg={msg} />
    </form>
  )
}

export const FlyjpButton = () => {
  const { pending, setPending, msg, setMsg } = useSubmit()
  return (
    <>
      <button
        className="btn"
        disabled={pending}
        onClick={async () => {
          setPending(true)
          const { ok, json } = await post('/api/members/flyjp-token', {})
          setPending(false)
          const data = json as { token?: string; url?: string; error?: string }
          if (!ok || !data.token || !data.url) return setMsg({ ok: false, text: errorText(json, 'FlyJPを開けませんでした。') })
          // トークンはURLのフラグメントで渡す（サーバーログやリファラーに残さない）。FlyJPは外部のアプリ
          // eslint-disable-next-line @next/next/no-location-assign-relative-destination
          window.location.href = `${data.url}#token=${encodeURIComponent(data.token)}`
        }}
      >
        FlyJPを開く
      </button>
      <Msg msg={msg} />
    </>
  )
}
