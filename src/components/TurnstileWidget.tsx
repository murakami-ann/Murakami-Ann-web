'use client'

import Script from 'next/script'
import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef } from 'react'

type TurnstileApi = {
  render: (el: HTMLElement, opts: Record<string, unknown>) => string
  reset: (id: string) => void
  remove: (id: string) => void
}

declare global {
  interface Window {
    turnstile?: TurnstileApi
  }
}

export type TurnstileHandle = { reset: () => void }

/**
 * Turnstile のウィジェットを明示的に描画する。
 * トークンはフォームの中の hidden 入力（cf-turnstile-response）に入る。
 * トークンは1回しか使えないので、送信が終わってページに残るときは reset() で作り直す。
 */
export const TurnstileWidget = forwardRef<TurnstileHandle, { siteKey: string; action: string }>(function TurnstileWidget(
  { siteKey, action },
  ref,
) {
  const box = useRef<HTMLDivElement>(null)
  const widgetId = useRef<string | null>(null)

  const render = useCallback(() => {
    if (!box.current || !window.turnstile || widgetId.current) return
    widgetId.current = window.turnstile.render(box.current, { sitekey: siteKey, action, language: 'ja' })
  }, [siteKey, action])

  useEffect(() => {
    render()
    return () => {
      if (widgetId.current) window.turnstile?.remove(widgetId.current)
      widgetId.current = null
    }
  }, [render])

  useImperativeHandle(ref, () => ({
    reset: () => {
      if (widgetId.current) window.turnstile?.reset(widgetId.current)
    },
  }))

  return (
    <>
      <Script src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit" strategy="afterInteractive" onReady={render} />
      <div ref={box} />
    </>
  )
})
