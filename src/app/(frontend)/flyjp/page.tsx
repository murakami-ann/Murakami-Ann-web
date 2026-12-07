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
    <div className="mx-auto max-w-md px-4 pt-12 sm:pt-16">
      <p className="eyebrow">Diamond</p>
      <h1 className="mt-3 text-3xl font-semibold tracking-tight">FlyJP</h1>
      <div className="card mt-8 p-5 sm:p-6">
        {!allowed ? (
          <p className="text-stone-700">
            FlyJPはダイヤモンド会員だけが利用できます。
            <Link href="/account" className="link">
              マイページ
            </Link>
          </p>
        ) : !flyjpConfigured() ? (
          <p className="text-stone-700">FlyJPはまだ接続されていません。</p>
        ) : (
          <div className="grid gap-5">
            <p className="leading-relaxed text-stone-700">
              FlyJPは別のアプリです。開くと、ダイヤモンド会員であることを示す短期間だけ有効な証明を渡します。メールアドレスや表示名は渡しません。
            </p>
            <div>
              <FlyjpButton />
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
