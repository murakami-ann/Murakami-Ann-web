import { renderToStaticMarkup } from 'react-dom/server'
import { beforeAll, describe, expect, it } from 'vitest'

import { RichText } from '@/components/RichText'
import { readBodyImage } from '@/lib/bodyImage'
import { Posts } from '@/collections/Posts'

import { type Actor, createCategory, createStaff, getTestPayload } from './helpers/fixtures'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
let payload: any
let writer: Actor
let categoryId: number
let seq = 0

const as = (user: Actor) => ({ overrideAccess: false, user: user as never })
const slug = () => `md-${Date.now().toString(36)}-${seq++}`

const MD = `## 用語の整理

**ATIS** と *SID* の話。

- 1つ目
- 2つ目

1. 手順A
2. 手順B

> 個人の観察

[AIP Japan](https://aisjapan.mlit.go.jp/)
`

/** Lexical の本文から、種類ごとの節を集める */
const nodeTypes = (content: { root: { children: { type: string; tag?: string }[] } }) =>
  content.root.children.map((n) => (n.tag ? `${n.type}:${n.tag}` : n.type))

describe('記事の書きやすさ', () => {
  beforeAll(async () => {
    payload = await getTestPayload()
    writer = await createStaff(payload, 'writer')
    categoryId = (await createCategory(payload)).id
  })

  it('Markdown欄に貼ると、本文が空でも保存でき、本文に変換される（Markdown自体は保存しない）', async () => {
    const doc = await payload.create({
      collection: 'posts',
      data: { title: 'Markdownの記事', slug: slug(), category: categoryId, markdown: MD },
      draft: true,
      ...as(writer),
    })
    expect(nodeTypes(doc.content)).toEqual(['heading:h2', 'paragraph', 'list:ul', 'list:ol', 'quote', 'paragraph'])
    const json = JSON.stringify(doc.content)
    expect(json).toContain('ATIS')
    expect(json).toContain('https://aisjapan.mlit.go.jp/')
    expect(doc.markdown).toBeUndefined()

    const again = await payload.findByID({ collection: 'posts', id: doc.id, draft: true, depth: 0, overrideAccess: true })
    expect(again.markdown).toBeUndefined()
  })

  it('既存の記事も、Markdownを貼って保存すると本文が置き換わる', async () => {
    const doc = await payload.create({
      collection: 'posts',
      data: { title: '置き換え', slug: slug(), category: categoryId, markdown: '最初の本文' },
      draft: true,
      ...as(writer),
    })
    const updated = await payload.update({
      collection: 'posts',
      id: doc.id,
      data: { markdown: '## 新しい見出し\n\n新しい本文' },
      draft: true,
      ...as(writer),
    })
    expect(nodeTypes(updated.content)).toEqual(['heading:h2', 'paragraph'])
    expect(JSON.stringify(updated.content)).not.toContain('最初の本文')
  })

  it('本文もMarkdownも空なら保存できない', async () => {
    await expect(
      payload.create({
        collection: 'posts',
        data: { title: '空', slug: slug(), category: categoryId, markdown: '   ' },
        ...as(writer),
      }),
    ).rejects.toThrow()
  })

  it('本文の画像は、選んだサイズと配置で表示する（未設定は幅いっぱい・中央）', () => {
    expect(readBodyImage(undefined)).toEqual({ size: 'full', align: 'center', caption: '' })
    expect(readBodyImage({ size: 'small', align: 'left', caption: ' 図1 ' })).toEqual({ size: 'small', align: 'left', caption: '図1' })
    // 大きい画像は回り込ませない。知らない値は既定値に寄せる
    expect(readBodyImage({ size: 'large', align: 'right' }).align).toBe('center')
    expect(readBodyImage({ size: 'huge', align: 'top' })).toEqual({ size: 'full', align: 'center', caption: '' })

    const media = {
      id: 1,
      alt: '計器の画面',
      url: '/media/a.png',
      mimeType: 'image/png',
      width: 1600,
      height: 900,
      sizes: { card: { url: '/media/a-640.webp' }, wide: { url: '/media/a-1440.webp' } },
    }
    const upload = (fields?: object) => ({
      type: 'upload',
      version: 3,
      format: '',
      id: 'x',
      relationTo: 'media',
      value: media,
      fields,
    })
    const html = renderToStaticMarkup(
      RichText({
        data: {
          root: { type: 'root', format: '', indent: 0, version: 1, direction: null, children: [upload({ size: 'medium', align: 'right', caption: '図1' }), upload()] },
        } as never,
      }),
    )
    expect(html).toContain('class="rt-figure rt-size-medium rt-align-right"')
    expect(html).toContain('src="/media/a-640.webp"')
    expect(html).toContain('<figcaption>図1</figcaption>')
    expect(html).toContain('class="rt-figure rt-size-full rt-align-center"')
    expect(html).toContain('src="/media/a-1440.webp"')
    expect(html).toContain('alt="計器の画面"')
  })

  it('本文の見出し1〜6に、それぞれの見た目を付ける（見出し1は h2 として出す）', () => {
    const heading = (tag: string) => ({
      type: 'heading',
      tag,
      version: 1,
      format: '',
      indent: 0,
      direction: null,
      children: [{ type: 'text', text: tag, format: 0, style: '', mode: 'normal', detail: 0, version: 1 }],
    })
    const html = renderToStaticMarkup(
      RichText({
        data: { root: { type: 'root', format: '', indent: 0, version: 1, direction: null, children: ['h1', 'h2', 'h3', 'h4', 'h5', 'h6'].map(heading) } } as never,
      }),
    )
    expect(html).not.toContain('<h1')
    expect(html).toContain('<h2 class="rt-h1">h1</h2>')
    for (const t of ['h2', 'h3', 'h4', 'h5', 'h6']) expect(html).toContain(`<${t} class="rt-${t}">${t}</${t}>`)
  })

  it('記事一覧はカテゴリでグループ化でき、編集画面からプレビューを開ける', () => {
    expect(Posts.admin?.groupBy).toBe(true)
    const preview = Posts.admin?.preview as (doc: Record<string, unknown>) => string | null
    expect(preview({ id: 12 })).toBe('/preview/posts/12')
    expect(preview({})).toBeNull()
  })
})
