import type { Metadata } from 'next'
import { Zen_Kaku_Gothic_New } from 'next/font/google'
import Image from 'next/image'
import Link from 'next/link'
import React from 'react'

import { AdSenseScript } from '@/components/AdSense'
import { LangSwitch } from '@/components/LangSwitch'
import { flattenLinks } from '@/globals/RelatedLinks'
import { SiteNav, type NavItem } from '@/components/SiteNav'
import { ThemeToggle } from '@/components/ThemeToggle'
import { getCategoryTree, toNavItems } from '@/lib/categories'
import { getMembershipStage, serverURL, SITE_NAME } from '@/lib/env'
import { getDict, getTheme } from '@/lib/lang'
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

const ExternalIcon = () => (
  <svg aria-hidden viewBox="0 0 12 12" className="inline size-3 align-[-1px] opacity-70">
    <path d="M5 2H2v8h8V7M7 2h3v3M10 2 5.5 6.5" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)

const FooterHeading = ({ children }: { children: React.ReactNode }) => (
  <p className="mb-3 text-[0.8125rem] font-bold tracking-wider text-tan">{children}</p>
)
const footerLink = 'inline-flex min-h-9 items-center gap-1.5 text-[0.9375rem] text-cream/90 underline-offset-4 hover:text-cream hover:underline'

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const viewer = await getViewer()
  const stage = getMembershipStage()
  const { lang, t } = await getDict()
  const theme = await getTheme()

  // 「ログインした日」= ログイン状態でアクセスした日（JST）。失敗してもページ表示は止めない
  if (viewer.member) {
    await recordActiveDay(viewer.payload, viewer.member).catch((err) =>
      viewer.payload.logger.error({ err, msg: 'ログイン日の記録に失敗しました' }),
    )
  }

  const [{ roots }, relatedLinks] = await Promise.all([
    getCategoryTree(viewer.payload),
    viewer.payload.findGlobal({ slug: 'relatedLinks', depth: 0 }).catch(() => null),
  ])
  const footerLinks = flattenLinks(relatedLinks?.lists).filter((l) => l.showInFooter)

  const nav: NavItem[] = [...toNavItems(roots, lang), { href: '/links', label: t.links }]
  const account: NavItem | null =
    stage >= 1
      ? viewer.member
        ? { href: '/account', label: t.myPage, badge: TIER_LABELS[viewer.member.tier] }
        : { href: '/account/login', label: t.login }
      : null
  const memberLinks: [string, string][] =
    stage >= 1
      ? viewer.member
        ? [['/account', t.myPage]]
        : [
            ['/account/login', t.login],
            ['/account/register', t.register],
          ]
      : []

  return (
    <html lang={lang} className={zenKaku.variable} data-theme={theme ?? undefined}>
      <body className="flex min-h-dvh flex-col">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-md focus:bg-white focus:px-4 focus:py-2 focus:font-bold"
        >
          {t.skip}
        </a>
        <header id="top" className="sticky top-0 z-40 border-b border-tan/70 bg-cream/95 text-bark shadow-sm shadow-bark/10 backdrop-blur">
          <div className="container-wide relative flex items-center gap-x-4 py-2 xl:gap-x-6">
            <Link href="/" className="inline-flex min-h-12 shrink-0 items-center gap-2.5 text-[1.375rem] font-bold tracking-[0.18em]">
              <Image src="/brand/mark-brown.png" alt="" width={46} height={32} priority className="h-8 w-auto dark:hidden" />
              <Image src="/brand/mark-cream.png" alt="" width={46} height={32} priority className="hidden h-8 w-auto dark:block" />
              <span lang="ja">{SITE_NAME}</span>
            </Link>
            <SiteNav
              items={nav}
              extras={account ? [account] : []}
              labels={{ nav: t.mainNav, menu: t.menu, close: t.close }}
            />
            <div className="ml-auto flex items-center gap-2">
              <ThemeToggle theme={theme} labels={{ toNight: t.toNight, toLight: t.toLight }} />
              <LangSwitch lang={lang} label={t.langLabel} />
              {account ? (
                <Link
                  href={account.href}
                  className="hidden min-h-11 items-center gap-2 rounded-md bg-bark px-4 text-sm font-bold text-cream hover:bg-brown lg:inline-flex"
                >
                  {account.label}
                  {account.badge ? <span className="text-xs font-medium text-tan">{account.badge}</span> : null}
                </Link>
              ) : null}
            </div>
          </div>
        </header>

        <main id="main" className="flex-1">
          {t.jaOnly ? <JaOnlyNote text={t.jaOnly} /> : null}
          {children}
        </main>

        <footer className="site-footer bg-bark text-cream">
          <div className="container-wide grid gap-12 py-16 lg:grid-cols-[minmax(0,17rem)_minmax(0,1fr)] lg:gap-16">
            <div>
              <Link href="/" className="inline-flex items-center gap-3 text-2xl font-bold tracking-[0.18em]">
                <Image src="/brand/mark-cream.png" alt="" width={320} height={223} className="h-11 w-auto" />
                <span lang="ja">{SITE_NAME}</span>
              </Link>
              <p className="mt-4 text-[0.9375rem] leading-relaxed text-cream/85">{t.footer.tagline}</p>
              <div className="mt-6 flex flex-wrap items-center gap-4">
                <LangSwitch lang={lang} label={t.langLabel} tone="dark" />
                <a href="#top" className={footerLink}>
                  <span aria-hidden>↑</span> {t.footer.toTop}
                </a>
              </div>
            </div>

            <div className="grid gap-10 sm:grid-cols-2 xl:grid-cols-4">
              <div>
                <FooterHeading>{t.footer.categories}</FooterHeading>
                <ul className="grid gap-0.5">
                  {nav
                    .filter((n) => n.href !== '/links')
                    .map((n) => (
                      <li key={n.href}>
                        <Link href={n.href} lang={n.lang} className={`${footerLink} font-bold`}>
                          {n.label}
                        </Link>
                        {n.children?.length ? (
                          <ul className="mb-1 border-l border-cream/25 pl-3">
                            {n.children.map((c) => (
                              <li key={c.href}>
                                <Link href={c.href} lang={c.lang} className={`${footerLink} min-h-8 text-sm`}>
                                  {c.label}
                                </Link>
                              </li>
                            ))}
                          </ul>
                        ) : null}
                      </li>
                    ))}
                </ul>
              </div>

              <div>
                <FooterHeading>{t.footer.read}</FooterHeading>
                <ul className="grid gap-0.5">
                  {[
                    ['/#latest', t.footer.latest],
                    ['/links', t.links],
                  ].map(([href, label]) => (
                    <li key={href}>
                      <Link href={href} className={footerLink}>
                        {label}
                      </Link>
                    </li>
                  ))}
                </ul>
                {memberLinks.length ? (
                  <>
                    <div className="mt-8">
                      <FooterHeading>{t.footer.members}</FooterHeading>
                    </div>
                    <ul className="grid gap-0.5">
                      {memberLinks.map(([href, label]) => (
                        <li key={href}>
                          <Link href={href} className={footerLink}>
                            {label}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </>
                ) : null}
              </div>

              <div>
                <FooterHeading>{t.footer.official}</FooterHeading>
                <ul className="grid gap-0.5">
                  {footerLinks.map((l) => (
                    <li key={l.id ?? l.url}>
                      <a href={l.url} rel="noopener noreferrer" target="_blank" className={footerLink}>
                        <span>
                          {lang === 'en' && l.labelEn ? l.labelEn : l.label} <ExternalIcon />
                        </span>
                        <span className="sr-only">（{t.external}）</span>
                      </a>
                    </li>
                  ))}
                  <li>
                    <Link href="/links" className={`${footerLink} text-tan`}>
                      {t.footer.allLinks} <span aria-hidden>→</span>
                    </Link>
                  </li>
                </ul>
              </div>

              <div>
                <FooterHeading>{t.footer.site}</FooterHeading>
                <ul className="grid gap-0.5">
                  {[
                    ['/privacy', t.footer.privacy],
                    ['/terms', t.footer.terms],
                  ].map(([href, label]) => (
                    <li key={href}>
                      <Link href={href} className={footerLink}>
                        {label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>

          <div className="border-t border-cream/15">
            <div className="container-wide flex flex-col gap-4 py-6 text-sm text-cream/80 md:flex-row md:items-end md:justify-between">
              <div>
                <p>{t.footer.unofficial}</p>
                <p>{t.footer.unofficial2}</p>
              </div>
              <ul className="flex shrink-0 flex-wrap gap-x-5">
                {[
                  ['/about', t.about],
                  ['/contact', t.contact],
                ].map(([href, label]) => (
                  <li key={href}>
                    <Link href={href} className={`${footerLink} text-sm`}>
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </div>
          <div className="border-t border-cream/10 bg-black/15">
            <p lang="en" className="container-wide py-4 text-center text-xs tracking-wide text-cream/70">
              <span className="font-bold text-tan">FOR SIMULATOR ONLY.</span>{' '}
              {/* 管理画面への入口。見た目は著作権表示のまま（目立たせないだけで、守りは管理画面のログインが担う） */}
              {/* 管理画面は別のレイアウトなので、Link ではなく通常の遷移にする */}
              {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
              <a href="/admin" rel="nofollow" className="cursor-text no-underline">
                Copyright © 2026 <span lang="ja">{SITE_NAME}</span>
              </a>{' '}
              <span aria-hidden className="mx-1 text-cream/40">|</span> All Rights Reserved.
            </p>
          </div>
        </footer>
        <AdSenseScript />
      </body>
    </html>
  )
}

/** 英語表示のとき、日本語のみのページ（会員・規約類）であることを知らせる。ページ側で data-ja-only を付けた本文の直前に出す */
const JaOnlyNote = ({ text }: { text: string }) => (
  <p lang="en" className="ja-only-note hidden border-b border-tan bg-paper px-5 py-2 text-center text-sm text-brown">
    {text}
  </p>
)
