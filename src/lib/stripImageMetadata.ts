import type { CollectionBeforeOperationHook } from 'payload'
import { APIError } from 'payload'
import sharp from 'sharp'

export const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp']
/** Netlify Functions の本文サイズ上限（約6MB）に余裕を持たせた上限 */
export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024

/**
 * アップロードされた画像を、保存前にサーバー側でWebPへ再変換する。
 * sharp は withMetadata を指定しない限り EXIF・GPS・XMP・ICC 等を出力しないため、
 * 再変換によって位置情報やカメラ情報が確実に消える。
 * 向き（Orientation）は rotate() で画素に反映してから捨てる。
 */
export const stripImageMetadata: CollectionBeforeOperationHook = async ({ args, operation }) => {
  if (operation !== 'create' && operation !== 'update') return args
  const file = args.req?.file
  if (!file?.data) return args

  if (!ALLOWED_IMAGE_TYPES.includes(file.mimetype)) {
    throw new APIError('JPEG、PNG、WebPの画像だけをアップロードできます。', 400)
  }
  if (file.data.length > MAX_UPLOAD_BYTES) {
    throw new APIError('画像は4MB以下にしてください。', 400)
  }

  const data = await sharp(file.data, { failOn: 'error' })
    .rotate()
    .webp({ quality: 88 })
    .toBuffer()

  const base = (file.name || 'image').replace(/\.[^.]+$/, '').replace(/[^\w.-]+/g, '-') || 'image'
  args.req.file = {
    ...file,
    data,
    mimetype: 'image/webp',
    name: `${base}.webp`,
    size: data.length,
  }
  return args
}
