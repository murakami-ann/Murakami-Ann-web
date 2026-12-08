import type { CollectionConfig, FieldAccess } from 'payload'
import { APIError } from 'payload'

import { hasRole, MODERATION_ROLES, staffRole } from '../access'
import { getMembershipStage, serverURL, SITE_NAME } from '../lib/env'
import { detachMemberData, logTierEvent } from '../lib/membership'
import { clientIp, verifyTurnstile } from '../lib/turnstile'
import { TIER_LABELS, TIERS, tierBelow, tierRank, type Tier } from '../lib/tiers'
import { memberEndpoints } from '../endpoints/members'

const selfOrRoles =
  (...roles: Parameters<typeof hasRole>[1][]): FieldAccess =>
  ({ req, id, doc }) => {
    if (hasRole(req.user, ...roles)) return true
    if (req.user?.collection !== 'members') return false
    const target = id ?? doc?.id
    return target !== undefined && String(target) === String(req.user.id)
  }

const staffOnly =
  (...roles: Parameters<typeof hasRole>[1][]): FieldAccess =>
  ({ req }) =>
    hasRole(req.user, ...roles)

const mail = (title: string, body: string, url: string, linkLabel: string) => `<!doctype html>
<html lang="ja"><body style="font-family:sans-serif;line-height:1.7;color:#1f2a33">
<p>${SITE_NAME}</p><h1 style="font-size:18px">${title}</h1><p>${body}</p>
<p><a href="${url}">${linkLabel}</a></p>
<p style="font-size:12px;color:#666">このメールに心当たりがない場合は破棄してください。${SITE_NAME}は個人が運営する非公式サイトです。</p>
</body></html>`

/**
 * 読み手の会員（メールアドレスで登録）。管理画面には入れない。
 * 階級（tier）と状態（status）は本人が変更できない。
 */
export const Members: CollectionConfig = {
  slug: 'members',
  labels: { singular: '会員', plural: '会員' },
  admin: {
    useAsTitle: 'displayName',
    defaultColumns: ['displayName', 'tier', 'status', 'createdAt'],
    group: '会員',
  },
  auth: {
    tokenExpiration: 60 * 60 * 24 * 14, // 14日
    maxLoginAttempts: 5,
    lockTime: 15 * 60 * 1000,
    cookies: { sameSite: 'Lax', secure: process.env.NODE_ENV === 'production' },
    verify: {
      generateEmailSubject: () => `【${SITE_NAME}】メールアドレスの確認`,
      generateEmailHTML: ({ token }) =>
        mail(
          'メールアドレスの確認',
          '会員登録を完了するには、次のリンクを開いてください。',
          `${serverURL}/account/verify?token=${encodeURIComponent(token)}`,
          'メールアドレスを確認する',
        ),
    },
    forgotPassword: {
      expiration: 60 * 60 * 1000,
      generateEmailSubject: () => `【${SITE_NAME}】パスワードの再設定`,
      generateEmailHTML: (args) =>
        mail(
          'パスワードの再設定',
          '次のリンクから新しいパスワードを設定してください。リンクの有効期限は1時間です。',
          `${serverURL}/account/reset-password?token=${encodeURIComponent(args?.token ?? '')}`,
          'パスワードを再設定する',
        ),
    },
  },
  access: {
    admin: () => false,
    // 登録は /api/members/register（ボット対策と同意確認を通す）からだけ行う
    create: ({ req }) => hasRole(req.user, 'owner'),
    read: ({ req }) => {
      if (hasRole(req.user, 'owner', 'admin', 'moderator', 'writer')) return true
      if (req.user?.collection === 'members') return { id: { equals: req.user.id } }
      return false
    },
    update: ({ req }) => {
      if (hasRole(req.user, ...MODERATION_ROLES)) return true
      if (req.user?.collection === 'members' && req.user.status === 'active') {
        return { id: { equals: req.user.id } }
      }
      return false
    },
    // 退会は /api/members/withdraw から（パスワード再入力が必要）。管理画面からはサイト管理者のみ
    delete: ({ req }) => hasRole(req.user, 'owner'),
    unlock: ({ req }) => hasRole(req.user, 'owner'),
  },
  hooks: {
    // パスワード再設定メールの送信（/api/members/forgot-password）の前に、ボット対策を確認する。
    // サーバー内部（Local API）からの呼び出しは対象にしない
    beforeOperation: [
      async ({ args, operation, req }) => {
        if (operation !== 'forgotPassword' || req.payloadAPI === 'local') return args
        const data = (args as { data?: { turnstileToken?: unknown } }).data
        const token = data?.turnstileToken ?? (req.data as { turnstileToken?: unknown } | undefined)?.turnstileToken
        if (!(await verifyTurnstile(token, { action: 'password_reset', ip: clientIp(req.headers) }))) {
          throw new APIError('ボット対策の確認に失敗しました。もう一度お試しください。', 400)
        }
        return args
      },
    ],
    beforeLogin: [
      ({ user }) => {
        if (getMembershipStage() < 1) throw new APIError('現在、会員ログインは受け付けていません。', 403)
        if (user.status === 'suspended') throw new APIError('このアカウントは利用停止中です。', 403)
        return user
      },
    ],
    beforeChange: [
      ({ data, originalDoc, req, operation, context }) => {
        if (operation !== 'update' || context?.system) return data
        const role = staffRole(req.user)
        const prevTier = originalDoc?.tier as Tier
        const nextTier = (data.tier ?? prevTier) as Tier

        if (nextTier !== prevTier) {
          if (!role) throw new APIError('階級は変更できません。', 403)
          if (role !== 'owner') {
            // 管理者・モデレーターができるのは1段階の降格だけ。昇格は自動判定または審査で行う
            if (tierBelow(prevTier) !== nextTier) {
              throw new APIError('降格は1段階ずつ行ってください。昇格は自動判定またはダイヤモンド審査で行います。', 400)
            }
          }
          if (!data.lastModerationNote || data.lastModerationNote === originalDoc?.lastModerationNote) {
            throw new APIError('階級を変更する理由を「対応メモ」に入力してください。', 400)
          }
          data.tierChangedAt = new Date().toISOString()
          // 降格した会員がすぐに自動で戻らないよう、自動昇格を保留にする
          if (tierRank(nextTier) < tierRank(prevTier)) data.autoPromotionHold = true
        }
        if (data.status && data.status !== originalDoc?.status) {
          if (!role) throw new APIError('状態は変更できません。', 403)
          if (!data.lastModerationNote || data.lastModerationNote === originalDoc?.lastModerationNote) {
            throw new APIError('利用停止・解除の理由を「対応メモ」に入力してください。', 400)
          }
        }
        return data
      },
    ],
    afterChange: [
      async ({ doc, previousDoc, req, operation, context }) => {
        if (operation !== 'update') return doc
        const tierChanged = previousDoc?.tier !== doc.tier
        const statusChanged = previousDoc?.status !== doc.status
        if (!tierChanged && !statusChanged) return doc
        const actor = req.user?.collection === 'users' ? req.user.id : null
        await logTierEvent(
          req.payload,
          {
            member: doc.id,
            fromTier: tierChanged ? previousDoc?.tier : null,
            toTier: tierChanged ? doc.tier : null,
            fromStatus: statusChanged ? previousDoc?.status : null,
            toStatus: statusChanged ? doc.status : null,
            reason: (context?.tierReason as 'auto' | 'application') ?? (tierChanged ? 'moderation' : 'status'),
            actor,
            note: context?.system ? (context?.note as string) ?? null : doc.lastModerationNote,
          },
          req,
        )
        return doc
      },
    ],
    beforeDelete: [
      async ({ id, req }) => {
        await detachMemberData(req.payload, id, req)
      },
    ],
  },
  endpoints: memberEndpoints,
  fields: [
    {
      name: 'email',
      type: 'email',
      // メールアドレスは本人とサイト管理者（個人情報責任者）だけが見られる
      access: {
        read: selfOrRoles('owner'),
        update: staffOnly('owner'),
      },
    },
    {
      name: 'displayName',
      label: '表示名',
      type: 'text',
      required: true,
      minLength: 2,
      maxLength: 20,
      admin: { description: 'コメントに表示される名前。実名、Discord名、CIDは使わない。' },
    },
    {
      name: 'tier',
      label: '階級',
      type: 'select',
      required: true,
      defaultValue: 'bronze',
      options: TIERS.map((value) => ({ value, label: TIER_LABELS[value] })),
      saveToJWT: true,
      access: {
        create: staffOnly('owner'),
        update: staffOnly(...MODERATION_ROLES),
      },
    },
    {
      name: 'status',
      label: '状態',
      type: 'select',
      required: true,
      defaultValue: 'active',
      options: [
        { label: '有効', value: 'active' },
        { label: '利用停止', value: 'suspended' },
      ],
      saveToJWT: true,
      access: {
        create: staffOnly('owner'),
        update: staffOnly(...MODERATION_ROLES),
      },
    },
    {
      name: 'lastModerationNote',
      label: '対応メモ（降格・利用停止の理由）',
      type: 'textarea',
      admin: { description: '階級や状態を変えるときに必須。会員本人には表示されない。' },
      access: {
        read: staffOnly(...MODERATION_ROLES),
        create: staffOnly('owner'),
        update: staffOnly(...MODERATION_ROLES),
      },
    },
    {
      name: 'autoPromotionHold',
      label: '自動昇格を保留する',
      type: 'checkbox',
      defaultValue: false,
      admin: { description: '降格すると自動でオンになる。解除できるのはサイト管理者のみ。' },
      access: {
        read: staffOnly(...MODERATION_ROLES),
        create: staffOnly('owner'),
        update: staffOnly('owner'),
      },
    },
    {
      name: 'tierChangedAt',
      label: '階級の変更日時',
      type: 'date',
      admin: { readOnly: true },
      access: { create: () => false, update: () => false },
    },
    {
      name: 'lastActiveDay',
      type: 'text',
      admin: { hidden: true },
      access: { create: () => false, update: () => false },
    },
    {
      // DiscordユーザーIDの秘密鍵付きハッシュ（会員連携用。スタッフのログイン用とは別の値）
      name: 'discordIdHash',
      type: 'text',
      unique: true,
      index: true,
      admin: { hidden: true },
      access: { read: staffOnly('owner'), create: () => false, update: () => false },
    },
    {
      name: 'discordVerifiedAt',
      label: 'Discordサーバー参加の確認日時',
      type: 'date',
      admin: { readOnly: true, description: 'コメント機能の条件。確認から30日で期限切れになり、本人が確認し直す。' },
      access: { read: selfOrRoles(...MODERATION_ROLES), create: () => false, update: () => false },
    },
    {
      name: 'agreedTermsAt',
      label: '利用規約・プライバシーポリシーへの同意日時',
      type: 'date',
      admin: { readOnly: true },
      access: { create: () => false, update: () => false },
    },
  ],
}
