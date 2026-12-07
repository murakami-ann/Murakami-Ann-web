'use client'

import { usePathname } from 'next/navigation'
import { useSyncExternalStore } from 'react'

import { setTheme } from '@/app/(frontend)/lang-actions'
import type { Theme } from '@/lib/i18n'

const query = '(prefers-color-scheme: dark)'
const subscribe = (cb: () => void) => {
  const m = window.matchMedia(query)
  m.addEventListener('change', cb)
  return () => m.removeEventListener('change', cb)
}

/**
 * ライト／ナイトの切り替え（1つのボタン）。選んだモードは cookie に保存し、同じページへ戻る。
 * 未選択のときは OS の設定に従い、ボタンはその反対のモードへ切り替える。JavaScript が無くても動く。
 */
export const ThemeToggle = ({ theme, labels }: { theme: Theme | null; labels: { toNight: string; toLight: string } }) => {
  const pathname = usePathname()
  const systemDark = useSyncExternalStore(subscribe, () => window.matchMedia(query).matches, () => false)
  const current: Theme = theme ?? (systemDark ? 'dark' : 'light')
  const next: Theme = current === 'dark' ? 'light' : 'dark'
  const label = next === 'dark' ? labels.toNight : labels.toLight
  return (
    <form action={setTheme} className="shrink-0">
      <input type="hidden" name="back" value={pathname} />
      <button
        type="submit"
        name="theme"
        value={next}
        aria-label={label}
        title={label}
        className="inline-flex size-11 items-center justify-center rounded-md border-2 border-bark text-bark transition-colors hover:bg-paper"
      >
        {current === 'dark' ? (
          // 今はナイト → 太陽（ライトへ）
          <svg aria-hidden viewBox="0 0 24 24" className="size-5">
            <circle cx="12" cy="12" r="4.2" fill="currentColor" />
            <g stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6" />
            </g>
          </svg>
        ) : (
          // 今はライト → 月（ナイトへ）
          <svg aria-hidden viewBox="0 0 24 24" className="size-5">
            <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z" fill="currentColor" />
          </svg>
        )}
      </button>
    </form>
  )
}
