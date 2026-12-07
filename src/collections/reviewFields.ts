import type { Field, FieldAccess } from 'payload'

import { hasRole, type StaffRole } from '../access'

export const reviewerOnly =
  (...roles: StaffRole[]): FieldAccess =>
  ({ req }) =>
    hasRole(req.user, ...roles)

/** 審査結果の項目（状態・理由・審査者・日時）。審査者以外は変更できない */
export const reviewFields = (
  roles: StaffRole[],
  statusOptions: { label: string; value: string }[],
): Field[] => [
  {
    name: 'status',
    label: '状態',
    type: 'select',
    required: true,
    defaultValue: 'pending',
    options: statusOptions,
    index: true,
    access: { create: reviewerOnly(...roles), update: reviewerOnly(...roles) },
  },
  {
    name: 'reviewReason',
    label: '理由（本人に表示）',
    type: 'textarea',
    access: { create: reviewerOnly(...roles), update: reviewerOnly(...roles) },
  },
  {
    name: 'reviewedBy',
    label: '審査したスタッフ',
    type: 'relationship',
    relationTo: 'users',
    admin: { readOnly: true },
    access: { read: reviewerOnly('owner', ...roles), create: () => false, update: () => false },
  },
  {
    name: 'reviewedAt',
    label: '審査日時',
    type: 'date',
    admin: { readOnly: true },
    access: { create: () => false, update: () => false },
  },
]

/** 状態が変わったときに審査者と日時を記録する（beforeChange） */
export const stampReviewer = ({
  data,
  originalDoc,
  req,
}: {
  data: Record<string, unknown>
  originalDoc?: Record<string, unknown>
  req: { user?: { collection?: string; id: number | string } | null }
}) => {
  if (originalDoc && data.status && data.status !== originalDoc.status && req.user?.collection === 'users') {
    data.reviewedBy = req.user.id
    data.reviewedAt = new Date().toISOString()
  }
  return data
}

export const memberField = (readRoles: StaffRole[]): Field => ({
  name: 'member',
  label: '会員',
  type: 'relationship',
  relationTo: 'members',
  index: true,
  admin: { readOnly: true },
  access: {
    read: ({ req, doc }) => {
      if (hasRole(req.user, ...readRoles)) return true
      const m = doc?.member
      const id = typeof m === 'object' && m ? m.id : m
      return req.user?.collection === 'members' && id != null && String(id) === String(req.user.id)
    },
    update: () => false,
  },
})
