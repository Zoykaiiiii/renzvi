'use client'

import { useEffect, useRef, useState, type FormEvent } from 'react'
import { ChevronDown, Mail, Maximize2, Minimize2, X } from 'lucide-react'
import { authorize, gmail, GmailError, header, listThreads, loadGoogle, plainText, type Thread } from '../components/ui/gmail-client'
import EmailApplication01, { MAIL_FOLDERS, type Email } from '@/components/ui/shadcn-studio-email-application-01'
function messageDate(raw?: string) {
  const date = new Date(Number(raw))
  return Number(raw) > 0 && Number.isFinite(date.getTime()) ? date : undefined
}
const sender = (from: string) => from.replace(/<[^<>]+>\s*$/, '').trim().replace(/^"|"$/g, '') || from || 'Expéditeur inconnu'
const subject = (thread: Thread) => header(thread.messages?.[0], 'subject') || '(Sans objet)'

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
  clientId: string
  gmailIcon: string
  addTask: (subject: string, source: string) => Promise<void>
  onClose: () => void
}

export default function Courrier({ clientId, gmailIcon, addTask, onClose }: Props) {
  const [expanded, setExpanded] = useState(false)
  const [identity, setIdentity] = useState<Awaited<ReturnType<typeof loadGoogle>>>()
  const [session, setSession] = useState<Awaited<ReturnType<typeof authorize>>>()
  const [email, setEmail] = useState('')
  const [expired, setExpired] = useState(false)
  const [connecting, setConnecting] = useState(false)
  const [error, setError] = useState('')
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
  const [detail, setDetail] = useState<Thread>()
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

  function loadIdentity() {
    setError('')
    loadGoogle().then(setIdentity, () => setError('Google est indisponible. Réessaie.'))
  }
  useEffect(() => {
    if (clientId) loadIdentity()
  }, [clientId])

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
    setSession(undefined)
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

  function expire() {
    clearMailbox()
    setExpired(true)
  }

  function handleGmailError(error: unknown, render: (text: string) => void) {
    if (error instanceof GmailError && error.status === 401) expire()
    else render('Impossible de joindre Gmail. Réessaie.')
  }

  async function connect() {
    if (!identity || connecting) return
    setError('')
    setConnecting(true)
    try {
      const access = await authorize(identity, clientId)
      const profile = await gmail<{ emailAddress: string }>(access.token, 'profile', AbortSignal.timeout(15_000))
      if (!profile.emailAddress) throw new Error('Adresse Gmail absente')
      clearMailbox()
      setEmail(profile.emailAddress)
      setExpired(false)
      setSession(access)
    } catch {
      setError('La connexion à Gmail a échoué ou a été annulée.')
    } finally { setConnecting(false) }
  }

  useEffect(() => {
    if (!session) return
    const deadline = window.setTimeout(expire, Math.max(0, session.expiresAt - Date.now()))
    return () => clearTimeout(deadline)
  }, [session])

  async function loadList(page = '', controller = new AbortController()) {
    if (!session) return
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
      const result = await listThreads(session.token, folder, [query, unread ? 'is:unread' : ''].filter(Boolean).join(' '), page, controller.signal)
      if (controller.signal.aborted) return
      setThreads(previous => page ? [...previous, ...result.threads.filter(thread => !previous.some(item => item.id === thread.id))] : result.threads)
      setNextPage(result.nextPage)
    } catch (error) {
      if (!controller.signal.aborted) handleGmailError(error, setListError)
    } finally {
      if (!controller.signal.aborted) setListLoading(false)
    }
  }

  useEffect(() => {
    setSelected(undefined)
    setReading(false)
    void loadList()
    return () => listRequests.current?.abort()
  }, [session, folder, query, unread, revision])

  const selectedId = selected?.id
  const taskStatus = taskFeedback?.id === selectedId ? taskFeedback?.text ?? '' : ''
  useEffect(() => {
    if (!session || !selectedId) return
    const controller = new AbortController()
    setDetail(undefined)
    setDetailError('')
    gmail<Thread>(session.token, `threads/${encodeURIComponent(selectedId)}?format=full`, controller.signal)
      .then(thread => { if (!controller.signal.aborted) setDetail(thread) })
      .catch(error => { if (!controller.signal.aborted) handleGmailError(error, setDetailError) })
    return () => controller.abort()
  }, [session, selectedId, detailRevision])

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
        body: plainText(message.payload),
        date: messageDate(message.internalDate),
      }
    }),
  }
  const accountIcon = gmailIcon ? <img src={gmailIcon} alt="" width="18" height="18" /> : <Mail size={18} aria-hidden="true" />
  const resizeLabel = expanded ? 'Réduire Mail' : 'Agrandir Mail'
  const connectLabel = expired ? 'Reconnecter Gmail' : 'Continuer avec Google'
  const connectButton = (
    <button type="button" className="courrier-google" disabled={!identity || connecting} onClick={connect}>
      <img src="/dash/google-g.png" width="18" height="18" alt="" />
      {connecting ? 'Connexion…' : connectLabel}
    </button>
  )

  return (
    <section className="courrier" ref={shell} data-expanded={expanded}>
      <header className="courrier-head">
        <h1 id="courrier-title">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <use href="#renzvi-square" x="2" y="2" /><use href="#renzvi-square" x="13" y="2" />
            <use href="#renzvi-square" x="2" y="13" /><use href="#renzvi-square" x="13" y="13" />
          </svg>
          Mail
        </h1>
        {email && (
          <details className="courrier-account">
            <summary aria-label="Réglages du compte Gmail">
              {accountIcon}<strong>Gmail</strong><span translate="no" title={email}>{email}</span><ChevronDown size={14} aria-hidden="true" />
            </summary>
            <div className="courrier-account-detail">
              <strong>Compte Gmail</strong>
              <span translate="no">{email}</span>
              {expired ? connectButton : <button type="button" className="courrier-control" onClick={() => {
                clearMailbox()
                setEmail('')
              }}>Déconnecter de Mail</button>}
              {error && <p role="alert">{error}</p>}
            </div>
          </details>
        )}
        <button type="button" className="courrier-icon courrier-resize" aria-label={resizeLabel} title={resizeLabel} onClick={() => setExpanded(value => !value)}>
          {expanded ? <Minimize2 size={18} aria-hidden="true" /> : <Maximize2 size={18} aria-hidden="true" />}
        </button>
        <button type="button" className="courrier-icon courrier-close" aria-label="Fermer Mail" title="Fermer Mail" onClick={onClose}><X size={20} aria-hidden="true" /></button>
      </header>
      {!session ? (
        <div className="courrier-connect">
          <div className="courrier-connect-content">
            <Mail className="courrier-envelope" size={44} strokeWidth={1.25} aria-hidden="true" />
            <h3>{expired ? 'Ta connexion Gmail a expiré' : 'Retrouve tes mails ici'}</h3>
            <p>{expired ? 'Reconnecte ton compte pour retrouver tes conversations.' : 'Consulte tes conversations et transforme un mail à suivre en tâche.'}</p>
            {!email && <div className="courrier-provider">{accountIcon}<span>Gmail</span></div>}
            {clientId ? (identity || !error ? connectButton : <button className="courrier-control" onClick={loadIdentity}>Réessayer</button>) : (
              <><button type="button" className="courrier-control" disabled aria-describedby="courrier-config">Connecter Gmail</button>
              <p id="courrier-config">La connexion Gmail n’est pas configurée dans cet environnement.</p></>
            )}
            {error && <p role="alert">{error}</p>}
          </div>
        </div>
      ) : (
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
              <button type="button" className="courrier-control" onClick={() => nextPage ? void loadList(nextPage) : setRevision(value => value + 1)}>Réessayer</button></>}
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
      )}
    </section>
  )
}
