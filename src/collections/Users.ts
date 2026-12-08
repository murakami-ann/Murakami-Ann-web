import type { CollectionConfig } from 'payload'
import { APIError } from 'payload'

import { fieldRoles, hasRole, isStaff, STAFF_ROLE_LABELS, type StaffRole } from '../access'
import { discordEndpoints } from '../endpoints/discord'

/**
 * スタッフ用アカウント（管理画面に入れるのはこのコレクションだけ）。
 * 公開側にはこのコレクションを一切出さない。著者表示は authors を使う。
 */
export const Users: CollectionConfig = {
  slug: 'users',
  labels: { singular: 'スタッフ', plural: 'スタッフ' },
  admin: {
    useAsTitle: 'label',
    defaultColumns: ['label', 'role', 'email'],
    group: '運営',
  },
  auth: {
    tokenExpiration: 60 * 60 * 8, // 8時間
    maxLoginAttempts: 5,
    lockTime: 15 * 60 * 1000,
    cookies: { sameSite: 'Lax', secure: process.env.NODE_ENV === 'production' },
  },
  access: {
    admin: ({ req }) => isStaff(req.user),
    // 自分以外のスタッフ情報はサイト管理者だけが見られる
    read: ({ req }) => {
      if (hasRole(req.user, 'owner')) return true
      if (req.user?.collection === 'users') return { id: { equals: req.user.id } }
      return false
    },
    create: ({ req }) => hasRole(req.user, 'owner'),
    update: ({ req }) => {
      if (hasRole(req.user, 'owner')) return true
      if (req.user?.collection === 'users') return { id: { equals: req.user.id } }
      return false
    },
    delete: ({ req }) => hasRole(req.user, 'owner'),
    unlock: ({ req }) => hasRole(req.user, 'owner'),
  },
  hooks: {
    beforeLogin: [
      ({ user }) => {
        // 書き手はDiscordログインだけを使う。パスワードでのログインは拒否する
        if ((user as { role?: StaffRole }).role === 'writer') {
          throw new APIError('書き手はDiscordでログインしてください。', 403)
        }
        return user
      },
    ],
    beforeDelete: [
      // スタッフを消すときは、その人のMCPの鍵も消す（鍵だけ残ると、持ち主のいない鍵になる）
      async ({ req, id }) => {
        await req.payload.delete({ collection: 'payload-mcp-api-keys', where: { user: { equals: id } }, overrideAccess: true, req })
      },
    ],
  },
  endpoints: discordEndpoints,
  fields: [
    {
      name: 'label',
      label: '管理用の呼び名',
      type: 'text',
      required: true,
      admin: { description: '管理画面の中だけで使う名前。公開ページには表示されない。' },
    },
    {
      name: 'role',
      label: '役割',
      type: 'select',
      required: true,
      defaultValue: 'writer',
      options: (Object.keys(STAFF_ROLE_LABELS) as StaffRole[]).map((value) => ({
        value,
        label: STAFF_ROLE_LABELS[value],
      })),
      saveToJWT: true,
      access: {
        // 役割を変えられるのはサイト管理者だけ（自分で権限を上げられないようにする）
        create: fieldRoles('owner'),
        update: fieldRoles('owner'),
      },
    },
    {
      name: 'author',
      label: '著者プロフィール（ペンネーム）',
      type: 'relationship',
      relationTo: 'authors',
      admin: { description: '書き手と、自分で記事を書くサイト管理者が使う。公開ページにはここで選んだペンネームだけが出る。' },
      access: { update: fieldRoles('owner') },
    },
    {
      name: 'discordIdHash',
      label: 'DiscordユーザーIDのハッシュ',
      type: 'text',
      unique: true,
      index: true,
      admin: {
        description:
          'DiscordのユーザーIDそのものは保存しない。`pnpm hash:discord <ID>` で作った値を入れる。Discord名・アイコンは取得も保存もしない。',
      },
      access: {
        read: fieldRoles('owner'),
        create: fieldRoles('owner'),
        update: fieldRoles('owner'),
      },
    },
  ],
}
