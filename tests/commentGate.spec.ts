import { afterEach, describe, expect, it, vi } from 'vitest'

import { commentGate, DISCORD_VERIFY_DAYS } from '@/lib/commentGate'

const now = Date.parse('2026-12-07T00:00:00Z')
const daysAgo = (d: number) => new Date(now - d * 86_400_000).toISOString()

describe('コメントできる条件', () => {
  afterEach(() => vi.unstubAllEnvs())

  it('段階3より前はコメント機能を開かない', () => {
    vi.stubEnv('MEMBERSHIP_STAGE', '2')
    expect(commentGate({ tier: 'diamond', status: 'active', discordVerifiedAt: daysAgo(1) }, now)).toBe('closed')
  })

  it('プラチナ以上・有効・Discord確認が期限内ならコメントできる', () => {
    vi.stubEnv('MEMBERSHIP_STAGE', '3')
    expect(commentGate({ tier: 'platinum', status: 'active', discordVerifiedAt: daysAgo(1) }, now)).toBe('ok')
    expect(commentGate({ tier: 'diamond', status: 'active', discordVerifiedAt: daysAgo(DISCORD_VERIFY_DAYS - 1) }, now)).toBe('ok')
  })

  it('ブロンズ・利用停止・未連携・期限切れはコメントできない', () => {
    vi.stubEnv('MEMBERSHIP_STAGE', '3')
    expect(commentGate({ tier: 'bronze', status: 'active', discordVerifiedAt: daysAgo(1) }, now)).toBe('tier')
    expect(commentGate({ tier: 'diamond', status: 'suspended', discordVerifiedAt: daysAgo(1) }, now)).toBe('tier')
    expect(commentGate({ tier: 'platinum', status: 'active', discordVerifiedAt: null }, now)).toBe('discord')
    expect(commentGate({ tier: 'platinum', status: 'active', discordVerifiedAt: daysAgo(DISCORD_VERIFY_DAYS) }, now)).toBe('expired')
  })
})
