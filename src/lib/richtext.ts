/** Lexicalの本文から簡単なプレーンテキストを取り出す（抜粋が無いときの説明文用） */
export const lexicalToPlain = (value: unknown, max = 140): string => {
  const out: string[] = []
  const walk = (n: unknown) => {
    if (!n || typeof n !== 'object') return
    const node = n as { text?: string; children?: unknown[] }
    if (typeof node.text === 'string') out.push(node.text)
    node.children?.forEach(walk)
  }
  walk((value as { root?: unknown })?.root)
  const s = out.join('').replace(/\s+/g, ' ').trim()
  return s.length > max ? `${s.slice(0, max)}…` : s
}
