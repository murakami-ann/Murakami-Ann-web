import { Suspense } from 'react'

import { LoginForm } from '../AuthForms'
import { requireMembershipOpen } from '../guard'

export const metadata = { title: 'ログイン', robots: { index: false } }

export default function LoginPage() {
  requireMembershipOpen()
  return (
    <div className="wrap" style={{ maxWidth: 480 }}>
      <h1>ログイン</h1>
      <Suspense>
        <LoginForm />
      </Suspense>
    </div>
  )
}
