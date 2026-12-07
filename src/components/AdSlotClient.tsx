'use client'

import { useEffect } from 'react'

declare global {
  interface Window {
    adsbygoogle?: unknown[]
  }
}

export const AdSlotClient = ({ client, slot }: { client: string; slot: string }) => {
  useEffect(() => {
    try {
      ;(window.adsbygoogle = window.adsbygoogle || []).push({})
    } catch {
      // 広告ブロッカー等で失敗しても本文には影響させない
    }
  }, [])
  return (
    <div className="my-12 min-h-[100px] text-center">
      <div className="mb-1 font-mono text-[0.6875rem] uppercase tracking-[0.14em] text-stone-400">広告</div>
      <ins
        className="adsbygoogle"
        style={{ display: 'block' }}
        data-ad-client={client}
        data-ad-slot={slot}
        data-ad-format="auto"
        data-full-width-responsive="true"
      />
    </div>
  )
}
