/**
 * Builders de redirect OAuth / recovery - Expo e PWA.
 */

export function buildAuthCallbackUrl(origin: string, path = '/auth/callback'): string
{
  const base = origin.replace(/\/$/, '')
  const p = path.startsWith('/') ? path : `/${path}`
  return `${base}${p}`
}

export function buildResetPasswordUrl(origin: string): string
{
  return buildAuthCallbackUrl(origin, '/reset-password')
}

export function buildJoinUrl(origin: string, code: string): string
{
  return `${origin.replace(/\/$/, '')}/join/${code.toUpperCase()}`
}

/** Código aleatório de convite (mesmo alfabeto do PWA) */
export function randomFriendInviteCode(): string
{
  // 32 letras: byte % 32 não enviesa. Math.random só onde não há crypto
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  const bytes = new Uint8Array(8)
  const c = (globalThis as { crypto?: { getRandomValues?: (a: Uint8Array) => Uint8Array } }).crypto
  if (c?.getRandomValues) c.getRandomValues(bytes)
  else for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256)
  let out = ''
  for (const b of bytes) out += chars[b % chars.length]
  return out
}

export type AuthCallbackParams = {
  code: string | null
  tokenHash: string | null
  accessToken: string | null
  refreshToken: string | null
  type: string | null
  error: string | null
  errorDescription: string | null
  state: string | null
}

/** Extrai code/token_hash/hash de um href de OAuth ou recovery. */
export function parseAuthCallbackParams(href: string): AuthCallbackParams
{
  let url: URL
  try
  {
    url = new URL(href.trim())
  }
  catch
  {
    return {
      code: null,
      tokenHash: null,
      accessToken: null,
      refreshToken: null,
      type: null,
      error: null,
      errorDescription: null,
      state: null,
    }
  }

  const hash = new URLSearchParams(url.hash.replace(/^#/, ''))
  return {
    code: url.searchParams.get('code') || hash.get('code'),
    tokenHash:
      url.searchParams.get('token_hash') ||
      url.searchParams.get('token') ||
      hash.get('token_hash') ||
      hash.get('token'),
    accessToken: hash.get('access_token') || url.searchParams.get('access_token'),
    refreshToken: hash.get('refresh_token') || url.searchParams.get('refresh_token'),
    type: hash.get('type') || url.searchParams.get('type'),
    error: url.searchParams.get('error') || hash.get('error'),
    errorDescription:
      url.searchParams.get('error_description') || hash.get('error_description'),
    state: url.searchParams.get('state'),
  }
}
