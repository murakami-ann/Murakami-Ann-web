/**
 * 初期データの投入（docs/記事構成案.md に基づく）。
 * - カテゴリ3件
 * - 初期記事9本を「下書き」で作る。本文は構成メモと書き方の型（docs/記事の書き方テンプレート.md）だけで、記事の内容は書き手が書く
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

type SeedCategory = {
  name: string
  nameEn: string
  slug: string
  order: number
  description: string
  descriptionEn: string
  parent?: string
}

/**
 * カテゴリ（2026-12-07 改定）。「For visiting pilots」は廃止し、英語記事は言語切り替え（EN）で読む形にした。
 * 子カテゴリは parent に親の slug を書く。親を先に並べる。
 */
const CATEGORIES: SeedCategory[] = [
  { name: 'はじめに', nameEn: 'Getting started', slug: 'getting-started', order: 10, description: 'このサイトについてと、始める前に確認すること', descriptionEn: 'About this site and what to check first' },
  { name: '制作', nameEn: 'Making', slug: 'making', order: 20, description: 'X-Planeのリバリーやプラグインの作り方の記録', descriptionEn: 'Notes on making liveries and plugins for X-Plane' },
  { name: '日本で飛ぶ', nameEn: 'Flying in Japan', slug: 'flying-in-japan', order: 30, description: '公開情報をもとにした、日本国内を飛ぶためのメモ', descriptionEn: 'Notes for flying in Japan, based on public information' },
  { name: 'VATSIM', nameEn: 'VATSIM', slug: 'vatsim', order: 40, description: 'VATSIMについての公開情報のメモ', descriptionEn: 'Notes on VATSIM based on public information' },
  { name: '海外支部について', nameEn: 'About other divisions', slug: 'vatsim-overseas-divisions', order: 41, parent: 'vatsim', description: '海外の支部で飛ぶときに確認する公開情報', descriptionEn: 'Public information to check when flying in other divisions' },
  { name: '日本支部について', nameEn: 'About the Japan division', slug: 'vatsim-japan-division', order: 42, parent: 'vatsim', description: '日本支部の公開情報の案内（公式サイトではありません）', descriptionEn: 'A guide to public information on the Japan division (not an official site)' },
  { name: 'リアル航空解説', nameEn: 'Real-world aviation', slug: 'real-aviation', order: 50, description: '実際の航空についての解説。運航には使用しないでください', descriptionEn: 'Notes on real-world aviation. Not for real-world navigation' },
  { name: '空港', nameEn: 'Airports', slug: 'airports', order: 51, parent: 'real-aviation', description: '空港についての解説', descriptionEn: 'Notes on airports' },
  { name: '航空機', nameEn: 'Aircraft', slug: 'aircraft', order: 52, parent: 'real-aviation', description: '航空機についての解説', descriptionEn: 'Notes on aircraft' },
  { name: 'その他', nameEn: 'Other', slug: 'real-aviation-other', order: 53, parent: 'real-aviation', description: '空港・航空機以外の解説', descriptionEn: 'Other notes on real-world aviation' },
]

/** 廃止したカテゴリ。記事を移してから削除する */
const RETIRED_CATEGORIES: Record<string, string> = { 'visiting-pilots': 'flying-in-japan' }

/** 関連リンクの初期値（関連リンクが空のときだけ入れる）。公開前に書き手がURLと説明を確認する */
const LINK_LISTS = [
  {
    title: '公式情報',
    titleEn: 'Official sources',
    links: [
      { label: 'VATSIM', labelEn: 'VATSIM', url: 'https://vatsim.net/', note: 'VATSIMの公式サイト', noteEn: 'Official VATSIM website', showInFooter: true },
      { label: 'VATSIM日本支部（VATJPN）', labelEn: 'VATSIM Japan (VATJPN)', url: 'https://vatjpn.org/', note: '日本支部の公式サイト。最新の運用はこちらで確認する', noteEn: 'Official website of the Japan division. Check here for current procedures', showInFooter: true },
      { label: 'SWIM（国土交通省）', labelEn: 'SWIM (MLIT)', url: 'https://top.swim.mlit.go.jp/swim/login', note: 'AIPなどの航空情報を確認する国土交通省のサービス（AIS JAPANの後継）。ログインが必要', noteEn: 'MLIT service for aeronautical information such as the AIP (successor to AIS JAPAN). Login required', showInFooter: true },
    ],
  },
  {
    title: 'シミュレーター',
    titleEn: 'Simulators',
    links: [{ label: 'X-Plane', labelEn: 'X-Plane', url: 'https://www.x-plane.com/', note: 'X-Planeの公式サイト', noteEn: 'Official X-Plane website', showInFooter: false }],
  },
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
  // 旧「For visiting pilots」の英語記事。英語表示（EN）で読めるよう「日本で飛ぶ」に置く
  'flying-in-japan-en': [
    { title: 'Flying in Japan: where to find public information', slug: 'flying-in-japan-public-information', language: 'en', points: ['Official public sources', 'Separate rules that can be stated as fact from personal observations'] },
    { title: 'What to check before a domestic flight in Japan', slug: 'before-a-domestic-flight-in-japan', language: 'en', points: ['Pre-flight checks based on public documents', 'Separate rules from personal observations'] },
    { title: 'Notes for visiting pilots: local customs and communication', slug: 'local-customs-and-communication', language: 'en', points: ['Personal observations, clearly marked as such', 'Links to official procedures'] },
  ],
}

const text = (t: string) => ({ type: 'text', text: t, format: 0, style: '', mode: 'normal', detail: 0, version: 1 })
const para = (t: string) => ({ type: 'paragraph', format: '', indent: 0, version: 1, direction: 'ltr', textFormat: 0, children: [text(t)] })
const heading = (t: string) => ({ type: 'heading', tag: 'h2', format: '', indent: 0, version: 1, direction: 'ltr', children: [text(t)] })
const bullets = (items: string[]) => ({
  type: 'list',
  listType: 'bullet',
  start: 1,
  tag: 'ul',
  format: '',
  indent: 0,
  version: 1,
  direction: 'ltr',
  children: items.map((p, i) => ({ type: 'listitem', value: i + 1, format: '', indent: 0, version: 1, direction: 'ltr', children: [text(p)] })),
})

/**
 * 下書きの本文。構成メモと、書き方の型（docs/記事の書き方テンプレート.md）だけを入れる。
 * 中身は書き手が書く。［ ］と [ ] の案内は、公開前に書き手が消す。
 */
const TEMPLATE = {
  ja: [
    ['この記事で扱うこと', '［読み終えたパイロットが分かること・できることを1〜2文で。扱わないこと（管制官訓練、非公開の運用など）があれば一言添える］'],
    ['本文', '［見出しは自由に足してよい。規則や手順は、公開資料に書いてある範囲だけを、資料名を示しながら書く。資料は転載せず、要約とリンクにとどめる］'],
    ['個人的な観察', '［体験や印象を書くときは、規則と混ざらないようここに分ける。日時・便名・相手の管制官など、本人が分かる組み合わせは書かない。書かないなら見出しごと消す］'],
    ['公式情報で確認すること', '［最新の運用は公式情報で確認するよう案内し、資料へのリンクを置く。資料名・URL・確認日は「出典と確認日」タブにも入れる］'],
  ],
  en: [
    ['What this article covers', '[In one or two sentences: what a pilot will know after reading. Mention anything out of scope, such as controller training or non-public procedures]'],
    ['Rules and procedures', '[Add headings as needed. State only what public documents say, and name the document. Summarise and link; do not copy the document]'],
    ['Personal observations', '[Keep your own impressions here, separate from the rules. No dates, flight numbers or controller names that could identify you. Delete this section if unused]'],
    ['Check the official sources', '[Point readers to the official sources for current procedures. Also add each document, URL and check date in the 出典と確認日 tab]'],
  ],
} as const

const outline = (o: Outline) => ({
  root: {
    type: 'root',
    format: '',
    indent: 0,
    version: 1,
    direction: 'ltr',
    children: [
      para(
        o.language === 'en'
          ? '[Draft outline — to be written by the author. Remove this paragraph, the outline and every [ ] note before publishing]'
          : '【構成メモ。本文は書き手が執筆する。公開前に、この段落・構成メモ・［ ］の案内を消す】',
      ),
      bullets(o.points),
      ...TEMPLATE[o.language].flatMap(([h, note]) => [heading(h), para(note)]),
    ],
  },
})

const main = async () => {
  const payload = await getPayload({ config })

  await payload.updateGlobal({ slug: 'siteSettings', data: { operatorName: '北大路堀川' }, overrideAccess: true })

  const idBySlug: Record<string, number> = {}
  for (const c of CATEGORIES) {
    const { parent, ...data } = c
    const parentId = parent ? idBySlug[parent] : undefined
    const existing = await payload.find({ collection: 'categories', where: { slug: { equals: c.slug } }, limit: 1, overrideAccess: true })
    const cat = existing.docs[0]
      ? await payload.update({ collection: 'categories', id: existing.docs[0].id, data: { ...data, language: 'ja', parent: parentId ?? null }, overrideAccess: true })
      : await payload.create({ collection: 'categories', data: { ...data, language: 'ja', parent: parentId }, overrideAccess: true })
    idBySlug[c.slug] = cat.id
  }

  // 廃止したカテゴリの記事を移し、空になったら削除する
  for (const [oldSlug, newSlug] of Object.entries(RETIRED_CATEGORIES)) {
    const old = await payload.find({ collection: 'categories', where: { slug: { equals: oldSlug } }, limit: 1, overrideAccess: true })
    if (!old.docs[0]) continue
    await payload.update({ collection: 'posts', where: { category: { equals: old.docs[0].id } }, data: { category: idBySlug[newSlug] }, overrideAccess: true, draft: true })
    await payload.delete({ collection: 'categories', id: old.docs[0].id, overrideAccess: true })
    payload.logger.info(`カテゴリ「${oldSlug}」を廃止し、記事を「${newSlug}」へ移しました`)
  }

  for (const [key, outlines] of Object.entries(POSTS)) {
    const categoryId = idBySlug[key.replace(/-en$/, '')]
    for (const p of outlines) {
      const found = await payload.find({ collection: 'posts', where: { slug: { equals: p.slug } }, limit: 1, draft: true, overrideAccess: true })
      if (found.docs[0]) continue
      await payload.create({
        collection: 'posts',
        draft: true,
        overrideAccess: true,
        data: {
          title: p.title,
          slug: p.slug,
          category: categoryId,
          language: p.language,
          visibility: 'public',
          content: outline(p) as never,
          _status: 'draft',
        },
      })
      payload.logger.info(`下書きを作成: ${p.title}`)
    }
  }

  const links = await payload.findGlobal({ slug: 'relatedLinks', overrideAccess: true })
  // 終了したサービス（AIS JAPAN）へのリンクが残っていれば、後継の SWIM に置き換える
  const swim = LINK_LISTS[0].links.find((l) => l.url.includes('swim.mlit.go.jp'))!
  const hasAis = links.lists?.some((g) => g.links?.some((l) => l.url.includes('aisjapan.mlit.go.jp')))
  if (hasAis) {
    await payload.updateGlobal({
      slug: 'relatedLinks',
      data: {
        lists: links.lists!.map((g) => ({ ...g, links: g.links?.map((l) => (l.url.includes('aisjapan.mlit.go.jp') ? { ...l, ...swim } : l)) })),
      },
      overrideAccess: true,
    })
    payload.logger.info('関連リンクの AIS JAPAN を SWIM に置き換えました')
  } else if (!links.lists?.length) {
    await payload.updateGlobal({ slug: 'relatedLinks', data: { lists: LINK_LISTS }, overrideAccess: true })
    payload.logger.info('関連リンクの初期値を入れました。公開前にURLと説明を確認してください。')
  }

  payload.logger.info('初期データの投入が終わりました。記事は下書きです。書き手が本文・出典・確認日を入れて公開してください。')
  process.exit(0)
}

void main()
