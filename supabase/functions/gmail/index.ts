import postgres from 'npm:postgres@3.4.5'
import { gmailSession } from './handler.ts'

const env = (name: string) => Deno.env.get(name) ?? ''
const sql = postgres(env('SUPABASE_DB_URL'), { max: 3, prepare: false })

const supabaseUrl = env('SUPABASE_URL')
const publishableKey = JSON.parse(env('SUPABASE_PUBLISHABLE_KEYS') || '{}').default ?? env('SUPABASE_ANON_KEY')

Deno.serve(gmailSession({
  supabaseUrl,
  publishableKey,
  clientId: env('GMAIL_CLIENT_ID'),
  clientSecret: env('GMAIL_CLIENT_SECRET'),
  redirectUri: supabaseUrl === 'https://xjkmztfsyyccveaeyzov.supabase.co'
    ? 'https://renzvi.vercel.app/gmail-retour.html' : env('GMAIL_REDIRECT_URI'),
  encryptionKey: env('GMAIL_ENCRYPTION_KEY'),
}, {
  async plan(_user, authorization) {
    const response = await fetch(`${supabaseUrl}/rest/v1/rpc/renzvi_plan`, {
      method: 'POST',
      headers: { authorization, apikey: publishableKey, 'Content-Type': 'application/json' },
      body: '{}',
      signal: AbortSignal.timeout(8000),
    })
    if (!response.ok) throw new Error('Abonnement indisponible')
    return await response.json()
  },
  async find(user) {
    const [row] = await sql<{ email: string; credential: string | null }[]>`
      select email, credential from renzvi_internal.gmail_connections where user_id = ${user}::uuid`
    return row
  },
  async save(user, { email, credential }) {
    await sql`insert into renzvi_internal.gmail_connections (user_id, email, credential)
      values (${user}::uuid, ${email}, ${credential})
      on conflict (user_id) do update set email = excluded.email, credential = excluded.credential`
  },
  async replace(user, previous, credential) {
    const result = await sql`update renzvi_internal.gmail_connections set credential = ${credential}
      where user_id = ${user}::uuid and credential = ${previous}`
    return result.count === 1
  },
  async remove(user) {
    await sql`delete from renzvi_internal.gmail_connections where user_id = ${user}::uuid`
  },
}))
