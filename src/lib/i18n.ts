/**
 * 表示言語（日本語／English）。
 *
 * - 切り替えるのはメニュー・ボタン・見出しなどの画面の文言と、記事一覧の絞り込み（その言語の記事だけを並べる）。
 * - 記事本文は記事ごとの「言語」に従う。日本語記事と英語記事は別々に書く（対訳にはしない）。
 * - 会員まわり・規約類は日本語のみ。英語表示のときは、その旨を一行出す。
 *
 * 選んだ言語は cookie `lang` に保存する（既定は日本語）。
 */
export const LANGS = ['ja', 'en'] as const
export type Lang = (typeof LANGS)[number]
export const LANG_COOKIE = 'lang'

/** 表示モード（ライト／ナイト）。cookie `theme`。未選択なら OS の設定に従う */
export const THEMES = ['light', 'dark'] as const
export type Theme = (typeof THEMES)[number]
export const THEME_COOKIE = 'theme'
export const isTheme = (v: unknown): v is Theme => v === 'light' || v === 'dark'

export const isLang = (v: unknown): v is Lang => v === 'ja' || v === 'en'

type Named = { name: string; nameEn?: string | null; description?: string | null; descriptionEn?: string | null }

/** カテゴリ名。英語表示で英語名が空なら日本語名を出す */
export const catName = (c: Named, lang: Lang) => (lang === 'en' && c.nameEn ? c.nameEn : c.name)
export const catDescription = (c: Named, lang: Lang) =>
  lang === 'en' ? c.descriptionEn || null : c.description || null
/** 英語表示で日本語名に戻ったときは lang="ja" を付ける */
export const catLang = (c: Named, lang: Lang): Lang | undefined => (lang === 'en' && !c.nameEn ? 'ja' : undefined)

const ja = {
  skip: '本文へ移動',
  home: 'ホーム',
  about: '運営者情報',
  contact: 'お問い合わせ',
  newsH: 'お知らせ',
  login: 'ログイン',
  register: '会員登録',
  myPage: 'マイページ',
  menu: 'メニュー',
  close: '閉じる',
  mainNav: 'サイト内',
  links: '関連リンク',
  langLabel: '表示言語',
  toNight: 'ナイトモードにする',
  toLight: 'ライトモードにする',
  intro:
    'フライトシミュレーターについての個人の記録です。日本で飛ぶための公開情報のメモ、VATSIMの案内、実際の航空の解説、X-Planeのリバリーやプラグインの作り方を扱います。',
  readLatest: '新しい記事を読む',
  browseCats: 'カテゴリから探す',
  latestH: '新しい記事',
  latestP: '公開情報をもとにしたメモと、作り方の記録を新しい順に並べています。',
  catsH: 'カテゴリから探す',
  catsP: '知りたいことに近いカテゴリを選んでください。',
  postCount: (n: number) => `${n} 件の記事`,
  noPosts: 'まだ記事がありません',
  noPostsHere: 'このカテゴリの記事は準備中です。',
  seeLatest: 'トップページから新しい記事をご覧ください。',
  membersOnly: '会員限定',
  articlesIn: (c: string) => `${c}の記事`,
  allIn: (c: string) => `${c}の記事一覧`,
  otherPosts: 'ほかの記事',
  subcats: 'このカテゴリの中の分類',
  notFoundTitle: 'ページが見つかりません',
  notFoundBody: 'URLが変わったか、記事が非公開になった可能性があります。',
  backHome: 'トップページへ',
  jaOnly: null as string | null,
  linksTitle: '関連リンク',
  linksIntro:
    '公式情報やシミュレーターなど、このサイトの記事で参照している外部サイトの一覧です。最新の運用は、それぞれの公式情報でご確認ください。',
  linksEmpty: 'リンクは準備中です。',
  external: '外部サイト',
  footer: {
    tagline: 'フライトシミュレーターについての個人の記録。公開情報をもとにした、非公式のメモです。',
    categories: 'カテゴリ',
    read: '読む',
    latest: '新しい記事',
    members: '会員',
    site: 'このサイトについて',
    privacy: 'プライバシーポリシー',
    terms: '利用規約',
    official: '外部の公式情報',
    allLinks: '関連リンクの一覧',
    toTop: 'ページの先頭へ',
    unofficial: '個人が運営する非公式サイトです。VATSIM・VATJPNの公式サイトではありません。',
    unofficial2: '実際の航空機の運航には使用しないでください。',
  },
  noticeLabel: '非公式であることの注記',
}

export type Dict = typeof ja

const en: Dict = {
  skip: 'Skip to content',
  home: 'Home',
  about: 'About',
  contact: 'Contact',
  newsH: 'News',
  login: 'Log in',
  register: 'Sign up',
  myPage: 'My page',
  menu: 'Menu',
  close: 'Close',
  mainNav: 'Site',
  links: 'Links',
  langLabel: 'Language',
  toNight: 'Switch to night mode',
  toLight: 'Switch to light mode',
  intro:
    'Personal notes on flight simulation: public information for flying in Japan, guides to VATSIM, notes on real-world aviation, and how to make liveries and plugins for X-Plane.',
  readLatest: 'Read the latest',
  browseCats: 'Browse by category',
  latestH: 'Latest articles',
  latestP: 'Notes based on public information, newest first.',
  catsH: 'Browse by category',
  catsP: 'Pick the category closest to what you want to know.',
  postCount: (n: number) => `${n} article${n === 1 ? '' : 's'}`,
  noPosts: 'No articles in English yet',
  noPostsHere: 'There are no English articles in this category yet.',
  seeLatest: 'See the latest articles on the home page, or switch to 日本語.',
  membersOnly: 'Members',
  articlesIn: (c: string) => `More in ${c}`,
  allIn: (c: string) => `All articles in ${c}`,
  otherPosts: 'Other articles',
  subcats: 'In this category',
  notFoundTitle: 'Page not found',
  notFoundBody: 'The URL may have changed, or the article may no longer be public.',
  backHome: 'Back to home',
  jaOnly: 'This page is available in Japanese only.',
  linksTitle: 'Links',
  linksIntro:
    'External sites referred to in our articles, including official sources and simulators. Always check the official sources for current procedures.',
  linksEmpty: 'No links yet.',
  external: 'External site',
  footer: {
    tagline: 'Personal, unofficial notes on flight simulation, based on public information.',
    categories: 'Categories',
    read: 'Read',
    latest: 'Latest articles',
    members: 'Members',
    site: 'About this site',
    privacy: 'Privacy policy (Japanese)',
    terms: 'Terms of use (Japanese)',
    official: 'Official sources',
    allLinks: 'All links',
    toTop: 'Back to top',
    unofficial: 'An unofficial site run by individuals. Not affiliated with VATSIM or VATJPN.',
    unofficial2: 'Not for real-world navigation.',
  },
  noticeLabel: 'Unofficial site notice',
}

export const DICTS: Record<Lang, Dict> = { ja, en }
