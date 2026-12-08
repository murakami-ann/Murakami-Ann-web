import { ForgotPasswordForm } from '../AuthForms'
import { AuthShell } from '../AuthShell'
import { requireMembershipOpen } from '../guard'

export const metadata = { title: 'パスワードの再設定', robots: { index: false } }

export default function ForgotPage() {
  requireMembershipOpen()
  return (
    <AuthShell title="パスワードの再設定" lead="登録したメールアドレスに、再設定用のリンクを送ります。">
      <ForgotPasswordForm turnstileSiteKey={process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY} />
    </AuthShell>
  )
}
