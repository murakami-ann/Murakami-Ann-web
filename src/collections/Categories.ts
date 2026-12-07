import type { CollectionConfig, RelationshipFieldSingleValidation, Where } from 'payload'

import { anyone, roles } from '../access'

/**
 * カテゴリは運営側が後から追加・並べ替えできる。
 * 「親カテゴリ」を指定すると、上部メニューでは親の下に並ぶ（例: VATSIM › 日本支部について）。階層は1段まで。
 */
export const Categories: CollectionConfig = {
  slug: 'categories',
  labels: { singular: 'カテゴリ', plural: 'カテゴリ' },
  admin: { useAsTitle: 'name', defaultColumns: ['name', 'parent', 'slug', 'order'], group: '記事' },
  defaultSort: 'order',
  access: {
    read: anyone,
    create: roles('owner', 'admin', 'writer'),
    update: roles('owner', 'admin', 'writer'),
    delete: roles('owner', 'admin'),
  },
  fields: [
    {
      name: 'name',
      label: 'カテゴリ名',
      type: 'text',
      required: true,
      admin: { description: '「教育」「講座」「訓練」は使わない。' },
      validate: (v: unknown) =>
        typeof v === 'string' && /教育|講座|訓練/.test(v)
          ? '「教育」「講座」「訓練」はカテゴリ名に使えません'
          : true,
    },
    {
      name: 'nameEn',
      label: 'カテゴリ名（English）',
      type: 'text',
      admin: { description: '英語表示のときのメニュー名。空なら日本語名を出す。' },
    },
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
      name: 'parent',
      label: '親カテゴリ',
      type: 'relationship',
      relationTo: 'categories',
      admin: { description: '指定すると、上部メニューで親カテゴリの下に並ぶ。親カテゴリ自身には親を付けない（1段まで）。' },
      filterOptions: ({ id }): Where => ({ and: [{ id: { not_equals: id ?? 0 } }, { parent: { exists: false } }] }),
      validate: (async (v, { id, req }) => {
        if (v == null || v === '') return true
        const parentId = (typeof v === 'object' ? (v as unknown as { id: number }).id : v) as number
        if (id != null && String(parentId) === String(id)) return '自分自身は親にできません'
        const parent = await req.payload.findByID({ collection: 'categories', id: parentId, depth: 0 }).catch(() => null)
        if (parent?.parent) return '親カテゴリに指定できるのは、親を持たないカテゴリだけです（1段まで）'
        if (id != null) {
          const kids = await req.payload.count({ collection: 'categories', where: { parent: { equals: id } } })
          if (kids.totalDocs > 0) return 'このカテゴリには子カテゴリがあるため、親を付けられません'
        }
        return true
      }) as RelationshipFieldSingleValidation,
    },
    { name: 'description', label: '説明', type: 'textarea' },
    { name: 'descriptionEn', label: '説明（English）', type: 'textarea' },
    {
      name: 'language',
      label: '主な言語',
      type: 'select',
      defaultValue: 'ja',
      options: [
        { label: '日本語', value: 'ja' },
        { label: 'English', value: 'en' },
      ],
    },
    { name: 'order', label: '並び順', type: 'number', defaultValue: 0 },
  ],
}
