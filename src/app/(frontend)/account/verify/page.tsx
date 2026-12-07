import { Suspense } from 'react'

import { VerifyEmail } from '../AuthForms'
import { AuthShell } from '../AuthShell'
import { requireMembershipOpen } from '../guard'

export const metadata = { title: 'メールアドレスの確認', robots: { index: false } }

export default function VerifyPage() {
  requireMembershipOpen()
  return (
    <AuthShell title="メールアドレスの確認">
      <Suspense>
        <VerifyEmail />
      </Suspense>
    </AuthShell>
  )
}
