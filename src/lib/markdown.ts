import { convertMarkdownToLexical, editorConfigFactory } from '@payloadcms/richtext-lexical'
import type { SanitizedConfig } from 'payload'

/** Markdown欄に中身があるか（空白だけなら無いとみなす） */
export const hasMarkdown = (v: unknown): v is string => typeof v === 'string' && v.trim().length > 0

/** 1MB を超える貼り付けは断る（本文としては長すぎる） */
const MAX_MARKDOWN = 1_000_000

let editorConfig: ReturnType<typeof editorConfigFactory.default> | null = null

/** Markdown を、管理画面の本文（Lexical）と同じ形に変換する */
export const markdownToContent = async (config: SanitizedConfig, markdown: string) => {
  if (markdown.length > MAX_MARKDOWN) throw new Error('Markdownが長すぎます（100万文字まで）。')
  editorConfig ??= editorConfigFactory.default({ config })
  // 改行コードをそろえ、先頭の BOM を外す
  const text = markdown.replace(/^﻿/, '').replace(/\r\n?/g, '\n')
  return convertMarkdownToLexical({ editorConfig: await editorConfig, markdown: text })
}
