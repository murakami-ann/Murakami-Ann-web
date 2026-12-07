import { DEFAULT_NOTICE_EN, DEFAULT_NOTICE_JA } from '../globals/SiteSettings'
import type { SiteSetting } from '../payload-types'

type Settings = Pick<SiteSetting, 'unofficialNoticeJa' | 'unofficialNoticeEn'> | null | undefined

/**
 * 非公式注記。トップページ、記事末尾、運営者情報に表示する。
 * 本文より目立たないよう、小さな文字の脚注として扱う（内容は省略しない）。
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
    <aside aria-label="非公式であることの注記" className="max-w-[46em] border-l-2 border-rule pl-4 text-sm leading-relaxed text-muted">
      {lang !== 'en' ? <p lang="ja">{ja}</p> : null}
      {lang === 'en' ? <p lang="en">{en}</p> : null}
      {lang === 'both' && !compact ? (
        <p lang="en" className="mt-3">
          {en}
        </p>
      ) : null}
      {lang === 'both' && compact ? (
        <details className="mt-1">
          <summary lang="en" className="inline-flex min-h-9 cursor-pointer items-center underline decoration-rule underline-offset-4 hover:decoration-ink">
            Notice in English
          </summary>
          <p lang="en" className="mt-1">
            {en}
          </p>
        </details>
      ) : null}
    </aside>
  )
}
