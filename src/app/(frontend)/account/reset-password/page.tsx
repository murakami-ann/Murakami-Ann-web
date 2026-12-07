import { Suspense } from 'react'

import { ResetPasswordForm } from '../AuthForms'
import { AuthShell } from '../AuthShell'
import { requireMembershipOpen } from '../guard'

export const metadata = { title: '新しいパスワード', robots: { index: false } }

export default function ResetPage() {
  requireMembershipOpen()
  return (
    <AuthShell eyebrow="Password" title="新しいパスワード">
      <Suspense>
        <ResetPasswordForm />
      </Suspense>
    </AuthShell>
  )
}
