import { UnofficialNotice } from '@/components/UnofficialNotice'
import { SITE_NAME } from '@/lib/env'
import { getViewer } from '@/lib/viewer'

export const dynamic = 'force-dynamic'
export const metadata = { title: '運営者情報' }

export default async function AboutPage() {
  const { payload } = await getViewer()
  const s = await payload.findGlobal({ slug: 'siteSettings', depth: 0 })
  return (
    <div className="wrap">
      <h1>運営者情報</h1>
      <UnofficialNotice settings={s} />
      <table className="data" style={{ marginTop: 24 }}>
        <tbody>
          <tr>
            <th scope="row">サイト名</th>
            <td>{SITE_NAME}</td>
          </tr>
          <tr>
            <th scope="row">管理者</th>
            <td>{s.operatorName}</td>
          </tr>
          <tr>
            <th scope="row">扱う内容</th>
            <td>
              フライトシミュレーター全般についての個人の記録（公開情報をもとにした日本で飛ぶためのメモ、海外のパイロット向けの案内、X-Planeのリバリー・プラグインの作り方など）
            </td>
          </tr>
          <tr>
            <th scope="row">扱わない内容</th>
            <td>管制官訓練、試験対策、OJT指導、内部資料、非公開の運用、配布条件が確認できないファイル</td>
          </tr>
          <tr>
            <th scope="row">著者</th>
            <td>記事ごとに、書き手のペンネームを表示しています。</td>
          </tr>
          <tr>
            <th scope="row">お問い合わせ</th>
            <td>
              {s.contactEmail ? <a href={`mailto:${s.contactEmail}`}>{s.contactEmail}</a> : '準備中'}
              {s.contactNote ? <p className="hint">{s.contactNote}</p> : null}
            </td>
          </tr>
          <tr>
            <th scope="row">広告</th>
            <td>本サイトはGoogle AdSenseによる広告を掲載しています。詳しくはプライバシーポリシーをご覧ください。</td>
          </tr>
        </tbody>
      </table>
      <p className="hint">
        記事の内容に誤りがある場合は、お問い合わせ先、または会員の方は記事ページの「誤り報告」からお知らせください。
      </p>
    </div>
  )
}
