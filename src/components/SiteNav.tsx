'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

export type NavItem = { href: string; label: string; lang?: string; badge?: string }

/**
 * サイト内ナビゲーション。現在地を aria-current と差し色の下線で示す。
 * スマホでは折り返さず横にスクロールさせ、ヘッダーの高さを一定に保つ。
 * タップ領域は高さ44px以上。
 */
export const SiteNav = ({ items }: { items: NavItem[] }) => {
  const pathname = usePathname()
  return (
    <nav aria-label="サイト内" className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0 [scrollbar-width:none] [mask-image:linear-gradient(to_right,black_85%,transparent)] sm:[mask-image:none]">
      {/* スマホでは折り返さず横スクロール。右端を薄くして続きがあることを示す */}
      <ul className="flex min-w-max items-center gap-1 pr-12 sm:pr-0">
        {items.map((item) => {
          const active = item.href === '/' ? pathname === '/' : pathname === item.href || pathname.startsWith(`${item.href}/`)
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                lang={item.lang}
                aria-current={active ? 'page' : undefined}
                className={`relative inline-flex min-h-11 items-center gap-2 rounded-md px-3 text-sm transition-colors duration-150 hover:bg-stone-200/60 ${
                  active
                    ? 'font-semibold text-stone-900 after:absolute after:inset-x-3 after:bottom-1 after:h-0.5 after:rounded-full after:bg-fuchsia-800'
                    : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                {item.label}
                {item.badge ? (
                  <span className="rounded-full border border-stone-300 px-2 font-mono text-[0.6875rem] leading-5 text-stone-500">
                    {item.badge}
                  </span>
                ) : null}
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
