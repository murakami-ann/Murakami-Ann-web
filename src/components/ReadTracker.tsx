'use client'

import { useEffect, useRef } from 'react'

/**
 * 読了の判定: 記事を10秒以上開く、または本文の半分までスクロールした時点で1回だけ送る。
 * 送るのは記事IDだけ。サーバー側で会員と記事の閲覧権限を確認して記録する。
 */
export const ReadTracker = ({ postId, targetId }: { postId: number; targetId: string }) => {
  const sent = useRef(false)
  useEffect(() => {
    const send = () => {
      if (sent.current) return
      sent.current = true
      void fetch('/api/members/reads', {
        method: 'POST',
        credentials: 'include',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ postId }),
      }).catch(() => {
        sent.current = false
      })
    }
    const timer = window.setTimeout(send, 10_000)
    const onScroll = () => {
      const el = document.getElementById(targetId)
      if (!el) return
      const rect = el.getBoundingClientRect()
      const half = rect.top + rect.height / 2
      if (half <= window.innerHeight) send()
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    onScroll()
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('scroll', onScroll)
    }
  }, [postId, targetId])
  return null
}
