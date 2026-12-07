import type { Metadata } from 'next'
import Link from 'next/link'
import React from 'react'

import { AdSenseScript } from '@/components/AdSense'
import { SiteNav, type NavItem } from '@/components/SiteNav'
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

  const nav: NavItem[] = [
    ...categories.docs.map((c) => ({
      href: `/categories/${c.slug}`,
      label: c.name,
      lang: c.language === 'en' ? 'en' : undefined,
    })),
    { href: '/about', label: '運営者情報' },
    ...(stage >= 1
      ? [
          viewer.member
            ? { href: '/account', label: 'マイページ', badge: TIER_LABELS[viewer.member.tier] }
            : { href: '/account/login', label: 'ログイン' },
        ]
      : []),
  ]

  return (
    <html lang="ja">
      <body className="flex min-h-dvh flex-col">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-md focus:bg-white focus:px-4 focus:py-2 focus:shadow-lg"
        >
          本文へ移動
        </a>
        <header className="sticky top-0 z-40 border-b border-stone-900/90 bg-stone-50/90 backdrop-blur supports-[backdrop-filter]:bg-stone-50/75">
          <div className="mx-auto flex max-w-5xl flex-col gap-1 px-4 py-2 sm:flex-row sm:items-center sm:justify-between sm:gap-6 sm:px-6">
            <Link
              href="/"
              className="inline-flex min-h-11 items-center gap-3 self-start text-xl font-semibold tracking-[0.3em] text-stone-900"
            >
              <span aria-hidden className="inline-block size-2 rotate-45 bg-fuchsia-800" />
              {SITE_NAME}
            </Link>
            <SiteNav items={nav} />
          </div>
        </header>

        <main id="main" className="flex-1 pb-20">
          {children}
        </main>

        <footer className="border-t border-stone-900/90 bg-stone-100">
          <div className="mx-auto grid max-w-5xl gap-6 px-4 py-10 text-sm text-stone-500 sm:grid-cols-[1fr_auto] sm:px-6">
            <div className="space-y-1">
              <p className="font-semibold tracking-[0.3em] text-stone-800">{SITE_NAME}</p>
              <p>個人が運営する非公式サイトです。VATSIM・VATJPNの公式サイトではありません。</p>
              <p lang="en">Unofficial. Not for real-world navigation.</p>
            </div>
            <nav aria-label="フッター">
              <ul className="flex flex-wrap gap-x-1 sm:flex-col sm:items-end">
                {[
                  ['/about', '運営者情報'],
                  ['/privacy', 'プライバシーポリシー'],
                  ['/terms', '利用規約'],
                ].map(([href, label]) => (
                  <li key={href}>
                    <Link href={href} className="link inline-flex min-h-11 items-center px-2 sm:min-h-8">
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
