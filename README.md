# Flying Sim Japan

Unofficial personal notes for flying in Japan / 日本で飛ぶための公開情報メモ（非公式）

パイロット向けの個人メモと、公開情報の案内を掲載するブログ型サイトである。VATJPNやVATSIMの公式サイトではない。

## 現在の状態

計画資料を整理した段階で、アプリケーション本体はまだ作成していない。

- CMS: Payload CMS
- アプリの置き場所: Vercel
- データベース: Neon（PostgreSQL）
- 画像保存: Cloudflare R2
- メール送信: Brevo
- 開始時のURL: Vercelの無料URL

このリポジトリをそのままVercelへ接続して使う。PayloadとNext.jsのプロジェクトは、リポジトリ直下へ作成する想定である。

## 計画資料

- [Claude引き継ぎ](docs/Claude引き継ぎ.md)
- [計画レビュー](docs/計画レビュー.md)
- [初期構築手順](docs/初期構築手順.md)
- [記事構成](docs/記事構成案.md)
- [サイト名と置き場所案](docs/サイト名と置き場所案.md)
- [干渉対策メモ](docs/干渉対策メモ.md)

実装を始める前に、まず `docs/Claude引き継ぎ.md` を読むこと。
