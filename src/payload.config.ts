import { postgresAdapter } from '@payloadcms/db-postgres'
import { seoPlugin } from '@payloadcms/plugin-seo'
import { lexicalEditor, UploadFeature } from '@payloadcms/richtext-lexical'
import { s3Storage } from '@payloadcms/storage-s3'
import path from 'path'
import { buildConfig } from 'payload'
import { ja } from '@payloadcms/translations/languages/ja'
import sharp from 'sharp'
import { fileURLToPath } from 'url'

import { Announcements } from './collections/Announcements'
import { ArticleReads, MemberActiveDays, TierEvents } from './collections/Activity'
import { Authors } from './collections/Authors'
import { BackgroundNotes } from './collections/BackgroundNotes'
import { Categories } from './collections/Categories'
import { Comments } from './collections/Comments'
import { DiamondApplications } from './collections/DiamondApplications'
import { Media } from './collections/Media'
import { Members } from './collections/Members'
import { bodyImageFields } from './lib/bodyImage'
import { mcp } from './mcp/plugin'
import { Posts } from './collections/Posts'
import { Submissions } from './collections/Submissions'
import { Users } from './collections/Users'
import { RelatedLinks } from './globals/RelatedLinks'
import { SiteSettings } from './globals/SiteSettings'
import { brevoAdapter } from './lib/brevoAdapter'
import { serverURL, SITE_NAME } from './lib/env'
import { flyjpConfigured, flyjpJwks } from './lib/flyjp'
import { MAX_UPLOAD_BYTES } from './lib/stripImageMetadata'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)

const r2Enabled = Boolean(process.env.R2_BUCKET && process.env.R2_ACCESS_KEY_ID && process.env.R2_ENDPOINT)
const r2PublicURL = (process.env.R2_PUBLIC_URL || '').replace(/\/$/, '')

// マイグレーションはプールを通さない直接接続で実行する
const connectionString =
  (process.env.PAYLOAD_MIGRATING && process.env.DATABASE_URL_UNPOOLED) || process.env.DATABASE_URL || ''

export default buildConfig({
  serverURL,
  admin: {
    user: Users.slug,
    meta: { titleSuffix: ` - ${SITE_NAME} 管理` },
    // Gravatar にスタッフのメールアドレス（のハッシュ）を送らない
    avatar: 'default',
    importMap: { baseDir: path.resolve(dirname) },
    components: {
      afterLogin: ['@/components/admin/DiscordLoginButton#DiscordLoginButton'],
    },
  },
  i18n: { supportedLanguages: { ja }, fallbackLanguage: 'ja' },
  // Cookie認証を受け付けるのは自サイトからのリクエストだけ
  csrf: [serverURL],
  cors: [serverURL],
  collections: [
    Users,
    Authors,
    Categories,
    Posts,
    Media,
    Members,
    Comments,
    BackgroundNotes,
    Submissions,
    DiamondApplications,
    MemberActiveDays,
    ArticleReads,
    TierEvents,
    Announcements,
  ],
  globals: [SiteSettings, RelatedLinks],
  // 本文に入れた画像は、表示サイズ・配置・キャプションを選べる（表示は src/components/RichText.tsx）
  editor: lexicalEditor({
    features: ({ defaultFeatures }) => [
      ...defaultFeatures.filter((f) => f.key !== 'upload'),
      UploadFeature({ collections: { media: { fields: bodyImageFields } } }),
    ],
  }),
  secret: process.env.PAYLOAD_SECRET || '',
  typescript: { outputFile: path.resolve(dirname, 'payload-types.ts') },
  db: postgresAdapter({
    // Neon: アプリは pooled（-pooler、PgBouncer）の DATABASE_URL、マイグレーションは直接接続の DATABASE_URL_UNPOOLED。
    // Netlify の関数は1つのインスタンスが同時に1リクエストしか処理しないので、プールは小さくてよい。
    // 接続の待ち時間は、Neon が休止から起きる時間（数百ミリ秒〜数秒）を見込んで長めにする。
    pool: { connectionString, max: 5, idleTimeoutMillis: 10_000, connectionTimeoutMillis: 15_000 },
    migrationDir: path.resolve(dirname, 'migrations'),
    // 本番ではスキーマの自動変更をしない（マイグレーションで反映する）
    push: process.env.NODE_ENV !== 'production' && !process.env.PAYLOAD_DISABLE_PUSH,
  }),
  // GraphQLは使わないので閉じる（会員限定記事が漏れる経路を減らす）
  graphQL: { disable: true },
  upload: { limits: { fileSize: MAX_UPLOAD_BYTES } },
  email: brevoAdapter({
    apiKey: process.env.BREVO_API_KEY,
    fromAddress: process.env.EMAIL_FROM || 'no-reply@example.invalid',
    fromName: SITE_NAME,
  }),
  sharp,
  endpoints: [
    {
      path: '/flyjp/jwks',
      method: 'get',
      handler: async () => {
        if (!flyjpConfigured()) return Response.json({ keys: [] })
        return Response.json(await flyjpJwks(), { headers: { 'Cache-Control': 'public, max-age=3600' } })
      },
    },
  ],
  plugins: [
    mcp,
    seoPlugin({
      collections: ['posts'],
      uploadsCollection: 'media',
      tabbedUI: true,
      generateTitle: ({ doc }) => (doc?.title ? `${doc.title} | ${SITE_NAME}` : SITE_NAME),
      generateURL: ({ doc }) => `${serverURL}/posts/${doc?.slug ?? ''}`,
    }),
    s3Storage({
      enabled: r2Enabled,
      // R2 を使わない手元の環境でも、画像の表に同じ列（prefix・_objectKey）を作る。
      // 環境ごとに表の形が変わると、本番だけ列が足りずに画像の一覧が壊れる（2026-12-08 に発生）
      alwaysInsertFields: true,
      collections: {
        media: {
          prefix: 'media',
          // 公開画像は R2 の独自ドメインから直接配信する
          ...(r2PublicURL
            ? {
                disablePayloadAccessControl: true as const,
                generateFileURL: ({ filename, prefix }: { filename: string; prefix?: string }) =>
                  `${r2PublicURL}/${prefix ? `${prefix}/` : ''}${filename}`,
              }
            : {}),
        },
      },
      bucket: process.env.R2_BUCKET || '',
      config: {
        endpoint: process.env.R2_ENDPOINT,
        region: 'auto',
        forcePathStyle: true,
        credentials: {
          accessKeyId: process.env.R2_ACCESS_KEY_ID || '',
          secretAccessKey: process.env.R2_SECRET_ACCESS_KEY || '',
        },
      },
    }),
  ],
})
