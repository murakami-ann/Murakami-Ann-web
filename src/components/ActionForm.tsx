'use client'

import { useActionState, type ReactNode } from 'react'

export type ActionState = { ok?: boolean; message?: string } | null

/** サーバーアクションの結果を表示する汎用フォーム。権限の確認はサーバー側で行う */
export const ActionForm = ({
  action,
  children,
  submitLabel,
  danger,
  resetOnSuccess = true,
}: {
  action: (prev: ActionState, form: FormData) => Promise<ActionState>
  children: ReactNode
  submitLabel: string
  danger?: boolean
  resetOnSuccess?: boolean
}) => {
  const [state, formAction, pending] = useActionState(action, null)
  return (
    <form
      className="stack"
      action={formAction}
      key={resetOnSuccess && state?.ok ? state.message : undefined}
    >
      {children}
      <div>
        <button type="submit" disabled={pending} className={danger ? 'danger' : undefined}>
          {pending ? '送信中…' : submitLabel}
        </button>
      </div>
      {state?.message ? (
        <p className={`form-msg ${state.ok ? 'ok' : 'error'}`} role="status">
          {state.message}
        </p>
      ) : null}
    </form>
  )
}
