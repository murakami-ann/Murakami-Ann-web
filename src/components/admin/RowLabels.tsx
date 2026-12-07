'use client'

import { useRowLabel } from '@payloadcms/ui'

/** 管理画面の関連リンク: 折りたたんだ行に、一覧の見出し・リンクの表示名を出す */
export const LinkListRowLabel = () => {
  const { data, rowNumber } = useRowLabel<{ title?: string; links?: unknown[] }>()
  const n = data?.links?.length ?? 0
  return <span>{data?.title ? `${data.title}（${n}件）` : `リンク一覧 ${String((rowNumber ?? 0) + 1).padStart(2, '0')}`}</span>
}

export const LinkRowLabel = () => {
  const { data, rowNumber } = useRowLabel<{ label?: string; url?: string }>()
  return <span>{data?.label || data?.url || `リンク ${String((rowNumber ?? 0) + 1).padStart(2, '0')}`}</span>
}
