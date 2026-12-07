import type { CollectionConfig } from 'payload'

import { anyone, hasRole } from '../access'

/**
 * 公開用の著者プロフィール。ログイン用アカウント（users）とは分ける。
 * ペンネームは書き手が自分で決める。所属・レーティング・CID・コールサインは書かない。
 */
export const Authors: CollectionConfig = {
  slug: 'authors',
  labels: { singular: '著者', plural: '著者' },
  admin: { useAsTitle: 'penName', group: '記事' },
  access: {
    read: anyone,
    create: ({ req }) => hasRole(req.user, 'owner', 'writer'),
    // 書き手は自分に結び付いたプロフィールだけを編集できる
    update: ({ req }) => {
      if (hasRole(req.user, 'owner')) return true
      if (hasRole(req.user, 'writer')) {
        const authorId = (req.user as { author?: number | { id: number } | null }).author
        const id = typeof authorId === 'object' && authorId ? authorId.id : authorId
        return id ? { id: { equals: id } } : false
      }
      return false
    },
    delete: ({ req }) => hasRole(req.user, 'owner'),
  },
  fields: [
    { name: 'penName', label: 'ペンネーム', type: 'text', required: true, maxLength: 40 },
    {
      name: 'slug',
      label: 'URL用の名前',
      type: 'text',
      required: true,
      unique: true,
      index: true,
      validate: (v: unknown) =>
        typeof v === 'string' && /^[a-z0-9-]+$/.test(v) ? true : '半角英小文字・数字・ハイフンのみ',
    },
    {
      name: 'bio',
      label: '紹介文',
      type: 'textarea',
      maxLength: 400,
      admin: {
        description:
          '所属、レーティング、CID、コールサイン、居住地は書かない。「教育」「講座」「訓練」「管制官が教える」は使わない。',
      },
    },
  ],
}
