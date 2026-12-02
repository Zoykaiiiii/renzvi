import postgres from 'npm:postgres@3.4.5'
import { gmailSession } from './handler.ts'

const env = (name: string) => Deno.env.get(name) ?? ''
const sql = postgres(env('SUPABASE_DB_URL'), { max: 3, prepare: false })

Deno.serve(gmailSession({
  supabaseUrl: env('SUPABASE_URL'),
  publishableKey: JSON.parse(env('SUPABASE_PUBLISHABLE_KEYS') || '{}').default ?? env('SUPABASE_ANON_KEY'),
  clientId: env('GMAIL_CLIENT_ID'),
  clientSecret: env('GMAIL_CLIENT_SECRET'),
  redirectUri: env('GMAIL_REDIRECT_URI'),
  encryptionKey: env('GMAIL_ENCRYPTION_KEY'),
}, {
  async plan(user) {
    const [row] = await sql<{ plan: string }[]>`select renzvi_internal.plan_for(${user}::uuid) as plan`
    return row.plan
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
