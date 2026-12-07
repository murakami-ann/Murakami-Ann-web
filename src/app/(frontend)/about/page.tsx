import type React from 'react'

import { UnofficialNotice } from '@/components/UnofficialNotice'
import { SITE_NAME } from '@/lib/env'
import { getViewer } from '@/lib/viewer'

import { PageBand } from '../PageBand'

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
        {s.contactNote ? <span className="mt-1 block text-sm text-sub">{s.contactNote}</span> : null}
      </>,
    ],
    ['広告', '本サイトはGoogle AdSenseによる広告を掲載しています。詳しくはプライバシーポリシーをご覧ください。'],
  ]
  return (
    <div lang="ja" data-ja-only>
      <PageBand>
        <h1 className="page-title">運営者情報</h1>
      </PageBand>
      <div className="section section-paper pt-10 sm:pt-14">
        <div className="mx-auto max-w-[960px] px-5">
          <dl className="card">
            {rows.map(([k, v]) => (
              <div key={k} className="grid gap-1 border-b border-line px-5 py-5 last:border-b-0 sm:grid-cols-[11rem_1fr] sm:gap-8 sm:px-8">
                <dt className="font-bold text-brown">{k}</dt>
                <dd className="leading-relaxed">{v}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-6 text-[0.9375rem] text-sub">
            記事の内容に誤りがある場合は、お問い合わせ先、または会員の方は記事ページの「誤り報告」からお知らせください。
          </p>
          <div className="mt-8">
            <UnofficialNotice settings={s} />
          </div>
        </div>
      </div>
    </div>
  )
}
