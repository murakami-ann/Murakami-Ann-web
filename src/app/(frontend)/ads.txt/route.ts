/** AdSense の ads.txt。開示管理者のパブリッシャーIDを環境変数で指定する */
export const dynamic = 'force-static'

export function GET() {
  const pub = process.env.ADSENSE_PUBLISHER_ID // 例: pub-0000000000000000
  const body = pub ? `google.com, ${pub}, DIRECT, f08c47fec0942fa0\n` : ''
  return new Response(body, { status: pub ? 200 : 404, headers: { 'content-type': 'text/plain; charset=utf-8' } })
}
