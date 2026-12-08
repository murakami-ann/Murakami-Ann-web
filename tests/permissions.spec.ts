import { beforeAll, describe, expect, it } from 'vitest'

import {
  type Actor,
  createCategory,
  createMember,
  createPost,
  createStaff,
  getTestPayload,
  refreshActor,
} from './helpers/fixtures'

/**
 * 権限表のテスト。すべて overrideAccess: false（サーバー側の権限判定そのもの）で確認する。
 * 画面で隠しているかどうかではなく、APIから直接呼んでも拒否されることを確認する。
 */
// テストでは型の厳密さより、権限判定そのものの確認を優先する
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let payload: any
type Doc = { id: number; member?: { id: number } | number | null }
let owner: Actor, admin: Actor, moderator: Actor, writer: Actor
let bronze: Actor, platinum: Actor, diamond: Actor, suspended: Actor
let categoryId: number
let publicPost: { id: number }, membersPost: { id: number }, draftPost: { id: number }

const as = (user?: Actor) => ({ overrideAccess: false, user: user as never })

/** 拒否されることを確認する。想定外のエラー（DBエラー等）で失敗しているだけ、を見逃さないよう種類も確認する */
const denied = async (fn: () => Promise<unknown>) => {
  const err = (await fn().then(
    () => null,
    (e: unknown) => e,
  )) as { name?: string; status?: number; message?: string } | null
  expect(err, 'should be rejected').not.toBeNull()
  if (process.env.DEBUG_DENIED) console.log(`[denied] ${err?.name} ${err?.status} ${err?.message}`)
  expect(['Forbidden', 'APIError', 'ValidationError', 'NotFound', 'AuthenticationError', 'UnauthorizedError']).toContain(err?.name)
}

beforeAll(async () => {
  payload = await getTestPayload()
  ;[owner, admin, moderator, writer] = await Promise.all([
    createStaff(payload, 'owner'),
    createStaff(payload, 'admin'),
    createStaff(payload, 'moderator'),
    createStaff(payload, 'writer'),
  ])
  ;[bronze, platinum, diamond, suspended] = await Promise.all([
    createMember(payload, 'bronze'),
    createMember(payload, 'platinum'),
    createMember(payload, 'diamond'),
    createMember(payload, 'diamond', 'suspended'),
  ])
  categoryId = (await createCategory(payload)).id
  const authorId = writer.author as number
  publicPost = await createPost(payload, { category: categoryId, author: authorId })
  membersPost = await createPost(payload, { category: categoryId, author: authorId, visibility: 'members' })
  draftPost = await createPost(payload, { category: categoryId, author: authorId, status: 'draft' })
})

describe('記事の閲覧', () => {
  const visibleIds = async (user?: Actor) => {
    const res = await payload.find({ collection: 'posts', limit: 1000, depth: 0, ...as(user) })
    return res.docs.map((d: Doc) => d.id)
  }

  it('ゲストは公開記事だけを読める（会員限定・下書きは読めない）', async () => {
    const ids = await visibleIds()
    expect(ids).toContain(publicPost.id)
    expect(ids).not.toContain(membersPost.id)
    expect(ids).not.toContain(draftPost.id)
  })

  it('ブロンズ以上は会員限定記事を読めるが、下書きは読めない', async () => {
    for (const m of [bronze, platinum, diamond]) {
      const ids = await visibleIds(m)
      expect(ids).toContain(membersPost.id)
      expect(ids).not.toContain(draftPost.id)
    }
  })

  it('利用停止中の会員はゲストと同じ扱い', async () => {
    const ids = await visibleIds(suspended)
    expect(ids).not.toContain(membersPost.id)
  })

  it('ゲストが会員限定記事をIDで直接取得しても拒否される', async () => {
    await denied(() => payload.findByID({ collection: 'posts', id: membersPost.id, ...as() }))
  })

  it('会員制度が段階0のときは、会員でも会員限定記事を読めない', async () => {
    process.env.MEMBERSHIP_STAGE = '0'
    try {
      expect(await visibleIds(diamond)).not.toContain(membersPost.id)
    } finally {
      process.env.MEMBERSHIP_STAGE = '3'
    }
  })
})

describe('記事の作成・編集', () => {
  const data = () => ({
    title: 't',
    slug: `x-${Math.random().toString(36).slice(2)}`,
    category: categoryId,
    language: 'ja' as const,
    visibility: 'public' as const,
    content: { root: { type: 'root', children: [], direction: null, format: '' as const, indent: 0, version: 1 } },
  })

  it('書き手だけが記事を作成できる', async () => {
    const doc = await payload.create({ collection: 'posts', data: data(), draft: true, ...as(writer) })
    expect(doc.author).toBeTruthy() // 書き手のペンネームが既定で入る
  })

  it('開示管理者・モデレーター・会員は記事を作成・編集できない', async () => {
    for (const u of [admin, moderator, diamond]) {
      await denied(() => payload.create({ collection: 'posts', data: data(), draft: true, ...as(u) }))
      await denied(() => payload.update({ collection: 'posts', id: publicPost.id, data: { title: 'x' }, ...as(u) }))
    }
  })

  it('サイト管理者は自分の記事と著者未設定の下書きだけを書け、ほかの書き手の記事は編集できない', async () => {
    // 自分の著者プロフィールを持つサイト管理者
    const pen = await payload.create({ collection: 'authors', data: { penName: '管理者の筆名', slug: `own-${Date.now()}` }, overrideAccess: true })
    await payload.update({ collection: 'users', id: owner.id, data: { author: pen.id }, overrideAccess: true })
    const me = { ...owner, author: pen.id } as Actor

    // 作成すると自分の著者プロフィールが入り、そのまま編集できる
    const mine = await payload.create({ collection: 'posts', data: data(), draft: true, ...as(me) })
    expect(mine.author === pen.id || mine.author?.id === pen.id).toBe(true)
    const edited = await payload.update({ collection: 'posts', id: mine.id, data: { title: '自分の記事' }, draft: true, ...as(me) })
    expect(edited.title).toBe('自分の記事')

    // 著者が未設定の下書き（初期データ）は編集できる
    const seed = await payload.create({ collection: 'posts', data: data(), draft: true, overrideAccess: true })
    expect((await payload.update({ collection: 'posts', id: seed.id, data: { title: '構成' }, draft: true, ...as(me) })).title).toBe('構成')

    // ほかの書き手の記事は編集・削除できず、ほかの書き手の名前でも書けない
    await denied(() => payload.update({ collection: 'posts', id: publicPost.id, data: { title: 'x' }, ...as(me) }))
    await denied(() => payload.delete({ collection: 'posts', id: publicPost.id, ...as(me) }))
    await denied(() => payload.create({ collection: 'posts', data: { ...data(), author: writer.author as number }, draft: true, ...as(me) }))

    // 著者プロフィールが無いサイト管理者は、ほかの書き手の記事を編集できない
    await denied(() => payload.update({ collection: 'posts', id: publicPost.id, data: { title: 'x' }, ...as(owner) }))

    await payload.update({ collection: 'users', id: owner.id, data: { author: null }, overrideAccess: true })
  })

  it('確認日の無い記事は公開できない', async () => {
    await denied(() =>
      payload.create({ collection: 'posts', data: { ...data(), _status: 'published' }, ...as(writer) }),
    )
  })
})

describe('スタッフ', () => {
  it('書き手は自分の役割を変更できない', async () => {
    const res = await payload.update({ collection: 'users', id: writer.id, data: { role: 'owner' }, ...as(writer) })
    expect(res.role).toBe('writer')
  })

  it('サイト管理者以外は他のスタッフを読めない', async () => {
    const res = await payload.find({ collection: 'users', ...as(moderator) })
    expect(res.docs.map((d: Doc) => d.id)).toEqual([moderator.id])
  })

  it('書き手はパスワードでログインできない（Discordのみ）', async () => {
    await denied(() =>
      payload.login({ collection: 'users', data: { email: writer.email as string, password: 'correct-horse-battery' } }),
    )
  })

  it('会員は管理画面に入れない（admin アクセスが false）', async () => {
    const access = payload.collections.users.config.access.admin!
    expect(await access({ req: { user: diamond, payload } as never })).toBe(false)
    expect(await access({ req: { user: writer, payload } as never })).toBe(true)
  })
})

describe('会員情報', () => {
  it('会員は自分の階級・状態を変更できない', async () => {
    await payload.update({ collection: 'members', id: bronze.id, data: { tier: 'diamond', status: 'active' } as never, ...as(bronze) })
    const doc = await payload.findByID({ collection: 'members', id: bronze.id, overrideAccess: true })
    expect(doc.tier).toBe('bronze')
  })

  it('会員は他の会員を読めない', async () => {
    const res = await payload.find({ collection: 'members', ...as(bronze) })
    expect(res.docs.map((d: Doc) => d.id)).toEqual([bronze.id])
  })

  it('メールアドレスは本人とサイト管理者だけが見られる', async () => {
    const byMod = await payload.findByID({ collection: 'members', id: bronze.id, ...as(moderator) })
    expect(byMod.email).toBeUndefined()
    const byWriter = await payload.findByID({ collection: 'members', id: bronze.id, ...as(writer) })
    expect(byWriter.email).toBeUndefined()
    const byOwner = await payload.findByID({ collection: 'members', id: bronze.id, ...as(owner) })
    expect(byOwner.email).toBe(bronze.email)
    const bySelf = await payload.findByID({ collection: 'members', id: bronze.id, ...as(bronze) })
    expect(bySelf.email).toBe(bronze.email)
  })

  it('ゲストは会員を直接作成できない（登録は専用APIから）', async () => {
    await denied(() =>
      payload.create({
        collection: 'members',
        data: { email: 'x@example.com', password: 'xxxxxxxxxxxx', displayName: 'xx' },
        ...as(),
      }),
    )
  })

  it('利用停止中の会員はログインできない', async () => {
    await denied(() =>
      payload.login({ collection: 'members', data: { email: suspended.email as string, password: 'member-password-123' } }),
    )
  })
})

describe('降格と利用停止', () => {
  it('モデレーターは理由付きで1段階だけ降格でき、履歴が残る', async () => {
    const m = await createMember(payload, 'diamond')
    await denied(() => payload.update({ collection: 'members', id: m.id, data: { tier: 'platinum' }, ...as(moderator) }))
    await denied(() =>
      payload.update({ collection: 'members', id: m.id, data: { tier: 'bronze', lastModerationNote: '2段階' }, ...as(moderator) }),
    )
    const res = await payload.update({
      collection: 'members',
      id: m.id,
      data: { tier: 'platinum', lastModerationNote: '規約違反' },
      ...as(moderator),
    })
    expect(res.tier).toBe('platinum')
    const full = await payload.findByID({ collection: 'members', id: m.id, overrideAccess: true })
    expect(full.autoPromotionHold).toBe(true)
    const events = await payload.find({ collection: 'tierEvents', where: { member: { equals: m.id } }, overrideAccess: true })
    expect(events.docs[0]).toMatchObject({ fromTier: 'diamond', toTier: 'platinum', reason: 'moderation' })
  })

  it('管理者・モデレーターは昇格させられない', async () => {
    const m = await createMember(payload, 'bronze')
    await denied(() =>
      payload.update({ collection: 'members', id: m.id, data: { tier: 'platinum', lastModerationNote: 'x' }, ...as(admin) }),
    )
  })

  it('書き手は降格・利用停止ができない', async () => {
    const m = await createMember(payload, 'diamond')
    await denied(() =>
      payload.update({ collection: 'members', id: m.id, data: { status: 'suspended', lastModerationNote: 'x' }, ...as(writer) }),
    )
  })

  it('開示管理者は理由付きで利用停止にでき、停止中は投稿できない', async () => {
    const m = await createMember(payload, 'diamond')
    await payload.update({
      collection: 'members',
      id: m.id,
      data: { status: 'suspended', lastModerationNote: '重い違反' },
      ...as(admin),
    })
    const after = await refreshActor(payload, m)
    await denied(() =>
      payload.create({ collection: 'comments', data: { post: publicPost.id, body: 'x' }, ...as(after) }),
    )
  })
})

describe('誤り報告・情報提供・記事提案', () => {
  it('ゲストは投稿できない', async () => {
    await denied(() =>
      payload.create({ collection: 'submissions', data: { type: 'errorReport', targetPost: publicPost.id, body: 'x' }, ...as()  }),
    )
  })

  it('ブロンズは誤り報告・情報提供ができるが、記事提案はできない', async () => {
    const r = await payload.create({
      collection: 'submissions',
      data: { type: 'errorReport', targetPost: publicPost.id, body: '誤り', status: 'accepted' } as never,
      ...as(bronze),
    })
    expect(r.status).toBe('pending') // 状態は本人が決められない
    await payload.create({ collection: 'submissions', data: { type: 'infoProvision', body: '情報' }, ...as(bronze) })
    await denied(() =>
      payload.create({ collection: 'submissions', data: { type: 'articleProposal', body: '提案' }, ...as(bronze) }),
    )
  })

  it('採用・却下の確認はプラチナ以上（本人の分だけ）', async () => {
    const mine = await payload.create({
      collection: 'submissions',
      data: { type: 'articleProposal', body: '提案' },
      ...as(platinum),
    })
    const seen = await payload.find({ collection: 'submissions', ...as(platinum) })
    expect(seen.docs.map((d: Doc) => d.id)).toContain(mine.id)
    expect(seen.docs.every((d: Doc) => (typeof d.member === 'object' ? d.member?.id : d.member) === platinum.id)).toBe(true)
    await denied(() => payload.findByID({ collection: 'submissions', id: mine.id, ...as(bronze) }))
    const bronzeView = await payload.find({ collection: 'submissions', ...as(bronze) }).catch(() => null)
    expect(bronzeView?.docs.length ?? 0).toBe(0)
  })

  it('採用・却下は書き手だけ', async () => {
    const s = await payload.create({ collection: 'submissions', data: { type: 'infoProvision', body: 'x' }, ...as(bronze) })
    for (const u of [owner, admin, moderator, platinum]) {
      await denied(() => payload.update({ collection: 'submissions', id: s.id, data: { status: 'accepted' }, ...as(u) }))
    }
    const res = await payload.update({
      collection: 'submissions',
      id: s.id,
      data: { status: 'rejected', reviewReason: '公開資料で確認できない' },
      ...as(writer),
    })
    expect(res.status).toBe('rejected')
    expect(res.reviewedAt).toBeTruthy()
  })
})

describe('背景情報', () => {
  it('ブロンズは背景情報を提案できない', async () => {
    await denied(() =>
      payload.create({ collection: 'backgroundNotes', data: { post: publicPost.id, body: 'x' }, ...as(bronze) }),
    )
  })

  it('プラチナは「提案」、ダイヤモンドは「追加」。どちらも承認されるまで公開されない', async () => {
    const p = await payload.create({ collection: 'backgroundNotes', data: { post: publicPost.id, body: '提案' }, ...as(platinum) })
    const d = await payload.create({ collection: 'backgroundNotes', data: { post: publicPost.id, body: '追加' }, ...as(diamond) })
    expect(p.kind).toBe('proposal')
    expect(d.kind).toBe('addition')
    expect(p.status).toBe('pending')
    expect(d.status).toBe('pending')

    const guestIds = (await payload.find({ collection: 'backgroundNotes', ...as() })).docs.map((x: Doc) => x.id)
    expect(guestIds).not.toContain(p.id)
    expect(guestIds).not.toContain(d.id)
    // 他の会員にも審査中のものは見えない
    const otherIds = (await payload.find({ collection: 'backgroundNotes', ...as(bronze) })).docs.map((x: Doc) => x.id)
    expect(otherIds).not.toContain(p.id)

    await denied(() => payload.update({ collection: 'backgroundNotes', id: p.id, data: { status: 'approved' }, ...as(moderator) }))
    await payload.update({ collection: 'backgroundNotes', id: p.id, data: { status: 'approved' }, ...as(writer) })
    const after = (await payload.find({ collection: 'backgroundNotes', ...as() })).docs.map((x: Doc) => x.id)
    expect(after).toContain(p.id)
  })
})

describe('コメント', () => {
  it('ゲストとブロンズはコメントできない', async () => {
    for (const u of [undefined, bronze]) {
      await denied(() => payload.create({ collection: 'comments', data: { post: publicPost.id, body: 'x' }, ...as(u) }))
    }
  })

  it('Discordサーバーへの参加を確認済みのプラチナ会員はコメントできる', async () => {
    const c = await payload.create({ collection: 'comments', data: { post: publicPost.id, body: 'p' }, ...as(platinum) })
    expect(c.status).toBe('visible')
  })

  it('Discord未連携、または確認から30日を過ぎたプラチナ・ダイヤモンド会員はコメントできない', async () => {
    const old = new Date(Date.now() - 31 * 86_400_000).toISOString()
    for (const u of [
      await createMember(payload, 'platinum', 'active', null),
      await createMember(payload, 'diamond', 'active', null),
      await createMember(payload, 'platinum', 'active', old),
    ]) {
      await denied(() => payload.create({ collection: 'comments', data: { post: publicPost.id, body: 'x' }, ...as(u) }))
    }
  })

  it('会員は自分でDiscord連携の情報を書き換えられない', async () => {
    const m = await createMember(payload, 'platinum', 'active', null)
    await payload.update({ collection: 'members', id: m.id, data: { discordVerifiedAt: new Date().toISOString(), discordIdHash: 'x' }, ...as(m) })
    const after = await payload.findByID({ collection: 'members', id: m.id, overrideAccess: true, depth: 0 })
    expect(after.discordVerifiedAt ?? null).toBeNull()
    expect(after.discordIdHash ?? null).toBeNull()
  })

  it('ダイヤモンドのコメントは即時公開される', async () => {
    const c = await payload.create({
      collection: 'comments',
      data: { post: publicPost.id, body: 'コメント', status: 'hidden' },
      ...as(diamond),
    })
    expect(c.status).toBe('visible')
    const guest = await payload.find({ collection: 'comments', where: { id: { equals: c.id } }, ...as() })
    expect(guest.docs[0]?.authorName).toBe(diamond.displayName)
    // ゲストには会員IDを返さない
    expect(guest.docs[0]?.member).toBeUndefined()
  })

  it('下書きの記事にはコメントできない', async () => {
    await denied(() => payload.create({ collection: 'comments', data: { post: draftPost.id, body: 'x' }, ...as(diamond) }))
  })

  it('本文は編集できず、本人は削除できる。他の会員は削除できない', async () => {
    const c = await payload.create({ collection: 'comments', data: { post: publicPost.id, body: 'a' }, ...as(diamond) })
    await denied(() => payload.update({ collection: 'comments', id: c.id, data: { body: 'b' }, ...as(diamond) }))
    const other = await createMember(payload, 'diamond')
    await denied(() => payload.delete({ collection: 'comments', id: c.id, ...as(other) }))
    await payload.delete({ collection: 'comments', id: c.id, ...as(diamond) })
  })

  it('管理者・モデレーターは非表示・削除できる。書き手はできない', async () => {
    const c = await payload.create({ collection: 'comments', data: { post: publicPost.id, body: 'a' }, ...as(diamond) })
    await denied(() => payload.update({ collection: 'comments', id: c.id, data: { status: 'hidden' }, ...as(writer) }))
    await payload.update({ collection: 'comments', id: c.id, data: { status: 'hidden', moderationNote: '規約違反' }, ...as(moderator) })
    const guest = await payload.find({ collection: 'comments', where: { id: { equals: c.id } }, ...as() })
    expect(guest.docs).toHaveLength(0)
    await payload.delete({ collection: 'comments', id: c.id, ...as(admin) })
  })
})

describe('ダイヤモンド申請', () => {
  it('ブロンズ・ダイヤモンドは申請できない', async () => {
    for (const u of [bronze, diamond]) {
      await denied(() => payload.create({ collection: 'diamondApplications', data: { message: 'x' }, ...as(u) }))
    }
  })

  it('プラチナが申請し、審査中の重複申請はできない', async () => {
    const m = await createMember(payload, 'platinum')
    await payload.create({ collection: 'diamondApplications', data: { message: 'お願いします' }, ...as(m) } as never)
    await denied(() => payload.create({ collection: 'diamondApplications', data: { message: '2回目' }, ...as(m) } as never))
  })

  it('書き手・サイト管理者は審査できず、モデレーターか開示管理者の一方の承認で昇格する', async () => {
    for (const reviewer of [moderator, admin]) {
      const m = await createMember(payload, 'platinum')
      const app = await payload.create({ collection: 'diamondApplications', data: { message: 'x' }, ...as(m) } as never)
      await denied(() => payload.update({ collection: 'diamondApplications', id: app.id, data: { status: 'approved' }, ...as(writer) }))
      await denied(() => payload.update({ collection: 'diamondApplications', id: app.id, data: { status: 'approved' }, ...as(owner) }))
      await payload.update({ collection: 'diamondApplications', id: app.id, data: { status: 'approved' }, ...as(reviewer) })
      const after = await payload.findByID({ collection: 'members', id: m.id, overrideAccess: true })
      expect(after.tier).toBe('diamond')
    }
  })

  it('会員は他人の申請を読めない', async () => {
    const res = await payload.find({ collection: 'diamondApplications', ...as(bronze) })
    expect(res.docs).toHaveLength(0)
  })
})

describe('記録・監査ログ', () => {
  it('ログイン日・読了・階級履歴は誰もAPIから書き換えられない', async () => {
    for (const u of [owner, moderator, diamond]) {
      await denied(() =>
        payload.create({ collection: 'memberActiveDays', data: { member: diamond.id, day: '2026-01-01' }, ...as(u) }),
      )
      await denied(() => payload.create({ collection: 'articleReads', data: { member: diamond.id, post: publicPost.id }, ...as(u) }))
      await denied(() => payload.create({ collection: 'tierEvents', data: { member: diamond.id, reason: 'auto' }, ...as(u) }))
    }
  })
})
