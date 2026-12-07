'use server'

import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'

import { isLang, LANG_COOKIE } from '@/lib/i18n'

/** 同じサイト内のパスだけを戻り先として認める（//example.com や https: を弾く） */
const safePath = (v: FormDataEntryValue | null) => {
  const s = typeof v === 'string' ? v : ''
  return s.startsWith('/') && !s.startsWith('//') && !s.startsWith('/\\') ? s.slice(0, 300) : '/'
}

/** 表示言語を切り替えて、同じページへ戻る */
export async function setLanguage(form: FormData) {
  const lang = form.get('lang')
  if (isLang(lang)) {
    ;(await cookies()).set(LANG_COOKIE, lang, {
      path: '/',
      maxAge: 60 * 60 * 24 * 365,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      httpOnly: true,
    })
  }
  redirect(safePath(form.get('back')))
}
