import { Suspense } from 'react'

import { LoginForm } from '../AuthForms'
import { AuthShell } from '../AuthShell'
import { requireMembershipOpen } from '../guard'

export const metadata = { title: 'ログイン', robots: { index: false } }

export default function LoginPage() {
  requireMembershipOpen()
  return (
    <AuthShell title="ログイン">
      <Suspense>
        <LoginForm />
      </Suspense>
    </AuthShell>
  )
}
