import 'server-only'

import { cookies } from 'next/headers'
import { cache } from 'react'

import { DICTS, isLang, isTheme, LANG_COOKIE, THEME_COOKIE, type Lang, type Theme } from './i18n'

/** 現在のリクエストの表示言語（cookie。既定は日本語） */
export const getLang = cache(async (): Promise<Lang> => {
  const v = (await cookies()).get(LANG_COOKIE)?.value
  return isLang(v) ? v : 'ja'
})

export const getDict = async () => {
  const lang = await getLang()
  return { lang, t: DICTS[lang] }
}

/** 選ばれた表示モード。未選択なら null（OS の設定に従う） */
export const getTheme = cache(async (): Promise<Theme | null> => {
  const v = (await cookies()).get(THEME_COOKIE)?.value
  return isTheme(v) ? v : null
})
