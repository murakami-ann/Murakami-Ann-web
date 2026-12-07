export const TIERS = ['bronze', 'platinum', 'diamond'] as const
export type Tier = (typeof TIERS)[number]

export const TIER_LABELS: Record<Tier, string> = {
  bronze: 'ブロンズ',
  platinum: 'プラチナ',
  diamond: 'ダイヤモンド',
}

export const tierRank = (tier: string | null | undefined): number => {
  const i = TIERS.indexOf(tier as Tier)
  return i === -1 ? -1 : i
}

export const tierAtLeast = (tier: string | null | undefined, min: Tier): boolean =>
  tierRank(tier) >= tierRank(min)

/** 1段階下の階級。ブロンズより下はない */
export const tierBelow = (tier: Tier): Tier | null => {
  const i = tierRank(tier)
  return i > 0 ? TIERS[i - 1] : null
}

/** プラチナ自動昇格の条件（docs/Claude引き継ぎ.md） */
export const PLATINUM_RULES = {
  minDaysSinceRegistration: 30,
  minActiveDays: 10,
  minDistinctReads: 7,
  minAcceptedReports: 1,
} as const
