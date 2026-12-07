import { RichText as LexicalRichText } from '@payloadcms/richtext-lexical/react'
import type { SerializedEditorState } from '@payloadcms/richtext-lexical/lexical'

/** 本文の表示（Websiteテンプレートの RichText を簡略化して移植） */
export const RichText = ({ data, id }: { data: SerializedEditorState; id?: string }) => (
  <div className="prose-murakami" id={id}>
    <LexicalRichText data={data} />
  </div>
)
