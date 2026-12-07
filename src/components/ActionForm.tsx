'use client'

import { useActionState, type ReactNode } from 'react'

export type ActionState = { ok?: boolean; message?: string } | null

export const FormMessage = ({ ok, children }: { ok?: boolean; children: ReactNode }) => (
  <p
    role="status"
    className={`flex items-start gap-2 rounded-md border px-3 py-2 text-sm ${
      ok ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-red-200 bg-red-50 text-red-800'
    }`}
  >
    <span aria-hidden className="font-mono">
      {ok ? '✓' : '!'}
    </span>
    <span>{children}</span>
  </p>
)

/** サーバーアクションの結果を表示する汎用フォーム。権限の確認はサーバー側で行う */
export const ActionForm = ({
  action,
  children,
  submitLabel,
  danger,
  quiet,
  resetOnSuccess = true,
}: {
  action: (prev: ActionState, form: FormData) => Promise<ActionState>
  children: ReactNode
  submitLabel: string
  danger?: boolean
  /** 一覧の中の小さな操作（削除など）用 */
  quiet?: boolean
  resetOnSuccess?: boolean
}) => {
  const [state, formAction, pending] = useActionState(action, null)
  const btn = danger ? 'btn-danger' : quiet ? 'btn-secondary' : 'btn'
  return (
    <form className="grid gap-4" action={formAction} key={resetOnSuccess && state?.ok ? state.message : undefined}>
      {children}
      <div>
        <button type="submit" disabled={pending} className={quiet ? `${btn} min-h-9 px-3 text-xs` : btn}>
          {pending ? '送信中…' : submitLabel}
        </button>
      </div>
      {state?.message ? <FormMessage ok={state.ok}>{state.message}</FormMessage> : null}
    </form>
  )
}
