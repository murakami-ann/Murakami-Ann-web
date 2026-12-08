import type { Field } from 'payload'

/**
 * 本文に入れた画像ごとの表示設定。管理画面で画像を選んだあと、画像の「編集」（鉛筆）から変えられる。
 * 未設定の画像（この機能より前に入れた画像）は「本文の幅いっぱい・中央」で表示する。
 */
export const BODY_IMAGE_SIZES = ['small', 'medium', 'large', 'full'] as const
export const BODY_IMAGE_ALIGNS = ['center', 'left', 'right'] as const
export type BodyImageSize = (typeof BODY_IMAGE_SIZES)[number]
export type BodyImageAlign = (typeof BODY_IMAGE_ALIGNS)[number]

export const bodyImageFields: Field[] = [
  {
    name: 'size',
    label: '表示サイズ',
    type: 'select',
    defaultValue: 'full',
    options: [
      { label: '小（本文の約3分の1）', value: 'small' },
      { label: '中（本文の約半分）', value: 'medium' },
      { label: '大（本文の約4分の3）', value: 'large' },
      { label: '本文の幅いっぱい', value: 'full' },
    ],
  },
  {
    name: 'align',
    label: '配置',
    type: 'select',
    defaultValue: 'center',
    options: [
      { label: '中央', value: 'center' },
      { label: '左（文章を右に回り込ませる）', value: 'left' },
      { label: '右（文章を左に回り込ませる）', value: 'right' },
    ],
    admin: {
      description: '左右は、表示サイズが「小」か「中」のときだけ効く。スマホでは常に中央。',
    },
  },
  { name: 'caption', label: 'キャプション', type: 'text', maxLength: 200 },
]

/** 保存された値を、知らない値なら既定値に寄せて読む */
export const readBodyImage = (
  fields: unknown,
): { size: BodyImageSize; align: BodyImageAlign; caption: string } => {
  const f = (fields ?? {}) as { size?: unknown; align?: unknown; caption?: unknown }
  const size = BODY_IMAGE_SIZES.includes(f.size as BodyImageSize)
    ? (f.size as BodyImageSize)
    : 'full'
  const rawAlign = BODY_IMAGE_ALIGNS.includes(f.align as BodyImageAlign)
    ? (f.align as BodyImageAlign)
    : 'center'
  // 大きい画像を回り込ませると本文が細くなりすぎるので、左右寄せは小・中だけ
  const align = size === 'small' || size === 'medium' ? rawAlign : 'center'
  return { size, align, caption: typeof f.caption === 'string' ? f.caption.trim() : '' }
}
