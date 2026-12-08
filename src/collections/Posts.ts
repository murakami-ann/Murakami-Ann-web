import type { Access, CollectionConfig, Where } from 'payload'
import { APIError } from 'payload'
import { richText } from 'payload/shared'

import { activeMember, hasRole, isStaff } from '../access'
import { hasMarkdown, markdownToContent } from '../lib/markdown'

const publishedPublic: Where = {
  and: [{ _status: { equals: 'published' } }, { visibility: { equals: 'public' } }],
}

/** スタッフに結び付いた著者プロフィールのID */
export const ownAuthorId = (user: unknown): number | null => {
  const a = (user as { author?: number | { id: number } | null } | null)?.author
  return (typeof a === 'object' && a ? a.id : a) ?? null
}

/**
 * 書き手はすべての記事を編集できる。
 * サイト管理者（にこゆき）は、自分の著者プロフィールの記事と、著者が未設定の下書きだけを編集できる。
 * ほかの書き手の記事の編集・監修・内容決定はしない（2026-12-08 方針変更。docs/干渉対策メモ.md）。
 */
const canWrite: Access = ({ req }) => {
  if (hasRole(req.user, 'writer')) return true
  if (!hasRole(req.user, 'owner')) return false
  const mine = ownAuthorId(req.user)
  const noAuthor: Where = { author: { exists: false } }
  return mine ? { or: [{ author: { equals: mine } }, noAuthor] } : noAuthor
}

/**
 * 記事。作成・編集・公開は書き手と、自分の記事についてはサイト管理者。
 * 会員限定記事は、有効な会員（段階1以上）にだけ本文を返す。
 */
export const Posts: CollectionConfig = {
  slug: 'posts',
  labels: { singular: '記事', plural: '記事' },
  admin: {
    useAsTitle: 'title',
    defaultColumns: [
      'title',
      'category',
      'author',
      'visibility',
      'language',
      '_status',
      'updatedAt',
    ],
    group: '記事',
    // 一覧の「グループ化」でカテゴリを選ぶと、カテゴリごとにまとまって並ぶ
    groupBy: true,
    listSearchableFields: ['title', 'slug', 'excerpt'],
    // 編集画面の「プレビュー」ボタン。下書きも、公開ページと同じ見た目で確かめられる（スタッフだけ）
    preview: (doc) => (doc?.id ? `/preview/posts/${doc.id}` : null),
  },
  versions: {
    drafts: { autosave: false },
    maxPerDoc: 20,
  },
  defaultSort: '-publishedAt',
  access: {
    read: ({ req }) => {
      if (isStaff(req.user)) return true
      if (activeMember(req.user)) return { _status: { equals: 'published' } }
      return publishedPublic
    },
    readVersions: ({ req }) => hasRole(req.user, 'writer', 'owner'),
    create: ({ req }) => hasRole(req.user, 'writer', 'owner'),
    update: canWrite,
    delete: canWrite,
  },
  hooks: {
    beforeValidate: [
      // Markdown欄に貼った文章を、本文に変換する（本文は置き換わる）
      async ({ data, req }) => {
        if (data && hasMarkdown(data.markdown)) {
          data.content = await markdownToContent(req.payload.config, data.markdown as string)
          data.markdown = undefined
        }
        return data
      },
    ],
    beforeChange: [
      async ({ data, req, operation }) => {
        // 自分の著者プロフィールを既定値にする
        if (operation === 'create' && !data.author && hasRole(req.user, 'writer', 'owner')) {
          data.author = ownAuthorId(req.user)
        }
        // サイト管理者は、ほかの書き手の名前で書けない
        if (hasRole(req.user, 'owner') && data.author) {
          const given = typeof data.author === 'object' ? data.author.id : data.author
          if (String(given) !== String(ownAuthorId(req.user))) {
            throw new APIError(
              'サイト管理者は、自分の著者プロフィール（スタッフの「著者プロフィール」）の記事だけを書けます。',
              403,
            )
          }
        }
        if (data._status === 'published') {
          if (!data.author) throw new APIError('公開するには著者（ペンネーム）が必要です。', 400)
          if (!data.checkedAt) throw new APIError('公開するには確認日が必要です。', 400)
          if (!data.publishedAt) data.publishedAt = new Date().toISOString()
        }
        return data
      },
    ],
  },
  fields: [
    { name: 'title', label: 'タイトル', type: 'text', required: true },
    {
      type: 'tabs',
      tabs: [
        {
          label: '本文',
          fields: [
            { name: 'excerpt', label: '抜粋', type: 'textarea', maxLength: 200 },
            { name: 'heroImage', label: '見出し画像', type: 'upload', relationTo: 'media' },
            {
              name: 'markdown',
              label: 'Markdownから本文を作る',
              type: 'textarea',
              virtual: true,
              admin: {
                rows: 6,
                description:
                  'Markdownを貼って保存すると、下の「本文」に変換して置き換える（この欄は保存後に空に戻る）。見出し（## ）・箇条書き・番号付きリスト・リンク・太字・斜体・引用・水平線に対応。画像（![](...)）は変換されないので、保存後に本文へ画像を入れ直す。',
              },
            },
            {
              name: 'content',
              label: '本文',
              type: 'richText',
              required: true,
              // Markdown欄に入力があれば、本文が空でも保存できる（保存時に変換して入る）
              validate: (value, options) =>
                hasMarkdown((options.siblingData as { markdown?: unknown } | undefined)?.markdown)
                  ? true
                  : richText(value, options),
            },
          ],
        },
        {
          label: '出典と確認日',
          fields: [
            {
              name: 'checkedAt',
              label: '確認日',
              type: 'date',
              admin: {
                date: { pickerAppearance: 'dayOnly', displayFormat: 'yyyy-MM-dd' },
                description: '公開に必須。記事冒頭の出典パネルにAIRACサイクルとともに表示される。',
              },
            },
            {
              name: 'sources',
              label: '出典',
              type: 'array',
              labels: { singular: '出典', plural: '出典' },
              fields: [
                { name: 'title', label: '資料名', type: 'text', required: true },
                { name: 'url', label: 'URL', type: 'text' },
                {
                  name: 'checkedAt',
                  label: 'この資料の確認日',
                  type: 'date',
                  admin: { date: { pickerAppearance: 'dayOnly', displayFormat: 'yyyy-MM-dd' } },
                },
              ],
            },
          ],
        },
      ],
    },
    {
      name: 'slug',
      label: 'URL用の名前',
      type: 'text',
      required: true,
      unique: true,
      index: true,
      admin: { position: 'sidebar' },
      validate: (v: unknown) =>
        typeof v === 'string' && /^[a-z0-9-]+$/.test(v) ? true : '半角英小文字・数字・ハイフンのみ',
    },
    {
      name: 'category',
      label: 'カテゴリ',
      type: 'relationship',
      relationTo: 'categories',
      required: true,
      admin: { position: 'sidebar' },
    },
    {
      name: 'language',
      label: '言語',
      type: 'select',
      required: true,
      defaultValue: 'ja',
      options: [
        { label: '日本語', value: 'ja' },
        { label: 'English', value: 'en' },
      ],
      admin: { position: 'sidebar' },
    },
    {
      name: 'visibility',
      label: '公開範囲',
      type: 'select',
      required: true,
      defaultValue: 'public',
      options: [
        { label: '誰でも読める', value: 'public' },
        { label: '会員限定（ブロンズ以上）', value: 'members' },
      ],
      admin: { position: 'sidebar' },
    },
    {
      name: 'author',
      label: '著者（ペンネーム）',
      type: 'relationship',
      relationTo: 'authors',
      admin: { position: 'sidebar' },
    },
    {
      name: 'publishedAt',
      label: '公開日',
      type: 'date',
      admin: {
        position: 'sidebar',
        date: { pickerAppearance: 'dayOnly', displayFormat: 'yyyy-MM-dd' },
      },
    },
    {
      name: 'imagesReviewed',
      label: '画像と本文に本人を特定できる情報がないことを確認した',
      type: 'checkbox',
      defaultValue: false,
      admin: { position: 'sidebar' },
    },
  ],
}
