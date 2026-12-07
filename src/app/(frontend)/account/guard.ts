import { notFound } from 'next/navigation'

import { getMembershipStage } from '@/lib/env'

/** 会員制度が段階0のあいだは、会員用ページ自体を出さない */
export const requireMembershipOpen = () => {
  if (getMembershipStage() < 1) notFound()
}
