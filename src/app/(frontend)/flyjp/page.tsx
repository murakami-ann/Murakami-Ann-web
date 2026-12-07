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
    <div className="wrap" style={{ maxWidth: 560 }}>
      <h1>FlyJP</h1>
      {!allowed ? (
        <p>
          FlyJPはダイヤモンド会員だけが利用できます。<Link href="/account">マイページ</Link>
        </p>
      ) : !flyjpConfigured() ? (
        <p>FlyJPはまだ接続されていません。</p>
      ) : (
        <>
          <p>FlyJPは別のアプリです。開くと、ダイヤモンド会員であることを示す短期間だけ有効な証明を渡します。メールアドレスや表示名は渡しません。</p>
          <FlyjpButton />
        </>
      )}
    </div>
  )
}
