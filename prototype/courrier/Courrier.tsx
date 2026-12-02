'use client'

import { useEffect, useRef, useState, type FormEvent } from 'react'
import { ArrowDown, ChevronDown, Mail, Maximize2, Minimize2, X } from 'lucide-react'
import { header, listThreads, messageContent, type Message, type Thread } from '../components/ui/gmail-client'
import EmailApplication01, { MAIL_FOLDERS, type Email } from '@/components/ui/shadcn-studio-email-application-01'
import { useGmailSession, type GmailReturn, type GmailSessionRequest } from './session'
function messageDate(raw?: string) {
  const date = new Date(Number(raw))
  return Number(raw) > 0 && Number.isFinite(date.getTime()) ? date : undefined
}
const sender = (from: string) => from.replace(/<[^<>]+>\s*$/, '').trim().replace(/^"|"$/g, '') || from || 'Expéditeur inconnu'
const subject = (thread: Thread) => header(thread.messages?.[0], 'subject') || '(Sans objet)'
const flowzviMark = (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <use href="#renzvi-square" x="2" y="2" /><use href="#renzvi-square" x="13" y="2" />
    <use href="#renzvi-square" x="2" y="13" /><use href="#renzvi-square" x="13" y="13" />
  </svg>
)

function mailSummary(thread: Thread): Email {
  const messages = thread.messages ?? []
  const latest = messages.at(-1)
  const labels = Array.from(new Set(messages.flatMap(message => message.labelIds ?? [])))
  return {
    id: thread.id,
    subject: subject(thread),
    from: sender(header(latest, 'from')),
    preview: thread.snippet ?? '',
    date: messageDate(latest?.internalDate),
    isRead: !labels.includes('UNREAD'),
    isStarred: labels.includes('STARRED'),
    labels,
    messageCount: messages.length,
  }
}

type Props = {
  configured: boolean
  requestSession: GmailSessionRequest
  returned?: GmailReturn
  gmailIcon: string
  addTask: (subject: string, source: string) => Promise<void>
  onClose: () => void
}

export default function Courrier({ configured, requestSession, returned, gmailIcon, addTask, onClose }: Props) {
  const [expanded, setExpanded] = useState(false)
  const gmail = useGmailSession(configured, requestSession, returned)
  const { email, error } = gmail
  const connected = gmail.status === 'ready'
  const expired = gmail.status === 'reconnect'
  const [folder, setFolder] = useState('INBOX')
  const [search, setSearch] = useState('')
  const [query, setQuery] = useState('')
  const [unread, setUnread] = useState(false)
  const [threads, setThreads] = useState<Thread[]>([])
  const [nextPage, setNextPage] = useState('')
  const [listLoading, setListLoading] = useState(false)
  const [listError, setListError] = useState('')
  const [revision, setRevision] = useState(0)
  const [selected, setSelected] = useState<Thread>()
  const [reading, setReading] = useState(false)
  const [detail, setDetail] = useState<{ id: string; messages: (Message & ReturnType<typeof messageContent>)[] }>()
  const [detailError, setDetailError] = useState('')
  const [detailRevision, setDetailRevision] = useState(0)
  const [taskFeedback, setTaskFeedback] = useState<{ id: string; text: string }>()
  const [savingTask, setSavingTask] = useState(false)
  const shell = useRef<HTMLElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const reader = useRef<HTMLElement>(null)
  const listRequests = useRef<AbortController>(null)
  const selectedButton = useRef<HTMLButtonElement>(null)
  const listScroll = useRef(0)

  useEffect(() => {
    const dialog = shell.current?.closest('dialog')
    const viewport = window.visualViewport
    const fitViewport = () => {
      if (!viewport) return
      dialog?.style.setProperty('--mail-viewport-top', `${viewport.offsetTop}px`)
      dialog?.style.setProperty('--mail-viewport-height', `${viewport.height}px`)
    }
    const reset = () => setExpanded(false)
    fitViewport()
    dialog?.addEventListener('close', reset)
    viewport?.addEventListener('resize', fitViewport)
    viewport?.addEventListener('scroll', fitViewport)
    return () => {
      dialog?.removeEventListener('close', reset)
      viewport?.removeEventListener('resize', fitViewport)
      viewport?.removeEventListener('scroll', fitViewport)
    }
  }, [])

  function clearMailbox() {
    setFolder('INBOX')
    setSearch('')
    setQuery('')
    setUnread(false)
    setThreads([])
    setNextPage('')
    setSelected(undefined)
    setReading(false)
    setDetail(undefined)
    setTaskFeedback(undefined)
  }

  useEffect(() => {
    if (!connected) clearMailbox()
  }, [connected])

  useEffect(() => {
    const dialog = shell.current?.closest('dialog')
    if (connected || gmail.status === 'checking') dialog?.removeAttribute('aria-describedby')
    else dialog?.setAttribute('aria-describedby', 'courrier-description')
    if (dialog?.open && !dialog.contains(document.activeElement)) {
      dialog.querySelector<HTMLButtonElement>('.courrier-close')?.focus({ preventScroll: true })
    }
  }, [connected, gmail.status])

  async function loadList(page = '', controller = new AbortController()) {
    if (!connected) return
    listRequests.current?.abort()
    listRequests.current = controller
    setListLoading(true)
    setListError('')
    if (!page) {
      setThreads([])
      setNextPage('')
      if (list.current) list.current.scrollTop = 0
    }
    try {
      const result = await listThreads(gmail.read, folder, [query, unread ? 'is:unread' : ''].filter(Boolean).join(' '), page, controller.signal)
      if (controller.signal.aborted) return
      setThreads(previous => page ? [...previous, ...result.threads.filter(thread => !previous.some(item => item.id === thread.id))] : result.threads)
      setNextPage(result.nextPage)
    } catch {
      if (!controller.signal.aborted) setListError('Impossible de joindre Gmail. Réessaie.')
    } finally {
      if (!controller.signal.aborted) setListLoading(false)
    }
  }

  useEffect(() => {
    setSelected(undefined)
    setReading(false)
    void loadList()
    return () => listRequests.current?.abort()
  }, [connected, email, folder, query, unread, revision])

  const selectedId = selected?.id
  const taskStatus = taskFeedback?.id === selectedId ? taskFeedback?.text ?? '' : ''
  useEffect(() => {
    if (!connected || !selectedId) return
    const controller = new AbortController()
    setDetail(undefined)
    setDetailError('')
    gmail.read<Thread>(`threads/${encodeURIComponent(selectedId)}?format=full`, controller.signal)
      .then(thread => {
        if (controller.signal.aborted) return
        const messages = (thread.messages ?? []).map(message => ({ ...message, ...messageContent(message, gmail.read) }))
        setDetail({ id: thread.id, messages })
      })
      .catch(() => { if (!controller.signal.aborted) setDetailError('Impossible de joindre Gmail. Réessaie.') })
    return () => controller.abort()
  }, [connected, email, selectedId, detailRevision])

  function openThread(id: string, button: HTMLButtonElement) {
    const thread = threads.find(item => item.id === id)
    if (!thread) return
    selectedButton.current = button
    listScroll.current = list.current?.scrollTop ?? 0
    if (selectedId !== id) setTaskFeedback(undefined)
    setSelected(thread)
    setReading(true)
    requestAnimationFrame(() => {
      const back = reader.current?.querySelector<HTMLButtonElement>('.mail-return')
      const heading = reader.current?.querySelector<HTMLElement>('h3')
      const target = back?.getClientRects().length ? back : heading
      target?.focus({ preventScroll: true })
    })
  }

  function backToList() {
    setReading(false)
    setSelected(undefined)
    requestAnimationFrame(() => {
      if (list.current) list.current.scrollTop = listScroll.current
      selectedButton.current?.focus({ preventScroll: true })
    })
  }

  const conversationUrl = (id: string) => `https://mail.google.com/mail/u/${encodeURIComponent(email)}/#all/${encodeURIComponent(id)}`

  async function createTask(thread: Thread) {
    setSavingTask(true)
    try {
      await addTask(subject(thread), conversationUrl(thread.id))
      setTaskFeedback({ id: thread.id, text: 'Tâche enregistrée' })
    } catch (error) {
      setTaskFeedback({ id: thread.id, text: error instanceof Error ? error.message : 'Impossible d’enregistrer la tâche.' })
    } finally { setSavingTask(false) }
  }

  function submitSearch(event: FormEvent) {
    event.preventDefault()
    setQuery(search.trim())
  }

  const currentDetail = detail?.id === selectedId ? detail : undefined
  const selectedEmail = selected && {
    ...mailSummary(selected),
    messages: currentDetail?.messages?.map(message => {
      const from = header(message, 'from')
      return {
        id: message.id,
        from: sender(from),
        fromEmail: from.match(/<([^<>]+)>\s*$/)?.[1] ?? from,
        body: message.body,
        images: message.images,
        date: messageDate(message.internalDate),
      }
    }),
  }
  if (!connected) {
    const checking = gmail.status === 'checking'
    const retry = gmail.status === 'retry'
    return (
      <section className="courrier courrier-connect" ref={shell}>
        <button type="button" className="courrier-icon courrier-close" aria-label="Fermer Mail" onClick={onClose}>
          <X size={24} strokeWidth={1.5} aria-hidden="true" />
        </button>
        {checking ? <p id="courrier-title" role="status">Ouverture de Mail…</p> : <>
          <div className="courrier-connect-logos" aria-hidden="true">
            <span className="courrier-connect-tile">{flowzviMark}</span>
            <ArrowDown size={22} strokeWidth={1.5} />
            <span className="courrier-connect-tile courrier-connect-gmail"><img src={gmailIcon || '/dash/gmail.png'} width="32" height="32" alt="" /></span>
          </div>
          <h1 id="courrier-title">Connecter Gmail</h1>
          <p id="courrier-description">Consulte tes mails et transforme un message en tâche.</p>
          {expired && <p className="courrier-connect-status system-message">Ta connexion Gmail a expiré. <span translate="no">{email}</span></p>}
          {!configured && <p className="courrier-connect-status system-message">La connexion Gmail n’est pas configurée dans cet environnement.</p>}
          {error && <p className="courrier-connect-status system-message" role="alert">{error}</p>}
          <div className={retry || error || expired || gmail.busy ? "courrier-connect-actions system-message" : "courrier-connect-actions"}>
            <button type="button" className="courrier-google" disabled={!configured || gmail.busy} onClick={retry ? gmail.retry : gmail.connect}>
              {!retry && <img src="/dash/google-g.png" width="18" height="18" alt="" />}
              {gmail.busy ? 'Connexion…' : retry ? 'Réessayer' : 'Continuer avec Google'}
            </button>
            <button type="button" className="courrier-cancel" onClick={onClose}>Annuler</button>
          </div>
        </>}
      </section>
    )
  }

  const accountIcon = gmailIcon ? <img src={gmailIcon} alt="" width="18" height="18" /> : <Mail size={18} aria-hidden="true" />
  const resizeLabel = expanded ? 'Réduire Mail' : 'Agrandir Mail'

  return (
    <section className="courrier" ref={shell} data-expanded={expanded}>
      <header className="courrier-head">
        <h1 id="courrier-title">{flowzviMark}Mail</h1>
        {email && (
          <details className="courrier-account">
            <summary aria-label="Réglages du compte Gmail">
              {accountIcon}<strong>Gmail</strong><span translate="no" title={email}>{email}</span><ChevronDown size={14} aria-hidden="true" />
            </summary>
            <div className="courrier-account-detail">
              <strong>Compte Gmail</strong>
              <span translate="no">{email}</span>
              <button type="button" className="courrier-control" disabled={gmail.busy} onClick={gmail.disconnect}>
                {gmail.busy ? 'Déconnexion…' : 'Déconnecter de Mail'}
              </button>
              {error && <p role="alert">{error}</p>}
            </div>
          </details>
        )}
        <button type="button" className="courrier-icon courrier-resize" aria-label={resizeLabel} title={resizeLabel} onClick={() => setExpanded(value => !value)}>
          {expanded ? <Minimize2 size={18} aria-hidden="true" /> : <Maximize2 size={18} aria-hidden="true" />}
        </button>
        <button type="button" className="courrier-icon courrier-close" aria-label="Fermer Mail" title="Fermer Mail" onClick={onClose}><X size={20} aria-hidden="true" /></button>
      </header>
      <EmailApplication01
        mailData={threads.map(mailSummary)}
        folders={MAIL_FOLDERS}
        folder={folder}
        onFolderChange={setFolder}
        search={search}
        onSearchChange={value => { setSearch(value); if (!value) setQuery('') }}
        onSearchSubmit={submitSearch}
        unread={unread}
        onUnreadChange={setUnread}
        selectedEmail={selectedEmail}
        onSelect={openThread}
        reading={reading}
        onBack={backToList}
        listRef={list}
        readerRef={reader}
        loading={listLoading}
        listStatus={<div className="courrier-list-status">
          {listLoading && <p role="status">Chargement des conversations…</p>}
          {listError && <><p role="alert">{listError}</p>
            <button type="button" className="courrier-control system-message" onClick={() => nextPage ? void loadList(nextPage) : setRevision(value => value + 1)}>Réessayer</button></>}
          {!listLoading && !listError && !threads.length && <p>{query ? 'Aucun résultat.' : 'Aucune conversation.'}</p>}
          {!listLoading && !listError && nextPage && <button type="button" className="courrier-control" onClick={() => void loadList(nextPage)}>Charger la suite</button>}
        </div>}
        detailStatus={detailError ? <div role="alert"><p>{detailError}</p>
          <button type="button" className="courrier-control" onClick={() => setDetailRevision(value => value + 1)}>Réessayer</button></div> :
          !currentDetail ? <p role="status">Chargement du message…</p> : undefined}
        source={selectedId && currentDetail && email ? conversationUrl(selectedId) : undefined}
        composeUrl={email ? `https://mail.google.com/mail/u/${encodeURIComponent(email)}/?view=cm&fs=1` : undefined}
        taskAction={selected ? {
          disabled: !currentDetail || savingTask || taskStatus === 'Tâche enregistrée',
          status: taskStatus,
          onClick: () => void createTask(selected),
        } : undefined}
      />
    </section>
  )
}
