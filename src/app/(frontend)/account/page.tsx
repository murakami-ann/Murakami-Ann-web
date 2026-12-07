import Link from 'next/link'
import { redirect } from 'next/navigation'

import { ActionForm } from '@/components/ActionForm'
import { SUBMISSION_TYPES } from '@/collections/Submissions'
import { getMembershipStage } from '@/lib/env'
import { getPromotionProgress } from '@/lib/membership'
import { formatDate } from '@/lib/posts'
import { PLATINUM_RULES, TIER_LABELS, tierAtLeast } from '@/lib/tiers'
import { getViewer } from '@/lib/viewer'

import { applyDiamond, submitReport, updateDisplayName } from '../actions'
import { LogoutButton, WithdrawForm } from './AuthForms'
import { requireMembershipOpen } from './guard'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'マイページ', robots: { index: false } }

const STATUS_LABEL: Record<string, string> = {
  pending: '審査中',
  accepted: '採用',
  approved: '承認',
  rejected: '却下',
}

export default async function AccountPage() {
  requireMembershipOpen()
  const { payload, user, member, suspendedMember } = await getViewer()
  const stage = getMembershipStage()

  if (suspendedMember) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
        <h1 className="text-3xl font-semibold tracking-tight">マイページ</h1>
        <p role="note" className="mt-6 rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-amber-900">
          このアカウントは利用停止中です。ログインと投稿はできません。
        </p>
        <div className="mt-6">
          <LogoutButton />
        </div>
      </div>
    )
  }
  if (!member) redirect('/account/login?next=/account')

  const isPlatinumPlus = stage >= 2 && tierAtLeast(member.tier, 'platinum')
  const [progress, submissions, applications] = await Promise.all([
    member.tier === 'bronze' ? getPromotionProgress(payload, member) : null,
    isPlatinumPlus
      ? payload.find({ collection: 'submissions', sort: '-createdAt', limit: 50, depth: 1, user, overrideAccess: false })
      : null,
    stage >= 3
      ? payload.find({ collection: 'diamondApplications', sort: '-createdAt', limit: 10, depth: 0, user, overrideAccess: false })
      : null,
  ])
  const pendingApplication = applications?.docs.find((a) => a.status === 'pending')

  const rows = progress
    ? ([
        ['登録からの日数', progress.daysSinceRegistration, PLATINUM_RULES.minDaysSinceRegistration, '日'],
        ['ログインした日（JST）', progress.activeDays, PLATINUM_RULES.minActiveDays, '日'],
        ['読了した記事', progress.distinctReads, PLATINUM_RULES.minDistinctReads, '本'],
        ['採用された誤り報告・情報提供', progress.acceptedReports, PLATINUM_RULES.minAcceptedReports, '件'],
      ] as const)
    : []
  const metCount = rows.filter(([, now, need]) => now >= need).length

  return (
    <div className="mx-auto max-w-3xl px-4 sm:px-6">
      <header className="pt-12 pb-8">
        <p className="eyebrow">My page</p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">{member.displayName}</h1>
        <p className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-stone-600">
          <span className="inline-flex items-center rounded-md border border-fuchsia-800/40 bg-fuchsia-50 px-2.5 py-0.5 text-sm font-semibold text-fuchsia-900">
            {TIER_LABELS[member.tier]}会員
          </span>
          {member.tierChangedAt ? (
            <span className="font-mono text-sm tabular-nums text-stone-400">{formatDate(member.tierChangedAt)} から</span>
          ) : null}
        </p>
      </header>

      <div className="space-y-8">
        {progress && stage >= 2 ? (
          <section aria-labelledby="promo-h" className="card p-5 sm:p-6">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 id="promo-h" className="text-xl font-semibold tracking-tight">
                プラチナ会員への条件
              </h2>
              <p className="font-mono text-sm tabular-nums text-stone-500">
                {metCount} / {rows.length} 達成
              </p>
            </div>
            {member.autoPromotionHold ? (
              <p role="note" className="mt-4 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
                現在、自動昇格は保留されています。
              </p>
            ) : null}
            {/* 進捗バー: 目標までの距離を見せる（目標勾配効果）。達成した条件は emerald */}
            <ul className="mt-5 space-y-4">
              {rows.map(([label, now, need, unit]) => {
                const done = now >= need
                const pct = need > 0 ? Math.min(100, Math.round((now / need) * 100)) : 100
                return (
                  <li key={label}>
                    <div className="flex items-baseline justify-between gap-4 text-sm">
                      <span className={done ? 'text-stone-500' : 'font-semibold text-stone-800'}>
                        {done ? <span aria-hidden className="mr-1 text-emerald-700">✓</span> : null}
                        {label}
                      </span>
                      <span className={`font-mono tabular-nums ${done ? 'text-emerald-700' : 'text-stone-600'}`}>
                        {Math.min(now, need)} / {need}
                        {unit}
                      </span>
                    </div>
                    <div
                      role="progressbar"
                      aria-label={label}
                      aria-valuemin={0}
                      aria-valuemax={need}
                      aria-valuenow={Math.min(now, need)}
                      className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-stone-200"
                    >
                      <div
                        className={`h-full rounded-full transition-[width] duration-500 ${done ? 'bg-emerald-600' : 'bg-fuchsia-800'}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </li>
                )
              })}
            </ul>
            <p className="hint mt-5">
              読了は、記事を10秒以上開くか、本文の半分までスクロールした時点で数えます。条件をすべて満たすと自動で昇格します。
            </p>
          </section>
        ) : null}

        {isPlatinumPlus ? (
          <section aria-labelledby="proposal-h" className="card p-5 sm:p-6">
            <h2 id="proposal-h" className="mb-4 text-xl font-semibold tracking-tight">
              記事の提案
            </h2>
            <ActionForm action={submitReport} submitLabel="提案する">
              <input type="hidden" name="type" value="articleProposal" />
              <label className="field">
                件名
                <input type="text" name="title" maxLength={120} required className="input" />
              </label>
              <label className="field">
                内容
                <textarea name="body" required maxLength={4000} className="input" />
              </label>
              <label className="field">
                <span>
                  参考になる公開資料のURL <span className="hint">（任意）</span>
                </span>
                <input type="url" name="sourceUrl" className="input" placeholder="https://" />
              </label>
            </ActionForm>
          </section>
        ) : null}

        {submissions ? (
          <section aria-labelledby="subs-h">
            <h2 id="subs-h" className="mb-4 text-xl font-semibold tracking-tight">
              提案・報告の結果
            </h2>
            {submissions.docs.length === 0 ? (
              <p className="text-sm text-stone-500">まだありません。記事ページの「誤り報告・情報提供」から送れます。</p>
            ) : (
              <ul className="divide-y divide-stone-200 border-y border-stone-200">
                {submissions.docs.map((s) => (
                  <li key={s.id} className="grid gap-1 py-3 text-sm sm:grid-cols-[6.5rem_1fr_auto] sm:gap-4">
                    <time className="font-mono tabular-nums text-stone-400">{formatDate(s.createdAt)}</time>
                    <div className="min-w-0">
                      <p className="text-xs text-stone-500">{SUBMISSION_TYPES[s.type]}</p>
                      <p className="truncate text-stone-800">
                        {s.title || (typeof s.targetPost === 'object' && s.targetPost ? s.targetPost.title : '') || s.body.slice(0, 40)}
                      </p>
                      {s.reviewReason ? <p className="mt-1 text-stone-500">{s.reviewReason}</p> : null}
                    </div>
                    <StatusPill status={s.status} />
                  </li>
                ))}
              </ul>
            )}
          </section>
        ) : member.tier === 'bronze' ? (
          <p className="text-sm text-stone-500">提案・報告の採用・却下の確認は、プラチナ会員からできます。</p>
        ) : null}

        {stage >= 3 && member.tier === 'platinum' ? (
          <section aria-labelledby="diamond-h" className="card p-5 sm:p-6">
            <h2 id="diamond-h" className="mb-4 text-xl font-semibold tracking-tight">
              ダイヤモンド会員への申請
            </h2>
            {pendingApplication ? (
              <p className="text-stone-700">
                申請は審査中です（<span className="font-mono tabular-nums">{formatDate(pendingApplication.createdAt)}</span> 申請）。
              </p>
            ) : (
              <ActionForm action={applyDiamond} submitLabel="申請する">
                <label className="field">
                  申請理由
                  <textarea name="message" required maxLength={2000} className="input" />
                </label>
                <p className="hint">モデレーターまたは管理者が個別に審査します。審査基準は公表していません。</p>
              </ActionForm>
            )}
            {applications?.docs
              .filter((a) => a.status !== 'pending')
              .map((a) => (
                <p key={a.id} className="hint mt-3">
                  {formatDate(a.createdAt)} の申請: {STATUS_LABEL[a.status]}
                  {a.reviewReason ? `（${a.reviewReason}）` : ''}
                </p>
              ))}
          </section>
        ) : null}

        {stage >= 3 && member.tier === 'diamond' ? (
          <section aria-labelledby="flyjp-h" className="card flex flex-wrap items-center justify-between gap-4 p-5 sm:p-6">
            <div>
              <h2 id="flyjp-h" className="text-xl font-semibold tracking-tight">
                FlyJP
              </h2>
              <p className="mt-1 text-sm text-stone-500">ダイヤモンド会員向けの別アプリです。</p>
            </div>
            <Link href="/flyjp" className="btn">
              FlyJPを開く
            </Link>
          </section>
        ) : null}

        <section aria-label="アカウント設定" className="space-y-3">
          <h2 className="eyebrow text-stone-500">Settings</h2>
          <details className="disclosure">
            <summary>表示名の変更</summary>
            <div>
              <ActionForm action={updateDisplayName} submitLabel="変更する" resetOnSuccess={false}>
                <label className="field">
                  表示名
                  <input
                    type="text"
                    name="displayName"
                    defaultValue={member.displayName}
                    minLength={2}
                    maxLength={20}
                    required
                    className="input"
                  />
                  <span className="hint">2〜20文字。コメントに表示されます。</span>
                </label>
              </ActionForm>
            </div>
          </details>
          <details className="disclosure">
            <summary>パスワードの変更</summary>
            <div>
              <Link href="/account/forgot-password" className="link text-sm">
                再設定用のメールを送る
              </Link>
            </div>
          </details>
          {/* 危険な操作は最後に置き、折りたたむ（ejector seat を隠す） */}
          <details className="disclosure">
            <summary className="text-red-800!">退会</summary>
            <div>
              <WithdrawForm />
            </div>
          </details>
        </section>

        <div className="border-t border-stone-200 pt-6">
          <LogoutButton />
        </div>
      </div>
    </div>
  )
}

const StatusPill = ({ status }: { status: string }) => {
  const tone =
    status === 'accepted' || status === 'approved'
      ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
      : status === 'pending'
        ? 'border-amber-200 bg-amber-50 text-amber-900'
        : 'border-stone-200 bg-stone-100 text-stone-600'
  return (
    <span className={`inline-flex h-6 items-center self-start rounded-md border px-2 text-xs font-semibold ${tone}`}>
      {STATUS_LABEL[status] ?? status}
    </span>
  )
}
