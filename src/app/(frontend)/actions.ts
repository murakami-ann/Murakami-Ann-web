'use server'

import { revalidatePath } from 'next/cache'

import type { ActionState } from '@/components/ActionForm'
import { SYSTEM_CONTEXT } from '@/lib/membership'
import { getViewer } from '@/lib/viewer'

/**
 * 会員の投稿操作。権限はすべてコレクション側（overrideAccess: false）で判定する。
 * ここでは入力の整形とエラーメッセージの変換だけを行う。
 */
const str = (f: FormData, k: string, max: number) => String(f.get(k) ?? '').trim().slice(0, max)

const run = async (fn: () => Promise<unknown>, okMessage: string, path?: string): Promise<ActionState> => {
  try {
    await fn()
    if (path) revalidatePath(path)
    return { ok: true, message: okMessage }
  } catch (e) {
    const err = e as { status?: number; message?: string; name?: string }
    if (err.status === 403 || err.name === 'Forbidden') return { ok: false, message: 'この操作をする権限がありません。' }
    if (err.status && err.status < 500 && err.message) return { ok: false, message: err.message }
    return { ok: false, message: '送信に失敗しました。時間をおいてもう一度お試しください。' }
  }
}

export async function postComment(_: ActionState, form: FormData): Promise<ActionState> {
  const { payload, user } = await getViewer()
  const body = str(form, 'body', 1000)
  const post = Number(form.get('postId'))
  if (!body) return { ok: false, message: '本文を入力してください。' }
  return run(
    () => payload.create({ collection: 'comments', data: { post, body } as never, user, overrideAccess: false }),
    'コメントを公開しました。',
    String(form.get('path') ?? '/'),
  )
}

export async function deleteComment(_: ActionState, form: FormData): Promise<ActionState> {
  const { payload, user } = await getViewer()
  const id = Number(form.get('commentId'))
  return run(
    () => payload.delete({ collection: 'comments', id, user, overrideAccess: false }),
    'コメントを削除しました。',
    String(form.get('path') ?? '/'),
  )
}

export async function submitReport(_: ActionState, form: FormData): Promise<ActionState> {
  const { payload, user } = await getViewer()
  const type = String(form.get('type'))
  if (!['errorReport', 'infoProvision', 'articleProposal'].includes(type)) return { ok: false, message: '種類を選んでください。' }
  const body = str(form, 'body', 4000)
  if (!body) return { ok: false, message: '内容を入力してください。' }
  const targetPost = form.get('postId') ? Number(form.get('postId')) : undefined
  return run(
    () =>
      payload.create({
        collection: 'submissions',
        data: {
          type: type as 'errorReport',
          targetPost,
          title: str(form, 'title', 120) || undefined,
          body,
          sourceUrl: str(form, 'sourceUrl', 500) || undefined,
        } as never,
        user,
        overrideAccess: false,
      }),
    '送信しました。書き手が確認します。',
  )
}

export async function submitBackgroundNote(_: ActionState, form: FormData): Promise<ActionState> {
  const { payload, user } = await getViewer()
  const body = str(form, 'body', 2000)
  if (!body) return { ok: false, message: '内容を入力してください。' }
  const sourceTitle = str(form, 'sourceTitle', 200)
  const sourceUrl = str(form, 'sourceUrl', 500)
  return run(
    () =>
      payload.create({
        collection: 'backgroundNotes',
        data: {
          post: Number(form.get('postId')),
          body,
          sources: sourceTitle ? [{ title: sourceTitle, url: sourceUrl || undefined }] : [],
        } as never,
        user,
        overrideAccess: false,
      }),
    '送信しました。書き手が承認すると記事に表示されます。',
  )
}

export async function applyDiamond(_: ActionState, form: FormData): Promise<ActionState> {
  const { payload, user } = await getViewer()
  const message = str(form, 'message', 2000)
  if (!message) return { ok: false, message: '申請理由を入力してください。' }
  return run(
    () => payload.create({ collection: 'diamondApplications', data: { message } as never, user, overrideAccess: false }),
    '申請しました。審査の結果はマイページに表示されます。',
    '/account',
  )
}

export async function updateDisplayName(_: ActionState, form: FormData): Promise<ActionState> {
  const { payload, user } = await getViewer()
  if (user?.collection !== 'members') return { ok: false, message: 'ログインが必要です。' }
  const displayName = str(form, 'displayName', 20)
  if (displayName.length < 2) return { ok: false, message: '表示名は2〜20文字にしてください。' }
  return run(
    () => payload.update({ collection: 'members', id: user.id, data: { displayName }, user, overrideAccess: false }),
    '表示名を変更しました。',
    '/account',
  )
}

/** Discord連携を解除する（ハッシュと確認日時を消す）。解除するとコメントできなくなる */
export async function unlinkDiscord(_: ActionState): Promise<ActionState> {
  const { payload, member } = await getViewer()
  if (!member) return { ok: false, message: 'ログインが必要です。' }
  return run(
    () =>
      payload.update({
        collection: 'members',
        id: member.id,
        data: { discordIdHash: null, discordVerifiedAt: null },
        overrideAccess: true,
        context: SYSTEM_CONTEXT,
      }),
    'Discordの連携を解除しました。',
    '/account',
  )
}
