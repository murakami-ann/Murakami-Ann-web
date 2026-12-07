import 'server-only'

import type { Payload } from 'payload'

import type { Category } from '../payload-types'
import { catLang, catName, type Lang } from './i18n'

export type CategoryNode = Category & { children: Category[] }

const parentId = (c: Category) => (c.parent == null ? null : typeof c.parent === 'object' ? c.parent.id : c.parent)

/** カテゴリを親子の形にまとめる（並び順は order）。親が見つからない子は最上位に出す */
export const getCategoryTree = async (payload: Payload) => {
  const res = await payload.find({ collection: 'categories', limit: 200, depth: 0, sort: 'order', overrideAccess: false })
  const all = res.docs
  const ids = new Set(all.map((c) => c.id))
  const roots: CategoryNode[] = all
    .filter((c) => parentId(c) == null || !ids.has(parentId(c) as number))
    .map((c) => ({ ...c, children: all.filter((k) => parentId(k) === c.id) }))
  return { all, roots, parentOf: (c: Category) => all.find((p) => p.id === parentId(c)) ?? null }
}

export const categoryHref = (c: Pick<Category, 'slug'>) => `/categories/${c.slug}`

/** メニュー用の形（表示言語に合わせた名前） */
export const toNavItems = (roots: CategoryNode[], lang: Lang) =>
  roots.map((c) => ({
    href: categoryHref(c),
    label: catName(c, lang),
    lang: catLang(c, lang),
    children: c.children.map((k) => ({ href: categoryHref(k), label: catName(k, lang), lang: catLang(k, lang) })),
  }))
