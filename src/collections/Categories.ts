import type { CollectionConfig } from 'payload'

import { anyone, roles } from '../access'

/** カテゴリは運営側が後から追加・並べ替えできる */
export const Categories: CollectionConfig = {
  slug: 'categories',
  labels: { singular: 'カテゴリ', plural: 'カテゴリ' },
  admin: { useAsTitle: 'name', defaultColumns: ['name', 'slug', 'order'], group: '記事' },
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
      name: 'slug',
      label: 'URL用の名前',
      type: 'text',
      required: true,
      unique: true,
      index: true,
      validate: (v: unknown) =>
        typeof v === 'string' && /^[a-z0-9-]+$/.test(v) ? true : '半角英小文字・数字・ハイフンのみ',
    },
    { name: 'description', label: '説明', type: 'textarea' },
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
