import { AuthShell } from '../account/AuthShell'
import { ContactForm } from './ContactForm'

export const metadata = { title: 'お問い合わせ' }

export default function ContactPage() {
  return (
    <AuthShell
      title="お問い合わせ"
      lead="サイトや記事についてのご連絡は、こちらのフォームからお送りください。内容は運営者のメールアドレスに届きます。記事の誤りは、会員の方は記事ページの「誤り報告」からも送れます。"
    >
      <ContactForm turnstileSiteKey={process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY} />
    </AuthShell>
  )
}
