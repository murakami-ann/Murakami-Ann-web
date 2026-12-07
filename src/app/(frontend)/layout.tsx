import type { Metadata } from 'next'
import { Zen_Kaku_Gothic_New } from 'next/font/google'
import Image from 'next/image'
import Link from 'next/link'
import React from 'react'

import { AdSenseScript } from '@/components/AdSense'
import { SiteNav, type NavItem } from '@/components/SiteNav'
import { getMembershipStage, serverURL, SITE_NAME } from '@/lib/env'
import { recordActiveDay } from '@/lib/membership'
import { TIER_LABELS } from '@/lib/tiers'
import { getViewer } from '@/lib/viewer'

import './styles.css'

// Zen Kaku Gothic New。ビルド時に取り込み、自サイトから配信する（閲覧時に Google へ問い合わせない）
const zenKaku = Zen_Kaku_Gothic_New({
  weight: ['400', '500', '700'],
  subsets: ['latin'],
  variable: '--font-zen-kaku',
  display: 'swap',
  preload: false,
})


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
    <html lang="ja" className={zenKaku.variable}>
      <body className="flex min-h-dvh flex-col">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-md focus:bg-white focus:px-4 focus:py-2 focus:font-bold"
        >
          本文へ移動
        </a>
        <header className="sticky top-0 z-40 bg-sky-deep/95 text-white shadow-md shadow-black/10 backdrop-blur">
          <div className="container-wide flex flex-wrap items-center gap-x-6 gap-y-1 py-2 lg:flex-nowrap">
            <Link href="/" className="inline-flex min-h-12 items-center gap-2.5 text-[1.375rem] font-bold tracking-[0.18em]">
              <Image src="/brand/mark-white.png" alt="" width={46} height={32} priority className="h-8 w-auto" />
              {SITE_NAME}
            </Link>
            <div className="order-3 w-full min-w-0 lg:order-2 lg:w-auto">
              <SiteNav items={nav} />
            </div>
            <div className="order-2 ml-auto flex items-center gap-2 lg:order-3">
              <Link href="/about" className="hidden min-h-11 items-center px-2 text-sm text-white/85 hover:text-white sm:inline-flex">
                運営者情報
              </Link>
              {account ? (
                <Link
                  href={account.href}
                  className="inline-flex min-h-10 items-center gap-2 rounded-md bg-amber px-4 text-sm font-bold text-sky-deep hover:bg-[#ffc929]"
                >
                  {account.label}
                  {account.badge ? <span className="text-xs font-semibold">{account.badge}</span> : null}
                </Link>
              ) : null}
            </div>
          </div>
        </header>

        <main id="main" className="flex-1">
          {children}
        </main>

        <footer>
          <div className="border-t border-line bg-white">
            <div className="container-wide py-14">
              <p className="text-xl font-bold text-sky">{SITE_NAME}</p>
              <div className="mt-5 grid gap-8 border-t-2 border-ink pt-6 sm:grid-cols-2">
                <div>
                  <p className="font-bold">カテゴリ</p>
                  <ul className="mt-3 grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
                    {categories.docs.map((c) => (
                      <li key={c.id} lang={c.language === 'en' ? 'en' : undefined}>
                        <Link href={`/categories/${c.slug}`} className="inline-flex min-h-9 items-center hover:text-sky hover:underline">
                          {c.name}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
                <div>
                  <p className="font-bold">このサイトについて</p>
                  <ul className="mt-3 grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
                    {[
                      ['/about', '運営者情報'],
                      ['/privacy', 'プライバシーポリシー'],
                      ['/terms', '利用規約'],
                    ].map(([href, label]) => (
                      <li key={href}>
                        <Link href={href} className="inline-flex min-h-9 items-center hover:text-sky hover:underline">
                          {label}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          </div>
          <div className="bg-[#2b3036] text-sm text-white/85">
            <div className="container-wide py-6">
              <p>個人が運営する非公式サイトです。VATSIM・VATJPNの公式サイトではありません。</p>
              <p lang="en">Unofficial. Not for real-world navigation.</p>
            </div>
          </div>
          <div className="bg-sky-deep">
            <p className="container-wide py-4 text-right text-xs text-white/80">© {SITE_NAME}</p>
          </div>
        </footer>
        <AdSenseScript />
      </body>
    </html>
  )
}
