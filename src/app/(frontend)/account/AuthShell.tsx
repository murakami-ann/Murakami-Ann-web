import type { ReactNode } from 'react'

/** ログイン・登録などの短いフォーム画面の共通枠。1画面1目的で、余計な要素を置かない */
export const AuthShell = ({ title, lead, children }: { title: string; lead?: ReactNode; children: ReactNode }) => (
  <div className="mx-auto max-w-6xl px-4 sm:px-8">
    <div className="max-w-[28rem] pt-14 sm:pt-20">
      <h1 className="page-title">{title}</h1>
      {lead ? <p className="mt-3 leading-relaxed text-muted">{lead}</p> : null}
      <div className="mt-8 border-t-4 border-ink pt-6">{children}</div>
    </div>
  </div>
)
