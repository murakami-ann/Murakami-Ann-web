import type { CollectionConfig } from 'payload'
import { APIError } from 'payload'

import { activeMember, CONTENT_REVIEW_ROLES, hasRole, memberWithTier } from '../access'
import { evaluatePlatinumPromotion } from '../lib/membership'
import { memberField, reviewFields, stampReviewer } from './reviewFields'

export const SUBMISSION_TYPES = {
  errorReport: '誤り報告',
  infoProvision: '情報提供',
  articleProposal: '記事提案',
} as const
type SubmissionType = keyof typeof SUBMISSION_TYPES

const canCreateType = (user: Parameters<typeof activeMember>[0], type: unknown): boolean => {
  if (type === 'errorReport' || type === 'infoProvision') return Boolean(memberWithTier(user, 'bronze', 1))
  if (type === 'articleProposal') return Boolean(memberWithTier(user, 'platinum', 2))
  return false
}

/**
 * 記事提案・誤り報告・情報提供。採用・却下は書き手が行う。
 * 採用・却下の確認（自分の投稿の状態を見ること）はプラチナ以上。
 */
export const Submissions: CollectionConfig = {
  slug: 'submissions',
  labels: { singular: '提案・報告', plural: '提案・報告' },
  admin: { useAsTitle: 'body', defaultColumns: ['type', 'body', 'targetPost', 'status', 'createdAt'], group: '会員からの投稿' },
  access: {
    create: ({ req, data }) => {
      if (!activeMember(req.user)) return false
      // data が無い（権限一覧の取得時）場合は、いずれかの種類を作れるかで答える
      if (!data) return canCreateType(req.user, 'errorReport')
      return canCreateType(req.user, data.type)
    },
    read: ({ req }) => {
      if (hasRole(req.user, 'owner', ...CONTENT_REVIEW_ROLES)) return true
      const m = memberWithTier(req.user, 'platinum', 2)
      return m ? { member: { equals: m.id } } : false
    },
    update: ({ req }) => hasRole(req.user, ...CONTENT_REVIEW_ROLES),
    delete: ({ req }) => hasRole(req.user, 'owner', ...CONTENT_REVIEW_ROLES),
  },
  hooks: {
    beforeChange: [
      async ({ data, req, operation, originalDoc }) => {
        if (operation === 'create' && req.user?.collection === 'members') {
          if (!canCreateType(req.user, data.type)) throw new APIError('この種類の投稿はできません。', 403)
          data.member = req.user.id
          data.status = 'pending'
          if (data.type !== 'articleProposal') {
            const postId = typeof data.targetPost === 'object' ? data.targetPost?.id : data.targetPost
            if (postId) {
              const post = await req.payload
                .findByID({ collection: 'posts', id: postId, overrideAccess: false, user: req.user, depth: 0 })
                .catch(() => null)
              if (!post) throw new APIError('対象の記事が見つかりません。', 400)
            } else if (data.type === 'errorReport') {
              throw new APIError('誤り報告には対象の記事が必要です。', 400)
            }
          }
        }
        return stampReviewer({ data, originalDoc, req })
      },
    ],
    afterChange: [
      async ({ doc, previousDoc, req }) => {
        const memberId = typeof doc.member === 'object' && doc.member ? doc.member.id : doc.member
        if (
          memberId &&
          doc.status === 'accepted' &&
          previousDoc?.status !== 'accepted' &&
          (doc.type === 'errorReport' || doc.type === 'infoProvision')
        ) {
          await evaluatePlatinumPromotion(req.payload, memberId, req)
        }
        return doc
      },
    ],
  },
  fields: [
    {
      name: 'type',
      label: '種類',
      type: 'select',
      required: true,
      options: (Object.keys(SUBMISSION_TYPES) as SubmissionType[]).map((value) => ({
        value,
        label: SUBMISSION_TYPES[value],
      })),
      access: { update: () => false },
    },
    { name: 'targetPost', label: '対象の記事', type: 'relationship', relationTo: 'posts', access: { update: () => false } },
    memberField(['owner', ...CONTENT_REVIEW_ROLES]),
    { name: 'title', label: '件名', type: 'text', maxLength: 120, access: { update: () => false } },
    { name: 'body', label: '内容', type: 'textarea', required: true, maxLength: 4000, access: { update: () => false } },
    { name: 'sourceUrl', label: '根拠となる公開資料のURL', type: 'text', access: { update: () => false } },
    ...reviewFields(CONTENT_REVIEW_ROLES, [
      { label: '審査中', value: 'pending' },
      { label: '採用', value: 'accepted' },
      { label: '却下', value: 'rejected' },
    ]),
  ],
}
