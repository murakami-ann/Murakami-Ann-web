import type { Payload, PayloadRequest } from 'payload'

import { getMembershipStage } from './env'
import { jstDateString } from './jst'
import { PLATINUM_RULES, type Tier } from './tiers'

type ID = number | string

/** システム処理で members を更新するときの印（フック側で権限チェックを省く） */
export const SYSTEM_CONTEXT = { system: true } as const

export const logTierEvent = async (
  payload: Payload,
  args: {
    member: ID | null
    fromTier: Tier | null
    toTier: Tier | null
    reason: 'auto' | 'application' | 'moderation' | 'status'
    actor?: ID | null
    note?: string | null
    fromStatus?: string | null
    toStatus?: string | null
  },
  req?: Partial<PayloadRequest>,
) => {
  await payload.create({
    collection: 'tierEvents',
    data: {
      member: args.member as number,
      fromTier: args.fromTier ?? undefined,
      toTier: args.toTier ?? undefined,
      fromStatus: args.fromStatus ?? undefined,
      toStatus: args.toStatus ?? undefined,
      reason: args.reason,
      actor: (args.actor ?? undefined) as number | undefined,
      note: args.note ?? undefined,
    },
    overrideAccess: true,
    req,
  })
}

export type PromotionProgress = {
  daysSinceRegistration: number
  activeDays: number
  distinctReads: number
  acceptedReports: number
  eligible: boolean
}

export const getPromotionProgress = async (
  payload: Payload,
  member: { id: ID; createdAt: string },
  req?: Partial<PayloadRequest>,
): Promise<PromotionProgress> => {
  const days = Math.floor((Date.now() - new Date(member.createdAt).getTime()) / 86_400_000)
  const [activeDays, reads, accepted] = await Promise.all([
    payload.count({ collection: 'memberActiveDays', where: { member: { equals: member.id } }, overrideAccess: true, req }),
    payload.count({ collection: 'articleReads', where: { member: { equals: member.id } }, overrideAccess: true, req }),
    payload.count({
      collection: 'submissions',
      where: {
        and: [
          { member: { equals: member.id } },
          { type: { in: ['errorReport', 'infoProvision'] } },
          { status: { equals: 'accepted' } },
        ],
      },
      overrideAccess: true,
      req,
    }),
  ])
  const p = {
    daysSinceRegistration: days,
    activeDays: activeDays.totalDocs,
    distinctReads: reads.totalDocs,
    acceptedReports: accepted.totalDocs,
  }
  return {
    ...p,
    eligible:
      p.daysSinceRegistration >= PLATINUM_RULES.minDaysSinceRegistration &&
      p.activeDays >= PLATINUM_RULES.minActiveDays &&
      p.distinctReads >= PLATINUM_RULES.minDistinctReads &&
      p.acceptedReports >= PLATINUM_RULES.minAcceptedReports,
  }
}

/**
 * プラチナへの自動昇格を判定する。何度呼んでも結果は同じ（冪等）。
 * 呼ぶ場所: ログイン日の記録時、読了の記録時、誤り報告・情報提供の採用時。
 */
export const evaluatePlatinumPromotion = async (
  payload: Payload,
  memberId: ID,
  req?: Partial<PayloadRequest>,
): Promise<boolean> => {
  if (getMembershipStage() < 2) return false
  const member = await payload.findByID({ collection: 'members', id: memberId, overrideAccess: true, req, depth: 0 }).catch(() => null)
  if (!member) return false
  if (member.tier !== 'bronze' || member.status !== 'active' || member.autoPromotionHold) return false

  const progress = await getPromotionProgress(payload, member, req)
  if (!progress.eligible) return false

  await payload.update({
    collection: 'members',
    id: member.id,
    data: { tier: 'platinum', tierChangedAt: new Date().toISOString() },
    overrideAccess: true,
    context: { ...SYSTEM_CONTEXT, tierReason: 'auto' },
    req,
  })
  return true
}

/**
 * 一意制約のあるコレクションへ1件だけ記録する。
 * 先に存在を確認し、同時アクセスで重複した場合（Payloadは一意制約違反を ValidationError にする）は無視する。
 */
const createOnce = async (
  payload: Payload,
  collection: 'memberActiveDays' | 'articleReads',
  data: Record<string, unknown>,
) => {
  const where = { and: Object.entries(data).map(([k, v]) => ({ [k]: { equals: v } })) }
  const existing = await payload.count({ collection, where, overrideAccess: true })
  if (existing.totalDocs > 0) return
  try {
    await payload.create({ collection, data: data as never, overrideAccess: true })
  } catch (e) {
    if ((e as { name?: string })?.name !== 'ValidationError') throw e
  }
}

/** 「ログインした日」を記録する（ログイン状態でアクセスした日をJSTで数える） */
export const recordActiveDay = async (
  payload: Payload,
  member: { id: ID; lastActiveDay?: string | null },
): Promise<void> => {
  if (getMembershipStage() < 1) return
  const day = jstDateString()
  if (member.lastActiveDay === day) return
  await createOnce(payload, 'memberActiveDays', { member: member.id, day })
  await payload.update({
    collection: 'members',
    id: member.id,
    data: { lastActiveDay: day },
    overrideAccess: true,
    context: SYSTEM_CONTEXT,
  })
  await evaluatePlatinumPromotion(payload, member.id)
}

/** 「読了」を記録する（同じ記事は1回だけ数える） */
export const recordRead = async (payload: Payload, memberId: ID, postId: ID): Promise<void> => {
  await createOnce(payload, 'articleReads', { member: memberId, post: postId })
  await evaluatePlatinumPromotion(payload, memberId)
}

/**
 * 会員データの削除（退会、またはサイト管理者による削除）。
 * - メールアドレスなどの個人情報は members ごと削除する
 * - 公開済みコメントは残し、「退会した会員」と表示する
 * - 提案・報告・背景情報は内容を残し、会員との結び付きだけを外す
 * - ログイン日・読了・ダイヤモンド申請は削除する
 */
export const detachMemberData = async (payload: Payload, memberId: ID, req?: Partial<PayloadRequest>) => {
  const where = { member: { equals: memberId } }
  const opts = { overrideAccess: true, req, context: SYSTEM_CONTEXT } as const
  await payload.update({ collection: 'comments', where, data: { member: null, memberWithdrawn: true }, ...opts })
  await payload.update({ collection: 'submissions', where, data: { member: null }, ...opts })
  await payload.update({ collection: 'backgroundNotes', where, data: { member: null }, ...opts })
  await payload.update({ collection: 'tierEvents', where, data: { member: null }, ...opts })
  await payload.delete({ collection: 'diamondApplications', where, ...opts })
  await payload.delete({ collection: 'memberActiveDays', where, ...opts })
  await payload.delete({ collection: 'articleReads', where, ...opts })
}
