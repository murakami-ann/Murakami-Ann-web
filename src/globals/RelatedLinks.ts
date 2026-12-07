import type { GlobalConfig } from 'payload'

import { anyone, roles } from '../access'

/**
 * 関連リンク集（/links）。公式情報・シミュレーター・制作ツールなどへの外部リンク。
 * 「フッターにも出す」にしたものはフッターの「外部の公式情報」にも並ぶ。
 * 公式資料は転載せず、リンクにとどめる（干渉対策メモ「掲載してよい内容」）。
 */
export const LINK_GROUPS = [
  { value: 'official', ja: '公式情報', en: 'Official sources' },
  { value: 'simulator', ja: 'シミュレーター', en: 'Simulators' },
  { value: 'making', ja: '制作ツール・資料', en: 'Tools for making' },
  { value: 'other', ja: 'その他', en: 'Other' },
] as const

export const RelatedLinks: GlobalConfig = {
  slug: 'relatedLinks',
  label: '関連リンク',
  admin: { group: '運営' },
  access: { read: anyone, update: roles('owner', 'admin', 'writer') },
  fields: [
    {
      name: 'links',
      label: 'リンク',
      type: 'array',
      labels: { singular: 'リンク', plural: 'リンク' },
      admin: { initCollapsed: true },
      fields: [
        { name: 'label', label: '表示名', type: 'text', required: true },
        { name: 'labelEn', label: '表示名（English）', type: 'text' },
        {
          name: 'url',
          label: 'URL',
          type: 'text',
          required: true,
          validate: (v: unknown) =>
            typeof v === 'string' && /^https:\/\/[^\s]+$/.test(v) ? true : 'https:// から始まるURLを入れてください',
        },
        { name: 'note', label: '説明', type: 'textarea' },
        { name: 'noteEn', label: '説明（English）', type: 'textarea' },
        {
          name: 'group',
          label: '分類',
          type: 'select',
          required: true,
          defaultValue: 'official',
          options: LINK_GROUPS.map((g) => ({ label: g.ja, value: g.value })),
        },
        { name: 'showInFooter', label: 'フッターにも出す', type: 'checkbox', defaultValue: false },
      ],
    },
  ],
}
