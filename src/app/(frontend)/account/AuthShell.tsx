import type { ReactNode } from 'react'

/** ログイン・登録などの短いフォーム画面の共通枠。1画面1目的（transient posture）で、余計な要素を置かない */
export const AuthShell = ({ eyebrow, title, lead, children }: { eyebrow: string; title: string; lead?: ReactNode; children: ReactNode }) => (
  <div className="mx-auto max-w-md px-4 pt-12 sm:pt-16">
    <p className="eyebrow">{eyebrow}</p>
    <h1 className="mt-3 text-3xl font-semibold tracking-tight">{title}</h1>
    {lead ? <p className="mt-3 leading-relaxed text-stone-600">{lead}</p> : null}
    <div className="card mt-8 p-5 sm:p-6">{children}</div>
  </div>
)
