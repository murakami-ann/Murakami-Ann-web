import { termsMarkdown } from '@/content/legal'

import { LegalDoc } from '../LegalDoc'

export const metadata = { title: '利用規約' }

export default function TermsPage() {
  return <LegalDoc title="利用規約" markdown={termsMarkdown} />
}
