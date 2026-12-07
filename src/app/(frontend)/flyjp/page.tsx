import Link from 'next/link'

import { getMembershipStage } from '@/lib/env'
import { flyjpConfigured } from '@/lib/flyjp'
import { getViewer } from '@/lib/viewer'

import { FlyjpButton } from '../account/AuthForms'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'FlyJP', robots: { index: false } }

/** FlyJPは別アプリ。ここではダイヤモンド会員であることを確認して、短期トークンを渡すだけ */
export default async function FlyjpPage() {
  const { member } = await getViewer()
  const allowed = getMembershipStage() >= 3 && member?.tier === 'diamond'
  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-8">
     <div className="max-w-[28rem] pt-14 sm:pt-20">
      <h1 className="page-title">FlyJP</h1>
      <div className="mt-8 border-t-4 border-ink pt-6">
        {!allowed ? (
          <p className="text-ink">
            FlyJPはダイヤモンド会員だけが利用できます。
            <Link href="/account" className="link">
              マイページ
            </Link>
          </p>
        ) : !flyjpConfigured() ? (
          <p className="text-ink">FlyJPはまだ接続されていません。</p>
        ) : (
          <div className="grid gap-5">
            <p className="leading-relaxed text-ink">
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
  )
}
