const scope = 'https://www.googleapis.com/auth/gmail.readonly'
const scriptUrl = 'https://accounts.google.com/gsi/client'

type TokenResponse = { access_token?: string; expires_in?: string | number; scope?: string }
type Identity = {
  initTokenClient: (options: {
    client_id: string
    scope: string
    include_granted_scopes: boolean
    callback: (response: TokenResponse) => void
    error_callback: () => void
  }) => { requestAccessToken: (options: { prompt: string }) => void }
}

let identityRequest: Promise<Identity> | undefined
export function loadGoogle() {
  if (identityRequest) return identityRequest
  const request = new Promise<Identity>((resolve, reject) => {
    const identity = () => (window as Window & { google?: { accounts?: { oauth2?: Identity } } }).google?.accounts?.oauth2
    const loaded = identity()
    if (loaded) return resolve(loaded)
    const script = document.createElement('script')
    script.src = scriptUrl
    script.async = true
    script.onload = () => {
      const oauth = identity()
      if (oauth) resolve(oauth)
      else { script.remove(); reject(new Error('Google indisponible')) }
    }
    script.onerror = () => { script.remove(); reject(new Error('Google indisponible')) }
    document.head.append(script)
  })
  identityRequest = request.catch(error => {
    identityRequest = undefined
    throw error
  })
  return identityRequest
}

export function authorize(google: Identity, clientId: string) {
  return new Promise<{ token: string; expiresAt: number }>((resolve, reject) => {
    const client = google.initTokenClient({
      client_id: clientId,
      scope,
      include_granted_scopes: false,
      callback(response) {
        const seconds = Number(response.expires_in)
        if (!response.access_token || !response.scope?.split(' ').includes(scope) || !Number.isFinite(seconds) || seconds <= 0) {
          reject(new Error('Autorisation Gmail refusée'))
          return
        }
        resolve({ token: response.access_token, expiresAt: Date.now() + seconds * 1000 })
      },
      error_callback: () => reject(new Error('Fenêtre Google fermée ou bloquée')),
    })
    client.requestAccessToken({ prompt: 'select_account' })
  })
}

export class GmailError extends Error {
  constructor(readonly status: number) { super('Gmail indisponible') }
}

export async function gmail<T>(token: string, path: string, signal: AbortSignal): Promise<T> {
  const response = await fetch(`https://gmail.googleapis.com/gmail/v1/users/me/${path}`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: 'no-store',
    signal,
  })
  if (!response.ok) {
    const failure = await response.json().catch(() => ({}))
    const errors = failure?.error?.errors
    const permissions = Array.isArray(errors) && errors.some(error =>
      error.reason === 'insufficientPermissions' || error.reason === 'authError')
    throw new GmailError(response.status === 403 && permissions ? 401 : response.status)
  }
  return response.json()
}

type Part = {
  mimeType?: string
  filename?: string
  headers?: { name: string; value: string }[]
  body?: { data?: string }
  parts?: Part[]
}
export type Message = { id: string; snippet?: string; internalDate?: string; labelIds?: string[]; payload?: Part }
export type Thread = { id: string; snippet?: string; messages?: Message[] }
export const header = (message: Message | undefined, name: string) =>
  message?.payload?.headers?.find(field => field.name.toLowerCase() === name)?.value ?? ''

export function plainText(part?: Part) {
  function collect(node: Part | undefined, mime: string): string[] {
    if (!node || node.filename || node.mimeType === 'message/rfc822') return []
    if (node.mimeType === mime && node.body?.data) {
      try {
        const raw = atob(node.body.data.replace(/-/g, '+').replace(/_/g, '/'))
        return [new TextDecoder().decode(Uint8Array.from(raw, c => c.charCodeAt(0)))]
      } catch { return [] }
    }
    const children = (node.parts ?? []).flatMap(child => collect(child, mime))
    return node.mimeType === 'multipart/alternative' ? children.slice(0, 1) : children
  }
  const plain = collect(part, 'text/plain').join('\n\n').trim()
  if (plain) return plain
  return collect(part, 'text/html').map(html => {
    // Le fragment reste inerte et seul son texte passe dans l’interface.
    const template = document.createElement('template')
    template.innerHTML = html
    template.content.querySelectorAll('head,style,script,template,iframe,object').forEach(node => node.remove())
    template.content.querySelectorAll('br,p,div,li,blockquote,section,tr').forEach(node => node.after('\n'))
    return template.content.textContent?.trim() ?? ''
  }).filter(Boolean).join('\n\n')
}

export async function listThreads(token: string, label: string, query: string, page: string, signal: AbortSignal) {
  const params = new URLSearchParams({ maxResults: '20' })
  if (label) params.set('labelIds', label)
  if (label === 'SPAM' || label === 'TRASH') params.set('includeSpamTrash', 'true')
  if (query) params.set('q', query)
  if (page) params.set('pageToken', page)
  const result = await gmail<{ threads?: { id: string }[]; nextPageToken?: string }>(token, `threads?${params}`, signal)
  const summaries = await Promise.all((result.threads ?? []).map(({ id }) =>
    gmail<Thread>(token, `threads/${encodeURIComponent(id)}?format=metadata&metadataHeaders=Subject&metadataHeaders=From`, signal)
      .catch(error => {
        if (error instanceof GmailError && error.status === 404) return null
        throw error
      })))
  return { threads: summaries.filter((thread): thread is Thread => thread !== null), nextPage: result.nextPageToken ?? '' }
}
