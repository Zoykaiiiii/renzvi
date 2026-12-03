import assert from 'node:assert/strict'
import { test } from 'node:test'
import { gmailSession } from '../supabase/functions/gmail/handler.ts'

const origin = 'https://flowzvi.example'
const redirectUri = `${origin}/gmail-retour.html`
const scope = 'https://www.googleapis.com/auth/gmail.readonly'
const sendScope = 'https://www.googleapis.com/auth/gmail.send'
const identity = 'openid https://www.googleapis.com/auth/userinfo.email'
const email = 'mail@example.test'

test('La connexion Gmail survit à un redémarrage, reste privée et se rétablit seulement pour son propriétaire', async () => {
  const links = new Map<string, { email: string; credential: string | null }>()
  const settings = {
    supabaseUrl: 'https://supabase.example',
    publishableKey: 'public-test',
    clientId: 'oauth-client',
    clientSecret: 'oauth-test-secret',
    redirectUri,
    encryptionKey: Buffer.alloc(32, 2).toString('base64'),
  }
  let refreshCalls = 0
  let codeCalls = 0
  let revoked = false
  let unavailable = false
  let verifierChallenge = ''
  let granted = scope
  let profileEmail = email
  let issueNewRefresh = true
  let refreshedScope: string | undefined
  const createHandler = () => gmailSession(settings, {
    plan: async user => user === 'non-worker' ? 'pro' : 'worker',
    find: async user => links.get(user),
    save: async (user, link) => { links.set(user, link) },
    replace: async (user, previous, credential) => {
      const link = links.get(user)
      if (!link || link.credential !== previous) return false
      links.set(user, { ...link, credential })
      return true
    },
    remove: async user => { links.delete(user) },
  }, async (input, init) => {
    const url = new URL(String(input))
    const auth = new Headers(init?.headers).get('authorization')
    if (url.pathname === '/auth/v1/user') {
      if (!auth || auth === 'Bearer invalid') return Response.json({}, { status: 401 })
      return Response.json({ id: auth.slice(7) })
    }
    if (url.hostname === 'gmail.googleapis.com') {
      assert.equal(auth, 'Bearer first-access')
      return Response.json({ emailAddress: profileEmail })
    }
    if (url.hostname === 'openidconnect.googleapis.com') return Response.json({ email: profileEmail, email_verified: true })
    assert.equal(url.href, 'https://oauth2.googleapis.com/token')
    const form = init?.body as URLSearchParams
    assert.equal(form.get('client_secret'), settings.clientSecret)
    if (form.get('grant_type') === 'authorization_code') {
      codeCalls++
      assert.equal(form.get('code'), 'google-code')
      assert.equal(form.get('redirect_uri'), redirectUri)
      const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(form.get('code_verifier')!))
      assert.equal(Buffer.from(hash).toString('base64url'), verifierChallenge)
      return Response.json({ refresh_token: issueNewRefresh ? 'renewable-secret' : undefined, access_token: 'first-access', expires_in: 3600, scope: granted })
    }
    refreshCalls++
    assert.equal(form.get('refresh_token'), 'renewable-secret')
    if (unavailable) return Response.json({}, { status: 503 })
    if (revoked) return Response.json({ error: 'invalid_grant' }, { status: 400 })
    return Response.json({ access_token: 'renewed-access', expires_in: 3600, scope: refreshedScope })
  })
  let handler = createHandler()
  const call = (body: object, user = 'owner', from = origin) => handler(new Request('https://supabase.example/functions/v1/gmail', {
    method: 'POST',
    body: JSON.stringify(body),
    headers: { origin: from, authorization: `Bearer ${user}`, 'x-requested-with': 'XmlHttpRequest' },
  }))

  assert.equal((await call({ action: 'restore' }, 'invalid')).status, 401)
  assert.equal((await call({ action: 'restore' }, 'non-worker')).status, 403)
  assert.equal((await call({ action: 'restore' }, 'owner', 'https://other.example')).status, 403)
  assert.deepEqual(await (await call({ action: 'restore' })).json(), { status: 'missing' })
  const auth = new URL((await (await call({ action: 'start' })).json()).url)
  const state = auth.searchParams.get('state')
  verifierChallenge = auth.searchParams.get('code_challenge')!
  assert.equal(auth.searchParams.get('scope'), scope)
  assert.equal(auth.searchParams.get('include_granted_scopes'), 'false')
  assert.equal(auth.searchParams.get('access_type'), 'offline')
  assert.equal(auth.searchParams.get('code_challenge_method'), 'S256')
  const finish = { action: 'finish', code: 'google-code', state }
  assert.equal((await call(finish, 'different-owner')).status, 400)
  assert.equal(codeCalls, 0)
  const connected = await call(finish)
  assert.equal(connected.headers.get('cache-control'), 'no-store')
  assert.equal((await connected.json()).token, 'first-access')
  const stored = links.get('owner')!
  assert.ok(stored.credential)
  assert.ok(!stored.credential.includes('renewable-secret'))
  assert.equal(stored.email, email)

  handler = createHandler()
  const restored = await (await call({ action: 'restore' })).json()
  assert.deepEqual({ ...restored, expiresAt: 0 }, { status: 'ready', email, token: 'renewed-access', expiresAt: 0, read: true, send: false })
  assert.equal(refreshCalls, 1)
  assert.equal(codeCalls, 1)
  assert.deepEqual(await (await call({ action: 'restore' }, 'different-owner')).json(), { status: 'missing' })
  assert.equal((await call({ action: 'start', read: false, send: false })).status, 400)
  const upgrade = new URL((await (await call({ action: 'start', read: true, send: true, sameAccount: true })).json()).url)
  assert.equal(upgrade.searchParams.get('login_hint'), email)
  assert.equal(upgrade.searchParams.get('scope'), `${scope} ${sendScope} ${identity}`)
  verifierChallenge = upgrade.searchParams.get('code_challenge')!
  const finishUpgrade = { ...finish, state: upgrade.searchParams.get('state') }
  granted = `${scope} ${sendScope} ${identity}`
  profileEmail = 'another@example.test'
  assert.equal((await call(finishUpgrade)).status, 409)
  assert.deepEqual(links.get('owner'), stored)
  profileEmail = email
  issueNewRefresh = false
  assert.equal((await call(finishUpgrade)).status, 409)
  assert.deepEqual(links.get('owner'), stored)
  refreshedScope = granted
  const upgraded = await (await call(finishUpgrade)).json()
  assert.equal(upgraded.send, true)
  assert.equal((await (await call({ action: 'restore' })).json()).send, true)
  const upgradedCredential = links.get('owner')!.credential
  issueNewRefresh = true
  refreshedScope = undefined

  const sendOnly = new URL((await (await call({ action: 'start', read: false, send: true }, 'send-only')).json()).url)
  assert.equal(sendOnly.searchParams.get('scope'), `${sendScope} ${identity}`)
  verifierChallenge = sendOnly.searchParams.get('code_challenge')!
  assert.equal((await call({ ...finish, state: sendOnly.searchParams.get('state') }, 'send-only')).status, 409)
  assert.equal(links.has('send-only'), false)
  granted = `${sendScope} ${identity}`
  const sendOnlyAccess = await (await call({ ...finish, state: sendOnly.searchParams.get('state') }, 'send-only')).json()
  assert.equal(sendOnlyAccess.read, false)
  assert.equal(sendOnlyAccess.send, true)

  unavailable = true
  assert.equal((await call({ action: 'restore' })).status, 503)
  assert.equal(links.get('owner')!.credential, upgradedCredential)
  unavailable = false
  revoked = true
  assert.deepEqual(await (await call({ action: 'restore' })).json(), { status: 'reconnect', email })
  assert.equal(links.get('owner')!.credential, null)
  assert.deepEqual(await (await call({ action: 'disconnect' })).json(), { status: 'missing' })
  assert.equal(links.has('owner'), false)
})
