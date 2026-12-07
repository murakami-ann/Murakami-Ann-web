import type { CollectionConfig } from 'payload'

import { anyone, roles } from '../access'
import { ALLOWED_IMAGE_TYPES, stripImageMetadata } from '../lib/stripImageMetadata'

/**
 * 画像。必ずサーバー経由でアップロードし（clientUploads は使わない）、
 * EXIF等を削除してから Cloudflare R2 に保存する。
 * 注意: R2の公開URLは誰でも開けるため、会員限定記事の画像も公開扱いになる。
 */
export const Media: CollectionConfig = {
  slug: 'media',
  labels: { singular: '画像', plural: '画像' },
  admin: { group: '記事' },
  access: {
    read: anyone,
    create: roles('owner', 'writer'),
    update: roles('owner', 'writer'),
    delete: roles('owner', 'writer'),
  },
  hooks: {
    beforeOperation: [stripImageMetadata],
  },
  fields: [
    { name: 'alt', label: '代替テキスト', type: 'text', required: true },
    {
      name: 'reviewed',
      label: '個人情報が写っていないことを確認した',
      type: 'checkbox',
      defaultValue: false,
      admin: {
        description: 'CID、実名、Discordの通知、ファイルパス、コールサインなどが写っていないか確認する。',
      },
    },
  ],
  upload: {
    mimeTypes: ALLOWED_IMAGE_TYPES,
    imageSizes: [
      { name: 'card', width: 640, formatOptions: { format: 'webp', options: { quality: 80 } } },
      { name: 'wide', width: 1440, formatOptions: { format: 'webp', options: { quality: 85 } } },
    ],
    adminThumbnail: 'card',
    focalPoint: false,
    crop: false,
  },
}
