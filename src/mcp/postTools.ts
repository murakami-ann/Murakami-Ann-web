import { convertLexicalToMarkdown, editorConfigFactory } from '@payloadcms/richtext-lexical'
import type { SerializedEditorState } from '@payloadcms/richtext-lexical/lexical'
import type { PayloadRequest, Where } from 'payload'
import { z, type ZodRawShape } from 'zod'

import { hasRole } from '../access'
import { ownAuthorId } from '../collections/Posts'

/**
 * MCP（Muse などのAI）から記事を書くための道具。
 * - できるのは下書きの作成・更新と、読むことだけ。公開・削除はできない（公開は人が管理画面で押す）。
 * - 鍵（APIキー）を作ったスタッフとして動く。記事の権限（src/collections/Posts.ts）はそのまま効く。
 * - 本文は Markdown で受け渡しする（src/lib/markdown.ts で本文に変換）。
 */

type ToolResult = { content: { type: 'text'; text: string }[]; isError?: boolean }

type PostTool = {
  name: string
  description: string
  parameters: ZodRawShape
  handler: (args: Record<string, unknown>, req: PayloadRequest) => Promise<ToolResult>
}

const ok = (data: unknown): ToolResult => ({ content: [{ type: 'text', text: typeof data === 'string' ? data : JSON.stringify(data, null, 2) }] })
const fail = (message: string): ToolResult => ({ content: [{ type: 'text', text: message }], isError: true })

/** 例外を、AIが読める失敗の結果に変える（入力の誤りは、どの欄が悪いかまで返す） */
const guarded =
  (fn: (args: Record<string, unknown>, req: PayloadRequest) => Promise<ToolResult>) =>
  async (args: Record<string, unknown>, req: PayloadRequest) => {
    if (!hasRole(req.user, 'writer', 'owner')) return fail('この鍵の持ち主は、記事を書ける役割（書き手・サイト管理者）ではありません。')
    try {
      return await fn(args, req)
    } catch (err) {
      const e = err as { message?: string; data?: { errors?: { path?: string; message?: string }[] } }
      const details = e.data?.errors?.map((x) => `${x.path}: ${x.message}`).join(' / ')
      return fail(`失敗しました: ${e.message ?? String(err)}${details ? `（${details}）` : ''}`)
    }
  }

const as = (req: PayloadRequest) => ({ req, user: req.user, overrideAccess: false })

const findCategoryId = async (req: PayloadRequest, slug: string) => {
  const res = await req.payload.find({ collection: 'categories', where: { slug: { equals: slug } }, limit: 1, depth: 0, ...as(req) })
  if (!res.docs[0]) throw new Error(`カテゴリ「${slug}」はありません。list_categories で slug を確かめてください。`)
  return res.docs[0].id
}

/** 本文に画像が入っているか（Markdownで置き換えると消える） */
const hasImages = (content: unknown) => JSON.stringify(content ?? {}).includes('"type":"upload"')

const toMarkdown = async (req: PayloadRequest, content: unknown) =>
  content
    ? convertLexicalToMarkdown({ data: content as SerializedEditorState, editorConfig: await editorConfigFactory.default({ config: req.payload.config }) })
    : ''

const sourceSchema = z.object({
  title: z.string().min(1).max(300).describe('資料名'),
  url: z.string().url().optional().describe('資料のURL（公開資料だけ）'),
  checkedAt: z.string().date().optional().describe('この資料を確認した日（YYYY-MM-DD）'),
})

const editableFields = {
  title: z.string().min(1).max(200).describe('タイトル。「教育」「講座」「訓練」「管制官が教える」は使わない'),
  markdown: z.string().min(1).max(200_000).describe('本文（Markdown）。見出しは ## から。画像は使えない'),
  excerpt: z.string().max(200).optional().describe('一覧に出る説明（200字以内）'),
  language: z.enum(['ja', 'en']).optional().describe('記事の言語。既定は ja'),
  visibility: z.enum(['public', 'members']).optional().describe('public=誰でも読める、members=会員限定。既定は public'),
  checkedAt: z.string().date().optional().describe('記事の内容を公開資料と照らし合わせた日（YYYY-MM-DD）'),
  sources: z.array(sourceSchema).max(30).optional().describe('出典（公開資料だけ）。渡すと出典の一覧を置き換える'),
}

/** 入力を記事のデータに直す（渡された欄だけ） */
const toPostData = async (req: PayloadRequest, a: Record<string, unknown>) => {
  const data: Record<string, unknown> = {}
  for (const k of ['title', 'markdown', 'excerpt', 'language', 'visibility', 'checkedAt', 'sources', 'slug'] as const) {
    if (a[k] !== undefined) data[k] = a[k]
  }
  if (typeof a.category === 'string') data.category = await findCategoryId(req, a.category)
  return data
}

const summary = (p: { id: number | string; title?: string; slug?: string; _status?: string | null }) => ({
  id: p.id,
  title: p.title,
  slug: p.slug,
  status: p._status === 'published' ? '公開中（変更は下書きとして保存される）' : '下書き',
  preview: `/preview/posts/${p.id}`,
  edit: `/admin/collections/posts/${p.id}`,
})

export const postTools: PostTool[] = [
  {
    name: 'list_categories',
    description: '記事のカテゴリの一覧（slug・名前・親カテゴリ）。記事を作るときは、ここの slug を category に渡す。',
    parameters: {},
    handler: guarded(async (_a, req) => {
      const res = await req.payload.find({ collection: 'categories', limit: 200, depth: 0, sort: 'order', pagination: false, ...as(req) })
      const bySlug = new Map(res.docs.map((c) => [c.id, c.slug]))
      return ok(
        res.docs.map((c) => ({
          slug: c.slug,
          name: c.name,
          nameEn: c.nameEn ?? undefined,
          parent: typeof c.parent === 'object' && c.parent ? c.parent.slug : c.parent ? bySlug.get(c.parent) : undefined,
        })),
      )
    }),
  },
  {
    name: 'list_posts',
    description: '記事の一覧（新しく更新した順）。mine=true（既定）なら、この鍵で編集できる記事だけ。下書きも含む。',
    parameters: {
      mine: z.boolean().optional().describe('自分が編集できる記事だけにする（既定 true）'),
      search: z.string().max(100).optional().describe('タイトルに含まれる語'),
      limit: z.number().int().min(1).max(50).optional().describe('件数（既定 20）'),
    },
    handler: guarded(async (a, req) => {
      const and: Where[] = []
      if (a.mine !== false && hasRole(req.user, 'owner')) {
        const mine = ownAuthorId(req.user)
        and.push(mine ? { or: [{ author: { equals: mine } }, { author: { exists: false } }] } : { author: { exists: false } })
      }
      if (typeof a.search === 'string' && a.search.trim()) and.push({ title: { like: a.search.trim() } })
      const res = await req.payload.find({
        collection: 'posts',
        where: and.length ? { and } : undefined,
        sort: '-updatedAt',
        limit: typeof a.limit === 'number' ? a.limit : 20,
        depth: 0,
        draft: true,
        select: { title: true, slug: true, _status: true, updatedAt: true },
        ...as(req),
      })
      return ok(res.docs.map((p) => ({ ...summary(p), updatedAt: p.updatedAt })))
    }),
  },
  {
    name: 'get_post',
    description: '記事を1本読む。本文は Markdown で返す（画像は含まれない）。下書きがあれば下書きの内容。',
    parameters: { id: z.number().int().positive().describe('記事のID（list_posts の id）') },
    handler: guarded(async (a, req) => {
      const p = await req.payload.findByID({ collection: 'posts', id: a.id as number, depth: 1, draft: true, ...as(req) })
      const category = typeof p.category === 'object' ? p.category : null
      const author = typeof p.author === 'object' ? p.author : null
      return ok({
        ...summary(p),
        category: category?.slug,
        author: author?.penName ?? null,
        language: p.language,
        visibility: p.visibility,
        excerpt: p.excerpt ?? '',
        checkedAt: p.checkedAt ? p.checkedAt.slice(0, 10) : null,
        sources: (p.sources ?? []).map((s) => ({ title: s.title, url: s.url ?? undefined, checkedAt: s.checkedAt?.slice(0, 10) })),
        hasImages: hasImages(p.content),
        markdown: await toMarkdown(req, p.content),
      })
    }),
  },
  {
    name: 'create_draft',
    description:
      '記事の下書きを作る（公開はしない。公開は人が管理画面で行う）。著者は鍵の持ち主のペンネームになる。作ったあと preview のURLで見た目を確かめられる。',
    parameters: {
      ...editableFields,
      slug: z.string().regex(/^[a-z0-9-]+$/).max(100).describe('URL用の名前（英小文字・数字・ハイフン）。公開後は変えない'),
      category: z.string().describe('カテゴリの slug（list_categories で確かめる）'),
    },
    handler: guarded(async (a, req) => {
      const doc = await req.payload.create({
        collection: 'posts',
        data: { ...(await toPostData(req, a)), _status: 'draft', imagesReviewed: false } as never,
        draft: true,
        depth: 0,
        ...as(req),
      })
      return ok({ message: '下書きを作りました。公開前に、管理画面で内容と「画像と本文の確認」を人が確かめてください。', ...summary(doc) })
    }),
  },
  {
    name: 'update_draft',
    description:
      '記事を下書きとして更新する（公開はしない）。渡した欄だけ変わる。markdown を渡すと本文が置き換わる。公開中の記事でも、公開中の内容は変わらず、新しい下書きとして保存される。',
    parameters: {
      id: z.number().int().positive().describe('記事のID'),
      ...Object.fromEntries(Object.entries(editableFields).map(([k, v]) => [k, v.optional()])),
      category: z.string().optional().describe('カテゴリの slug'),
      replaceImages: z
        .boolean()
        .optional()
        .describe('本文に画像がある記事で markdown を渡すとき true にする（画像は消える）。既定 false では、画像のある本文は置き換えない'),
    },
    handler: guarded(async (a, req) => {
      const id = a.id as number
      if (a.markdown !== undefined && a.replaceImages !== true) {
        const current = await req.payload.findByID({ collection: 'posts', id, depth: 0, draft: true, select: { content: true }, ...as(req) })
        if (hasImages(current.content)) {
          return fail('この記事の本文には画像があります。markdown で置き換えると画像が消えるので、変更しませんでした。消してよい場合は replaceImages: true を付けてください。')
        }
      }
      const doc = await req.payload.update({
        collection: 'posts',
        id,
        data: { ...(await toPostData(req, a)), _status: 'draft' } as never,
        draft: true,
        depth: 0,
        ...as(req),
      })
      return ok({ message: '下書きとして保存しました。公開は人が管理画面で行います。', ...summary(doc) })
    }),
  },
]
