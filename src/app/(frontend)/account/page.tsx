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
      <div className="wrap">
        <h1>マイページ</h1>
        <p className="callout-warn">このアカウントは利用停止中です。ログインと投稿はできません。</p>
        <LogoutButton />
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

  return (
    <div className="wrap">
      <p className="section-label">My page</p>
      <h1>{member.displayName}</h1>
      <p>
        会員階級: <strong>{TIER_LABELS[member.tier]}</strong>
        {member.tierChangedAt ? <span className="hint mono"> （{formatDate(member.tierChangedAt)} から）</span> : null}
      </p>

      {progress && stage >= 2 ? (
        <section className="box">
          <h2>プラチナ会員への条件</h2>
          {member.autoPromotionHold ? (
            <p className="callout-warn">現在、自動昇格は保留されています。</p>
          ) : null}
          {[
            ['登録からの日数', progress.daysSinceRegistration, PLATINUM_RULES.minDaysSinceRegistration, '日'],
            ['ログインした日（JST）', progress.activeDays, PLATINUM_RULES.minActiveDays, '日'],
            ['読了した記事', progress.distinctReads, PLATINUM_RULES.minDistinctReads, '本'],
            ['採用された誤り報告・情報提供', progress.acceptedReports, PLATINUM_RULES.minAcceptedReports, '件'],
          ].map(([label, now, need, unit]) => (
            <div key={label as string} className="progress-row">
              <span>{label}</span>
              <span className={`mono ${(now as number) >= (need as number) ? 'done' : ''}`}>
                {Math.min(now as number, need as number)} / {need}
                {unit}
              </span>
            </div>
          ))}
          <p className="hint">
            読了は、記事を10秒以上開くか、本文の半分までスクロールした時点で数えます。条件をすべて満たすと自動で昇格します。
          </p>
        </section>
      ) : null}

      {isPlatinumPlus ? (
        <section className="box">
          <h2>記事の提案</h2>
          <ActionForm action={submitReport} submitLabel="提案する">
            <input type="hidden" name="type" value="articleProposal" />
            <label>
              件名
              <input type="text" name="title" maxLength={120} required />
            </label>
            <label>
              内容
              <textarea name="body" required maxLength={4000} />
            </label>
            <label>
              参考になる公開資料のURL <span className="hint">（任意）</span>
              <input type="url" name="sourceUrl" />
            </label>
          </ActionForm>
        </section>
      ) : null}

      {submissions ? (
        <section className="box">
          <h2>提案・報告の結果</h2>
          {submissions.docs.length === 0 ? <p className="hint">まだありません。</p> : null}
          <table className="data">
            <tbody>
              {submissions.docs.map((s) => (
                <tr key={s.id}>
                  <td className="mono">{formatDate(s.createdAt)}</td>
                  <td>{SUBMISSION_TYPES[s.type]}</td>
                  <td>
                    {s.title || (typeof s.targetPost === 'object' && s.targetPost ? s.targetPost.title : '') || s.body.slice(0, 40)}
                    {s.reviewReason ? <div className="hint">{s.reviewReason}</div> : null}
                  </td>
                  <td>{STATUS_LABEL[s.status] ?? s.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ) : member.tier === 'bronze' ? (
        <p className="hint">提案・報告の採用・却下の確認は、プラチナ会員からできます。</p>
      ) : null}

      {stage >= 3 && member.tier === 'platinum' ? (
        <section className="box">
          <h2>ダイヤモンド会員への申請</h2>
          {pendingApplication ? (
            <p>申請は審査中です（{formatDate(pendingApplication.createdAt)} 申請）。</p>
          ) : (
            <ActionForm action={applyDiamond} submitLabel="申請する">
              <label>
                申請理由
                <textarea name="message" required maxLength={2000} />
              </label>
              <p className="hint">モデレーターまたは管理者が個別に審査します。審査基準は公表していません。</p>
            </ActionForm>
          )}
          {applications?.docs
            .filter((a) => a.status !== 'pending')
            .map((a) => (
              <p key={a.id} className="hint">
                {formatDate(a.createdAt)} の申請: {STATUS_LABEL[a.status]}
                {a.reviewReason ? `（${a.reviewReason}）` : ''}
              </p>
            ))}
        </section>
      ) : null}

      {stage >= 3 && member.tier === 'diamond' ? (
        <section className="box">
          <h2>FlyJP</h2>
          <p>
            <Link href="/flyjp">FlyJPを開く</Link>
          </p>
        </section>
      ) : null}

      <details className="panel">
        <summary>表示名の変更</summary>
        <div>
          <ActionForm action={updateDisplayName} submitLabel="変更する" resetOnSuccess={false}>
            <label>
              表示名
              <input type="text" name="displayName" defaultValue={member.displayName} minLength={2} maxLength={20} required />
            </label>
          </ActionForm>
        </div>
      </details>

      <details className="panel">
        <summary>パスワードの変更</summary>
        <div>
          <p>
            <Link href="/account/forgot-password">再設定用のメールを送る</Link>
          </p>
        </div>
      </details>

      <details className="panel">
        <summary>退会</summary>
        <div>
          <WithdrawForm />
        </div>
      </details>

      <p>
        <LogoutButton />
      </p>
    </div>
  )
}
