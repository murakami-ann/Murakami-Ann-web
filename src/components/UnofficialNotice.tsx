import { DEFAULT_NOTICE_EN, DEFAULT_NOTICE_JA } from '../globals/SiteSettings'
import type { SiteSetting } from '../payload-types'

type Settings = Pick<SiteSetting, 'unofficialNoticeJa' | 'unofficialNoticeEn'> | null | undefined

const Mark = () => (
  <span
    aria-hidden
    className="mt-1 inline-flex size-5 shrink-0 items-center justify-center rounded-full border border-stone-400 font-mono text-[0.625rem] font-semibold text-stone-500"
  >
    i
  </span>
)

/**
 * 非公式注記。トップページ、記事末尾、運営者情報に表示する。
 * 本文より目立たないよう、罫線と小さめの文字で「脚注」として扱う（内容は省略しない）。
 *
 * - lang="ja" / "en": その言語の注記だけを出す（記事末尾。英語記事は英語）
 * - lang="both": 日本語と英語を並べる（運営者情報）
 * - compact: 日本語を出し、英語は折りたたむ（トップページ）
 */
export const UnofficialNotice = ({
  settings,
  lang = 'both',
  compact = false,
}: {
  settings?: Settings
  lang?: 'ja' | 'en' | 'both'
  compact?: boolean
}) => {
  const ja = settings?.unofficialNoticeJa || DEFAULT_NOTICE_JA
  const en = settings?.unofficialNoticeEn || DEFAULT_NOTICE_EN
  return (
    <aside aria-label="非公式であることの注記" className="border-y border-stone-200 py-4 text-sm leading-relaxed text-stone-500">
      {lang !== 'en' ? (
        <p lang="ja" className="flex gap-3">
          <Mark />
          <span>{ja}</span>
        </p>
      ) : null}
      {lang === 'en' ? (
        <p lang="en" className="flex gap-3">
          <Mark />
          <span>{en}</span>
        </p>
      ) : null}
      {lang === 'both' && !compact ? (
        <p lang="en" className="mt-3 flex gap-3">
          <Mark />
          <span>{en}</span>
        </p>
      ) : null}
      {lang === 'both' && compact ? (
        <details className="mt-2 pl-8">
          <summary lang="en" className="inline-flex min-h-8 cursor-pointer items-center text-stone-600 underline decoration-stone-300 underline-offset-4 hover:decoration-fuchsia-800">
            Notice in English
          </summary>
          <p lang="en" className="mt-2">
            {en}
          </p>
        </details>
      ) : null}
    </aside>
  )
}
