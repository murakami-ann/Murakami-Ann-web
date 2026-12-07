import Link from 'next/link'

export default function NotFound() {
  return (
    <div className="mx-auto max-w-6xl px-4 pt-20 sm:px-8">
      <p className="sign sign-location">404</p>
      <h1 className="page-title mt-6">ページが見つかりません</h1>
      <p className="lead mt-3">URLが変わったか、記事が非公開になった可能性があります。</p>
      <Link href="/" className="btn mt-8">
        ホームへ戻る
      </Link>
    </div>
  )
}
