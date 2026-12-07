import React from 'react'

const MESSAGES: Record<string, string> = {
  not_configured: 'Discordログインはまだ設定されていません。',
  invalid_state: 'ログインの確認に失敗しました。もう一度お試しください。',
  token_exchange: 'Discordとの連携に失敗しました。',
  profile: 'Discordアカウントの確認に失敗しました。',
  not_allowed: 'このDiscordアカウントはログインを許可されていません。',
  locked: 'このアカウントは一時的にロックされています。',
}

/** 管理画面ログイン画面の下に出す、書き手用のDiscordログインボタン */
export const DiscordLoginButton = (props: { searchParams?: Record<string, string | string[] | undefined> }) => {
  const code = props.searchParams?.discord
  const message = typeof code === 'string' ? MESSAGES[code] : undefined
  return (
    <div style={{ marginTop: 24, display: 'grid', gap: 8 }}>
      {message ? <p style={{ color: 'var(--theme-error-500)' }}>{message}</p> : null}
      {/* APIのリダイレクト先なので通常のリンクを使う */}
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
      <a className="btn btn--style-secondary btn--size-large" href="/api/users/discord/login" style={{ textAlign: 'center' }}>
        書き手: Discordでログイン
      </a>
      <p style={{ fontSize: 12, opacity: 0.7 }}>
        Discordからはユーザーの識別番号だけを受け取ります。Discord名・アイコン・メールアドレスは取得しません。
      </p>
    </div>
  )
}
