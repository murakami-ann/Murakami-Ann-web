/**
 * 初期データの投入（docs/記事構成案.md に基づく）。
 * - カテゴリ3件
 * - 初期記事9本を「下書き」で作る。本文は構成メモだけで、記事の内容は書き手が書く
 *   （にこゆきは記事の編集・監修・内容決定をしないため、公開はしない）
 * - サイト設定（非公式注記、開示する管理者名）
 * 何度実行しても重複しない。
 *
 * 使い方: pnpm seed
 */
import 'dotenv/config'

import { getPayload } from 'payload'

import config from '../src/payload.config'

type Outline = { title: string; slug: string; language: 'ja' | 'en'; points: string[] }

const CATEGORIES = [
  { name: 'はじめに', slug: 'getting-started', language: 'ja' as const, order: 10, description: 'このサイトについてと、始める前に確認すること' },
  { name: '日本で飛ぶ', slug: 'flying-in-japan', language: 'ja' as const, order: 20, description: '公開情報をもとにした、日本国内を飛ぶためのメモ' },
  { name: 'For visiting pilots', slug: 'visiting-pilots', language: 'en' as const, order: 30, description: 'Notes for pilots visiting Japan' },
]

const POSTS: Record<string, Outline[]> = {
  'getting-started': [
    { title: 'このブログについて', slug: 'about-this-blog', language: 'ja', points: ['非公式の個人ブログであること', '公開情報をもとにすること', '管制官訓練や内部資料を扱わないこと'] },
    { title: '日本でVATSIMを始める前に確認すること', slug: 'before-starting-vatsim-in-japan', language: 'ja', points: ['公式情報へのリンク集', '接続前に確認する公開資料'] },
    { title: '初めて日本国内を飛ぶ日の流れ', slug: 'first-domestic-flight-day', language: 'ja', points: ['出発前の確認', '飛行中に使う公開情報', '到着後の確認'] },
  ],
  'flying-in-japan': [
    { title: '日本の空港情報はどこで確認するか', slug: 'where-to-find-airport-information', language: 'ja', points: ['AIPなど公開資料の探し方', '出典と確認日の付け方'] },
    { title: '国内線でよく使う公開情報の読み方', slug: 'reading-public-information-for-domestic-flights', language: 'ja', points: ['パイロットが確認する項目', '公式資料へのリンク'] },
    { title: '管制がいない時間帯に飛ぶときの注意点', slug: 'flying-without-atc-coverage', language: 'ja', points: ['公開されている一般的な手順へのリンク', '個人の体験談として書く範囲'] },
  ],
  'visiting-pilots': [
    { title: 'Flying in Japan: where to find public information', slug: 'flying-in-japan-public-information', language: 'en', points: ['Official public sources', 'Separate rules that can be stated as fact from personal observations'] },
    { title: 'What to check before a domestic flight in Japan', slug: 'before-a-domestic-flight-in-japan', language: 'en', points: ['Pre-flight checks based on public documents', 'Separate rules from personal observations'] },
    { title: 'Notes for visiting pilots: local customs and communication', slug: 'local-customs-and-communication', language: 'en', points: ['Personal observations, clearly marked as such', 'Links to official procedures'] },
  ],
}

const text = (t: string) => ({ type: 'text', text: t, format: 0, style: '', mode: 'normal', detail: 0, version: 1 })
const para = (t: string) => ({ type: 'paragraph', format: '', indent: 0, version: 1, direction: 'ltr', textFormat: 0, children: [text(t)] })
const outline = (o: Outline) => ({
  root: {
    type: 'root',
    format: '',
    indent: 0,
    version: 1,
    direction: 'ltr',
    children: [
      para(o.language === 'en' ? '[Draft outline — to be written by the author]' : '【構成メモ。本文は書き手が執筆する】'),
      {
        type: 'list',
        listType: 'bullet',
        start: 1,
        tag: 'ul',
        format: '',
        indent: 0,
        version: 1,
        direction: 'ltr',
        children: o.points.map((p, i) => ({ type: 'listitem', value: i + 1, format: '', indent: 0, version: 1, direction: 'ltr', children: [text(p)] })),
      },
    ],
  },
})

const main = async () => {
  const payload = await getPayload({ config })

  await payload.updateGlobal({ slug: 'siteSettings', data: { operatorName: '北大路堀川' }, overrideAccess: true })

  for (const c of CATEGORIES) {
    const existing = await payload.find({ collection: 'categories', where: { slug: { equals: c.slug } }, limit: 1, overrideAccess: true })
    const cat = existing.docs[0] ?? (await payload.create({ collection: 'categories', data: c, overrideAccess: true }))
    for (const p of POSTS[c.slug]) {
      const found = await payload.find({ collection: 'posts', where: { slug: { equals: p.slug } }, limit: 1, draft: true, overrideAccess: true })
      if (found.docs[0]) continue
      await payload.create({
        collection: 'posts',
        draft: true,
        overrideAccess: true,
        data: {
          title: p.title,
          slug: p.slug,
          category: cat.id,
          language: p.language,
          visibility: 'public',
          content: outline(p) as never,
          _status: 'draft',
        },
      })
      payload.logger.info(`下書きを作成: ${p.title}`)
    }
  }
  payload.logger.info('初期データの投入が終わりました。記事は下書きです。書き手が本文・出典・確認日を入れて公開してください。')
  process.exit(0)
}

void main()
