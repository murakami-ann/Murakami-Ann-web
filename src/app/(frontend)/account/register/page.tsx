import { RegisterForm } from '../AuthForms'
import { AuthShell } from '../AuthShell'
import { requireMembershipOpen } from '../guard'

export const metadata = { title: '会員登録', robots: { index: false } }

export default function RegisterPage() {
  requireMembershipOpen()
  return (
    <AuthShell eyebrow="Sign up" title="会員登録" lead="メールアドレスで登録すると、ブロンズ会員として会員限定記事を読めるようになり、誤り報告と情報提供ができます。費用はかかりません。">
      <RegisterForm turnstileSiteKey={process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY} />
    </AuthShell>
  )
}
