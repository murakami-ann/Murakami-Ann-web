import { createLocalReq, type Endpoint, type Payload } from 'payload'
import { beforeAll, describe, expect, it } from 'vitest'

import { type Actor, createCategory, createStaff, getTestPayload } from './helpers/fixtures'

let payload: Payload
let endpoint: Endpoint
let writer: Actor, owner: Actor, moderator: Actor
let writerKey: string, ownerKey: string, moderatorKey: string
let categorySlug: string
let seq = 0

const newKey = async (user: Actor) => {
  const key = `test-${Date.now().toString(36)}-${seq++}-${'k'.repeat(24)}`
  await payload.create({
    collection: 'payload-mcp-api-keys',
    data: { user: user.id, label: 'テスト', enableAPIKey: true, apiKey: key } as never,
    overrideAccess: true,
  })
  return key
}

/** MCP の入口に JSON-RPC を1つ送り、結果を返す（応答は JSON か SSE のどちらか） */
const rpc = async (key: string | null, method: string, params?: object) => {
  const req = await createLocalReq({}, payload)
  const body = JSON.stringify({ jsonrpc: '2.0', id: ++seq, method, params })
  Object.assign(req, {
    url: 'http://localhost/api/mcp',
    method: 'POST',
    body: new Blob([body]).stream(),
    headers: new Headers({
      'content-type': 'application/json',
      accept: 'application/json, text/event-stream',
      ...(key ? { authorization: `Bearer ${key}` } : {}),
    }),
  })
  const res = await endpoint.handler(req)
  const text = await res.text()
  const json = text.trimStart().startsWith('{') ? text : text.split('\n').find((l) => l.startsWith('data: '))!.slice(6)
  return JSON.parse(json) as { result?: Record<string, unknown>; error?: { message: string } }
}

const callTool = async (key: string, name: string, args: object = {}) => {
  const r = await rpc(key, 'tools/call', { name, arguments: args })
  const result = r.result as { content: { text: string }[]; isError?: boolean }
  const text = result.content.map((c) => c.text).join('\n')
  let data: Record<string, unknown> | unknown[] | null = null
  try {
    data = JSON.parse(text)
  } catch {
    /* 文字だけの結果 */
  }
  return { isError: result.isError === true, text, data: data as Record<string, unknown> }
}

const uniqSlug = () => `mcp-${Date.now().toString(36)}-${seq++}`

describe('リモートMCP（記事の下書き）', () => {
  beforeAll(async () => {
    payload = await getTestPayload()
    endpoint = payload.config.endpoints.find((e) => e.path === '/mcp' && e.method === 'post')!
    ;[writer, owner, moderator] = await Promise.all([createStaff(payload, 'writer'), createStaff(payload, 'owner'), createStaff(payload, 'moderator')])
    ;[writerKey, ownerKey, moderatorKey] = await Promise.all([newKey(writer), newKey(owner), newKey(moderator)])
    categorySlug = (await createCategory(payload)).slug as string
  })

  it('鍵がない・違う鍵・記事を書けない役割の鍵は断る', async () => {
    await expect(rpc(null, 'tools/list')).rejects.toThrow()
    await expect(rpc('wrong-key', 'tools/list')).rejects.toThrow()
    await expect(rpc(moderatorKey, 'tools/list')).rejects.toThrow()
  })

  it('initialize と tools/list に答え、出す道具は5つだけ（公開・削除の道具はない）', async () => {
    const init = await rpc(writerKey, 'initialize', {
      protocolVersion: '2025-06-18',
      capabilities: {},
      clientInfo: { name: 'test', version: '1' },
    })
    expect((init.result?.serverInfo as { name: string }).name).toBe('murakami-ann')

    const list = await rpc(writerKey, 'tools/list')
    const tools = list.result?.tools as { name: string; inputSchema: { properties?: object } }[]
    expect(tools.map((t) => t.name).sort()).toEqual(['create_draft', 'get_post', 'list_categories', 'list_posts', 'update_draft'])
    expect(tools.find((t) => t.name === 'create_draft')!.inputSchema.properties).toHaveProperty('markdown')
  })

  it('書き手は下書きを作れ、本文はMarkdownから変換され、公開はされない', async () => {
    const cats = await callTool(writerKey, 'list_categories')
    expect(JSON.stringify(cats.data)).toContain(categorySlug)

    const slug = uniqSlug()
    const created = await callTool(writerKey, 'create_draft', {
      title: 'MCPの下書き',
      slug,
      category: categorySlug,
      markdown: '## 見出し\n\n本文です。',
      sources: [{ title: 'AIP Japan', url: 'https://aisjapan.mlit.go.jp/' }],
    })
    expect(created.isError, created.text).toBe(false)
    const id = created.data.id as number

    const doc = await payload.findByID({ collection: 'posts', id, draft: true, depth: 0, overrideAccess: true })
    expect(doc._status).toBe('draft')
    const writerAuthor = writer.author as number | { id: number }
    expect(doc.author).toBe(typeof writerAuthor === 'object' ? writerAuthor.id : writerAuthor)
    expect(doc.imagesReviewed).toBe(false)
    expect(JSON.stringify(doc.content)).toContain('"tag":"h2"')

    const read = await callTool(writerKey, 'get_post', { id })
    expect(read.data.markdown).toContain('## 見出し')
    expect(read.data.category).toBe(categorySlug)
  })

  it('公開中の記事を更新しても、公開中の内容は変わらず下書きとして保存される', async () => {
    const created = await callTool(writerKey, 'create_draft', { title: '公開記事', slug: uniqSlug(), category: categorySlug, markdown: '公開版の本文' })
    const id = created.data.id as number
    await payload.update({ collection: 'posts', id, data: { _status: 'published', checkedAt: '2026-12-01' }, overrideAccess: true })

    const updated = await callTool(writerKey, 'update_draft', { id, markdown: '下書きの本文' })
    expect(updated.isError, updated.text).toBe(false)

    const live = await payload.findByID({ collection: 'posts', id, depth: 0, overrideAccess: true })
    expect(live._status).toBe('published')
    expect(JSON.stringify(live.content)).toContain('公開版の本文')
    const draft = await payload.findByID({ collection: 'posts', id, draft: true, depth: 0, overrideAccess: true })
    expect(JSON.stringify(draft.content)).toContain('下書きの本文')
  })

  it('画像のある本文は、replaceImages なしでは置き換えない', async () => {
    const media = await payload.find({ collection: 'media', limit: 1, overrideAccess: true })
    const created = await callTool(writerKey, 'create_draft', { title: '画像あり', slug: uniqSlug(), category: categorySlug, markdown: '本文' })
    const id = created.data.id as number
    // 本文に画像の節を入れる（下書きの保存は、画像が実在するかを確かめない）
    const doc = await payload.findByID({ collection: 'posts', id, draft: true, depth: 0, overrideAccess: true })
    const content = doc.content as unknown as { root: { children: unknown[] } }
    content.root.children.push({ type: 'upload', version: 3, format: '', id: 'u1', relationTo: 'media', value: media.docs[0]?.id ?? 1, fields: null })
    await payload.update({ collection: 'posts', id, data: { content: content as never }, draft: true, overrideAccess: true })
    expect(JSON.stringify((await payload.findByID({ collection: 'posts', id, draft: true, depth: 0, overrideAccess: true })).content)).toContain('"type":"upload"')

    const refused = await callTool(writerKey, 'update_draft', { id, markdown: '置き換え' })
    expect(refused.isError).toBe(true)
    expect(refused.text).toContain('replaceImages')
  })

  it('サイト管理者の鍵は、ほかの書き手の記事を変えられない', async () => {
    const created = await callTool(writerKey, 'create_draft', { title: '書き手の記事', slug: uniqSlug(), category: categorySlug, markdown: '書き手の本文' })
    const res = await callTool(ownerKey, 'update_draft', { id: created.data.id, title: '書き換え' })
    expect(res.isError).toBe(true)

    // 自分の記事（著者が空の下書きを含む）は書ける
    const mine = await callTool(ownerKey, 'create_draft', { title: '管理者の下書き', slug: uniqSlug(), category: categorySlug, markdown: '本文' })
    expect(mine.isError, mine.text).toBe(false)
    const listed = await callTool(ownerKey, 'list_posts', {})
    const ids = (listed.data as unknown as { id: number }[]).map((p) => p.id)
    expect(ids).toContain(mine.data.id)
    expect(ids).not.toContain(created.data.id)
  })

  it('鍵を作れるのは書き手とサイト管理者だけ。スタッフを消すと鍵も消える', async () => {
    const coll = payload.collections['payload-mcp-api-keys'].config
    const canCreate = (user: Actor) => (coll.access.create as (a: unknown) => boolean)({ req: { user } })
    expect(canCreate(writer)).toBe(true)
    expect(canCreate(owner)).toBe(true)
    expect(canCreate(moderator)).toBe(false)

    const temp = await createStaff(payload, 'writer')
    await newKey(temp)
    await payload.delete({ collection: 'users', id: temp.id, overrideAccess: true })
    const left = await payload.count({ collection: 'payload-mcp-api-keys', where: { user: { equals: temp.id } }, overrideAccess: true })
    expect(left.totalDocs).toBe(0)
  })
})
