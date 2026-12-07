import { ForgotPasswordForm } from '../AuthForms'
import { requireMembershipOpen } from '../guard'

export const metadata = { title: 'パスワードの再設定', robots: { index: false } }

export default function ForgotPage() {
  requireMembershipOpen()
  return (
    <div className="wrap" style={{ maxWidth: 480 }}>
      <h1>パスワードの再設定</h1>
      <ForgotPasswordForm />
    </div>
  )
}
