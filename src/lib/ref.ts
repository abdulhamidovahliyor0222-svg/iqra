/**
 * The invite code a visitor arrives with (`?ref=…`). It is kept on the device until the account is
 * signed in, then handed to POST /api/referral/claim exactly once.
 */

const REF_KEY = 'kiip-uz.ref.v1'

export function captureRefFromUrl(): string {
  try {
    const url = new URL(window.location.href)
    const ref = url.searchParams.get('ref')
    if (ref && ref.length >= 3) {
      localStorage.setItem(REF_KEY, ref.slice(0, 40))
      url.searchParams.delete('ref')
      window.history.replaceState(null, '', url.toString())
      return ref
    }
    return localStorage.getItem(REF_KEY) ?? ''
  } catch {
    return ''
  }
}

export function pendingRef(): string {
  try {
    return localStorage.getItem(REF_KEY) ?? ''
  } catch {
    return ''
  }
}

export function clearRef(): void {
  try {
    localStorage.removeItem(REF_KEY)
  } catch {
    /* ignore */
  }
}
