import type { CollectionConfig } from 'payload'

import { hasRole, MODERATION_ROLES, nobody } from '../access'

const systemOnly = {
  create: nobody,
  update: nobody,
  delete: nobody,
}

/** ログインした日（会員＋JSTの日付で一意）。プラチナ昇格の判定用 */
export const MemberActiveDays: CollectionConfig = {
  slug: 'memberActiveDays',
  labels: { singular: 'ログイン日', plural: 'ログイン日' },
  admin: { group: '記録', hidden: ({ user }) => !hasRole(user as never, 'owner') },
  access: { read: ({ req }) => hasRole(req.user, 'owner'), ...systemOnly },
  indexes: [{ fields: ['member', 'day'], unique: true }],
  fields: [
    { name: 'member', type: 'relationship', relationTo: 'members', required: true, index: true },
    { name: 'day', type: 'text', required: true },
  ],
}

/** 読了（会員＋記事で一意）。プラチナ昇格の判定用 */
export const ArticleReads: CollectionConfig = {
  slug: 'articleReads',
  labels: { singular: '読了', plural: '読了' },
  admin: { group: '記録', hidden: ({ user }) => !hasRole(user as never, 'owner') },
  access: { read: ({ req }) => hasRole(req.user, 'owner'), ...systemOnly },
  indexes: [{ fields: ['member', 'post'], unique: true }],
  fields: [
    { name: 'member', type: 'relationship', relationTo: 'members', required: true, index: true },
    { name: 'post', type: 'relationship', relationTo: 'posts', required: true },
  ],
}

/** 階級・状態の変更履歴（監査ログ）。誰も編集・削除できない */
export const TierEvents: CollectionConfig = {
  slug: 'tierEvents',
  labels: { singular: '階級の変更履歴', plural: '階級の変更履歴' },
  admin: { group: '記録', defaultColumns: ['member', 'fromTier', 'toTier', 'toStatus', 'reason', 'createdAt'] },
  access: { read: ({ req }) => hasRole(req.user, ...MODERATION_ROLES), ...systemOnly },
  fields: [
    { name: 'member', type: 'relationship', relationTo: 'members', index: true },
    { name: 'fromTier', type: 'text' },
    { name: 'toTier', type: 'text' },
    { name: 'fromStatus', type: 'text' },
    { name: 'toStatus', type: 'text' },
    {
      name: 'reason',
      type: 'select',
      required: true,
      options: [
        { label: '自動昇格', value: 'auto' },
        { label: 'ダイヤモンド審査', value: 'application' },
        { label: '降格・手動変更', value: 'moderation' },
        { label: '利用停止・解除', value: 'status' },
      ],
    },
    { name: 'actor', type: 'relationship', relationTo: 'users' },
    { name: 'note', type: 'textarea' },
  ],
}
