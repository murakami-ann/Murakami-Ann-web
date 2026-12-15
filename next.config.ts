import { withPayload } from '@payloadcms/next/withPayload'
import type { NextConfig } from 'next'
import path from 'path'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(__filename)

// セキュリティヘッダーはここで付ける（Netlify以外やローカルでも同じになるように。netlify.toml には書かない）
const securityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
]

/**
 * 公開ページを Netlify の配信網（CDN）に保存する。日本からのアクセスを、日本の拠点から返すため。
 * - 保存するのは、ログインしていない人（payload-token の cookie がない人）への応答だけ。
 *   ログイン中の人は cookie の値が違うので、保存済みの応答は使われず、毎回作る。
 * - 表示言語（lang）と表示モード（theme）の cookie、URLの ? 以降ごとに別々に保存する。
 * - 5分たつと作り直す。作り直す間は古い応答を返す（最長1日）。デプロイすると全部消える。
 * - 管理画面・API・会員ページ・プレビュー・FlyJP は保存しない。
 * Netlify の Next.js ランタイムは、応答に Netlify-CDN-Cache-Control があれば書き換えない
 * （@netlify/plugin-nextjs 5.16.11 の setCacheControlHeaders）。
 */
const CACHED_PAGES = '/((?!api|admin|account|preview|flyjp|_next).*)'
const cdnHeaders = [
  // 同じURLには、ログインの有無にかかわらず同じ Netlify-Vary を返す（Netlify の決まり）
  { source: CACHED_PAGES, headers: [{ key: 'Netlify-Vary', value: 'query,cookie=payload-token|lang|theme' }] },
  {
    source: CACHED_PAGES,
    missing: [{ type: 'cookie' as const, key: 'payload-token' }],
    headers: [{ key: 'Netlify-CDN-Cache-Control', value: 'public, durable, s-maxage=300, stale-while-revalidate=86400' }],
  },
]

const nextConfig: NextConfig = {
  async headers() {
    return [{ source: '/:path*', headers: securityHeaders }, ...cdnHeaders]
  },
  images: {
    localPatterns: [
      {
        pathname: '/api/media/file/**',
      },
      // サイトのロゴ（public/brand）
      {
        pathname: '/brand/**',
      },
    ],
  },
  webpack: (webpackConfig) => {
    webpackConfig.resolve.extensionAlias = {
      '.cjs': ['.cts', '.cjs'],
      '.js': ['.ts', '.tsx', '.js', '.jsx'],
      '.mjs': ['.mts', '.mjs'],
    }

    return webpackConfig
  },
  turbopack: {
    root: path.resolve(dirname),
  },
}

export default withPayload(nextConfig, { devBundleServerPackages: false })
