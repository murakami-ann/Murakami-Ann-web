import Script from 'next/script'

import { AdSlotClient } from './AdSlotClient'

const client = process.env.NEXT_PUBLIC_ADSENSE_CLIENT // 例: ca-pub-0000000000000000

/** AdSenseの読み込み。審査・承認は開示管理者のアカウントで行う。未設定なら何も出さない */
export const AdSenseScript = () =>
  client ? (
    <Script
      id="adsbygoogle-init"
      async
      strategy="afterInteractive"
      crossOrigin="anonymous"
      src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${client}`}
    />
  ) : null

/** 手動で置く広告枠。スロットIDが無ければ何も出さない（自動広告だけでも運用できる） */
export const AdSlot = ({ slot }: { slot?: string }) =>
  client && slot ? <AdSlotClient client={client} slot={slot} /> : null
