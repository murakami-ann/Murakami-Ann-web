import { ActionForm, FormMessage } from '@/components/ActionForm'
import { unlinkDiscord } from '@/app/(frontend)/actions'
import { commentGate, DISCORD_VERIFY_DAYS, discordMemberConfigured } from '@/lib/commentGate'
import { formatDate } from '@/lib/posts'

/** 連携から戻ってきたときの結果（?discord=...） */
const RESULTS: Record<string, { ok: boolean; text: string }> = {
  ok: { ok: true, text: 'Discordを連携し、サーバーへの参加を確認しました。' },
  not_in_guild: { ok: false, text: '指定のDiscordサーバーへの参加を確認できませんでした。サーバーに参加し、ルールに同意してからもう一度お試しください。' },
  already_linked: { ok: false, text: 'このDiscordアカウントは、ほかの会員アカウントで連携済みです。' },
  cancelled: { ok: false, text: 'Discordでの許可がキャンセルされました。' },
  not_allowed: { ok: false, text: 'Discord連携は、プラチナ以上の会員がログインしているときだけ使えます。' },
  not_configured: { ok: false, text: 'Discord連携は準備中です。' },
  invalid_state: { ok: false, text: '連携の手続きの有効期限が切れました。もう一度お試しください。' },
  failed: { ok: false, text: 'Discordとの通信に失敗しました。時間をおいてもう一度お試しください。' },
}

type Member = { tier?: string | null; status?: string | null; discordVerifiedAt?: string | null }

/**
 * コメント機能のためのDiscord連携の状態と操作。
 * 連携は通常のリンク（GET）で /api/members/discord/link へ移り、Discordの許可画面を経て戻ってくる。
 */
export const DiscordLink = ({ member, next, result, showUnlink = false }: { member: Member; next: string; result?: string; showUnlink?: boolean }) => {
  const gate = commentGate(member)
  const href = `/api/members/discord/link?next=${encodeURIComponent(next)}`
  const msg = result ? RESULTS[result] : undefined
  const expiresAt = member.discordVerifiedAt
    ? new Date(new Date(member.discordVerifiedAt).getTime() + DISCORD_VERIFY_DAYS * 86_400_000).toISOString()
    : null

  return (
    <div id="discord" className="space-y-3">
      {msg ? <FormMessage ok={msg.ok}>{msg.text}</FormMessage> : null}
      {gate === 'ok' ? (
        <p className="text-[0.9375rem]">
          Discord連携済み（サーバー参加の確認: <span className="tabular-nums">{formatDate(member.discordVerifiedAt!)}</span>、
          <span className="tabular-nums">{formatDate(expiresAt!)}</span> まで有効）
        </p>
      ) : gate === 'discord' || gate === 'expired' ? (
        <>
          <p className="text-[0.9375rem] text-sub">
            {gate === 'expired'
              ? `サーバー参加の確認から${DISCORD_VERIFY_DAYS}日たちました。コメントを続けるには、もう一度確認してください。`
              : 'コメントするには、Discordを連携し、指定のサーバーに参加していることを確認してください。'}
            保存するのは、DiscordのユーザーIDから作った照合用の値と確認日時だけです（Discordの名前は表示されません）。
          </p>
          {discordMemberConfigured() ? (
            // OAuth のリダイレクトを伴うので、Link ではなく通常の遷移にする
            <a href={href} rel="nofollow" className="btn inline-flex">
              {gate === 'expired' ? 'Discordで確認し直す' : 'Discordを連携する'}
            </a>
          ) : (
            <p className="hint">Discord連携は準備中です。</p>
          )}
        </>
      ) : null}
      {showUnlink && member.discordVerifiedAt ? (
        <details className="disclosure">
          <summary>Discordの連携を解除する</summary>
          <div>
            <p className="hint mb-3">解除すると、もう一度連携するまでコメントできません。投稿済みのコメントはそのまま残ります。</p>
            <ActionForm action={unlinkDiscord} submitLabel="連携を解除する" danger resetOnSuccess={false}>
              {null}
            </ActionForm>
          </div>
        </details>
      ) : null}
    </div>
  )
}
