import { getMembershipStage } from './env'
import { tierAtLeast } from './tiers'

/**
 * コメントできる条件:
 * - 会員制度が段階3（コメント機能を開く段階）
 * - プラチナ以上の有効な会員
 * - Discordを連携し、指定のサーバー（DISCORD_GUILD_ID）に入っていることを確認済み
 *
 * DiscordのユーザーIDはハッシュしか持たないので、サーバーを抜けたかどうかを後から調べられない。
 * そのため、確認には有効期限を設け、期限が切れたら連携ボタンから確認し直してもらう。
 */
export const DISCORD_VERIFY_DAYS = 30

export type CommentGate = 'ok' | 'closed' | 'tier' | 'discord' | 'expired'

type GateMember = { tier?: string | null; status?: string | null; discordVerifiedAt?: string | null } | null | undefined

export const discordVerifiedFresh = (verifiedAt: string | null | undefined, now = Date.now()): boolean => {
  if (!verifiedAt) return false
  const t = new Date(verifiedAt).getTime()
  return Number.isFinite(t) && now - t < DISCORD_VERIFY_DAYS * 86_400_000 && t <= now + 60_000
}

export const commentGate = (member: GateMember, now = Date.now()): CommentGate => {
  if (getMembershipStage() < 3) return 'closed'
  if (!member || member.status !== 'active' || !tierAtLeast(member.tier, 'platinum')) return 'tier'
  if (!member.discordVerifiedAt) return 'discord'
  if (!discordVerifiedFresh(member.discordVerifiedAt, now)) return 'expired'
  return 'ok'
}

export const discordMemberConfigured = () =>
  Boolean(
    process.env.DISCORD_CLIENT_ID &&
      process.env.DISCORD_CLIENT_SECRET &&
      process.env.DISCORD_ID_HMAC_SECRET &&
      /^\d{5,25}$/.test(process.env.DISCORD_GUILD_ID ?? ''),
  )
