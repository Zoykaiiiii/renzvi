'use client'

import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Archive, ArrowLeft, Check, ChevronDown, FileText, Inbox, Mail, Search, Send, ShieldAlert, Trash2, X } from 'lucide-react'
import { authorize, gmail, GmailError, header, listThreads, loadGoogle, plainText, type Thread } from './gmail-client'

const folders = [
  { id: 'INBOX', label: 'Boîte de réception', icon: Inbox },
  { id: 'DRAFT', label: 'Brouillons', icon: FileText },
  { id: 'SENT', label: 'Envoyés', icon: Send },
  { id: '', label: 'Tous les messages', icon: Archive },
  { id: 'SPAM', label: 'Spam', icon: ShieldAlert },
  { id: 'TRASH', label: 'Corbeille', icon: Trash2 },
]
const dates = new Intl.DateTimeFormat('fr', { day: 'numeric', month: 'short' })
const minutes = new Intl.DateTimeFormat('fr', { dateStyle: 'medium', timeStyle: 'short' })
function dateLabel(raw: string | undefined, format = dates) {
  const value = Number(raw)
  return value > 0 && Number.isFinite(value) ? format.format(value) : ''
}
const sender = (from: string) => from.replace(/<[^<>]+>\s*$/, '').trim().replace(/^"|"$/g, '') || from || 'Expéditeur inconnu'
const subject = (thread: Thread) => header(thread.messages?.[0], 'subject') || '(Sans objet)'

type Props = {
  clientId: string
  gmailIcon: string
  addTask: (subject: string, source: string) => Promise<void>
  onClose: () => void
}

export default function EmailApplication01({ clientId, gmailIcon, addTask, onClose }: Props) {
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
  const [detail, setDetail] = useState<Thread>()
  const [detailError, setDetailError] = useState('')
  const [detailRevision, setDetailRevision] = useState(0)
  const [taskFeedback, setTaskFeedback] = useState<{ id: string; text: string }>()
  const [savingTask, setSavingTask] = useState(false)
  const list = useRef<HTMLDivElement>(null)
  const reader = useRef<HTMLDivElement>(null)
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

  function clearMailbox() {
    setSession(undefined)
    setFolder('INBOX')
    setSearch('')
    setQuery('')
    setUnread(false)
    setThreads([])
    setNextPage('')
    setSelected(undefined)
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

  function openThread(thread: Thread, button: HTMLButtonElement) {
    selectedButton.current = button
    listScroll.current = list.current?.scrollTop ?? 0
    setTaskFeedback(undefined)
    setSelected(thread)
    if (window.matchMedia('(max-width: 760px)').matches) {
      requestAnimationFrame(() => reader.current?.querySelector('button')?.focus({ preventScroll: true }))
    }
  }

  function backToList() {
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

  const folderName = folders.find(item => item.id === folder)?.label
  const accountIcon = gmailIcon ? <img src={gmailIcon} alt="" width="20" height="20" /> : <Mail size={20} aria-hidden="true" />
  const connectLabel = expired ? 'Reconnecter Gmail' : 'Continuer avec Google'
  const connectButton = (
    <button type="button" className="courrier-google" disabled={!identity || connecting} onClick={connect}>
      <img src="/dash/google-g.png" width="18" height="18" alt="" />
      {connecting ? 'Connexion…' : connectLabel}
    </button>
  )

  return (
    <section className="courrier" aria-label="Courrier">
      <header className="courrier-head">
        <h1 id="courrier-title">Courrier</h1>
        {email && (
          <details className="courrier-account">
            <summary aria-label="Réglages du compte Gmail">
              {accountIcon}<span translate={expired ? undefined : 'no'}>{expired ? 'Reconnecter Gmail' : email}</span><ChevronDown size={14} aria-hidden="true" />
            </summary>
            <div className="courrier-account-detail">
              <strong>Compte Gmail</strong>
              <span translate="no">{email}</span>
              {expired ? connectButton : <button type="button" className="courrier-control" onClick={() => {
                clearMailbox()
                setEmail('')
              }}>Déconnecter de Courrier</button>}
              {error && <p role="alert">{error}</p>}
            </div>
          </details>
        )}
        <button type="button" className="courrier-icon" aria-label="Fermer Courrier" onClick={onClose}><X size={20} aria-hidden="true" /></button>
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
        <div className="courrier-layout" data-reading={Boolean(selected)}>
          <nav className="courrier-folders" aria-label="Dossiers">
            <h3>Dossiers</h3>
            {folders.map(({ id, label, icon: Icon }) => (
              <button key={id} type="button" aria-current={folder === id ? 'true' : undefined} onClick={() => setFolder(id)}>
                <Icon size={17} strokeWidth={1.65} aria-hidden="true" />{label}
              </button>
            ))}
          </nav>
          <section className="courrier-list" aria-label="Conversations">
            <div className="courrier-list-head">
              <h3>{folderName}</h3>
              <label className="courrier-mobile-folder">
                <span className="visually-hidden">Dossier</span>
                <select value={folder} onChange={event => setFolder(event.target.value)}>
                  {folders.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
                </select>
              </label>
              <div className="courrier-filters" aria-label="Filtrer les conversations">
                <button type="button" aria-pressed={!unread} onClick={() => setUnread(false)}>Tous</button>
                <button type="button" aria-pressed={unread} onClick={() => setUnread(true)}>Non lus</button>
              </div>
              <form className="courrier-search" onSubmit={submitSearch}>
                <input type="search" aria-label="Rechercher dans les mails" placeholder="Rechercher un mail" value={search} onChange={event => {
                  setSearch(event.target.value)
                  if (!event.target.value) setQuery('')
                }} />
                <button type="submit" className="courrier-icon" aria-label="Rechercher"><Search size={17} aria-hidden="true" /></button>
              </form>
            </div>
            <div className="courrier-scroll" ref={list} aria-busy={listLoading}>
              {threads.map(thread => {
                const last = thread.messages?.at(-1)
                const from = sender(header(last, 'from'))
                const isUnread = thread.messages?.some(message => message.labelIds?.includes('UNREAD'))
                return (
                  <button type="button" key={thread.id} className="courrier-row" aria-current={selectedId === thread.id ? 'true' : undefined}
                    data-unread={isUnread || undefined} onClick={event => openThread(thread, event.currentTarget)}>
                    <span className="courrier-avatar" aria-hidden="true">{from.trim().split(/\s+/).slice(0, 2).map(name => Array.from(name)[0]).join('').toUpperCase()}</span>
                    <span className="courrier-row-text">
                      <span className="courrier-row-top"><span>{from}</span><time>{dateLabel(last?.internalDate)}</time></span>
                      <span className="courrier-subject">{subject(thread)}</span>
                      {thread.snippet && <span className="courrier-snippet">{thread.snippet}</span>}
                      {isUnread && <span className="visually-hidden">Non lu</span>}
                    </span>
                  </button>
                )
              })}
              {listLoading && <p className="courrier-list-status" role="status">Chargement des conversations…</p>}
              {listError && <div className="courrier-list-status"><p role="alert">{listError}</p>
                <button type="button" className="courrier-control" onClick={() => nextPage ? void loadList(nextPage) : setRevision(value => value + 1)}>Réessayer</button></div>}
              {!listLoading && !listError && !threads.length && <p className="courrier-list-status">{query ? 'Aucun résultat.' : 'Aucune conversation.'}</p>}
              {!listLoading && !listError && nextPage && <button type="button" className="courrier-control courrier-more" onClick={() => void loadList(nextPage)}>Charger la suite</button>}
            </div>
          </section>
          <section className="courrier-reader" ref={reader} aria-label="Message ouvert">
            {selected ? <>
              <div className="courrier-reader-head">
                <button type="button" className="courrier-back" onClick={backToList}><ArrowLeft size={17} aria-hidden="true" /> Conversations</button>
                <div className="courrier-subject-line">
                  <h3 translate="no">{subject(selected)}</h3>
                  <button type="button" className="courrier-task" disabled={!detail || savingTask || taskStatus === 'Tâche enregistrée'}
                    onClick={() => void createTask(selected)}><Check size={17} aria-hidden="true" /> Créer une tâche</button>
                </div>
                <span className="courrier-task-status" role="status">{taskStatus}</span>
              </div>
              <div className="courrier-scroll courrier-messages" key={selected.id}>
                {detailError ? <div role="alert"><p>{detailError}</p><button className="courrier-control" onClick={() => setDetailRevision(value => value + 1)}>Réessayer</button></div> :
                  !detail ? <p role="status">Chargement du message…</p> : detail.messages?.map(message => {
                    const from = header(message, 'from')
                    const body = plainText(message.payload)
                    return <article key={message.id} className="courrier-message">
                      <header><div><strong translate="no">{sender(from)}</strong><span translate="no">{from}</span></div><time>{dateLabel(message.internalDate, minutes)}</time></header>
                      {body ? <p translate="no">{body}</p> : <p>Ouvre la conversation dans Gmail pour consulter le contenu de ce message.</p>}
                    </article>
                  })}
                {detail && email && <a className="courrier-source" href={conversationUrl(selected.id)} target="_blank" rel="noopener noreferrer">Ouvrir dans Gmail</a>}
              </div>
            </> : <div className="courrier-reader-empty"><Mail size={36} strokeWidth={1.25} aria-hidden="true" /><p>Sélectionne une conversation pour la lire ici.</p></div>}
          </section>
        </div>
      )}
    </section>
  )
}
