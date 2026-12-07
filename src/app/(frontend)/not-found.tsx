import Link from 'next/link'

import { getDict } from '@/lib/lang'

import { PageBand } from './PageBand'

export default async function NotFound() {
  const { t } = await getDict()
  return (
    <>
      <PageBand>
        <p className="text-sm font-bold text-brown">404</p>
        <h1 className="page-title mt-2">{t.notFoundTitle}</h1>
      </PageBand>
      <div className="section section-paper text-center">
        <p className="text-sub">{t.notFoundBody}</p>
        <Link href="/" className="btn mt-8">
          {t.backHome}
        </Link>
      </div>
    </>
  )
}
