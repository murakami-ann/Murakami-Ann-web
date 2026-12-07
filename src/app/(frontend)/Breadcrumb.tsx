import Link from 'next/link'

/** パンくず。区切りは「›」ではなく細い斜線 */
export const Breadcrumb = ({ items }: { items: { href: string; label: string }[] }) => (
  <nav aria-label="パンくず" className="pt-8 text-sm text-muted" lang="ja">
    <ol className="flex flex-wrap items-center gap-x-2">
      {items.map((it, i) => (
        <li key={it.href} className="flex items-center gap-x-2">
          {i > 0 ? <span aria-hidden className="text-rule">/</span> : null}
          <Link href={it.href} className="link inline-flex min-h-8 items-center">
            {it.label}
          </Link>
        </li>
      ))}
    </ol>
  </nav>
)
