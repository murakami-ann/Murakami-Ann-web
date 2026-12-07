'use server'

import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'

import { isLang, isTheme, LANG_COOKIE, THEME_COOKIE } from '@/lib/i18n'

/** 同じサイト内のパスだけを戻り先として認める（//example.com や https: を弾く） */
const safePath = (v: FormDataEntryValue | null) => {
  const s = typeof v === 'string' ? v : ''
  return s.startsWith('/') && !s.startsWith('//') && !s.startsWith('/\\') ? s.slice(0, 300) : '/'
}

const prefCookie = {
  path: '/',
  maxAge: 60 * 60 * 24 * 365,
  sameSite: 'lax' as const,
  secure: process.env.NODE_ENV === 'production',
  httpOnly: true,
}

/** 表示言語を切り替えて、同じページへ戻る */
export async function setLanguage(form: FormData) {
  const lang = form.get('lang')
  if (isLang(lang)) (await cookies()).set(LANG_COOKIE, lang, prefCookie)
  redirect(safePath(form.get('back')))
}

/** 表示モード（ライト／ナイト）を切り替えて、同じページへ戻る */
export async function setTheme(form: FormData) {
  const theme = form.get('theme')
  if (isTheme(theme)) (await cookies()).set(THEME_COOKIE, theme, prefCookie)
  redirect(safePath(form.get('back')))
}
