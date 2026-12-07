import type React from 'react'

import { UnofficialNotice } from '@/components/UnofficialNotice'
import { SITE_NAME } from '@/lib/env'
import { getViewer } from '@/lib/viewer'

export const dynamic = 'force-dynamic'
export const metadata = { title: '運営者情報' }

export default async function AboutPage() {
  const { payload } = await getViewer()
  const s = await payload.findGlobal({ slug: 'siteSettings', depth: 0 })
  const rows: [string, React.ReactNode][] = [
    ['サイト名', SITE_NAME],
    ['管理者', s.operatorName],
    [
      '扱う内容',
      'フライトシミュレーター全般についての個人の記録（公開情報をもとにした日本で飛ぶためのメモ、海外のパイロット向けの案内、X-Planeのリバリー・プラグインの作り方など）',
    ],
    ['扱わない内容', '管制官訓練、試験対策、OJT指導、内部資料、非公開の運用、配布条件が確認できないファイル'],
    ['著者', '記事ごとに、書き手のペンネームを表示しています。'],
    [
      'お問い合わせ',
      <>
        {s.contactEmail ? (
          <a className="link" href={`mailto:${s.contactEmail}`}>
            {s.contactEmail}
          </a>
        ) : (
          '準備中'
        )}
        {s.contactNote ? <span className="mt-1 block text-sm text-muted">{s.contactNote}</span> : null}
      </>,
    ],
    ['広告', '本サイトはGoogle AdSenseによる広告を掲載しています。詳しくはプライバシーポリシーをご覧ください。'],
  ]
  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-8">
      <header className="pt-14 pb-10">
        <h1 className="page-title">運営者情報</h1>
      </header>
      <dl className="max-w-[48rem] border-t border-ink">
        {rows.map(([k, v]) => (
          <div key={k} className="grid gap-1 border-b border-rule py-4 sm:grid-cols-[9rem_1fr] sm:gap-8">
            <dt className="text-[0.9375rem] font-semibold">{k}</dt>
            <dd className="leading-relaxed">{v}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-6 max-w-[48rem] text-[0.9375rem] text-muted">
        記事の内容に誤りがある場合は、お問い合わせ先、または会員の方は記事ページの「誤り報告」からお知らせください。
      </p>
      <div className="mt-12">
        <UnofficialNotice settings={s} />
      </div>
    </div>
  )
}
