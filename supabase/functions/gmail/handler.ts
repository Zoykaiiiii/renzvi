const readScope = 'https://www.googleapis.com/auth/gmail.readonly'
const sendScope = 'https://www.googleapis.com/auth/gmail.send'
const identityScopes = ['openid', 'https://www.googleapis.com/auth/userinfo.email']
const tokenEndpoint = 'https://oauth2.googleapis.com/token'
const encoder = new TextEncoder()
const decoder = new TextDecoder()

type Link = { email: string; credential: string | null }
type Store = {
  plan(user: string, authorization: string): Promise<string>
  find(user: string): Promise<Link | undefined>
  save(user: string, link: Link): Promise<void>
  replace(user: string, previous: string, credential: string | null): Promise<boolean>
  remove(user: string): Promise<void>
}
type Settings = {
  supabaseUrl: string
  publishableKey: string
  clientId: string
  clientSecret: string
  redirectUri: string
  encryptionKey: string
}
type Consent = { verifier: string; expiresAt: number; read?: boolean; send?: boolean; account?: string }
type Credential = { refresh: string; read: boolean; send: boolean }
type GoogleTokens = { access_token?: string; refresh_token?: string; expires_in?: number; scope?: string; error?: string }

const base64url = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '')
const unbase64 = (value: string) => Uint8Array.from(atob(value.replaceAll('-', '+').replaceAll('_', '/')), char => char.charCodeAt(0))

export function gmailSession(settings: Settings, store: Store, request = fetch) {
  const origin = settings.redirectUri ? new URL(settings.redirectUri).origin : ''
  let key: Promise<CryptoKey> | undefined
  const encryptionKey = () => key ??= crypto.subtle.importKey('raw', unbase64(settings.encryptionKey), 'AES-GCM', false, ['encrypt', 'decrypt'])

  async function seal(text: string, binding: string) {
    const iv = crypto.getRandomValues(new Uint8Array(12))
    const encrypted = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: encoder.encode(binding) }, await encryptionKey(), encoder.encode(text))
    return `${base64url(iv)}.${base64url(new Uint8Array(encrypted))}`
  }

  async function unseal(text: string, binding: string) {
    const [iv, encrypted] = text.split('.')
    const clear = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unbase64(iv), additionalData: encoder.encode(binding) }, await encryptionKey(), unbase64(encrypted))
    return decoder.decode(clear)
  }

  async function grant(params: Record<string, string>) {
    const response = await request(tokenEndpoint, {
      method: 'POST',
      body: new URLSearchParams({ client_id: settings.clientId, client_secret: settings.clientSecret, ...params }),
      signal: AbortSignal.timeout(8000),
    })
    const data: GoogleTokens = await response.json()
    if (response.status === 400 && data.error === 'invalid_grant') return null
    if (!response.ok || typeof data.access_token !== 'string' || !data.access_token || typeof data.expires_in !== 'number' ||
        !Number.isFinite(data.expires_in) || data.expires_in <= 0) throw new Error('Google token request failed')
    return { token: data.access_token, expiresAt: Date.now() + data.expires_in * 1000, scope: data.scope, refresh: data.refresh_token }
  }

  function permissions(value: string | undefined, requested: { read: boolean; send: boolean }) {
    const scopes = value?.trim().split(/\s+/) ?? []
    if (scopes.some(scope => !(
      scope === readScope && requested.read ||
      scope === sendScope && requested.send ||
      requested.send && (identityScopes.includes(scope) || scope === 'email')
    ))) return null
    const read = scopes.includes(readScope)
    const send = scopes.includes(sendScope)
    return read || send ? { read, send } : null
  }

  const ready = (email: string, access: { token: string; expiresAt: number }, granted: { read: boolean; send: boolean }) =>
    ({ status: 'ready', email, token: access.token, expiresAt: access.expiresAt, ...granted })

  async function openCredential(credential: string, user: string): Promise<Credential> {
    const clear = await unseal(credential, `refresh:${user}`)
    return clear.startsWith('{') ? JSON.parse(clear) : { refresh: clear, read: true, send: false }
  }

  return async (req: Request) => {
    const headers = { 'Cache-Control': 'no-store', Vary: 'Origin' }
    if (!origin || req.headers.get('origin') !== origin) return new Response(null, { status: 403, headers })
    const cors = {
      ...headers,
      'Access-Control-Allow-Origin': origin,
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-requested-with',
    }
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors })
    const json = (data: object, status = 200) => Response.json(data, { status, headers: cors })
    if (req.method !== 'POST' || req.headers.get('x-requested-with') !== 'XmlHttpRequest') return json({ status: 'error' }, 405)
    const authorization = req.headers.get('authorization')
    if (!authorization?.startsWith('Bearer ')) return json({ status: 'error' }, 401)
    const body = await req.json().catch(() => null)
    const action = body?.action
    if (!['start', 'finish', 'restore', 'disconnect'].includes(action)) return json({ status: 'error' }, 400)
    try {
      if (!settings.clientId || !settings.clientSecret || !settings.encryptionKey) return json({ status: 'error' }, 503)
      const auth = await request(`${settings.supabaseUrl}/auth/v1/user`, {
        headers: { authorization, apikey: settings.publishableKey },
        signal: AbortSignal.timeout(8000),
      })
      if (auth.status === 401 || auth.status === 403) return json({ status: 'error' }, 401)
      if (!auth.ok) return json({ status: 'error' }, 503)
      const { id: user } = await auth.json()
      if (typeof user !== 'string' || !user) return json({ status: 'error' }, 401)
      // La dissociation reste possible après un changement d’abonnement.
      if (action === 'disconnect') {
        await store.remove(user)
        return json({ status: 'missing' })
      }
      if (await store.plan(user, authorization) !== 'worker') return json({ status: 'error' }, 403)

      if (action === 'start') {
        // Les clients précédents demandent la lecture seule.
        const read = body.read ?? true
        const send = body.send ?? false
        if (typeof read !== 'boolean' || typeof send !== 'boolean' || !(read || send) ||
            (body.sameAccount !== undefined && typeof body.sameAccount !== 'boolean')) return json({ status: 'error' }, 400)
        const account = body.sameAccount ? (await store.find(user))?.email : undefined
        if (body.sameAccount && !account) return json({ status: 'error' }, 409)
        const scopes = [...(read ? [readScope] : []), ...(send ? [sendScope, ...identityScopes] : [])]
        const verifier = base64url(crypto.getRandomValues(new Uint8Array(32)))
        const challenge = base64url(new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(verifier))))
        const state = await seal(JSON.stringify({ verifier, expiresAt: Date.now() + 600_000, read, send, account }), `consent:${user}`)
        const url = new URL('https://accounts.google.com/o/oauth2/v2/auth')
        url.search = new URLSearchParams({
          client_id: settings.clientId, redirect_uri: settings.redirectUri, response_type: 'code',
          scope: scopes.join(' '), access_type: 'offline', prompt: account ? 'consent' : 'consent select_account',
          include_granted_scopes: 'false', ...(account ? { login_hint: account } : {}),
          state, code_challenge: challenge, code_challenge_method: 'S256',
        }).toString()
        return json({ status: 'authorize', url: url.href })
      }

      if (action === 'finish') {
        if (typeof body.code !== 'string' || !body.code || body.code.length > 4096 ||
            typeof body.state !== 'string' || body.state.length > 1024) return json({ status: 'error' }, 400)
        const consent: Consent | null = await unseal(body.state, `consent:${user}`).then(JSON.parse, () => null)
        if (!consent || consent.expiresAt <= Date.now()) return json({ status: 'error' }, 400)
        const access = await grant({ grant_type: 'authorization_code', code: body.code, redirect_uri: settings.redirectUri, code_verifier: consent.verifier })
        const granted = permissions(access?.scope, { read: consent.read ?? true, send: consent.send ?? false })
        if (!access || !granted) return json({ status: 'error' }, 409)
        const profileUrl = granted.read ? 'https://gmail.googleapis.com/gmail/v1/users/me/profile'
          : 'https://openidconnect.googleapis.com/v1/userinfo'
        const profile = await request(profileUrl, {
          headers: { Authorization: `Bearer ${access.token}` },
          signal: AbortSignal.timeout(8000),
        })
        if (!profile.ok) return json({ status: 'error' }, 502)
        const profileData = await profile.json()
        const email = granted.read ? profileData.emailAddress : profileData.email_verified === true && profileData.email
        if (typeof email !== 'string' || !email) return json({ status: 'error' }, 502)
        if (consent.account && consent.account.toLowerCase() !== email.toLowerCase()) return json({ status: 'error' }, 409)
        const link = consent.account || !access.refresh ? await store.find(user) : undefined
        const existing = link?.email.toLowerCase() === email.toLowerCase() ? link.credential : null
        if (consent.account && !existing) return json({ status: 'error' }, 409)

        let refresh = access.refresh
        if (!refresh && existing) {
          const previous = await openCredential(existing, user)
          const renewed = await grant({ grant_type: 'refresh_token', refresh_token: previous.refresh })
          const confirmed = renewed?.scope === undefined ? previous : permissions(renewed.scope, granted)
          if (renewed && confirmed?.read === granted.read && confirmed.send === granted.send) {
            refresh = renewed.refresh || previous.refresh
          }
        }
        if (!refresh) return json({ status: 'error' }, 409)
        const credential = await seal(JSON.stringify({ refresh, ...granted }), `refresh:${user}`)
        if (existing) {
          if (!await store.replace(user, existing, credential)) return json({ status: 'error' }, 409)
        } else {
          await store.save(user, { email, credential })
        }
        return json(ready(email, access, granted))
      }

      const link = await store.find(user)
      if (!link) return json({ status: 'missing' })
      if (!link.credential) return json({ status: 'reconnect', email: link.email })
      const previous = await openCredential(link.credential, user)
      const access = await grant({ grant_type: 'refresh_token', refresh_token: previous.refresh })
      const granted = access?.scope === undefined
        ? { read: previous.read, send: previous.send }
        : permissions(access.scope, previous)
      if (!access || !granted) {
        if (!await store.replace(user, link.credential, null)) return json({ status: 'error' }, 409)
        return json({ status: 'reconnect', email: link.email })
      }
      const refresh = access.refresh || previous.refresh
      if (refresh !== previous.refresh || granted.read !== previous.read || granted.send !== previous.send) {
        const updated = await seal(JSON.stringify({ refresh, ...granted }), `refresh:${user}`)
        if (!await store.replace(user, link.credential, updated)) return json({ status: 'error' }, 409)
      }
      return json(ready(link.email, access, granted))
    } catch {
      return json({ status: 'error' }, 503)
    }
  }
}
