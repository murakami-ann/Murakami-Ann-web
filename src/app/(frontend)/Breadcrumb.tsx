import Link from 'next/link'

/** パンくず（クリームの帯の上に置く） */
export const Breadcrumb = ({
  items,
  label = 'パンくず',
  lang,
}: {
  items: { href: string; label: string; lang?: string }[]
  label?: string
  lang?: string
}) => (
  <nav aria-label={label} lang={lang} className="text-sm text-brown">
    <ol className="flex flex-wrap items-center gap-x-2">
      {items.map((it, i) => (
        <li key={it.href} className="flex items-center gap-x-2">
          {i > 0 ? <span aria-hidden>›</span> : null}
          <Link href={it.href} lang={it.lang} className="inline-flex min-h-8 items-center underline-offset-4 hover:underline">
            {it.label}
          </Link>
        </li>
      ))}
    </ol>
  </nav>
)
