import { DEFAULT_NOTICE_EN, DEFAULT_NOTICE_JA } from '../globals/SiteSettings'
import type { SiteSetting } from '../payload-types'

type Settings = Pick<SiteSetting, 'unofficialNoticeJa' | 'unofficialNoticeEn'> | null | undefined

/**
 * 非公式注記。トップページ（メインビジュアル直下）、記事末尾、運営者情報に表示する。内容は省略しない。
 *
 * - lang="ja" / "en": その言語の注記だけを出す（記事末尾。英語記事は英語）
 * - lang="both": 日本語と英語を並べる（運営者情報）
 * - compact: 日本語を出し、英語は折りたたむ（トップページ）
 */
export const UnofficialNotice = ({
  settings,
  lang = 'both',
  compact = false,
  label = '非公式であることの注記',
}: {
  settings?: Settings
  lang?: 'ja' | 'en' | 'both'
  compact?: boolean
  label?: string
}) => {
  const ja = settings?.unofficialNoticeJa || DEFAULT_NOTICE_JA
  const en = settings?.unofficialNoticeEn || DEFAULT_NOTICE_EN
  return (
    <aside
      aria-label={label}
      className="flex gap-3 rounded-lg border border-tan bg-white px-5 py-4 text-sm leading-relaxed text-sub"
    >
      <span
        aria-hidden
        className="mt-0.5 inline-flex size-5 shrink-0 items-center justify-center rounded-full bg-brown text-[0.6875rem] font-bold text-cream"
      >
        i
      </span>
      <div className="min-w-0">
        {lang !== 'en' ? <p lang="ja">{ja}</p> : null}
        {lang === 'en' ? <p lang="en">{en}</p> : null}
        {lang === 'both' && !compact ? (
          <p lang="en" className="mt-2">
            {en}
          </p>
        ) : null}
        {lang === 'both' && compact ? (
          <details className="mt-1">
            <summary
              lang="en"
              className="inline-flex min-h-9 cursor-pointer items-center text-brown underline underline-offset-4"
            >
              Notice in English
            </summary>
            <p lang="en" className="mt-1">
              {en}
            </p>
          </details>
        ) : null}
      </div>
    </aside>
  )
}
