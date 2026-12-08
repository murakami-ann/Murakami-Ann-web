/**
 * 公開したサイトの確認（読み取りだけ。データは作らない・変えない）。
 * 本番でも、Netlify のデプロイプレビューでも使える。秘密情報は要らない。
 *
 * 使い方:
 *   pnpm check:deploy https://example.fly            # 段階0を想定
 *   pnpm check:deploy https://example.fly --stage 3  # MEMBERSHIP_STAGE を3にした環境
 *
 * 失敗が1つでもあれば終了コード1で終わる。「注意」は失敗に数えない。
 */

export {}

type Result = { ok: boolean | 'warn'; name: string; detail?: string }

const args = process.argv.slice(2)
const baseArg = args.find((a) => /^https?:\/\//.test(a))
const stageIdx = args.indexOf('--stage')
const stage = stageIdx >= 0 ? Number(args[stageIdx + 1]) : 0

if (!baseArg || !Number.isInteger(stage) || stage < 0 || stage > 3) {
  console.error('使い方: pnpm check:deploy <公開URL> [--stage 0-3]')
  process.exit(2)
}

const base = baseArg.replace(/\/+$/, '')
const origin = new URL(base).origin
const results: Result[] = []
const add = (ok: Result['ok'], name: string, detail?: string) => results.push({ ok, name, detail })

const get = (path: string, init: RequestInit = {}) =>
  fetch(path.startsWith('http') ? path : `${base}${path}`, { redirect: 'manual', ...init, headers: { 'user-agent': 'murakami-deploy-check', ...init.headers } })

const json = async (path: string) => {
  const r = await get(path)
  let body: unknown = null
  try {
    body = await r.json()
  } catch {
    /* JSONでない */
  }
  return { status: r.status, body: body as Record<string, unknown> | null }
}

type Docs = { docs?: Record<string, unknown>[]; totalDocs?: number }

const check = async (name: string, fn: () => Promise<unknown>) => {
  try {
    await fn()
  } catch (e) {
    add(false, name, e instanceof Error ? e.message : String(e))
  }
}

const main = async () => {
  // ---- HTTPS ----
  if (base.startsWith('https://')) {
    await check('http から https へ転送される', async () => {
      const r = await get(base.replace(/^https:/, 'http:') + '/')
      const loc = r.headers.get('location') ?? ''
      add(r.status >= 300 && r.status < 400 && loc.startsWith('https://'), 'http から https へ転送される', `${r.status} → ${loc || '(なし)'}`)
    })
  } else {
    add('warn', 'https で公開されていない', base)
  }

  // ---- 公開ページ ----
  const pages = ['/', '/about', '/privacy', '/terms', '/contact', '/links']
  for (const p of pages) {
    await check(`ページ ${p}`, async () => {
      const r = await get(p)
      const html = r.status === 200 ? await r.text() : ''
      add(r.status === 200 && html.includes('FOR SIMULATOR ONLY'), `ページ ${p}`, `${r.status}`)
    })
  }

  await check('存在しないページは404', async () => {
    const r = await get(`/no-such-page-${Date.now()}`)
    add(r.status === 404, '存在しないページは404', `${r.status}`)
  })

  // ---- セキュリティヘッダー ----
  await check('セキュリティヘッダー', async () => {
    const r = await get('/')
    const h = r.headers
    const missing = [
      ['x-content-type-options', 'nosniff'],
      ['referrer-policy', 'strict-origin-when-cross-origin'],
      ['x-frame-options', 'SAMEORIGIN'],
    ].filter(([k, v]) => (h.get(k) ?? '').toLowerCase() !== v.toLowerCase())
    add(missing.length === 0, 'セキュリティヘッダー', missing.length ? `不足: ${missing.map(([k]) => k).join(', ')}` : undefined)
  })

  // ---- robots / sitemap（公開URLの設定ミスを見つける） ----
  await check('robots.txt のサイトマップURL', async () => {
    const r = await get('/robots.txt')
    const t = await r.text()
    const ok = r.status === 200 && t.includes(`Sitemap: ${base}/sitemap.xml`)
    add(ok, 'robots.txt のサイトマップURL', ok ? undefined : 'NEXT_PUBLIC_SERVER_URL が公開URLと違う可能性')
  })

  await check('サイトマップの全URL', async () => {
    const r = await get('/sitemap.xml')
    const xml = await r.text()
    const urls = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1])
    if (r.status !== 200 || urls.length === 0) return add(false, 'サイトマップの全URL', `${r.status} / ${urls.length}件`)
    const foreign = urls.filter((u) => new URL(u).origin !== origin)
    if (foreign.length) return add(false, 'サイトマップのURLが公開URLと一致', `違うURL: ${foreign[0]}（NEXT_PUBLIC_SERVER_URL を確認）`)
    const bad: string[] = []
    for (const u of urls) {
      const s = (await get(u)).status
      if (s !== 200) bad.push(`${s} ${u}`)
    }
    add(bad.length === 0, `サイトマップの全URL（${urls.length}件）`, bad.slice(0, 5).join(' / ') || undefined)
  })

  // ---- 会員ページ（段階で出し分け） ----
  for (const p of ['/account/login', '/account/register', '/account/forgot-password']) {
    await check(`会員ページ ${p}`, async () => {
      const s = (await get(p)).status
      const want = stage >= 1 ? 200 : 404
      add(s === want, `会員ページ ${p}（段階${stage}では${want}）`, `${s}`)
    })
  }

  await check('管理画面の入口', async () => {
    const r = await get('/admin')
    add(r.status < 500, '管理画面の入口が開く', `${r.status} ${r.headers.get('location') ?? ''}`.trim())
  })

  // ---- APIの権限（ゲストから見えてはいけないもの） ----
  for (const c of ['members', 'users', 'submissions', 'diamondApplications', 'memberActiveDays', 'articleReads', 'tierEvents']) {
    await check(`API ${c} はゲストに見えない`, async () => {
      const { status, body } = await json(`/api/${c}?limit=1&depth=0`)
      const n = (body as Docs | null)?.docs?.length ?? 0
      add(status === 403 || (status === 200 && n === 0), `API ${c} はゲストに見えない`, `${status} / ${n}件`)
    })
  }

  await check('サイト設定から問い合わせ先が漏れない', async () => {
    const { status, body } = await json('/api/globals/siteSettings?depth=0')
    add(status === 200 && body !== null && !('contactEmail' in body), 'サイト設定から問い合わせ先が漏れない', `${status}`)
  })

  await check('記事APIは公開・一般公開の記事だけ', async () => {
    const { status, body } = await json('/api/posts?limit=100&depth=0&draft=true')
    const docs = (body as Docs | null)?.docs ?? []
    const leaked = docs.filter((d) => d._status !== 'published' || d.visibility !== 'public')
    add(status === 200 && leaked.length === 0, '記事APIは公開・一般公開の記事だけ', `${status} / ${docs.length}件中 ${leaked.length}件が対象外`)
  })

  await check('お知らせAPIは公開のものだけ', async () => {
    const { status, body } = await json('/api/announcements?limit=100&depth=0')
    const docs = (body as Docs | null)?.docs ?? []
    add(status === 200 && docs.every((d) => d.status === 'published'), 'お知らせAPIは公開のものだけ', `${status} / ${docs.length}件`)
  })

  await check('コメントAPIは表示中のものだけ', async () => {
    const { status, body } = await json('/api/comments?limit=100&depth=0')
    const docs = (body as Docs | null)?.docs ?? []
    add(status === 200 && docs.every((d) => d.status === 'visible'), 'コメントAPIは表示中のものだけ', `${status} / ${docs.length}件`)
  })

  await check('ゲストはコメントを書けない', async () => {
    const r = await get('/api/comments', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' })
    add(r.status === 403 || r.status === 401, 'ゲストはコメントを書けない', `${r.status}`)
  })

  await check('ログイン状態API', async () => {
    const { status, body } = await json('/api/members/me')
    add(status === 200 && body !== null && !body.user, 'ログイン状態API（ゲストは未ログイン）', `${status}`)
  })

  await check('Discord連携の入口', async () => {
    const r = await get('/api/members/discord/link')
    add(r.status < 500, 'Discord連携の入口が落ちない（未ログインは転送）', `${r.status} ${r.headers.get('location') ?? ''}`.trim())
  })

  // ---- 画像（R2） ----
  await check('画像の配信', async () => {
    const { status, body } = await json('/api/media?limit=1&depth=0')
    // 画像が0枚でも一覧のAPIは200を返す。500なら表の列が足りないなど、管理画面の画像一覧も壊れている
    add(status === 200, '画像の一覧API', `${status}`)
    const doc = (body as Docs | null)?.docs?.[0]
    if (!doc) return add('warn', '画像の配信', '画像が1枚もないため未確認')
    const url = String(doc.url ?? '')
    const abs = url.startsWith('http') ? url : `${base}${url}`
    const r = await get(abs, { redirect: 'follow' })
    const host = new URL(abs).host
    if (host.endsWith('.r2.dev')) add('warn', '画像URLが r2.dev', 'R2_PUBLIC_URL を独自ドメインにする')
    add(r.status === 200 && (r.headers.get('content-type') ?? '').startsWith('image/'), '画像の配信', `${r.status} ${host}`)
  })

  // ---- そのほか ----
  await check('OGP画像', async () => {
    const r = await get('/opengraph-image.png', { redirect: 'follow' })
    add(r.status === 200 ? true : 'warn', 'OGP画像', `${r.status}`)
  })

  await check('ads.txt', async () => {
    const r = await get('/ads.txt')
    const body = r.status === 200 ? (await r.text()).trim() : ''
    const ok = /^google\.com, pub-\d{16}, DIRECT, f08c47fec0942fa0$/.test(body)
    add(ok, 'ads.txt', ok ? body : `${r.status} ${body.slice(0, 80)}`)
  })

  // ---- 結果 ----
  const mark = (ok: Result['ok']) => (ok === true ? 'OK  ' : ok === 'warn' ? '注意' : 'NG  ')
  for (const r of results) console.log(`${mark(r.ok)} ${r.name}${r.detail ? `  (${r.detail})` : ''}`)
  const ng = results.filter((r) => r.ok === false).length
  const warn = results.filter((r) => r.ok === 'warn').length
  console.log(`\n${base} 段階${stage}: OK ${results.length - ng - warn} / 注意 ${warn} / NG ${ng}`)
  process.exit(ng ? 1 : 0)
}

void main()
