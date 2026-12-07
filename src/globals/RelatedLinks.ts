import type { GlobalConfig } from 'payload'

import { anyone, roles } from '../access'

/**
 * 関連リンク集（/links）。管理画面で「リンク一覧」を追加・並べ替えでき、各一覧の中にリンクを並べる。
 * 「フッターにも出す」にしたリンクはフッターの「外部の公式情報」にも並ぶ。
 * 公式資料は転載せず、リンクにとどめる（干渉対策メモ「掲載してよい内容」）。
 */
export const RelatedLinks: GlobalConfig = {
  slug: 'relatedLinks',
  label: '関連リンク',
  admin: { group: '運営', description: '「リンク一覧」を追加すると、/links に見出し付きの一覧が増えます。並び順はドラッグで変えられます。' },
  access: { read: anyone, update: roles('owner', 'admin', 'writer') },
  fields: [
    {
      name: 'lists',
      label: 'リンク一覧',
      type: 'array',
      labels: { singular: 'リンク一覧', plural: 'リンク一覧' },
      admin: { initCollapsed: true, components: { RowLabel: '@/components/admin/RowLabels#LinkListRowLabel' } },
      fields: [
        { name: 'title', label: '一覧の見出し', type: 'text', required: true },
        { name: 'titleEn', label: '一覧の見出し（English）', type: 'text' },
        { name: 'description', label: '一覧の説明', type: 'textarea' },
        { name: 'descriptionEn', label: '一覧の説明（English）', type: 'textarea' },
        {
          name: 'links',
          label: 'リンク',
          type: 'array',
          labels: { singular: 'リンク', plural: 'リンク' },
          admin: { components: { RowLabel: '@/components/admin/RowLabels#LinkRowLabel' } },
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
            { name: 'showInFooter', label: 'フッターにも出す', type: 'checkbox', defaultValue: false },
          ],
        },
      ],
    },
  ],
}

/** すべての一覧のリンクを1列にする（フッター用） */
export const flattenLinks = <T,>(lists: { links?: T[] | null }[] | null | undefined): T[] =>
  (lists ?? []).flatMap((l) => l.links ?? [])
