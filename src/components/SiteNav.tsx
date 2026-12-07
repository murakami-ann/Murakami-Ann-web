'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

export type NavItem = { href: string; label: string; lang?: string; badge?: string }

/**
 * サイト内ナビゲーション＝空港の誘導標識。
 * 現在地は位置標識（黒地に黄）、ほかの行き先は方向標識（黄地に黒）。aria-current も付ける。
 * スマホでは折り返さず横にスクロールさせる。
 */
export const SiteNav = ({ items }: { items: NavItem[] }) => {
  const pathname = usePathname()
  return (
    <nav aria-label="サイト内" className="-mx-4 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:px-0">
      <ul className="flex min-w-max items-center gap-1.5 py-1">
        {items.map((item) => {
          const active = pathname === item.href || pathname.startsWith(`${item.href}/`)
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                lang={item.lang}
                aria-current={active ? 'page' : undefined}
                className={`sign ${active ? 'sign-location' : 'sign-direction'}`}
              >
                {item.label}
                {item.badge ? <span className="text-[0.8125rem] font-medium opacity-80">{item.badge}</span> : null}
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
