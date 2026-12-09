import { gmail, GmailError, header, messageContent, type GmailRead, type Message } from '../components/ui/gmail-client'
import { savedChoices } from './permissions'
import type { GmailSessionRequest } from './session'
import { prepareMessage, type MailDraft } from './send'

export async function extraitsGmail(userId: string, recherche: string, session: GmailSessionRequest, signal: AbortSignal) {
  const verifier = () => {
    signal.throwIfAborted()
    const choice = savedChoices(`flowzvi:mail-permissions:${userId}`)?.read
    if (choice === 'deny' || choice === 'later') throw new Error('Dans Mail, ouvre les réglages du compte et autorise « Lire mes mails ».')
  }
  verifier()
  const access = await session({ action: 'restore' })
  verifier()
  // Les anciennes sessions Gmail en lecture seule ne renseignaient aucun des deux droits.
  if (access.status !== 'ready' || !(access.read === true || access.read === undefined && access.send === undefined))
    throw new Error('Ouvre Mail, autorise « Lire mes mails » et connecte ton compte avec Google.')
  const read: GmailRead = (path, signal) => {
    verifier()
    return gmail(access.token, path, signal)
  }
  const params = new URLSearchParams({ labelIds: 'INBOX', maxResults: '5' })
  if (recherche) params.set('q', recherche)
  try {
    const { messages = [] } = await read<{ messages?: { id: string }[] }>(`messages?${params}`, signal)
    const rows = await Promise.all(messages.slice(0, 5).map(async ({ id }) => {
      try {
        const message = await read<Message>(`messages/${encodeURIComponent(id)}?format=full`, signal)
        const content = await messageContent(message, read, signal)
        const { threadId } = message
        return {
          de: header(message, 'from').slice(0, 300), objet: header(message, 'subject').slice(0, 300),
          date: header(message, 'date').slice(0, 300),
          extrait: (content.filter(part => typeof part === 'string').join('\n') || message.snippet || '').slice(0, 2500),
          lien: typeof threadId === 'string' && /^[a-z0-9_-]+$/i.test(threadId) && access.email
            ? `https://mail.google.com/mail/u/${encodeURIComponent(access.email)}/#inbox/${threadId}` : undefined,
        }
      } catch (error) {
        if (error instanceof GmailError && error.status === 404) return null
        throw error
      }
    }))
    verifier()
    return rows.filter(row => row !== null)
  } catch (error) {
    if (error instanceof GmailError && error.status === 401) throw new Error('Vérifie l’autorisation de lecture Google dans Mail, puis réessaie.')
    throw error
  }
}

export async function envoyerGmailZvi(userId: string, draft: MailDraft, session: GmailSessionRequest, signal: AbortSignal) {
  const autorise = () => savedChoices(`flowzvi:mail-permissions:${userId}`)?.send === 'allow'
  if (!autorise()) throw new Error('Dans Mail, autorise « Envoyer des mails » pour utiliser l’envoi Gmail.')
  const access = await session({action:'restore'})
  signal.throwIfAborted()
  if (access.status !== 'ready' || access.send !== true || !autorise()) throw new Error('Ouvre Mail et vérifie l’autorisation d’envoi Gmail.')
  const message = prepareMessage(access.email,draft)
  try {
    const sent = await gmail<{id:string;threadId?:string}>(access.token,'messages/send',signal,message)
    if (!sent?.id) throw new Error('Reçu Gmail absent')
    return {href:/^[a-z0-9_-]+$/i.test(sent.threadId ?? '') ? `https://mail.google.com/mail/u/${encodeURIComponent(access.email)}/#sent/${sent.threadId}` : undefined}
  } catch (error) {
    throw new Error(error instanceof GmailError && error.status < 500 ? 'Gmail a refusé l’envoi.'
      : 'Envoi non confirmé. Vérifie dans Gmail avant de réessayer.')
  }
}
