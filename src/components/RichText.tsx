import type { SerializedEditorState } from '@payloadcms/richtext-lexical/lexical'
import {
  type JSXConvertersFunction,
  RichText as LexicalRichText,
} from '@payloadcms/richtext-lexical/react'

import { readBodyImage } from '@/lib/bodyImage'
import type { Media } from '@/payload-types'

/** 表示サイズごとに、読み込む画像（小さい表示なら小さいファイル）を選ぶ */
const pickSrc = (doc: Media, size: string) =>
  (size === 'small' || size === 'medium' ? doc.sizes?.card?.url : doc.sizes?.wide?.url) ||
  doc.url ||
  ''

const converters: JSXConvertersFunction = ({ defaultConverters }) => ({
  ...defaultConverters,
  upload: ({ node }) => {
    const doc = (node as { value?: unknown }).value
    if (!doc || typeof doc !== 'object') return null
    const media = doc as Media
    if (!media.mimeType?.startsWith('image')) {
      return (
        <a href={media.url ?? undefined} rel="noopener noreferrer">
          {media.filename}
        </a>
      )
    }
    const { size, align, caption } = readBodyImage((node as { fields?: unknown }).fields)
    return (
      <figure className={`rt-figure rt-size-${size} rt-align-${align}`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={pickSrc(media, size)}
          alt={media.alt ?? ''}
          width={media.width ?? undefined}
          height={media.height ?? undefined}
          loading="lazy"
          decoding="async"
        />
        {caption ? <figcaption>{caption}</figcaption> : null}
      </figure>
    )
  },
})

/** 本文の表示（Websiteテンプレートの RichText を簡略化して移植） */
export const RichText = ({ data, id }: { data: SerializedEditorState; id?: string }) => (
  <div className="prose-murakami" id={id}>
    <LexicalRichText data={data} converters={converters} />
  </div>
)
