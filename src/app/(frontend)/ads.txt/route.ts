/**
 * AdSense の ads.txt（開示管理者のアカウント）。
 * パブリッシャーIDは ads.txt で公開される値なので、秘密ではなくコードに書く。
 * 環境変数 ADSENSE_PUBLISHER_ID があればそちらを優先する（アカウントを変えるとき用）。
 */
export const dynamic = 'force-static'

const PUBLISHER_ID = 'pub-2800275796782544'

export function GET() {
  const pub = process.env.ADSENSE_PUBLISHER_ID || PUBLISHER_ID
  return new Response(`google.com, ${pub}, DIRECT, f08c47fec0942fa0\n`, {
    headers: { 'content-type': 'text/plain; charset=utf-8' },
  })
}
