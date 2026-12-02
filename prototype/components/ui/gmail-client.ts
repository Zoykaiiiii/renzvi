export type GmailRead = <T>(path: string, signal: AbortSignal) => Promise<T>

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
  body?: { data?: string; attachmentId?: string }
  parts?: Part[]
}
export type Message = { id: string; snippet?: string; internalDate?: string; labelIds?: string[]; payload?: Part }
export type Thread = { id: string; snippet?: string; messages?: Message[] }
export const header = (message: Message | undefined, name: string) =>
  message?.payload?.headers?.find(field => field.name.toLowerCase() === name)?.value ?? ''

export type MailImage = { alt: string; src?: string; remote?: boolean; load?: (signal: AbortSignal) => Promise<string> }

const raster = /^image\/(?:png|jpeg|gif|webp|avif|bmp)$/i
const imageData = (mime: string, data: string) => `data:${mime};base64,${data.replace(/-/g, '+').replace(/_/g, '/')}`

export function messageContent(message: Message, read: GmailRead) {
  const images: MailImage[] = []
  const embedded = new Map<string, MailImage>()
  const plain: string[] = [], html: string[] = []
  function visit(part: Part) {
    const { mimeType = '', body, filename } = part
    if (mimeType === 'message/rfc822') return
    if (raster.test(mimeType) && body) {
      const id = part.headers?.find(h => h.name.toLowerCase() === 'content-id')?.value.trim().replace(/^<|>$/g, '')
      const image: MailImage = { alt: filename || 'Image du message' }
      if (body.data) image.src = imageData(mimeType, body.data)
      else if (body.attachmentId) {
        const path = `messages/${encodeURIComponent(message.id)}/attachments/${encodeURIComponent(body.attachmentId)}`
        image.load = async signal => imageData(mimeType, (await read<{ data: string }>(path, signal)).data)
      } else return
      if (id) embedded.set(id, image)
      else images.push(image)
    } else if (!filename && body?.data && (mimeType === 'text/plain' || mimeType === 'text/html')) {
      try {
        const raw = atob(body.data.replace(/-/g, '+').replace(/_/g, '/'))
        const text = new TextDecoder().decode(Uint8Array.from(raw, c => c.charCodeAt(0)))
        const parts = mimeType === 'text/plain' ? plain : html
        parts.push(text)
      } catch { /* Partie illisible. Les autres parties restent disponibles. */ }
    }
    part.parts?.forEach(visit)
  }
  if (message.payload) visit(message.payload)
  const htmlText = html.map(source => {
    const template = document.createElement('template')
    template.innerHTML = source
    template.content.querySelectorAll('head,style,script,template,iframe,object').forEach(node => node.remove())
    for (const img of Array.from(template.content.querySelectorAll('img'))) {
      const src = img.getAttribute('src')?.trim() || ''
      const alt = img.alt || 'Image du message'
      if (/^cid:/i.test(src)) {
        const id = src.slice(4)
        const image = embedded.get(id)
        if (image) { images.push({ ...image, alt: img.alt || image.alt }); embedded.delete(id) }
      } else if (/^https?:\/\//i.test(src)) images.push({ src, alt, remote: true })
      else if (/^data:image\/(?:png|jpeg|gif|webp|avif|bmp);base64,[a-z0-9+/=\s]+$/i.test(src)) images.push({ src, alt })
    }
    template.content.querySelectorAll('br,p,div,li,blockquote,section,tr').forEach(node => node.after('\n'))
    return template.content.textContent?.trim() || ''
  })
  images.push(...embedded.values())
  return { body: plain.join('\n\n').trim() || htmlText.filter(Boolean).join('\n\n'), images }
}

export async function listThreads(read: GmailRead, label: string, query: string, page: string, signal: AbortSignal) {
  const params = new URLSearchParams({ maxResults: '20' })
  if (label) params.set('labelIds', label)
  if (label === 'SPAM' || label === 'TRASH') params.set('includeSpamTrash', 'true')
  if (query) params.set('q', query)
  if (page) params.set('pageToken', page)
  const result = await read<{ threads?: { id: string }[]; nextPageToken?: string }>(`threads?${params}`, signal)
  const summaries = await Promise.all((result.threads ?? []).map(({ id }) =>
    read<Thread>(`threads/${encodeURIComponent(id)}?format=metadata&metadataHeaders=Subject&metadataHeaders=From`, signal)
      .catch(error => {
        if (error instanceof GmailError && error.status === 404) return null
        throw error
      })))
  return { threads: summaries.filter((thread): thread is Thread => thread !== null), nextPage: result.nextPageToken ?? '' }
}
