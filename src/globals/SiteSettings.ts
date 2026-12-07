import type { GlobalConfig } from 'payload'

import { anyone, hasRole, roles } from '../access'

export const DEFAULT_NOTICE_JA =
  '村上庵は個人が運営する非公式サイトであり、VATSIMおよびVATJPNの公式サイトではありません。掲載内容は公開情報をもとにしたパイロット向けの解説で、組織の見解、管制官訓練、内部資料の公開を目的とするものではありません。最新の運用は公式情報でご確認ください。実際の航空機の運航には使用しないでください。'
export const DEFAULT_NOTICE_EN =
  'Murakami-an is an unofficial site run by individuals. It is not affiliated with VATSIM or VATJPN. Articles are personal notes based on public information for pilots; they do not represent any organisation, are not controller training, and do not disclose internal material. Always check official sources for current procedures. Not for real-world navigation.'

export const SiteSettings: GlobalConfig = {
  slug: 'siteSettings',
  label: 'サイト設定',
  admin: { group: '運営' },
  access: { read: anyone, update: roles('owner', 'admin') },
  fields: [
    { name: 'unofficialNoticeJa', label: '非公式注記（日本語）', type: 'textarea', required: true, defaultValue: DEFAULT_NOTICE_JA },
    { name: 'unofficialNoticeEn', label: '非公式注記（English）', type: 'textarea', required: true, defaultValue: DEFAULT_NOTICE_EN },
    {
      name: 'operatorName',
      label: '開示する管理者名',
      type: 'text',
      required: true,
      defaultValue: '北大路堀川',
      admin: { description: '運営者情報に表示する名前。開示するのはこの1名のみ。' },
    },
    {
      name: 'contactEmail',
      label: '問い合わせ先メールアドレス（サイト専用）',
      type: 'email',
      // サイト設定は誰でも読めるので、この項目だけはAPIから返さない（フォームの送信処理はサーバー側で読む）
      access: { read: ({ req }) => hasRole(req.user, 'owner', 'admin') },
      admin: {
        description: 'お問い合わせフォームの送信先。サイト上には表示しない。既存の個人アドレスではなく、サイト専用のアドレスを使う。',
      },
    },
    { name: 'contactNote', label: '問い合わせについての補足', type: 'textarea' },
  ],
}
