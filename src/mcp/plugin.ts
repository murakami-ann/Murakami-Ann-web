import { mcpPlugin } from '@payloadcms/plugin-mcp'
import { UnauthorizedError } from 'payload'

import { hasRole, roles } from '../access'
import { postTools } from './postTools'

/**
 * リモートMCP（Streamable HTTP）。入口は POST /api/mcp、鍵は「Authorization: Bearer <APIキー>」。
 * 鍵は管理画面の「MCPの鍵」で、書き手かサイト管理者が自分用に作る（鍵はその人として動く）。
 * 道具は src/mcp/postTools.ts の5つだけ。Payload標準の「コレクションを丸ごと読み書きする道具」は出さない。
 */
export const mcp = mcpPlugin({
  userCollection: 'users',
  collections: {},
  mcp: {
    tools: postTools,
    serverOptions: {
      serverInfo: { name: 'murakami-ann', version: '1.0.0' },
      instructions: [
        '村上庵（フライトシミュレーターの個人ブログ）の記事の下書きを書くための道具です。',
        '下書きの作成・更新と、読むことだけができます。公開・削除はできません。公開は人が管理画面で行います。',
        '本文は Markdown で渡します。見出しは ## から。画像は使えません。',
        '書いてよいのは公開情報にもとづくパイロット向けの解説だけです。規則や手順には、どの公開資料に書いてあるかを示し、sources に入れてください。',
        '管制官向けの教材・試験対策、非公開の運用・内部資料、公式発表のように読める書き方、特定の個人への批判は書かないでください。',
        '「教育」「講座」「訓練」「管制官が教える」という語は使わないでください。個人の観察は「〜と感じた」のように規則と分けて書きます。',
        '人を特定できる情報（実名、CID、コールサイン、Discord名、日時と便名の組み合わせ）は書かないでください。',
      ].join('\n'),
    },
    handlerOptions: { disableSse: true, maxDuration: 30 },
  },
  // 鍵を作れるのは、記事を書ける役割（書き手・サイト管理者）だけ。作れるのは自分の鍵だけ（プラグインの既定）
  overrideApiKeyCollection: (collection) => ({
    ...collection,
    labels: { singular: 'MCPの鍵', plural: 'MCPの鍵' },
    admin: {
      ...collection.admin,
      group: '記事',
      description:
        'AI（Museなど）から記事の下書きを書くための鍵。作った人として動き、下書きの作成・更新と読むことしかできない。「新しいAPI Keyを生成」で出た値を、保存する前にコピーして、AIの接続画面にだけ入れる（保存すると伏せ字になる）。分からなくなったら、鍵の横の回転ボタンで作り直して保存する。使わなくなったら削除する。',
    },
    access: { ...collection.access, create: roles('owner', 'writer') },
  }),
  // 鍵の持ち主が、今も書き手かサイト管理者であることを毎回確かめる（役割を外されたら使えなくなる）
  overrideAuth: async (_req, getDefault) => {
    const settings = await getDefault()
    if (!hasRole(settings.user, 'writer', 'owner')) throw new UnauthorizedError()
    return settings
  },
})
