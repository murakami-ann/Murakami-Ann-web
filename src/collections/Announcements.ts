import type { CollectionConfig, Where } from 'payload'

import { isStaff, roles } from '../access'

const published: Where = { status: { equals: 'published' } }

/** 「/」で始まるサイト内のパス、または https のURLだけを認める */
const validLink = (v: unknown) =>
  !v || (typeof v === 'string' && (/^\/(?!\/)/.test(v) || /^https:\/\/[\x21-\x7e]+$/.test(v)))
    ? true
    : '「/」で始まるサイト内のパスか、https:// で始まるURLを入れてください。'

/**
 * お知らせ（サイトの運営に関する短い告知）。トップページに新しい順で表示する。
 * サイトの運営に関わるものなので、編集できるのはサイト設定と同じくサイト管理者・開示管理者。
 */
export const Announcements: CollectionConfig = {
  slug: 'announcements',
  labels: { singular: 'お知らせ', plural: 'お知らせ' },
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['title', 'date', 'status'],
    group: '運営',
    description: '公開にしたものが、トップページに新しい順で3件まで表示されます。',
  },
  defaultSort: '-date',
  access: {
    read: ({ req }) => (isStaff(req.user) ? true : published),
    create: roles('owner', 'admin'),
    update: roles('owner', 'admin'),
    delete: roles('owner', 'admin'),
  },
  fields: [
    { name: 'title', label: '見出し', type: 'text', required: true, maxLength: 80 },
    { name: 'titleEn', label: '見出し（English・任意）', type: 'text', maxLength: 120 },
    { name: 'body', label: '本文（任意・短く）', type: 'textarea', maxLength: 400 },
    { name: 'bodyEn', label: '本文（English・任意）', type: 'textarea', maxLength: 600 },
    {
      name: 'link',
      label: 'リンク先（任意）',
      type: 'text',
      validate: validLink,
      admin: { description: '例: /posts/about-this-blog または https://… 。入れると見出しがリンクになります。' },
    },
    {
      name: 'date',
      label: '日付',
      type: 'date',
      required: true,
      index: true,
      defaultValue: () => new Date().toISOString(),
      admin: { position: 'sidebar', date: { pickerAppearance: 'dayOnly', displayFormat: 'yyyy/MM/dd' } },
    },
    {
      name: 'status',
      label: '状態',
      type: 'select',
      required: true,
      defaultValue: 'draft',
      index: true,
      options: [
        { label: '下書き', value: 'draft' },
        { label: '公開', value: 'published' },
      ],
      admin: { position: 'sidebar' },
    },
  ],
}
