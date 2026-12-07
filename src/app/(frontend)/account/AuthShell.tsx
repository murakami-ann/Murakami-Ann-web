import type { ReactNode } from 'react'

import { PageBand } from '../PageBand'

/** ログイン・登録などの短いフォーム画面の共通枠。灰色の段の上に白いカードを1枚置く */
export const AuthShell = ({ title, lead, children }: { title: string; lead?: ReactNode; children: ReactNode }) => (
  <div lang="ja" data-ja-only>
    <PageBand>
      <h1 className="page-title">{title}</h1>
      {lead ? <p className="mt-3 max-w-[36em] text-brown">{lead}</p> : null}
    </PageBand>
    <div className="section section-paper pt-10 sm:pt-14">
      <div className="mx-auto max-w-[520px] px-5">
        <div className="card p-6 sm:p-8">{children}</div>
      </div>
    </div>
  </div>
)
