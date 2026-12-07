import Link from 'next/link'

import { PageBand } from './PageBand'

export default function NotFound() {
  return (
    <>
      <PageBand>
        <p className="text-sm font-bold text-amber">404</p>
        <h1 className="page-title mt-2">ページが見つかりません</h1>
      </PageBand>
      <div className="section section-mist text-center">
        <p className="text-sub">URLが変わったか、記事が非公開になった可能性があります。</p>
        <Link href="/" className="btn mt-8">
          トップページへ
        </Link>
      </div>
    </>
  )
}
