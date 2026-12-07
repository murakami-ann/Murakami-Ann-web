import 'server-only'

import { cookies } from 'next/headers'
import { cache } from 'react'

import { DICTS, isLang, LANG_COOKIE, type Lang } from './i18n'

/** 現在のリクエストの表示言語（cookie。既定は日本語） */
export const getLang = cache(async (): Promise<Lang> => {
  const v = (await cookies()).get(LANG_COOKIE)?.value
  return isLang(v) ? v : 'ja'
})

export const getDict = async () => {
  const lang = await getLang()
  return { lang, t: DICTS[lang] }
}
