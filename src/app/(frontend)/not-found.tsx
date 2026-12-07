import Link from 'next/link'

export default function NotFound() {
  return (
    <div className="mx-auto max-w-3xl px-4 pt-16 sm:px-6">
      <p className="eyebrow">404</p>
      <h1 className="mt-3 text-3xl font-semibold tracking-tight">ページが見つかりません</h1>
      <p className="mt-3 text-stone-600">URLが変わったか、記事が非公開になった可能性があります。</p>
      <Link href="/" className="btn mt-8">
        ホームへ戻る
      </Link>
    </div>
  )
}
