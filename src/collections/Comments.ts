import type { AccessResult, CollectionConfig, FieldAccess } from 'payload'
import { APIError } from 'payload'

import { activeMember, hasRole, memberWithTier, MODERATION_ROLES } from '../access'
import { commentGate } from '../lib/commentGate'

const staffOrOwnMember: FieldAccess = ({ req, doc }) => {
  if (hasRole(req.user, ...MODERATION_ROLES)) return true
  const m = doc?.member
  const id = typeof m === 'object' && m ? m.id : m
  return req.user?.collection === 'members' && id != null && String(id) === String(req.user.id)
}

/**
 * コメント。プラチナ以上の会員で、Discordを連携して指定のサーバーに入っていることを確認できた人だけが投稿でき、即時公開する。
 * 本人は自分のコメントを削除できる。管理者・モデレーターは規約違反のコメントを非表示・削除できる。
 * 退会した会員のコメントは残し、「退会した会員」と表示する。
 */
export const Comments: CollectionConfig = {
  slug: 'comments',
  labels: { singular: 'コメント', plural: 'コメント' },
  admin: { useAsTitle: 'body', defaultColumns: ['body', 'post', 'status', 'createdAt'], group: '会員' },
  defaultSort: 'createdAt',
  access: {
    create: ({ req }) => Boolean(memberWithTier(req.user, 'platinum', 3)),
    read: ({ req }): AccessResult => {
      if (hasRole(req.user, 'owner', 'admin', 'moderator', 'writer')) return true
      const m = activeMember(req.user)
      if (m) return { or: [{ status: { equals: 'visible' } }, { member: { equals: m.id } }] }
      return { status: { equals: 'visible' } }
    },
    // 本文の編集はできない。管理者・モデレーターが状態（表示/非表示）を変える
    update: ({ req }) => hasRole(req.user, ...MODERATION_ROLES),
    delete: ({ req }) => {
      if (hasRole(req.user, ...MODERATION_ROLES)) return true
      const m = activeMember(req.user)
      return m ? { member: { equals: m.id } } : false
    },
  },
  hooks: {
    beforeChange: [
      async ({ data, req, operation }) => {
        if (operation !== 'create' || req.user?.collection !== 'members') return data
        // Discord連携の確認は JWT ではなく DB の最新の値で判定する
        const me = await req.payload.findByID({ collection: 'members', id: req.user.id, overrideAccess: true, depth: 0, req })
        const gate = commentGate(me)
        if (gate === 'discord') throw new APIError('コメントするには、マイページでDiscordを連携してください。', 403)
        if (gate === 'expired') throw new APIError('Discordサーバーの参加確認の期限が切れています。もう一度確認してください。', 403)
        if (gate !== 'ok') throw new APIError('この操作をする権限がありません。', 403)
        // 投稿者・状態はサーバー側で決める
        data.member = req.user.id
        data.status = 'visible'
        data.memberWithdrawn = false
        // その会員が読める公開済み記事にだけコメントできる
        const postId = typeof data.post === 'object' ? data.post?.id : data.post
        const post = await req.payload
          .findByID({ collection: 'posts', id: postId, overrideAccess: false, user: req.user, depth: 0 })
          .catch(() => null)
        if (!post || post._status !== 'published') throw new APIError('この記事にはコメントできません。', 400)
        return data
      },
    ],
  },
  fields: [
    { name: 'post', label: '記事', type: 'relationship', relationTo: 'posts', required: true, index: true },
    {
      name: 'member',
      label: '投稿した会員',
      type: 'relationship',
      relationTo: 'members',
      index: true,
      access: { read: staffOrOwnMember, update: () => false },
    },
    {
      name: 'memberWithdrawn',
      type: 'checkbox',
      defaultValue: false,
      admin: { readOnly: true },
      access: { update: () => false },
    },
    {
      name: 'authorName',
      label: '表示名',
      type: 'text',
      virtual: true,
      admin: { readOnly: true },
      hooks: {
        afterRead: [
          async ({ siblingData, req }) => {
            const m = siblingData?.member
            const id = typeof m === 'object' && m ? m.id : m
            if (!id) return '退会した会員'
            if (typeof m === 'object' && m?.displayName) return m.displayName
            const member = await req.payload
              .findByID({ collection: 'members', id, overrideAccess: true, depth: 0, select: { displayName: true } })
              .catch(() => null)
            return member?.displayName ?? '退会した会員'
          },
        ],
      },
    },
    {
      name: 'body',
      label: '本文',
      type: 'textarea',
      required: true,
      minLength: 1,
      maxLength: 1000,
      access: { update: () => false },
    },
    {
      name: 'status',
      label: '状態',
      type: 'select',
      required: true,
      defaultValue: 'visible',
      options: [
        { label: '表示', value: 'visible' },
        { label: '非表示（規約違反）', value: 'hidden' },
      ],
    },
    { name: 'moderationNote', label: '非表示の理由', type: 'textarea', access: { read: ({ req }) => hasRole(req.user, ...MODERATION_ROLES) } },
  ],
}
