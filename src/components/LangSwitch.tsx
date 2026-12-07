'use client'

import { usePathname } from 'next/navigation'

import { setLanguage } from '@/app/(frontend)/lang-actions'
import type { Lang } from '@/lib/i18n'

/**
 * 日本語／English の切り替え。選んだ言語は cookie に保存し、同じページへ戻る。
 * JavaScript が無くてもフォーム送信で動く。
 */
export const LangSwitch = ({ lang, label, tone = 'light' }: { lang: Lang; label: string; tone?: 'light' | 'dark' }) => {
  const pathname = usePathname()
  const ring = tone === 'dark' ? 'border-cream/70' : 'border-bark'
  const on = tone === 'dark' ? 'bg-cream text-bark' : 'bg-bark text-cream'
  const off = tone === 'dark' ? 'text-cream hover:bg-cream/15' : 'text-bark hover:bg-cream'
  return (
    <form action={setLanguage} aria-label={label} className={`inline-flex shrink-0 rounded-md border-2 ${ring} p-0.5`}>
      <input type="hidden" name="back" value={pathname} />
      {(
        [
          ['ja', 'JP', '日本語'],
          ['en', 'EN', 'English'],
        ] as const
      ).map(([value, short, full]) => (
        <button
          key={value}
          type="submit"
          name="lang"
          value={value}
          aria-pressed={lang === value}
          lang={value}
          title={full}
          className={`inline-flex min-h-9 min-w-10 items-center justify-center rounded px-2 text-[0.8125rem] font-bold tracking-wide transition-colors ${
            lang === value ? on : off
          }`}
        >
          <span aria-hidden>{short}</span>
          <span className="sr-only">{full}</span>
        </button>
      ))}
    </form>
  )
}
