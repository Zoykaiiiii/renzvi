'use client'

// Adapté du bloc libre Email Application 01, © 2025 shadcn/studio, licence MIT.
import { Dialog } from '@base-ui/react/dialog'
import { Avatar } from '@base-ui/react/avatar'
import { Button as ButtonPrimitive } from '@base-ui/react/button'
import { Input } from '@base-ui/react/input'
import { Menu } from '@base-ui/react/menu'
import { cva, type VariantProps } from 'class-variance-authority'
import { differenceInMinutes, format, isToday, isYesterday } from 'date-fns'
import { fr } from 'date-fns/locale/fr'
import { Archive, ArrowDownUp, Check, ChevronDown, ChevronLeft, ExternalLink, FileText, Inbox, Mail, MailPlus, Menu as MenuIcon, Reply, Search, Send, ShieldAlert, Star, Trash2, X, type LucideIcon } from 'lucide-react'
import type { PendingDraft } from '@/courrier/send'
import type { MailContent, MailImage } from './gmail-client'
import { useEffect, useRef, useState, type ComponentProps, type FormEvent, type ReactNode, type Ref } from 'react'
import { Group, Panel, Separator } from 'react-resizable-panels'
import { cn } from '@/lib/utils'

export const MAIL_LABELS = [
  { id: 'CATEGORY_SOCIAL', label: 'Réseaux sociaux', color: 'cw:bg-violet-500' }, // taste-skill-ignore: couleur de catégorie du bloc fourni.
  { id: 'CATEGORY_UPDATES', label: 'Notifications', color: 'cw:bg-teal-500' },
  { id: 'CATEGORY_FORUMS', label: 'Forums', color: 'cw:bg-orange-500' },
  { id: 'CATEGORY_PERSONAL', label: 'Principale', color: 'cw:bg-lime-500' },
  { id: 'CATEGORY_PROMOTIONS', label: 'Promotions', color: 'cw:bg-pink-500' },
]

export type MailFolder = { id: string; label: string; icon: LucideIcon }
export const MAIL_FOLDERS: MailFolder[] = [
  { id: 'INBOX', label: 'Réception', icon: Inbox },
  { id: 'DRAFT', label: 'Brouillons', icon: FileText },
  { id: 'SENT', label: 'Envoyés', icon: Send },
  { id: '', label: 'Tous les messages', icon: Archive },
  { id: 'SPAM', label: 'Spam', icon: ShieldAlert },
  { id: 'TRASH', label: 'Corbeille', icon: Trash2 },
]
export type ThreadMessage = { id: string; from: string; fromEmail: string; replyTo?: string; messageId?: string; references?: string; body: string | MailContent; autoImages?: boolean; date?: Date; avatar?: string }
export type Email = {
  id: string
  from: string
  avatar?: string
  subject: string
  preview: string
  date?: Date
  isRead: boolean
  isStarred: boolean
  labels: string[]
  messageCount: number
  messages?: ThreadMessage[]
}

type Props = {
  mailData: Email[]
  folders: MailFolder[]
  folder: string
  onFolderChange: (folder: string) => void
  search: string
  onSearchChange: (search: string) => void
  onSearchSubmit: (event: FormEvent) => void
  unread: boolean
  onUnreadChange: (unread: boolean) => void
  selectedEmail?: Email
  onSelect: (id: string, button: HTMLButtonElement) => void
  reading: boolean
  onBack: () => void
  listRef?: Ref<HTMLDivElement>
  readerRef?: Ref<HTMLElement>
  loading?: boolean
  listStatus?: ReactNode
  detailStatus?: ReactNode
  source?: string
  composeUrl?: string
  canRead?: boolean
  paused?: boolean
  resume?: PendingDraft
  onSend?: (draft: PendingDraft) => Promise<boolean>
  taskAction?: { onClick: () => void; disabled: boolean; status: string }
}

const buttonVariants = cva(
  'cw:inline-flex cw:shrink-0 cw:items-center cw:justify-center cw:gap-2 cw:rounded-lg cw:text-sm cw:font-medium cw:transition-colors cw:disabled:opacity-50 cw:[&_svg]:size-4 cw:[&_svg]:shrink-0',
  {
    variants: {
      variant: {
        default: 'cw:bg-primary cw:text-primary-foreground cw:hover:bg-primary/80',
        ghost: 'cw:hover:bg-muted',
        outline: 'cw:border cw:border-border cw:bg-background cw:hover:bg-muted',
      },
      size: { default: 'cw:h-8 cw:px-2.5', icon: 'cw:size-8' },
    },
    defaultVariants: { variant: 'default', size: 'default' },
  },
)

function Button({ className, variant, size, ...props }: ComponentProps<typeof ButtonPrimitive> & VariantProps<typeof buttonVariants>) {
  return <ButtonPrimitive {...props} className={cn(buttonVariants({ variant, size }), typeof className === 'string' && className)} />
}

function ContactAvatar({ name, src, small = false }: { name: string; src?: string; small?: boolean }) {
  const initials = name.trim().split(/\s+/).slice(0, 2).map(part => Array.from(part)[0]).join('').toUpperCase()
  return (
    <Avatar.Root aria-hidden="true" className={cn('cw:flex cw:shrink-0 cw:overflow-hidden cw:rounded-full cw:bg-muted', small ? 'cw:size-9' : 'cw:size-10')}>
      {src && <Avatar.Image src={src} alt="" referrerPolicy="no-referrer" className="cw:size-full cw:object-cover" />}
      <Avatar.Fallback className="cw:flex cw:size-full cw:items-center cw:justify-center cw:text-xs cw:font-medium cw:text-muted-foreground">{initials}</Avatar.Fallback>
    </Avatar.Root>
  )
}

const relativeTime = new Intl.RelativeTimeFormat('fr', { style: 'short' })

function mailDate(date?: Date) {
  if (!date) return ''
  if (isToday(date)) {
    const minutes = differenceInMinutes(date, new Date())
    if (!minutes) return 'À l’instant'
    return Math.abs(minutes) < 60 ? relativeTime.format(minutes, 'minute') : relativeTime.format(Math.trunc(minutes / 60), 'hour')
  }
  if (isYesterday(date)) return 'Hier'
  return format(date, 'd MMM', { locale: fr })
}

const orderOptions = [
  { id: 'default', label: 'Ordre Gmail' },
  { id: 'newest', label: 'Plus récents' },
  { id: 'oldest', label: 'Plus anciens' },
] as const

function MailNav({ folders, folder, onChange, onCompose }: {
  folders: MailFolder[]
  folder: string
  onChange: (id: string) => void
  onCompose?: () => void
}) {
  return (
    <>
      {onCompose && <div className="mail-compose-entry">
        <Button className="mail-compose-trigger cw:w-full" onClick={onCompose} aria-label="Nouveau mail" title="Nouveau mail">
          <MailPlus aria-hidden="true" /><span className="mail-nav-label">Nouveau mail</span>
        </Button>
      </div>}
      {folders.length > 0 && <nav aria-label="Dossiers" className="mail-nav cw:min-h-0 cw:flex-1 cw:overflow-auto">
        <div className="cw:grid cw:gap-1">
          {folders.map(({ id, label, icon: Icon }) => (
            <Button key={id} variant="ghost" aria-label={label} title={label} aria-current={id === folder || undefined} onClick={() => onChange(id)}
              className="mail-folder cw:justify-start cw:whitespace-nowrap cw:aria-current:bg-accent">
              <Icon aria-hidden="true" /><span className="mail-nav-label cw:truncate">{label}</span>
            </Button>
          ))}
        </div>
        <div className="cw:my-3 cw:border-t cw:border-border" />
        <p className="mail-nav-label cw:px-2 cw:pb-2 cw:text-xs cw:text-muted-foreground">Catégories</p>
        <div className="cw:grid cw:gap-1">
          {MAIL_LABELS.map(({ id, label, color }) => (
            <Button key={id} variant="ghost" aria-label={label} title={label} aria-current={id === folder || undefined} onClick={() => onChange(id)}
              className="mail-folder cw:justify-start cw:aria-current:bg-accent">
              <span className={cn('cw:size-2 cw:shrink-0 cw:rounded-full', color)} aria-hidden="true" /><span className="mail-nav-label cw:truncate">{label}</span>
            </Button>
          ))}
        </div>
      </nav>}
    </>
  )
}

const emptyDraft = { to: '', subject: '', body: '' }

function DraftEditor({ body, onBodyChange, gmailUrl, onSend, reply = false }: {
  body: string
  onBodyChange: (value: string) => void
  gmailUrl: string
  onSend?: () => Promise<boolean>
  reply?: boolean
}) {
  const field = useRef<HTMLTextAreaElement>(null)
  const [copyStatus, setCopyStatus] = useState('')
  const [sending, setSending] = useState(false)

  async function send() {
    if (!onSend || sending) return
    setSending(true)
    setCopyStatus('')
    try {
      if (await onSend()) {
        onBodyChange('')
        setCopyStatus('Message envoyé.')
      }
    } catch (error) {
      setCopyStatus(error instanceof Error ? error.message : 'Envoi non confirmé.')
    } finally { setSending(false) }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(body)
      setCopyStatus('Texte copié.')
    } catch {
      field.current?.select()
      setCopyStatus('Le texte est sélectionné. Copie-le depuis ton appareil.')
    }
  }

  return (
    <>
      <label className="mail-field">
        {reply ? 'Ta réponse' : 'Message'}
        <textarea ref={field} value={body} readOnly={sending} onChange={event => { setCopyStatus(''); onBodyChange(event.target.value) }} autoFocus={reply} />
      </label>
      {!onSend && <p className="mail-draft-help">Copie ton texte puis envoie-le dans Gmail.</p>}
      <div className="mail-draft-actions">
        {onSend && <Button className="mail-send" onClick={() => void send()} disabled={sending || !body.trim()}><Send aria-hidden="true" />{sending ? 'Envoi…' : 'Envoyer'}</Button>}
        <Button variant="outline" disabled={!body.trim()} onClick={() => void copy()}>Copier le texte</Button>
        <a href={gmailUrl} target="_blank" rel="noopener noreferrer" className={buttonVariants({ variant: onSend ? 'ghost' : 'default' })}>
          <ExternalLink aria-hidden="true" /> Continuer dans Gmail
        </a>
      </div>
      <span className="mail-draft-help" role="status">{copyStatus}</span>
    </>
  )
}

function MessageImage({ image }: { image: MailImage }) {
  const [src, setSrc] = useState(image.src)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    if (!image.load) return
    const controller = new AbortController()
    image.load(controller.signal).then(url => {
      if (!controller.signal.aborted) setSrc(url)
    }).catch(() => { if (!controller.signal.aborted) setFailed(true) })
    return () => controller.abort()
  }, [image])
  if (failed) return <span role="status">Image indisponible · {image.alt}</span>
  return src && <img className="mail-message-image" src={src} alt={image.alt} width={image.width} referrerPolicy="no-referrer" onError={() => setFailed(true)} />
}

function MailMessage({ message, earlier }: { message: ThreadMessage; earlier?: boolean }) {
  const [showRemote, setShowRemote] = useState(false)
  const parts = typeof message.body === 'string' ? [message.body].filter(Boolean) : message.body
  const content = parts.length ? parts : ['Ouvre la conversation dans Gmail pour consulter le contenu de ce message.']
  const displayRemote = message.autoImages || showRemote
  const hasRemote = content.some(part => typeof part !== 'string' && part.remote)
  return (
    <article className={cn('cw:wrap-anywhere', earlier ? 'cw:rounded-lg cw:border cw:border-border cw:bg-muted/40 cw:p-4' : 'cw:px-3')}>
      <header className="cw:mb-4 cw:flex cw:items-start cw:gap-3">
        <ContactAvatar name={message.from} src={message.avatar} small />
        <div className="cw:min-w-0 cw:flex-1">
          <div className="cw:flex cw:flex-wrap cw:items-baseline cw:justify-between cw:gap-x-2">
            <strong translate="no" className="cw:text-sm cw:font-semibold">{message.from}</strong>
            <time dateTime={message.date?.toISOString()} className="cw:shrink-0 cw:text-xs cw:text-muted-foreground">
              {message.date && format(message.date, "d MMM yyyy 'à' HH:mm", { locale: fr })}
            </time>
          </div>
          <div translate="no" className="cw:text-xs cw:text-muted-foreground">{message.fromEmail}</div>
        </div>
      </header>
      {hasRemote && !displayRemote &&
        <Button variant="outline" onClick={() => setShowRemote(true)}>Afficher les images distantes</Button>}
      {content.map((part, index) => typeof part === 'string'
        ? <p key={index} translate="no" className="cw:text-sm cw:whitespace-pre-wrap">{part}</p>
        : (!part.remote || displayRemote) && <MessageImage key={index} image={part} />)}
    </article>
  )
}

function MailDisplay({ email, detailStatus, source, taskAction, onBack, replyDraft, onReplyChange, onSend, autoReply }: {
  email: Email
  detailStatus?: ReactNode
  source?: string
  taskAction?: Props['taskAction']
  onBack: () => void
  replyDraft: string
  onReplyChange: (value: string) => void
  onSend?: Props['onSend']
  autoReply: boolean
}) {
  const [expanded, setExpanded] = useState(false)
  const [replying, setReplying] = useState(Boolean(replyDraft) || autoReply)
  const earlier = email.messages?.slice(0, -1) ?? []
  const latest = email.messages?.at(-1)
  const replyMessageId = latest?.messageId
  const labelBadges = MAIL_LABELS.filter(label => email.labels.includes(label.id))

  return (
    <>
      <Button variant="ghost" className="mail-return mail-compact-only" onClick={onBack}><ChevronLeft aria-hidden="true" /> Conversations</Button>
      <div className="mail-message-scroll">
        <div className="mail-message-heading">
          {(email.isStarred || labelBadges.length > 0) && <div className="mail-message-labels">
            {email.isStarred && <Star className="cw:size-4 cw:fill-current" aria-label="Suivi" />}
            {labelBadges.map(({ id, label, color }) => (
              <span key={id} className="cw:inline-flex cw:items-center cw:gap-1.5 cw:rounded-full cw:border cw:border-border cw:px-2 cw:py-0.5 cw:text-xs">
                <span className={cn('cw:size-1.5 cw:rounded-full', color)} aria-hidden="true" />{label}
              </span>
            ))}
          </div>}
          <h3 translate="no" tabIndex={-1}>{email.subject}</h3>
          {!latest && <p translate="no" className="cw:mt-1 cw:text-sm cw:text-muted-foreground">{email.from}</p>}
        </div>
        {detailStatus}
        {earlier.length > 0 && (
          <Button variant="ghost" className="mail-earlier cw:text-muted-foreground" aria-expanded={expanded} onClick={() => setExpanded(value => !value)}>
            <ChevronDown className={cn('cw:transition-transform', expanded && 'cw:rotate-180')} aria-hidden="true" />
            {earlier.length} {earlier.length === 1 ? 'message précédent' : 'messages précédents'}
          </Button>
        )}
        {expanded && earlier.map(message => <MailMessage key={message.id} message={message} earlier />)}
        {latest && <MailMessage key={latest.id} message={latest} />}
        {replying && source && <div className="mail-draft mail-reply">
          <DraftEditor reply body={replyDraft} onBodyChange={onReplyChange} gmailUrl={source}
            onSend={onSend && latest && replyMessageId ? () => onSend({
              to: latest.replyTo ?? latest.fromEmail,
              subject: /^re:/i.test(email.subject) ? email.subject : `Re: ${email.subject}`,
              body: replyDraft,
              reply: { threadId: email.id, messageId: replyMessageId, references: latest.references ?? '' },
            }) : undefined} />
        </div>}
      </div>
      <div className="mail-message-actions">
        {source && latest && <Button variant={replying ? 'ghost' : 'default'} aria-expanded={replying} onClick={() => setReplying(value => !value)}>
          <Reply aria-hidden="true" /> {replying ? 'Masquer la réponse' : 'Répondre'}
        </Button>}
        {taskAction && <Button variant="outline" onClick={taskAction.onClick} disabled={taskAction.disabled}>
          <Check aria-hidden="true" /> Créer une tâche
        </Button>}
        {source && !replying && <a href={source} target="_blank" rel="noopener noreferrer" className={buttonVariants({ variant: 'ghost' })}>
          <ExternalLink aria-hidden="true" /> Ouvrir dans Gmail
        </a>}
        {taskAction && <span role="status" className={taskAction.status ? 'mail-draft-help cw:w-full' : 'cw:sr-only'}>{taskAction.status}</span>}
      </div>
    </>
  )
}

const splitHandle = 'cw:relative cw:flex cw:w-px cw:items-center cw:justify-center cw:bg-border cw:before:absolute cw:before:inset-y-0 cw:before:-inset-x-1'

export default function EmailApplication01({
  mailData, folders, folder, onFolderChange, search, onSearchChange, onSearchSubmit, unread, onUnreadChange,
  selectedEmail, onSelect, reading, onBack, listRef, readerRef, loading, listStatus, detailStatus, source, composeUrl, taskAction, canRead = true, paused, resume, onSend,
}: Props) {
  const shell = useRef<HTMLElement>(null)
  const [menuOpen, setMenuOpen] = useState(false)
  const [order, setOrder] = useState<(typeof orderOptions)[number]['id']>('default')
  const [composing, setComposing] = useState(false)
  const [draft, setDraft] = useState(emptyDraft)
  const [replies, setReplies] = useState<Record<string, string>>({})
  useEffect(() => {
    if (!resume) return
    if (resume.reply) {
      const { threadId } = resume.reply
      setReplies(previous => ({ ...previous, [threadId]: resume.body }))
    } else {
      setDraft({ to: resume.to, subject: resume.subject, body: resume.body })
      setComposing(true)
    }
  }, [resume])
  const title = [...folders, ...MAIL_LABELS].find(item => item.id === folder)?.label ?? 'Mail'
  const newMailUrl = composeUrl ? new URL(composeUrl) : undefined
  if (newMailUrl) {
    if (draft.to.trim()) newMailUrl.searchParams.set('to', draft.to.trim())
    if (draft.subject.trim()) newMailUrl.searchParams.set('su', draft.subject.trim())
  }

  function openComposer() {
    setComposing(true)
    requestAnimationFrame(() => shell.current?.querySelector<HTMLElement>('.mail-new-message h3')?.focus({ preventScroll: true }))
  }

  function closeComposer() {
    setComposing(false)
    requestAnimationFrame(() => {
      const trigger = [...(shell.current?.querySelectorAll<HTMLButtonElement>('.mail-compose-trigger') ?? [])]
        .find(button => button.getClientRects().length)
      if (trigger) trigger.focus({ preventScroll: true })
      else onBack()
    })
  }

  function changeFolder(id: string) {
    setComposing(false)
    onFolderChange(id)
  }

  // shortcut: le tri porte sur les conversations chargées, étendre côté service si Gmail expose un ordre de requête.
  const visibleMail = order === 'default' ? mailData : [...mailData].sort((a, b) => {
    const delta = (a.date?.getTime() ?? 0) - (b.date?.getTime() ?? 0)
    return order === 'oldest' ? delta : -delta
  })

  return (
    <section className="mail-app cw:flex cw:h-full cw:flex-col" ref={shell} inert={paused} data-reading={reading || composing} data-ui>
      <Group orientation="horizontal" className="mail-group cw:items-stretch cw:overflow-hidden">
        <Panel id="mail-folders" data-mail-pane="folders" defaultSize={174} minSize={144} maxSize={245} groupResizeBehavior="preserve-pixel-size" className="cw:bg-card">
          <div className="cw:flex cw:h-full cw:min-h-0 cw:flex-col"><MailNav folders={folders} folder={folder} onChange={changeFolder} onCompose={composeUrl ? openComposer : undefined} /></div>
        </Panel>
        <Separator className={splitHandle} aria-label="Redimensionner les dossiers"><span className="cw:pointer-events-none cw:z-10 cw:h-6 cw:w-1 cw:rounded-lg cw:bg-border" /></Separator>
        <Panel id="mail-list" data-mail-pane="list" defaultSize="35%" minSize={245}>
          <section className="courrier-list cw:flex cw:h-full cw:min-h-0 cw:flex-col" aria-label="Conversations">
            <div className="mail-list-header">
              {canRead && <Dialog.Root open={menuOpen} onOpenChange={setMenuOpen}>
                <Dialog.Trigger render={<Button variant="ghost" size="icon" className="mail-compact-only" aria-label="Ouvrir les dossiers" />}><MenuIcon aria-hidden="true" /></Dialog.Trigger>
                <Dialog.Portal container={shell}>
                  <Dialog.Backdrop className="cw:absolute cw:inset-0 cw:z-20 cw:bg-black/30" />
                  <Dialog.Popup className="cw:absolute cw:inset-y-0 cw:left-0 cw:z-30 cw:flex cw:w-3/4 cw:max-w-sm cw:flex-col cw:overflow-hidden cw:border-r cw:border-border cw:bg-card cw:shadow-lg">
                    <div className="cw:flex cw:items-center cw:justify-between cw:border-b cw:border-border cw:p-3">
                      <Dialog.Title className="cw:font-semibold">Dossiers</Dialog.Title>
                      <Dialog.Close render={<Button variant="ghost" size="icon" aria-label="Fermer les dossiers" />}><X aria-hidden="true" /></Dialog.Close>
                    </div>
                    <MailNav folders={folders} folder={folder} onChange={id => { changeFolder(id); setMenuOpen(false) }} />
                  </Dialog.Popup>
                </Dialog.Portal>
              </Dialog.Root>}
              <h2 className="cw:min-w-0 cw:flex-1 cw:truncate cw:text-lg cw:font-semibold" title={title}>{title}</h2>
              {canRead && <div role="group" aria-label="Filtrer les conversations" className="mail-filters cw:flex cw:shrink-0 cw:gap-0.5 cw:rounded-lg cw:p-[3px]">
                {['Tous', 'Non lus'].map((label, i) => (
                  <button key={label} type="button" aria-pressed={unread === Boolean(i)} onClick={() => onUnreadChange(Boolean(i))}
                    className="cw:h-7 cw:rounded-md cw:px-2 cw:text-xs cw:whitespace-nowrap cw:text-muted-foreground">{label}</button>
                ))}
              </div>}
              {composeUrl && <Button variant="default" size="icon" className="mail-compose-trigger mail-compact-only" aria-label="Nouveau mail" title="Nouveau mail" onClick={openComposer}><MailPlus aria-hidden="true" /></Button>}
            </div>
            {canRead && <div className="mail-list-search">
              <form onSubmit={onSearchSubmit} className="cw:flex cw:min-w-0 cw:flex-1 cw:items-center cw:rounded-lg cw:border cw:border-border cw:focus-within:border-ring">
                <Button type="submit" size="icon" variant="ghost" aria-label="Rechercher"><Search aria-hidden="true" /></Button>
                <Input type="search" className="cw:h-full cw:min-w-0 cw:flex-1 cw:pr-2 cw:text-sm" aria-label="Rechercher dans les mails" placeholder="Rechercher un mail" value={search} onChange={event => onSearchChange(event.target.value)} />
              </form>
              <Menu.Root>
                <Menu.Trigger render={<Button variant="outline" size="icon" aria-label="Trier les conversations" />}><ArrowDownUp aria-hidden="true" /></Menu.Trigger>
                <Menu.Portal container={shell}>
                  <Menu.Positioner sideOffset={4} align="end" className="cw:z-10">
                    <Menu.Popup className="cw:min-w-36 cw:rounded-lg cw:border cw:border-border cw:bg-background cw:p-1 cw:shadow-md">
                      <Menu.RadioGroup value={order} onValueChange={value => setOrder(value as typeof order)}>
                        {orderOptions.map(item => <Menu.RadioItem key={item.id} value={item.id} closeOnClick className="cw:flex cw:cursor-default cw:items-center cw:justify-between cw:gap-2 cw:rounded-md cw:px-2 cw:py-1.5 cw:text-sm cw:outline-none cw:data-highlighted:bg-muted">
                          {item.label}<Menu.RadioItemIndicator><Check className="cw:size-4" aria-hidden="true" /></Menu.RadioItemIndicator>
                        </Menu.RadioItem>)}
                      </Menu.RadioGroup>
                    </Menu.Popup>
                  </Menu.Positioner>
                </Menu.Portal>
              </Menu.Root>
            </div>}
            <div className="courrier-scroll cw:min-h-0 cw:flex-1 cw:overflow-y-auto cw:overflow-x-hidden cw:overscroll-contain" ref={listRef} aria-busy={loading}>
              {visibleMail.map(email => (
                <button key={email.id} type="button" aria-current={!composing && selectedEmail?.id === email.id || undefined} data-unread={!email.isRead || undefined}
                  onClick={event => { setComposing(false); onSelect(email.id, event.currentTarget) }}
                  className="courrier-row cw:flex cw:w-full cw:items-center cw:gap-3 cw:rounded-lg cw:border cw:border-transparent cw:text-left">
                  <ContactAvatar name={email.from} src={email.avatar} />
                  <span className="cw:flex cw:min-w-0 cw:flex-1 cw:flex-col cw:gap-1">
                    <span className="cw:flex cw:items-center cw:gap-2">
                      <span translate="no" className={cn('cw:min-w-0 cw:flex-1 cw:truncate cw:text-sm', !email.isRead && 'cw:font-semibold')}>{email.from}</span>
                      {email.isStarred && <Star className="cw:size-3.5 cw:shrink-0 cw:fill-current" aria-label="Suivi" />}
                      <time dateTime={email.date?.toISOString()} className="cw:shrink-0 cw:text-[11px] cw:text-muted-foreground cw:tabular-nums">{mailDate(email.date)}</time>
                    </span>
                    <span className="cw:flex cw:min-w-0 cw:items-center cw:gap-1 cw:text-xs">
                      <span translate="no" className={cn('cw:min-w-0 cw:flex-1 cw:truncate', !email.isRead && 'cw:font-semibold')}>
                        {email.subject}{email.messageCount > 1 && <span className="cw:ml-1 cw:font-normal cw:text-muted-foreground">({email.messageCount})</span>}
                      </span>
                      {MAIL_LABELS.filter(label => email.labels.includes(label.id)).map(({ id, label, color }) => (
                        <span key={id} title={label} className={cn('cw:size-1.5 cw:shrink-0 cw:rounded-full', color)} />
                      ))}
                    </span>
                    {email.preview && <span translate="no" className="cw:truncate cw:text-xs cw:text-muted-foreground">{email.preview}</span>}
                    {!email.isRead && <span className="cw:sr-only">Non lu</span>}
                  </span>
                </button>
              ))}
              {listStatus}
            </div>
          </section>
        </Panel>
        <Separator className={splitHandle} aria-label="Redimensionner les conversations"><span className="cw:pointer-events-none cw:z-10 cw:h-6 cw:w-1 cw:rounded-lg cw:bg-border" /></Separator>
        <Panel id="mail-reader" data-mail-pane="reader" minSize={298}>
          <section ref={readerRef} className="cw:flex cw:h-full cw:min-h-0 cw:flex-col cw:overflow-hidden" aria-label="Message ouvert">
            {composing && newMailUrl ? (
              <div className="mail-message-scroll mail-new-message">
                <Button variant="ghost" onClick={closeComposer}><ChevronLeft aria-hidden="true" /> Retour</Button>
                <h3 tabIndex={-1}>Nouveau mail</h3>
                <div className="mail-draft">
                  <label className="mail-field">Destinataire<Input type="email" autoComplete="off" value={draft.to} onValueChange={to => setDraft(previous => ({ ...previous, to }))} /></label>
                  <label className="mail-field">Objet<Input value={draft.subject} onValueChange={subject => setDraft(previous => ({ ...previous, subject }))} /></label>
                  <DraftEditor body={draft.body} onBodyChange={body => setDraft(previous => ({ ...previous, body }))} gmailUrl={newMailUrl.href}
                    onSend={onSend && (() => onSend(draft))} />
                </div>
              </div>
            ) : selectedEmail ? (
              <MailDisplay key={selectedEmail.id} email={selectedEmail} onSend={onSend} autoReply={resume?.reply?.threadId === selectedEmail.id} detailStatus={detailStatus} source={source} taskAction={taskAction} onBack={onBack}
                replyDraft={replies[selectedEmail.id] ?? ''} onReplyChange={body => setReplies(previous => ({ ...previous, [selectedEmail.id]: body }))} />
            ) : (
              <div className="mail-reader-empty">
                <Mail className="cw:size-6" aria-hidden="true" />
                <p>Ouvre une conversation pour la lire ici.</p>
              </div>
            )}
          </section>
        </Panel>
      </Group>
    </section>
  )
}
