import type { Metadata } from 'next'
import Link from 'next/link'
import React from 'react'

import { AdSenseScript } from '@/components/AdSense'
import { getMembershipStage, serverURL, SITE_NAME } from '@/lib/env'
import { recordActiveDay } from '@/lib/membership'
import { TIER_LABELS } from '@/lib/tiers'
import { getViewer } from '@/lib/viewer'

import './styles.css'

export const metadata: Metadata = {
  metadataBase: new URL(serverURL),
  title: { default: SITE_NAME, template: `%s | ${SITE_NAME}` },
  description: 'フライトシミュレーターについての個人の記録。公開情報をもとにしたメモと、X-Planeのリバリー・プラグインの作り方など。非公式サイト。',
  openGraph: { siteName: SITE_NAME, locale: 'ja_JP', type: 'website' },
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const viewer = await getViewer()
  const stage = getMembershipStage()

  // 「ログインした日」= ログイン状態でアクセスした日（JST）。失敗してもページ表示は止めない
  if (viewer.member) {
    await recordActiveDay(viewer.payload, viewer.member).catch((err) =>
      viewer.payload.logger.error({ err, msg: 'ログイン日の記録に失敗しました' }),
    )
  }

  const categories = await viewer.payload.find({
    collection: 'categories',
    limit: 20,
    depth: 0,
    sort: 'order',
    overrideAccess: false,
  })

  return (
    <html lang="ja">
      <body>
        <a className="skip" href="#main">本文へ移動</a>
        <header className="site-header">
          <div className="wrap-wide">
            <Link href="/" className="site-title">
              {SITE_NAME}
            </Link>
            <nav className="site-nav" aria-label="サイト内">
              {categories.docs.map((c) => (
                <Link key={c.id} href={`/categories/${c.slug}`}>
                  {c.name}
                </Link>
              ))}
              <Link href="/about">運営者情報</Link>
              {stage >= 1 ? (
                viewer.member ? (
                  <Link href="/account">
                    マイページ <span className="tier-chip">{TIER_LABELS[viewer.member.tier]}</span>
                  </Link>
                ) : (
                  <Link href="/account/login">ログイン</Link>
                )
              ) : null}
            </nav>
          </div>
        </header>
        <main id="main">{children}</main>
        <footer className="site-footer">
          <div className="wrap-wide">
            <div>
              {SITE_NAME}は個人が運営する非公式サイトです。VATSIM・VATJPNの公式サイトではありません。
              <span lang="en"> Unofficial. Not for real-world navigation.</span>
            </div>
            <nav aria-label="フッター">
              <Link href="/about">運営者情報</Link>
              <Link href="/privacy">プライバシーポリシー</Link>
              <Link href="/terms">利用規約</Link>
            </nav>
          </div>
        </footer>
        <AdSenseScript />
      </body>
    </html>
  )
}
