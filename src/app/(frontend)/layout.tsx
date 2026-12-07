import type { Metadata } from 'next'
import { Barlow_Semi_Condensed, Zen_Old_Mincho } from 'next/font/google'
import Link from 'next/link'
import React from 'react'

import { AdSenseScript } from '@/components/AdSense'
import { SiteNav, type NavItem } from '@/components/SiteNav'
import { getMembershipStage, serverURL, SITE_NAME } from '@/lib/env'
import { recordActiveDay } from '@/lib/membership'
import { TIER_LABELS } from '@/lib/tiers'
import { getViewer } from '@/lib/viewer'

import './styles.css'

// フォントはビルド時に取り込み、自サイトから配信する（閲覧時に外部へ問い合わせない）
const mincho = Zen_Old_Mincho({ weight: ['600', '700'], subsets: ['latin'], variable: '--font-mincho', display: 'swap', preload: false })
const barlow = Barlow_Semi_Condensed({ weight: ['500', '600'], subsets: ['latin'], variable: '--font-barlow', display: 'swap' })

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

  const nav: NavItem[] = [
    ...categories.docs.map((c) => ({
      href: `/categories/${c.slug}`,
      label: c.name,
      lang: c.language === 'en' ? 'en' : undefined,
    })),
  ]
  const account: NavItem | null =
    stage >= 1
      ? viewer.member
        ? { href: '/account', label: 'マイページ', badge: TIER_LABELS[viewer.member.tier] }
        : { href: '/account/login', label: 'ログイン' }
      : null

  return (
    <html lang="ja" className={`${mincho.variable} ${barlow.variable}`}>
      <body className="flex min-h-dvh flex-col">
        <a href="#main" className="sign sign-location sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50">
          本文へ移動
        </a>
        <header className="sticky top-0 z-40 border-b border-ink bg-paper/95 backdrop-blur-sm">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-8 gap-y-1 px-4 py-3 sm:flex-nowrap sm:px-8">
            <Link
              href="/"
              className="sign sign-location px-4 font-serif text-xl tracking-[0.2em]"
            >
              {SITE_NAME}
            </Link>
            <div className="order-3 w-full min-w-0 sm:order-2 sm:w-auto">
              <SiteNav items={nav} />
            </div>
            <ul className="order-2 ml-auto flex items-center gap-5 text-[0.9375rem] sm:order-3">
              <li>
                <Link href="/about" className="link inline-flex min-h-11 items-center">
                  運営者情報
                </Link>
              </li>
              {account ? (
                <li>
                  <Link href={account.href} className="link inline-flex min-h-11 items-center gap-2">
                    {account.label}
                    {account.badge ? <span className="text-sm text-muted">{account.badge}</span> : null}
                  </Link>
                </li>
              ) : null}
            </ul>
          </div>
        </header>

        <main id="main" className="flex-1 pb-24">
          {children}
        </main>

        <footer className="border-t border-ink">
          <div className="mx-auto grid max-w-6xl gap-6 px-4 py-10 text-sm text-muted sm:grid-cols-[1fr_auto] sm:px-8">
            <div className="space-y-1">
              <p className="font-serif text-base tracking-[0.2em] text-ink">{SITE_NAME}</p>
              <p>個人が運営する非公式サイトです。VATSIM・VATJPNの公式サイトではありません。</p>
              <p lang="en">Unofficial. Not for real-world navigation.</p>
            </div>
            <nav aria-label="フッター">
              <ul className="flex flex-wrap gap-x-5 sm:flex-col sm:items-end">
                {[
                  ['/about', '運営者情報'],
                  ['/privacy', 'プライバシーポリシー'],
                  ['/terms', '利用規約'],
                ].map(([href, label]) => (
                  <li key={href}>
                    <Link href={href} className="link inline-flex min-h-11 items-center sm:min-h-8">
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          </div>
        </footer>
        <AdSenseScript />
      </body>
    </html>
  )
}
