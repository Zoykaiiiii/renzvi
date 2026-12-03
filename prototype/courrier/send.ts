export type MailDraft = { to: string; subject: string; body: string }
export type MailReply = { threadId: string; messageId: string; references: string }
export type PendingDraft = MailDraft & { reply?: MailReply }

const address = /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i
const messageId = /^<[^<>\s@]+@[^<>\s@]+>$/
const encode = (text: string) => btoa(Array.from(new TextEncoder().encode(text), byte => String.fromCharCode(byte)).join(''))

export function prepareMessage(from: string, draft: MailDraft, reply?: MailReply) {
  const to = draft.to.trim()
  const subject = draft.subject.trim()
  if (!address.test(to) || to.length > 254) throw new Error('Entre une adresse de destinataire valide.')
  if (!draft.body.trim()) throw new Error('Écris un message avant de l’envoyer.')
  if (!address.test(from) || /[\r\n]/.test(draft.subject) || subject.length > 200) throw new Error('Vérifie l’adresse d’envoi et l’objet du message.')
  if (reply && !messageId.test(reply.messageId)) throw new Error('Ouvre Gmail pour répondre à ce message.')

  const encodedWords: string[] = []
  let word = ''
  for (const character of subject) {
    if (encode(word + character).length > 60) {
      encodedWords.push(`=?UTF-8?B?${encode(word)}?=`)
      word = ''
    }
    word += character
  }
  if (word) encodedWords.push(`=?UTF-8?B?${encode(word)}?=`)

  const headers = [
    `From: ${from}`,
    `To: ${to}`,
    `Subject: ${encodedWords.join('\r\n ')}`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=UTF-8',
    'Content-Transfer-Encoding: base64',
  ]
  if (reply) {
    const references = reply.references.split(/\s+/).filter(id => messageId.test(id)).slice(-10)
    headers.push(`In-Reply-To: ${reply.messageId}`, `References: ${[...references, reply.messageId].join('\r\n ')}`)
  }
  const body = encode(draft.body.replace(/\r\n?|\n/g, '\r\n')).match(/.{1,76}/g)?.join('\r\n')
  const raw = encode(`${headers.join('\r\n')}\r\n\r\n${body}\r\n`).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
  return reply ? { raw, threadId: reply.threadId } : { raw }
}
