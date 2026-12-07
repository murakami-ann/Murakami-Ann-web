import { privacyMarkdown } from '@/content/legal'

import { LegalDoc } from '../LegalDoc'

export const metadata = { title: 'プライバシーポリシー' }

export default function PrivacyPage() {
  return <LegalDoc title="プライバシーポリシー" markdown={privacyMarkdown} />
}
