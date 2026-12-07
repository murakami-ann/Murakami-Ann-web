/**
 * 環境変数の読み出しを一か所にまとめる。
 * 秘密情報の値はここにも書かない（.env.example に名前だけを書く）。
 */
export const SITE_NAME = '村上庵'

export const serverURL = (process.env.NEXT_PUBLIC_SERVER_URL || 'http://localhost:3000').replace(/\/$/, '')

/**
 * 会員制度の段階。ブログを先に公開し、会員制度は段階的に有効化する。
 * 0: ブログのみ（会員登録・ログインは閉じる）
 * 1: ブロンズ（メール登録、会員限定記事、誤り報告・情報提供）。活動の記録を開始
 * 2: プラチナ（自動昇格、記事提案、背景情報の提案、提案結果の確認）
 * 3: ダイヤモンド（申請・審査、コメント、背景情報の追加、FlyJP）
 */
export type MembershipStage = 0 | 1 | 2 | 3

export const getMembershipStage = (): MembershipStage => {
  const n = Number.parseInt(process.env.MEMBERSHIP_STAGE ?? '0', 10)
  if (n >= 3) return 3
  if (n === 2) return 2
  if (n === 1) return 1
  return 0
}

export const stageAtLeast = (stage: MembershipStage): boolean => getMembershipStage() >= stage

export const isProduction = process.env.NODE_ENV === 'production'
