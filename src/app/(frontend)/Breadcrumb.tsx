import Link from 'next/link'

/** パンくず（濃い帯の上に置く） */
export const Breadcrumb = ({ items }: { items: { href: string; label: string }[] }) => (
  <nav aria-label="パンくず" className="text-sm text-white/85" lang="ja">
    <ol className="flex flex-wrap items-center gap-x-2">
      {items.map((it, i) => (
        <li key={it.href} className="flex items-center gap-x-2">
          {i > 0 ? <span aria-hidden>›</span> : null}
          <Link href={it.href} className="inline-flex min-h-8 items-center underline-offset-4 hover:underline">
            {it.label}
          </Link>
        </li>
      ))}
    </ol>
  </nav>
)
