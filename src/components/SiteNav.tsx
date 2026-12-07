'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

export type NavItem = { href: string; label: string; lang?: string; badge?: string }

/**
 * サイト内ナビゲーション（濃い青のヘッダー上）。現在地は黄色の下線と aria-current で示す。
 * スマホでは折り返さず横にスクロールさせる。
 */
export const SiteNav = ({ items }: { items: NavItem[] }) => {
  const pathname = usePathname()
  return (
    <nav
      aria-label="サイト内"
      className="-mx-5 overflow-x-auto px-5 [scrollbar-width:none] sm:mx-0 sm:px-0"
    >
      <ul className="flex min-w-max items-center gap-1 sm:gap-2">
        {items.map((item) => {
          const active = pathname === item.href || pathname.startsWith(`${item.href}/`)
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                lang={item.lang}
                aria-current={active ? 'page' : undefined}
                className={`relative inline-flex min-h-11 items-center gap-2 px-3 text-[0.9375rem] font-semibold text-white transition-opacity hover:opacity-80 after:absolute after:inset-x-3 after:bottom-1 after:h-[3px] after:rounded-full ${
                  active ? 'after:bg-amber' : 'after:bg-transparent'
                }`}
              >
                {item.label}
                {item.badge ? <span className="tag tag-amber">{item.badge}</span> : null}
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
