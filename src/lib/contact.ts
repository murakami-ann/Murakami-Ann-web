import { SITE_NAME } from './env'

export const CONTACT_KINDS = {
  article: '記事の内容について（誤りのお知らせなど）',
  site: 'サイト・会員機能について',
  privacy: '個人情報の開示・訂正・削除の請求',
  other: 'その他',
} as const
export type ContactKind = keyof typeof CONTACT_KINDS

export type ContactInput = { name: string; email: string; kind: ContactKind; message: string }

const EMAIL_RE = /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/

/** フォームの値を検査して整える。問題があればエラーメッセージを返す */
export const parseContact = (f: FormData): { ok: true; value: ContactInput } | { ok: false; message: string } => {
  const get = (k: string) => String(f.get(k) ?? '').trim()
  // 改行を含む件名・ヘッダーへの差し込みを防ぐため、1行の項目は改行を取り除く
  const name = get('name').replace(/[\r\n]+/g, ' ').slice(0, 50)
  const email = get('email').replace(/[\r\n]+/g, '').toLowerCase()
  const kind = get('kind') as ContactKind
  const message = get('message').replace(/\r\n?/g, '\n')
  if (!EMAIL_RE.test(email) || email.length > 254) return { ok: false, message: 'メールアドレスの形式が正しくありません。' }
  if (!(kind in CONTACT_KINDS)) return { ok: false, message: 'お問い合わせの種類を選んでください。' }
  if (message.length < 10) return { ok: false, message: 'お問い合わせ内容は10文字以上で書いてください。' }
  if (message.length > 4000) return { ok: false, message: 'お問い合わせ内容は4000文字以内にしてください。' }
  if (f.get('agree') !== 'on') return { ok: false, message: 'プライバシーポリシーへの同意が必要です。' }
  return { ok: true, value: { name, email, kind, message } }
}

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)

/** 運営者に届くメール。返信はそのまま問い合わせた人に届く（Reply-To） */
export const contactMail = (v: ContactInput, sentAt = new Date()) => {
  const when = sentAt.toLocaleString('ja-JP', { timeZone: 'Asia/Tokyo' })
  const kind = CONTACT_KINDS[v.kind]
  const subject = `【${SITE_NAME}】お問い合わせ: ${kind}`
  const rows: [string, string][] = [
    ['種類', kind],
    ['お名前', v.name || '（未記入）'],
    ['メールアドレス', v.email],
    ['送信日時（日本時間）', when],
  ]
  const text = `${rows.map(([k, x]) => `${k}: ${x}`).join('\n')}\n\n${v.message}\n\n---\nこのメールに返信すると、問い合わせた方に届きます。`
  const html = `<!doctype html><html lang="ja"><body style="font-family:sans-serif;line-height:1.7;color:#2b2118">
<p>${esc(SITE_NAME)} のお問い合わせフォームから送信されました。</p>
<table style="border-collapse:collapse">${rows
    .map(([k, x]) => `<tr><th style="text-align:left;padding:4px 12px 4px 0;color:#6a5d50">${esc(k)}</th><td>${esc(x)}</td></tr>`)
    .join('')}</table>
<div style="margin-top:16px;padding:12px 16px;background:#faf4e4;border-radius:8px;white-space:pre-wrap">${esc(v.message)}</div>
<p style="font-size:12px;color:#6a5d50">このメールに返信すると、問い合わせた方に届きます。</p>
</body></html>`
  return { subject, text, html }
}
