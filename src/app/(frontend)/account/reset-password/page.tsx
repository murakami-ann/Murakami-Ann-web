import { Suspense } from 'react'

import { ResetPasswordForm } from '../AuthForms'
import { requireMembershipOpen } from '../guard'

export const metadata = { title: '新しいパスワード', robots: { index: false } }

export default function ResetPage() {
  requireMembershipOpen()
  return (
    <div className="wrap" style={{ maxWidth: 480 }}>
      <h1>新しいパスワード</h1>
      <Suspense>
        <ResetPasswordForm />
      </Suspense>
    </div>
  )
}
