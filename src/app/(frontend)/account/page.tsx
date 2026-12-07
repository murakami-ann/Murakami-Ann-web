import Link from 'next/link'
import { redirect } from 'next/navigation'

import { ActionForm } from '@/components/ActionForm'
import { DiscordLink } from '@/components/DiscordLink'
import { SUBMISSION_TYPES } from '@/collections/Submissions'
import { getMembershipStage } from '@/lib/env'
import { getPromotionProgress } from '@/lib/membership'
import { formatDate } from '@/lib/posts'
import { PLATINUM_RULES, TIER_LABELS, tierAtLeast } from '@/lib/tiers'
import { getViewer } from '@/lib/viewer'

import { applyDiamond, submitReport, updateDisplayName } from '../actions'
import { LogoutButton, WithdrawForm } from './AuthForms'
import { requireMembershipOpen } from './guard'
import { PageBand } from '../PageBand'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'マイページ', robots: { index: false } }

const STATUS_LABEL: Record<string, string> = {
  pending: '審査中',
  accepted: '採用',
  approved: '承認',
  rejected: '却下',
}

export default async function AccountPage({ searchParams }: { searchParams: Promise<{ discord?: string }> }) {
  const { discord: discordResult } = await searchParams
  requireMembershipOpen()
  const { payload, user, member, suspendedMember } = await getViewer()
  const stage = getMembershipStage()

  if (suspendedMember) {
    return (
      <div className="container-wide py-14" lang="ja" data-ja-only>
        <h1 className="page-title">マイページ</h1>
        <p role="note" className="caution mt-6 max-w-[40em]">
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
    <div lang="ja" data-ja-only>
    <PageBand>
      <p className="text-sm font-bold text-brown">マイページ</p>
      <h1 className="page-title mt-1">{member.displayName}</h1>
      <p className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-[0.9375rem] text-brown">
        <span className="tag tag-accent px-3 py-1 text-sm">{TIER_LABELS[member.tier]}会員</span>
        {member.tierChangedAt ? <span className="tabular-nums">{formatDate(member.tierChangedAt)} から</span> : null}
      </p>
    </PageBand>
    <div className="section section-paper pt-10 sm:pt-14">
      <div className="mx-auto max-w-[860px] space-y-8 px-5">
        {progress && stage >= 2 ? (
          <section aria-labelledby="promo-h" className="card p-6 sm:p-8">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 id="promo-h" className="text-xl font-bold">
                プラチナ会員への条件
              </h2>
              <p className="text-[0.9375rem] text-sub">
                <span className="text-lg font-bold text-brown tabular-nums">
                  {metCount} / {rows.length}
                </span>{' '}
                達成
              </p>
            </div>
            {member.autoPromotionHold ? (
              <p role="note" className="caution mt-4">
                現在、自動昇格は保留されています。
              </p>
            ) : null}
            {/* 進捗: 目標までの距離を細い棒で見せる。達成した条件は緑 */}
            <ul className="mt-5 space-y-4">
              {rows.map(([label, now, need, unit]) => {
                const done = now >= need
                const pct = need > 0 ? Math.min(100, Math.round((now / need) * 100)) : 100
                return (
                  <li key={label}>
                    <div className="flex items-baseline justify-between gap-4 text-[0.9375rem]">
                      <span className={done ? 'text-sub' : 'font-bold'}>
                        {done ? <span aria-hidden className="mr-1.5 text-ok">✓</span> : null}
                        {label}
                      </span>
                      <span className={`font-bold tabular-nums ${done ? 'text-ok' : 'text-ink'}`}>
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
                      className="mt-2 h-2.5 overflow-hidden rounded-full bg-paper"
                    >
                      <div
                        className={`h-full rounded-full ${done ? 'bg-ok' : 'bg-linear-to-r from-brown to-tan'}`}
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
          <section aria-labelledby="proposal-h" className="card p-6 sm:p-8">
            <h2 id="proposal-h" className="mb-4 text-xl font-bold">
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
          <section aria-labelledby="subs-h" className="card p-6 sm:p-8">
            <h2 id="subs-h" className="mb-4 text-xl font-bold">
              提案・報告の結果
            </h2>
            {submissions.docs.length === 0 ? (
              <p className="text-sub">まだありません。記事ページの「誤り報告・情報提供」から送れます。</p>
            ) : (
              <ul>
                {submissions.docs.map((s) => (
                  <li key={s.id} className="grid gap-1 border-b border-line py-3 last:border-b-0 text-[0.9375rem] sm:grid-cols-[6.5rem_1fr_auto] sm:gap-4">
                    <time className="text-sub tabular-nums">{formatDate(s.createdAt)}</time>
                    <div className="min-w-0">
                      <p className="text-[0.8125rem] text-sub">{SUBMISSION_TYPES[s.type]}</p>
                      <p className="truncate">
                        {s.title || (typeof s.targetPost === 'object' && s.targetPost ? s.targetPost.title : '') || s.body.slice(0, 40)}
                      </p>
                      {s.reviewReason ? <p className="mt-1 text-sub">{s.reviewReason}</p> : null}
                    </div>
                    <StatusPill status={s.status} />
                  </li>
                ))}
              </ul>
            )}
          </section>
        ) : member.tier === 'bronze' ? (
          <p className="text-[0.9375rem] text-sub">提案・報告の採用・却下の確認は、プラチナ会員からできます。</p>
        ) : null}

        {stage >= 3 && member.tier === 'platinum' ? (
          <section aria-labelledby="diamond-h" className="card p-6 sm:p-8">
            <h2 id="diamond-h" className="mb-4 text-xl font-bold">
              ダイヤモンド会員への申請
            </h2>
            {pendingApplication ? (
              <p>
                申請は審査中です（<span className="tabular-nums">{formatDate(pendingApplication.createdAt)}</span> 申請）。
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

        {stage >= 3 && tierAtLeast(member.tier, 'platinum') ? (
          <section aria-labelledby="discord-h" className="card p-6 sm:p-8">
            <h2 id="discord-h" className="mb-3 text-xl font-bold">
              コメントのためのDiscord連携
            </h2>
            <DiscordLink member={member} next="/account" result={discordResult} showUnlink />
          </section>
        ) : null}

        {stage >= 3 && member.tier === 'diamond' ? (
          <section aria-labelledby="flyjp-h" className="card flex flex-wrap items-center justify-between gap-4 p-6 sm:p-8">
            <div>
              <h2 id="flyjp-h" className="text-xl font-bold">
                FlyJP
              </h2>
              <p className="mt-1 text-[0.9375rem] text-sub">ダイヤモンド会員向けの別アプリです。</p>
            </div>
            <Link href="/flyjp" className="btn">
              FlyJPを開く
            </Link>
          </section>
        ) : null}

        <section aria-labelledby="settings-h">
          <h2 id="settings-h" className="mb-4 text-xl font-bold">アカウントの設定</h2>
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
              <Link href="/account/forgot-password" className="link">
                再設定用のメールを送る
              </Link>
            </div>
          </details>
          {/* 取り消せない操作は最後に置き、折りたたむ */}
          <details className="disclosure">
            <summary className="text-err!">退会</summary>
            <div>
              <WithdrawForm />
            </div>
          </details>
        </section>

        <div className="pt-4 text-center">
          <LogoutButton />
        </div>
      </div>
    </div>
    </div>
  )
}

const StatusPill = ({ status }: { status: string }) => {
  const tone =
    status === 'accepted' || status === 'approved'
      ? 'border-ok bg-ok text-white'
      : status === 'pending'
        ? 'border-caramel bg-caramel text-bark'
        : 'border-line bg-paper text-sub'
  return (
    <span className={`inline-flex h-6 items-center self-start rounded-[3px] border px-2 text-[0.8125rem] font-semibold ${tone}`}>
      {STATUS_LABEL[status] ?? status}
    </span>
  )
}
