import type { ReactNode } from 'react'

import { SkyArt } from '@/components/SkyArt'

/** 下層ページの見出し帯。トップのメインビジュアルを小さくしたもの */
export const PageBand = ({ children, lang }: { children: ReactNode; lang?: string }) => (
  <div className="page-band" lang={lang}>
    <SkyArt className="opacity-60" />
    <div className="container-wide relative py-10 sm:py-14">{children}</div>
  </div>
)
