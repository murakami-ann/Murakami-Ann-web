import 'server-only'

import config from '@payload-config'
import { headers } from 'next/headers'
import { getPayload } from 'payload'
import { cache } from 'react'

import { activeMember, staffRole } from '../access'
import type { Member, User } from '../payload-types'

export const getPayloadClient = async () => getPayload({ config })

/** 現在のリクエストのログイン状態（1リクエストにつき1回だけ確認する） */
export const getViewer = cache(async () => {
  const payload = await getPayloadClient()
  const { user } = await payload.auth({ headers: await headers() })
  const member = user?.collection === 'members' ? (user as Member & { collection: 'members' }) : null
  return {
    payload,
    user,
    /** 有効な会員（利用停止中・段階0のときは null） */
    member: activeMember(user) ? member : null,
    /** ログインしているが利用停止中の会員 */
    suspendedMember: member && member.status === 'suspended' ? member : null,
    staff: user?.collection === 'users' ? (user as User) : null,
    staffRole: staffRole(user),
  }
})
