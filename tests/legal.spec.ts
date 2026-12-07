import { marked } from 'marked'
import { describe, expect, it } from 'vitest'

import { privacyMarkdown, termsMarkdown } from '@/content/legal'

/**
 * 規約類のリンク。URLをそのまま書くと、直後の全角文字（「）でパーソナライズ…」など）まで
 * リンクに含まれてしまうため、[表示名](URL) の形で書く。
 */
describe('規約類のリンク', () => {
  for (const [name, md] of [
    ['プライバシーポリシー', privacyMarkdown],
    ['利用規約', termsMarkdown],
  ] as const) {
    it(`${name}: リンク先が半角のURLだけで、後ろの文章を巻き込まない`, () => {
      const html = marked.parse(md, { async: false }) as string
      const hrefs = [...html.matchAll(/href="([^"]*)"/g)].map((m) => m[1])
      // 外部は https のURL、サイト内は「/」で始まるパス
      for (const href of hrefs) expect(href).toMatch(/^(https:\/\/|\/(?!\/))[\x21-\x7e]+$/)
      const texts = [...html.matchAll(/<a [^>]*>([^<]*)<\/a>/g)].map((m) => m[1])
      for (const t of texts) expect(t).not.toMatch(/[。、）]/)
    })
  }
})
