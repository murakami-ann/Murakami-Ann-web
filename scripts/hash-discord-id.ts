/**
 * 書き手のDiscordユーザーIDから、スタッフ登録用のハッシュ値を作る。
 * 使い方: pnpm hash:discord 123456789012345678
 * DISCORD_ID_HMAC_SECRET は本番と同じ値を使うこと（.env から読む）。
 * 出力したハッシュ値を、管理画面のスタッフ「DiscordユーザーIDのハッシュ」に入れる。
 */
import 'dotenv/config'

import { hashDiscordId } from '../src/lib/discord'

const id = process.argv[2]
if (!id) {
  console.error('使い方: pnpm hash:discord <DiscordユーザーID（数字）>')
  process.exit(1)
}
console.log(hashDiscordId(id))
