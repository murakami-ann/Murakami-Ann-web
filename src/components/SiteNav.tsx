'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useCallback, useEffect, useId, useRef, useState } from 'react'

export type NavItem = { href: string; label: string; lang?: string; badge?: string; children?: NavItem[] }

const isActive = (pathname: string, href: string) => pathname === href || pathname.startsWith(`${href}/`)
const groupActive = (pathname: string, item: NavItem) =>
  isActive(pathname, item.href) || (item.children ?? []).some((c) => isActive(pathname, c.href))

const Chevron = ({ open }: { open: boolean }) => (
  <svg aria-hidden viewBox="0 0 12 12" className={`size-3 transition-transform ${open ? 'rotate-180' : ''}`}>
    <path d="M2 4.5 6 8.5 10 4.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)

/**
 * 広い画面の項目。子カテゴリがあるものは、押すと下に開く（Esc・外側のクリックで閉じる）。
 * 開いているパネルは SiteNav 全体で1つだけ（別の項目を開くと前のパネルは閉じる）。
 */
const DesktopItem = ({
  item,
  pathname,
  open,
  setOpen,
}: {
  item: NavItem
  pathname: string
  open: boolean
  setOpen: (v: boolean) => void
}) => {
  const ref = useRef<HTMLLIElement>(null)
  const panelId = useId()
  const active = groupActive(pathname, item)

  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false)
        ref.current?.querySelector<HTMLButtonElement>('button')?.focus()
      }
    }
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open, setOpen])
  const base = `relative inline-flex min-h-11 items-center gap-1.5 px-3 text-[0.9375rem] font-bold text-bark transition-colors hover:text-brown after:absolute after:inset-x-3 after:bottom-1 after:h-[3px] after:rounded-full ${
    active ? 'after:bg-caramel' : 'after:bg-transparent'
  }`

  if (!item.children?.length) {
    return (
      <li>
        <Link href={item.href} lang={item.lang} aria-current={isActive(pathname, item.href) ? 'page' : undefined} className={base}>
          {item.label}
        </Link>
      </li>
    )
  }
  return (
    <li ref={ref} className="relative">
      <button type="button" aria-expanded={open} aria-controls={panelId} onClick={() => setOpen(!open)} lang={item.lang} className={base}>
        {item.label}
        <Chevron open={open} />
      </button>
      <div
        id={panelId}
        hidden={!open}
        className="nav-pop absolute top-full left-0 z-50 mt-2 w-64 rounded-lg border border-tan bg-paper p-2 shadow-xl shadow-bark/15"
      >
        <ul>
          {[{ ...item, children: undefined }, ...item.children].map((c, i) => (
            <li key={c.href}>
              <Link
                href={c.href}
                lang={c.lang}
                aria-current={pathname === c.href ? 'page' : undefined}
                className={`flex min-h-11 items-center rounded-md px-3 text-[0.9375rem] hover:bg-cream aria-[current=page]:bg-cream aria-[current=page]:font-bold ${
                  i === 0 ? 'mb-1 border-b border-line pb-1 font-bold' : 'pl-5'
                }`}
              >
                {c.label}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </li>
  )
}

/**
 * サイト内ナビゲーション（クリーム色のヘッダー上）。現在地は茶色の下線と aria-current で示す。
 * 広い画面（lg 以上）: 横並び。子カテゴリは押して開くパネル。
 * 狭い画面: 「メニュー」ボタンで、子カテゴリまで開いた一覧を出す。extras（運営者情報・ログインなど）もここに入れる。
 */
export const SiteNav = ({
  items,
  extras = [],
  labels,
}: {
  items: NavItem[]
  extras?: NavItem[]
  labels: { nav: string; menu: string; close: string }
}) => {
  const pathname = usePathname()
  // 開いているもの（'mobile' かデスクトップ項目の href）と、開いたときのパス。ページが変わったら閉じた扱いにする
  const [openState, setOpenState] = useState<{ key: string; path: string } | null>(null)
  const openKey = openState?.path === pathname ? openState.key : null
  const open = openKey === 'mobile'
  const setOpen = (fn: (prev: boolean) => boolean) => setOpenState(fn(open) ? { key: 'mobile', path: pathname } : null)
  const setItemOpen = useCallback(
    (key: string) => (v: boolean) =>
      setOpenState((prev) => (v ? { key, path: pathname } : prev?.key === key ? null : prev)),
    [pathname],
  )

  return (
    <>
      <nav aria-label={labels.nav} className="hidden lg:block">
        <ul className="flex items-center gap-0.5 xl:gap-1">
          {items.map((item) => (
            <DesktopItem key={item.href} item={item} pathname={pathname} open={openKey === item.href} setOpen={setItemOpen(item.href)} />
          ))}
        </ul>
      </nav>

      <button
        type="button"
        aria-expanded={open}
        aria-controls="mobile-nav"
        onClick={() => setOpen((v) => !v)}
        className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-2 rounded-md border-2 border-bark px-2.5 text-sm font-bold text-bark sm:px-3 lg:hidden"
      >
        <svg aria-hidden viewBox="0 0 16 16" className="size-4">
          {open ? (
            <path d="M3 3l10 10M13 3 3 13" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          ) : (
            <path d="M2 4h12M2 8h12M2 12h12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          )}
        </svg>
        <span className="max-sm:sr-only">{open ? labels.close : labels.menu}</span>
      </button>

      <nav
        id="mobile-nav"
        aria-label={labels.nav}
        hidden={!open}
        className="nav-drop absolute inset-x-0 top-full max-h-[calc(100dvh-4rem)] overflow-y-auto border-t border-tan bg-paper shadow-xl shadow-bark/15 lg:hidden"
      >
        <ul className="container-wide grid gap-0.5 py-4">
          {items.map((item) => (
            <li key={item.href}>
              <Link
                href={item.href}
                lang={item.lang}
                aria-current={pathname === item.href ? 'page' : undefined}
                className="flex min-h-12 items-center rounded-md px-3 font-bold hover:bg-cream aria-[current=page]:bg-cream"
              >
                {item.label}
              </Link>
              {item.children?.length ? (
                <ul className="mb-2 ml-3 border-l-2 border-tan pl-2">
                  {item.children.map((c) => (
                    <li key={c.href}>
                      <Link
                        href={c.href}
                        lang={c.lang}
                        aria-current={pathname === c.href ? 'page' : undefined}
                        className="flex min-h-11 items-center rounded-md px-3 text-[0.9375rem] hover:bg-cream aria-[current=page]:bg-cream aria-[current=page]:font-bold"
                      >
                        {c.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : null}
            </li>
          ))}
          {extras.length ? (
            <li className="mt-3 flex flex-wrap gap-2 border-t border-line pt-4">
              {extras.map((x) => (
                <Link key={x.href} href={x.href} className="inline-flex min-h-11 items-center gap-2 rounded-md border border-tan bg-white px-4 text-sm font-bold">
                  {x.label}
                  {x.badge ? <span className="tag">{x.badge}</span> : null}
                </Link>
              ))}
            </li>
          ) : null}
        </ul>
      </nav>
    </>
  )
}
