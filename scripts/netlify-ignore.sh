#!/bin/sh
# Netlify の「ビルドを飛ばすか」の判定（netlify.toml の ignore）。終了コード 0 = 飛ばす、1 = ビルドする。
# 無料プランでは、本番デプロイが1回15クレジット。文書（docs/・README.md）だけの変更では本番デプロイしない。
# 迷うときは必ずビルドする（環境変数を変えたあとの手動デプロイ、初回、履歴が取れないとき、プレビュー）。
[ "$CONTEXT" = "production" ] || exit 1
[ -n "$CACHED_COMMIT_REF" ] || exit 1
[ "$CACHED_COMMIT_REF" = "$COMMIT_REF" ] && exit 1
git diff --quiet "$CACHED_COMMIT_REF" "$COMMIT_REF" -- . ':(exclude)docs' ':(exclude)README.md' || exit 1
echo "文書だけの変更なので、本番デプロイを飛ばします。"
exit 0
