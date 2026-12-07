import type { CollectionConfig } from 'payload'
import { APIError } from 'payload'

import { DIAMOND_REVIEW_ROLES, hasRole, memberWithTier } from '../access'
import { SYSTEM_CONTEXT } from '../lib/membership'
import { memberField, reviewFields, stampReviewer } from './reviewFields'

/**
 * ダイヤモンド会員の申請。プラチナ会員だけが申請できる。
 * 審査はモデレーターまたは開示管理者。どちらか一方の承認でよい。書き手は審査しない。
 */
export const DiamondApplications: CollectionConfig = {
  slug: 'diamondApplications',
  labels: { singular: 'ダイヤモンド申請', plural: 'ダイヤモンド申請' },
  admin: { useAsTitle: 'message', defaultColumns: ['member', 'status', 'createdAt', 'reviewedAt'], group: '会員' },
  access: {
    create: ({ req }) => {
      const m = memberWithTier(req.user, 'platinum', 3)
      return Boolean(m && m.tier === 'platinum')
    },
    read: ({ req }) => {
      if (hasRole(req.user, 'owner', ...DIAMOND_REVIEW_ROLES)) return true
      if (req.user?.collection === 'members') return { member: { equals: req.user.id } }
      return false
    },
    update: ({ req }) => hasRole(req.user, ...DIAMOND_REVIEW_ROLES),
    delete: ({ req }) => hasRole(req.user, 'owner'),
  },
  hooks: {
    beforeChange: [
      async ({ data, req, operation, originalDoc }) => {
        if (operation === 'create' && req.user?.collection === 'members') {
          const pending = await req.payload.count({
            collection: 'diamondApplications',
            where: { and: [{ member: { equals: req.user.id } }, { status: { equals: 'pending' } }] },
            overrideAccess: true,
            req,
          })
          if (pending.totalDocs > 0) throw new APIError('審査中の申請がすでにあります。', 400)
          data.member = req.user.id
          data.status = 'pending'
        }
        if (operation === 'update' && originalDoc?.status !== 'pending' && data.status !== originalDoc?.status) {
          throw new APIError('審査が終わった申請の結果は変更できません。', 400)
        }
        return stampReviewer({ data, originalDoc, req })
      },
    ],
    afterChange: [
      async ({ doc, previousDoc, req }) => {
        if (doc.status !== 'approved' || previousDoc?.status === 'approved') return doc
        const memberId = typeof doc.member === 'object' && doc.member ? doc.member.id : doc.member
        if (!memberId) return doc
        const member = await req.payload.findByID({ collection: 'members', id: memberId, overrideAccess: true, req, depth: 0 })
        if (member.tier !== 'platinum' || member.status !== 'active') {
          throw new APIError('申請者が有効なプラチナ会員ではないため、承認できません。', 400)
        }
        await req.payload.update({
          collection: 'members',
          id: memberId,
          data: { tier: 'diamond', tierChangedAt: new Date().toISOString() },
          overrideAccess: true,
          context: { ...SYSTEM_CONTEXT, tierReason: 'application', note: `ダイヤモンド申請 #${doc.id} を承認` },
          req,
        })
        return doc
      },
    ],
  },
  fields: [
    memberField(['owner', ...DIAMOND_REVIEW_ROLES]),
    { name: 'message', label: '申請理由', type: 'textarea', required: true, maxLength: 2000, access: { update: () => false } },
    ...reviewFields(DIAMOND_REVIEW_ROLES, [
      { label: '審査中', value: 'pending' },
      { label: '承認', value: 'approved' },
      { label: '却下', value: 'rejected' },
    ]),
  ],
}
