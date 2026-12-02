import assert from 'node:assert/strict'
import { test } from 'node:test'
import { gmailSession } from '../supabase/functions/gmail/handler.ts'

const origin = 'https://flowzvi.example'
const redirectUri = `${origin}/gmail-retour.html`
const scope = 'https://www.googleapis.com/auth/gmail.readonly'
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
      return Response.json({ emailAddress: email })
    }
    assert.equal(url.href, 'https://oauth2.googleapis.com/token')
    const form = init?.body as URLSearchParams
    assert.equal(form.get('client_secret'), settings.clientSecret)
    if (form.get('grant_type') === 'authorization_code') {
      codeCalls++
      assert.equal(form.get('code'), 'google-code')
      assert.equal(form.get('redirect_uri'), redirectUri)
      const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(form.get('code_verifier')!))
      assert.equal(Buffer.from(hash).toString('base64url'), verifierChallenge)
      return Response.json({ refresh_token: 'renewable-secret', access_token: 'first-access', expires_in: 3600, scope })
    }
    refreshCalls++
    assert.equal(form.get('refresh_token'), 'renewable-secret')
    if (unavailable) return Response.json({}, { status: 503 })
    if (revoked) return Response.json({ error: 'invalid_grant' }, { status: 400 })
    return Response.json({ access_token: 'renewed-access', expires_in: 3600 })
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
  assert.deepEqual({ ...restored, expiresAt: 0 }, { status: 'ready', email, token: 'renewed-access', expiresAt: 0 })
  assert.equal(refreshCalls, 1)
  assert.equal(codeCalls, 1)
  assert.deepEqual(await (await call({ action: 'restore' }, 'different-owner')).json(), { status: 'missing' })
  unavailable = true
  assert.equal((await call({ action: 'restore' })).status, 503)
  assert.equal(links.get('owner')!.credential, stored.credential)
  unavailable = false
  revoked = true
  assert.deepEqual(await (await call({ action: 'restore' })).json(), { status: 'reconnect', email })
  assert.equal(links.get('owner')!.credential, null)
  assert.deepEqual(await (await call({ action: 'disconnect' })).json(), { status: 'missing' })
  assert.equal(links.has('owner'), false)
})
