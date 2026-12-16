/**
 * The BYOK key vault: AES-256-GCM, one random 12-byte IV per record, and every record bound by AAD to
 * `byok:{userId}:{provider}` so a ciphertext copied to another account or purpose fails to decrypt.
 *
 * A key is tested against its provider before it is stored, and only `last4` is ever read back.
 */
import { type Env, enc, dec, hex, uuid } from './lib'
import { testUpstageKey } from './upstage'

export const KEY_VERSION = 1

export class VaultConfigError extends Error {
  constructor(message = 'KEY_ENCRYPTION_KEY missing or invalid') {
    super(message)
    this.name = 'VaultConfigError'
  }
}

function masterKeyBytes(raw: string | undefined): Uint8Array {
  const v = raw?.trim()
  if (!v) throw new VaultConfigError()
  if (/^[0-9a-fA-F]{64}$/.test(v)) {
    const out = new Uint8Array(32)
    for (let i = 0; i < 32; i++) out[i] = parseInt(v.slice(i * 2, i * 2 + 2), 16)
    return out
  }
  try {
    const bytes = Uint8Array.from(atob(v.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))
    if (bytes.length === 32) return bytes
  } catch {
    /* fall through */
  }
  throw new VaultConfigError('KEY_ENCRYPTION_KEY must be 32 bytes (hex or base64)')
}

const aad = (userId: string, provider: string) => enc.encode(`byok:${userId}:${provider}`)

async function aesKey(env: Env): Promise<CryptoKey> {
  const bytes = masterKeyBytes(env.KEY_ENCRYPTION_KEY)
  return crypto.subtle.importKey('raw', bytes as BufferSource, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt'])
}

export const vaultConfigured = (env: Env) => {
  try {
    masterKeyBytes(env.KEY_ENCRYPTION_KEY)
    return true
  } catch {
    return false
  }
}

export interface SealedKey {
  ciphertext: ArrayBuffer
  iv: ArrayBuffer
  keyVersion: number
  last4: string
}

export async function sealKey(env: Env, userId: string, provider: string, plaintext: string): Promise<SealedKey> {
  const key = await aesKey(env)
  const value = plaintext.trim()
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const ct = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: iv as BufferSource, additionalData: aad(userId, provider) as BufferSource },
    key,
    enc.encode(value),
  )
  return { ciphertext: ct, iv: iv.buffer.slice(iv.byteOffset, iv.byteOffset + iv.byteLength) as ArrayBuffer, keyVersion: KEY_VERSION, last4: value.slice(-4) }
}

function blobToBytes(v: unknown): Uint8Array {
  if (v instanceof Uint8Array) return v
  if (v instanceof ArrayBuffer) return new Uint8Array(v)
  if (Array.isArray(v)) return Uint8Array.from(v as number[])
  throw new Error('unexpected_blob')
}

export async function openKey(env: Env, userId: string, provider: string): Promise<string | null> {
  if (!vaultConfigured(env)) return null
  const row = await env.DB.prepare('SELECT ciphertext, iv, key_version FROM vault_keys WHERE user_id = ?1 AND provider = ?2')
    .bind(userId, provider)
    .first()
  if (!row) return null
  try {
    const key = await aesKey(env)
    const plain = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: blobToBytes(row.iv) as BufferSource, additionalData: aad(userId, provider) as BufferSource },
      key,
      blobToBytes(row.ciphertext) as BufferSource,
    )
    return dec.decode(plain)
  } catch {
    // Wrong key version, a rotated master key or a tampered row: treat as "no key", never crash the request.
    return null
  }
}

export async function saveKey(env: Env, userId: string, provider: string, key: string): Promise<void> {
  const sealed = await sealKey(env, userId, provider, key)
  await env.DB.prepare(
    `INSERT INTO vault_keys (user_id, provider, ciphertext, iv, key_version, last4, updated_at)
     VALUES (?1,?2,?3,?4,?5,?6,?7)
     ON CONFLICT(user_id, provider) DO UPDATE SET
       ciphertext=excluded.ciphertext, iv=excluded.iv, key_version=excluded.key_version,
       last4=excluded.last4, updated_at=excluded.updated_at`,
  )
    .bind(userId, provider, sealed.ciphertext, sealed.iv, sealed.keyVersion, sealed.last4, Date.now())
    .run()
}

export async function deleteKey(env: Env, userId: string, provider: string): Promise<void> {
  await env.DB.prepare('DELETE FROM vault_keys WHERE user_id = ?1 AND provider = ?2').bind(userId, provider).run()
}

export async function listKeys(env: Env, userId: string): Promise<{ provider: string; last4: string; updatedAt: number }[]> {
  try {
    const { results } = await env.DB.prepare('SELECT provider, last4, updated_at FROM vault_keys WHERE user_id = ?1 ORDER BY provider')
      .bind(userId)
      .all()
    return (results ?? []).map((r: any) => ({ provider: String(r.provider), last4: String(r.last4), updatedAt: Number(r.updated_at) }))
  } catch {
    return []
  }
}

export type KeyTestFailure = 'invalid_key' | 'rate_limited' | 'upstream_error' | 'network_error' | 'bad_response' | 'unsupported_provider'
export type KeyTest = { ok: true; models: string[] } | { ok: false; code: KeyTestFailure }

/** Validate a key with the provider's own catalogue call before it is stored. Returns model ids when available. */
export async function testKey(provider: string, key: string): Promise<KeyTest> {
  const call = async (url: string, headers: Record<string, string>): Promise<KeyTest> => {
    let res: Response
    try {
      res = await fetch(url, { headers })
    } catch {
      return { ok: false, code: 'network_error' }
    }
    // Google answers 400 for a malformed key as well as 401/403 for a refused one.
    if (res.status === 400 || res.status === 401 || res.status === 403) return { ok: false, code: 'invalid_key' }
    if (res.status === 429) return { ok: false, code: 'rate_limited' }
    if (!res.ok) return { ok: false, code: 'upstream_error' }
    let body: any
    try {
      body = await res.json()
    } catch {
      return { ok: false, code: 'bad_response' }
    }
    if (provider === 'gemini') {
      const models: string[] = (body?.models ?? [])
        .filter((m: any) => !Array.isArray(m?.supportedGenerationMethods) || m.supportedGenerationMethods.includes('generateContent'))
        .map((m: any) => String(m?.name ?? '').replace(/^models\//, ''))
        .filter(Boolean)
      return { ok: true, models: models.slice(0, 60) }
    }
    const ids: string[] = (body?.data ?? []).map((m: any) => String(m?.id ?? '')).filter(Boolean)
    return { ok: true, models: ids.slice(0, 60) }
  }

  if (provider === 'gemini') {
    return call('https://generativelanguage.googleapis.com/v1beta/models?pageSize=200', { 'x-goog-api-key': key })
  }
  if (provider === 'upstage') {
    const status = await testUpstageKey(key)
    if (status === 'ok') return { ok: true, models: ['solar-pro2', 'solar-pro'] }
    return { ok: false, code: status === 'network_error' ? 'network_error' : status }
  }
  if (provider === 'openrouter') {
    const tested = await call('https://openrouter.ai/api/v1/key', { Authorization: `Bearer ${key}` })
    if (!tested.ok) return tested
    const models = await call('https://openrouter.ai/api/v1/models', { Authorization: `Bearer ${key}` })
    return models.ok ? models : tested
  }
  return { ok: false, code: 'unsupported_provider' }
}

export const keyLast4 = (k: string) => k.trim().slice(-4)
export const newVaultId = () => uuid()
export { hex }
