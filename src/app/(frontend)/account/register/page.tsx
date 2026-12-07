import { RegisterForm } from '../AuthForms'
import { requireMembershipOpen } from '../guard'

export const metadata = { title: '会員登録', robots: { index: false } }

export default function RegisterPage() {
  requireMembershipOpen()
  return (
    <div className="wrap" style={{ maxWidth: 560 }}>
      <h1>会員登録</h1>
      <p>
        メールアドレスで登録すると、ブロンズ会員として会員限定記事を読めるようになり、誤り報告と情報提供ができます。費用はかかりません。
      </p>
      <RegisterForm turnstileSiteKey={process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY} />
    </div>
  )
}
