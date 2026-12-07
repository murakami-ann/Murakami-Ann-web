import { createHmac } from 'node:crypto'

/**
 * DiscordのユーザーIDは保存せず、秘密鍵付きハッシュ（HMAC-SHA256）だけを保存・照合する。
 * DBが流出しても、ペンネームとDiscordアカウントを直接結び付けられないようにするため。
 */
export const hashDiscordId = (discordUserId: string, secret = process.env.DISCORD_ID_HMAC_SECRET): string => {
  if (!secret) throw new Error('DISCORD_ID_HMAC_SECRET is not set')
  if (!/^\d{5,25}$/.test(discordUserId)) throw new Error('Discord user ID must be numeric')
  return createHmac('sha256', secret).update(`discord:${discordUserId}`).digest('hex')
}

/**
 * 会員のDiscord連携用のハッシュ。スタッフのログイン用（hashDiscordId）とは別の値にして、
 * 同じ人のスタッフアカウントと会員アカウントがDB上で結び付かないようにする。
 */
export const hashMemberDiscordId = (discordUserId: string, secret = process.env.DISCORD_ID_HMAC_SECRET): string => {
  if (!secret) throw new Error('DISCORD_ID_HMAC_SECRET is not set')
  if (!/^\d{5,25}$/.test(discordUserId)) throw new Error('Discord user ID must be numeric')
  return createHmac('sha256', secret).update(`discord-member:${discordUserId}`).digest('hex')
}
