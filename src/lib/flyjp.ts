import { exportJWK, importPKCS8, importSPKI, SignJWT } from 'jose'

import { serverURL } from './env'

/**
 * FlyJP（別アプリ）へ渡す、有効期限の短い署名付きトークン。
 * 秘密鍵はこのサイトだけが持ち、FlyJP側は /api/flyjp/jwks の公開鍵で検証する。
 * トークンにはメールアドレスや表示名を入れない。
 */
const ALG = 'EdDSA'
export const FLYJP_TOKEN_TTL_SECONDS = 300

const pem = (v?: string) => v?.replace(/\\n/g, '\n')

export const flyjpConfigured = () =>
  Boolean(process.env.FLYJP_URL && process.env.FLYJP_TOKEN_PRIVATE_KEY && process.env.FLYJP_TOKEN_PUBLIC_KEY)

export const signFlyjpToken = async (member: { id: number | string; tier: string }) => {
  const key = await importPKCS8(pem(process.env.FLYJP_TOKEN_PRIVATE_KEY)!, ALG)
  const exp = Math.floor(Date.now() / 1000) + FLYJP_TOKEN_TTL_SECONDS
  const token = await new SignJWT({ tier: member.tier })
    .setProtectedHeader({ alg: ALG, kid: 'flyjp-1' })
    .setIssuer(serverURL)
    .setAudience('flyjp')
    .setSubject(`member:${member.id}`)
    .setIssuedAt()
    .setJti(crypto.randomUUID())
    .setExpirationTime(exp)
    .sign(key)
  return { token, expiresAt: new Date(exp * 1000).toISOString() }
}

export const flyjpJwks = async () => {
  const key = await importSPKI(pem(process.env.FLYJP_TOKEN_PUBLIC_KEY)!, ALG, { extractable: true })
  const jwk = await exportJWK(key)
  return { keys: [{ ...jwk, alg: ALG, use: 'sig', kid: 'flyjp-1' }] }
}
