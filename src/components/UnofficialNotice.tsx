import { DEFAULT_NOTICE_EN, DEFAULT_NOTICE_JA } from '../globals/SiteSettings'
import type { SiteSetting } from '../payload-types'

/** 非公式注記。トップページ、記事末尾、運営者情報に表示する */
export const UnofficialNotice = ({
  settings,
  lang = 'both',
}: {
  settings?: Pick<SiteSetting, 'unofficialNoticeJa' | 'unofficialNoticeEn'> | null
  lang?: 'ja' | 'en' | 'both'
}) => (
  <aside aria-label="非公式であることの注記">
    {lang !== 'en' ? (
      <div className="notice" lang="ja">
        <p>{settings?.unofficialNoticeJa || DEFAULT_NOTICE_JA}</p>
      </div>
    ) : null}
    {lang !== 'ja' ? (
      <div className="notice" lang="en">
        <p>{settings?.unofficialNoticeEn || DEFAULT_NOTICE_EN}</p>
      </div>
    ) : null}
  </aside>
)
