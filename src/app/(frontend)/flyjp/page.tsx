import Link from 'next/link'

import { getMembershipStage } from '@/lib/env'
import { flyjpConfigured } from '@/lib/flyjp'
import { getViewer } from '@/lib/viewer'

import { FlyjpButton } from '../account/AuthForms'
import { PageBand } from '../PageBand'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'FlyJP', robots: { index: false } }

/** FlyJPは別アプリ。ここではダイヤモンド会員であることを確認して、短期トークンを渡すだけ */
export default async function FlyjpPage() {
  const { member } = await getViewer()
  const allowed = getMembershipStage() >= 3 && member?.tier === 'diamond'
  return (
    <div lang="ja" data-ja-only>
      <PageBand>
        <h1 className="page-title">FlyJP</h1>
      </PageBand>
      <div className="section section-paper pt-10 sm:pt-14">
        <div className="mx-auto max-w-[520px] px-5">
          <div className="card p-6 sm:p-8">
            {!allowed ? (
              <p>
                FlyJPはダイヤモンド会員だけが利用できます。
                <Link href="/account" className="link">
                  マイページ
                </Link>
              </p>
            ) : !flyjpConfigured() ? (
              <p>FlyJPはまだ接続されていません。</p>
            ) : (
              <div className="grid gap-5">
                <p className="leading-relaxed">
                  FlyJPは別のアプリです。開くと、ダイヤモンド会員であることを示す短期間だけ有効な証明を渡します。メールアドレスや表示名は渡しません。
                </p>
                <div>
                  <FlyjpButton />
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
