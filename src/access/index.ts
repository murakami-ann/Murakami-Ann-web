import type { Access, FieldAccess, PayloadRequest, Where } from 'payload'

import { stageAtLeast, type MembershipStage } from '../lib/env'
import { tierAtLeast, type Tier } from '../lib/tiers'

/**
 * 権限判定の共通部品。
 *
 * - スタッフ（users）と読み手（members）は別コレクション。必ず req.user.collection で区別する。
 * - 利用停止中の会員は「ログインしていない」扱いにする。
 * - 会員の操作はすべて会員制度の段階（MEMBERSHIP_STAGE）でも制限する。
 */
export type StaffRole = 'owner' | 'admin' | 'moderator' | 'writer'

export const STAFF_ROLE_LABELS: Record<StaffRole, string> = {
  owner: 'サイト管理者（運営・個人情報責任者）',
  admin: '開示管理者',
  moderator: 'モデレーター',
  writer: '書き手',
}

type AnyUser = PayloadRequest['user']

export const staffRole = (user: AnyUser): StaffRole | null => {
  if (!user || user.collection !== 'users') return null
  return ((user as { role?: StaffRole }).role ?? null) as StaffRole | null
}

export const isStaff = (user: AnyUser): boolean => staffRole(user) !== null

export const hasRole = (user: AnyUser, ...roles: StaffRole[]): boolean => {
  const role = staffRole(user)
  return role !== null && roles.includes(role)
}

export type ActiveMember = { id: number | string; tier: Tier; status: 'active' }

/** 有効な会員（停止中でない）なら会員情報を返す。会員制度が段階1未満なら常に null */
export const activeMember = (user: AnyUser): ActiveMember | null => {
  if (!user || user.collection !== 'members') return null
  if (!stageAtLeast(1)) return null
  const m = user as unknown as { id: number | string; tier?: Tier; status?: string }
  if (m.status !== 'active') return null
  return { id: m.id, tier: (m.tier ?? 'bronze') as Tier, status: 'active' }
}

export const memberWithTier = (user: AnyUser, min: Tier, stage: MembershipStage): ActiveMember | null => {
  if (!stageAtLeast(stage)) return null
  const m = activeMember(user)
  if (!m || !tierAtLeast(m.tier, min)) return null
  return m
}

/** モデレーション（降格・利用停止・コメント非表示）ができるスタッフ */
export const MODERATION_ROLES: StaffRole[] = ['owner', 'admin', 'moderator']
/** ダイヤモンド会員の審査ができるスタッフ（モデレーターまたは開示管理者） */
export const DIAMOND_REVIEW_ROLES: StaffRole[] = ['admin', 'moderator']
/** 背景情報・記事提案・誤り報告・情報提供の採用・却下ができるスタッフ */
export const CONTENT_REVIEW_ROLES: StaffRole[] = ['writer']

// ---- よく使う Access 関数 ----

export const anyone: Access = () => true
export const nobody: Access = () => false

export const roles =
  (...r: StaffRole[]): Access =>
  ({ req }) =>
    hasRole(req.user, ...r)

export const fieldRoles =
  (...r: StaffRole[]): FieldAccess =>
  ({ req }) =>
    hasRole(req.user, ...r)

/** 会員本人のドキュメントだけに絞る条件 */
export const ownMemberWhere = (memberId: number | string, field = 'member'): Where => ({
  [field]: { equals: memberId },
})
