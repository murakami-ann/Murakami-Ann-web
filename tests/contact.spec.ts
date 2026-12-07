import { describe, expect, it } from 'vitest'

import { contactMail, parseContact } from '@/lib/contact'

const form = (v: Record<string, string>) => {
  const f = new FormData()
  for (const [k, x] of Object.entries(v)) f.set(k, x)
  return f
}
const base = { name: '村上', email: 'Someone@Example.com', kind: 'site', message: 'サイトについての質問です。よろしくお願いします。', agree: 'on' }

describe('お問い合わせ', () => {
  it('正しい入力を受け付け、メールアドレスを小文字にそろえる', () => {
    const r = parseContact(form(base))
    expect(r.ok).toBe(true)
    if (r.ok) expect(r.value.email).toBe('someone@example.com')
  })

  it('メールアドレス・種類・本文の長さ・同意を検査する', () => {
    expect(parseContact(form({ ...base, email: 'no-at-mark' })).ok).toBe(false)
    expect(parseContact(form({ ...base, email: 'a@b.c\r\nBcc: x@y.z' })).ok).toBe(false)
    expect(parseContact(form({ ...base, kind: 'unknown' })).ok).toBe(false)
    expect(parseContact(form({ ...base, message: '短い' })).ok).toBe(false)
    expect(parseContact(form({ ...base, message: 'あ'.repeat(4001) })).ok).toBe(false)
    expect(parseContact(form({ ...base, agree: '' })).ok).toBe(false)
  })

  it('名前の改行を取り除き、メール本文のHTMLをエスケープする', () => {
    const r = parseContact(form({ ...base, name: 'a\r\nb', message: '<script>alert(1)</script> テストです' }))
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.value.name).toBe('a b')
    const m = contactMail(r.value)
    expect(m.html).not.toContain('<script>')
    expect(m.html).toContain('&lt;script&gt;')
    expect(m.subject).not.toMatch(/[\r\n]/)
  })
})
