import type { AccessResult, CollectionConfig } from 'payload'
import { APIError } from 'payload'

import { activeMember, CONTENT_REVIEW_ROLES, hasRole, memberWithTier } from '../access'
import { memberField, reviewFields, stampReviewer } from './reviewFields'

/**
 * 背景情報・出典。プラチナ会員は「提案」、ダイヤモンド会員は「追加」。
 * どちらも書き手の承認後に公開する。下書き（審査中）は本人と書き手以外に見えない。
 */
export const BackgroundNotes: CollectionConfig = {
  slug: 'backgroundNotes',
  labels: { singular: '背景情報', plural: '背景情報' },
  admin: { useAsTitle: 'body', defaultColumns: ['body', 'post', 'kind', 'status', 'createdAt'], group: '会員からの投稿' },
  access: {
    create: ({ req }) => Boolean(memberWithTier(req.user, 'platinum', 2)),
    read: ({ req }): AccessResult => {
      if (hasRole(req.user, 'owner', ...CONTENT_REVIEW_ROLES)) return true
      const m = activeMember(req.user)
      if (m) return { or: [{ status: { equals: 'approved' } }, { member: { equals: m.id } }] }
      return { status: { equals: 'approved' } }
    },
    update: ({ req }) => hasRole(req.user, ...CONTENT_REVIEW_ROLES),
    delete: ({ req }) => hasRole(req.user, 'owner', ...CONTENT_REVIEW_ROLES),
  },
  hooks: {
    beforeChange: [
      async ({ data, req, operation, originalDoc }) => {
        if (operation === 'create' && req.user?.collection === 'members') {
          const m = activeMember(req.user)!
          data.member = m.id
          data.kind = m.tier === 'diamond' ? 'addition' : 'proposal'
          data.status = 'pending'
          const postId = typeof data.post === 'object' ? data.post?.id : data.post
          const post = await req.payload
            .findByID({ collection: 'posts', id: postId, overrideAccess: false, user: req.user, depth: 0 })
            .catch(() => null)
          if (!post || post._status !== 'published') throw new APIError('対象の記事が見つかりません。', 400)
        }
        return stampReviewer({ data, originalDoc, req })
      },
    ],
  },
  fields: [
    { name: 'post', label: '記事', type: 'relationship', relationTo: 'posts', required: true, index: true },
    memberField(['owner', ...CONTENT_REVIEW_ROLES]),
    {
      name: 'kind',
      label: '種類',
      type: 'select',
      defaultValue: 'proposal',
      options: [
        { label: '提案（プラチナ）', value: 'proposal' },
        { label: '追加（ダイヤモンド）', value: 'addition' },
      ],
      admin: { readOnly: true },
      access: { update: () => false },
    },
    { name: 'body', label: '内容', type: 'textarea', required: true, maxLength: 2000, access: { update: () => false } },
    {
      name: 'sources',
      label: '出典',
      type: 'array',
      maxRows: 5,
      access: { update: () => false },
      fields: [
        { name: 'title', label: '資料名', type: 'text', required: true },
        { name: 'url', label: 'URL', type: 'text' },
      ],
    },
    ...reviewFields(CONTENT_REVIEW_ROLES, [
      { label: '審査中', value: 'pending' },
      { label: '承認（公開）', value: 'approved' },
      { label: '却下', value: 'rejected' },
    ]),
  ],
}
