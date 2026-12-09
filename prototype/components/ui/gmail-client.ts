export type GmailRead = <T>(path: string, signal: AbortSignal) => Promise<T>

export class GmailError extends Error {
  constructor(readonly status: number) { super('Gmail indisponible') }
}

export async function gmail<T>(token: string, path: string, signal: AbortSignal, message?: { raw: string; threadId?: string }): Promise<T> {
  const response = await fetch(`https://gmail.googleapis.com/gmail/v1/users/me/${path}`, {
    headers: { Authorization: `Bearer ${token}`, ...(message && { 'Content-Type': 'application/json' }) },
    ...(message && { method: 'POST', body: JSON.stringify(message) }),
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
export type Message = { id: string; threadId?: string; snippet?: string; internalDate?: string; labelIds?: string[]; payload?: Part }
export type Thread = { id: string; snippet?: string; messages?: Message[] }
export const header = (message: Message | undefined, name: string) =>
  message?.payload?.headers?.find(field => field.name.toLowerCase() === name)?.value ?? ''

export type MailImage = { alt: string; width?: number; src?: string; remote?: boolean; load?: (signal: AbortSignal) => Promise<string> }
export type MailContent = (string | MailImage)[]

const raster = /^image\/(?:png|jpeg|gif|webp|avif|bmp)$/i
const base64 = (data: string) => data.replace(/-/g, '+').replace(/_/g, '/')
const imageData = (mime: string, data: string) => `data:${mime};base64,${base64(data)}`

export async function messageContent(message: Message, read: GmailRead, signal: AbortSignal): Promise<MailContent> {
  const attachments: MailImage[] = []
  const embedded = new Map<string, MailImage>()
  const plain: string[] = [], html: string[] = []
  async function visit(part: Part) {
    const { body, filename } = part
    const mimeType = part.mimeType?.split(';')[0].trim().toLowerCase() ?? ''
    if (mimeType === 'message/rfc822') return
    const attachment = body?.attachmentId
    const load = attachment ? (signal: AbortSignal) =>
      read<{ data: string }>(`messages/${encodeURIComponent(message.id)}/attachments/${encodeURIComponent(attachment)}`, signal) : undefined
    if (raster.test(mimeType) && body) {
      const id = part.headers?.find(h => h.name.toLowerCase() === 'content-id')?.value.trim().replace(/^<|>$/g, '')
      const image: MailImage = { alt: filename || 'Image du message' }
      if (body.data) image.src = imageData(mimeType, body.data)
      else if (load) image.load = async signal => imageData(mimeType, (await load(signal)).data)
      else return
      if (id) embedded.set(id, image)
      else attachments.push(image)
    } else if (!filename && body && (mimeType === 'text/plain' || mimeType === 'text/html')) {
      try {
        const data = body.data || (await load?.(signal))?.data
        if (data) {
          const raw = atob(base64(data))
          const text = new TextDecoder().decode(Uint8Array.from(raw, c => c.charCodeAt(0)))
          const parts = mimeType === 'text/plain' ? plain : html
          parts.push(text)
        }
      } catch { /* Les autres parties du message restent disponibles. */ }
    }
    for (const child of part.parts ?? []) await visit(child)
  }
  if (message.payload) await visit(message.payload)

  const content: MailContent = []
  const used = new Set<string>()
  for (const source of html) {
    const template = document.createElement('template')
    template.innerHTML = source
    template.content.querySelectorAll('head,style,script,template,iframe,object').forEach(node => node.remove())
    template.content.querySelectorAll('br,p,div,li,blockquote,section,tr').forEach(node => node.after('\n'))
    const walker = document.createTreeWalker(template.content, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT)
    let text = ''
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      if (node.nodeType === Node.TEXT_NODE) {
        text += node.textContent
        continue
      }
      if (!(node instanceof Element)) continue
      const isImage = node.localName === 'img'
      const altText = node.getAttribute('alt')
      const src = isImage
        ? node.getAttribute('data-src')?.trim() || node.getAttribute('srcset')?.trim().split(/[\s,]+/)[0] || node.getAttribute('src')?.trim() || ''
        : node.getAttribute('background')?.trim() || ''
      if (!src) continue
      const alt = altText || 'Image du message'
      const declaredWidth = Number(node.getAttribute('width'))
      const width = Number.isInteger(declaredWidth) && declaredWidth > 0 ? declaredWidth : undefined
      let image: MailImage | undefined
      if (/^cid:/i.test(src)) {
        let id = src.slice(4)
        try { id = decodeURIComponent(id) } catch { /* Certains clients n’encodent pas leurs identifiants. */ }
        const part = embedded.get(id)
        if (part) {
          used.add(id)
          image = { ...part, alt: altText || part.alt, width }
        }
      } else if (/^(https?:)?\/\//i.test(src)) {
        image = { src: src.startsWith('//') ? `https:${src}` : src, alt, width, remote: true }
      } else if (/^data:image\/(?:png|jpeg|gif|webp|avif|bmp);base64,[a-z0-9+/=\s]+$/i.test(src)) {
        image = { src, alt, width }
      }
      if (image) {
        if (text.trim()) content.push(text.trim())
        content.push(image)
        text = ''
      }
    }
    if (text.trim()) content.push(text.trim())
  }
  const plainText = plain.join('\n\n').trim()
  const displayed = plainText && !content.some(part => typeof part !== 'string') ? [plainText] : content
  if (plainText && !displayed.some(part => typeof part === 'string')) displayed.unshift(plainText)
  for (const [id, image] of embedded) {
    if (!used.has(id)) attachments.push(image)
  }
  return [...displayed, ...attachments]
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
