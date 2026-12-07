import { Suspense } from 'react'

import { VerifyEmail } from '../AuthForms'
import { requireMembershipOpen } from '../guard'

export const metadata = { title: 'メールアドレスの確認', robots: { index: false } }

export default function VerifyPage() {
  requireMembershipOpen()
  return (
    <div className="wrap" style={{ maxWidth: 480 }}>
      <h1>メールアドレスの確認</h1>
      <Suspense>
        <VerifyEmail />
      </Suspense>
    </div>
  )
}
