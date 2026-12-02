'use client'

import { subHours } from 'date-fns'
import { useState } from 'react'
import EmailApplication01, { MAIL_FOLDERS, type Email } from '@/components/ui/shadcn-studio-email-application-01'
import './styles.css'

const portraits: Partial<Record<string, string>> = {
  'Sarah Johnson': 'photo-1534528741775-53994a69daeb',
  'Michael Chen': 'photo-1500648767791-00dcc994a43e',
  'Emma Wilson': 'photo-1494790108377-be9c29b29330',
}

type Example = [from: string, subject: string, body: string, hoursAgo: number, folder: string, category?: string, unread?: boolean, starred?: boolean]

const examples: Example[] = [
  ['Sarah Johnson', 'Q4 Marketing Campaign Review', 'Thanks for the feedback — I’ll incorporate your suggestions into the Q1 plan.\n\nLet’s sync on Monday to finalize the deck.\n\nBest,\nSarah', 2, 'INBOX', 'CATEGORY_UPDATES'],
  ['Michael Chen', 'Project Timeline Update', 'Hello,\n\nWe’re on track to complete Phase 1 by the end of this month. The next steps are the design review, API integration, and QA.\n\nThanks,\nMichael', 5, 'INBOX', 'CATEGORY_UPDATES', false, true],
  ['Emma Wilson', 'Re: Team Lunch Tomorrow', 'Perfect — see you at 12:30 at the usual spot!', 24, 'INBOX', 'CATEGORY_SOCIAL', true],
  ['David Park', 'Code Review Request', 'Could you review my PR for the authentication module?', 26, 'INBOX', undefined, true],
  ['Jessica Martinez', 'Budget Approval Request', 'I’ve prepared the budget proposal for the new marketing initiatives.', 72, 'INBOX', 'CATEGORY_UPDATES', true],
  ['Alex Thompson', 'Server Maintenance Notice', 'Scheduled maintenance this Saturday from 2 AM to 6 AM.', 96, 'archive', 'CATEGORY_UPDATES'],
  ['Rachel Green', 'Team Building Event', 'I’m excited to announce our upcoming team building event!', 168, 'INBOX', 'CATEGORY_SOCIAL'],
  ['James Miller', 'Customer Feedback Summary', 'Here’s a summary of the feedback we received this month.', 48, 'INBOX', 'CATEGORY_FORUMS', true, true],
  ['You', 'Meeting Notes - Product Sync', 'Here are the notes from today’s product sync meeting.', 1, 'SENT'],
  ['You', 'Draft: Quarterly Report', 'Working on the quarterly report draft.', 72, 'DRAFT'],
  ['System Administrator', 'Password Reset Confirmation', 'Your password was successfully reset.', 168, 'TRASH'],
  ['Marketing Team', 'Newsletter - June 2026', 'Check out our latest company newsletter!', 672, 'archive', 'CATEGORY_PROMOTIONS'],
  ['Amazon Deals', 'Your cart is waiting — 15% off today only', 'Items in your cart are on sale.', 6, 'INBOX', 'CATEGORY_PERSONAL', true],
  ['LinkedIn', '3 people viewed your profile this week', 'See who’s been looking at your profile this week.', 24, 'INBOX', 'CATEGORY_SOCIAL'],
  ['Dev Community', 'Weekly Digest: Top Posts in React & Next.js', 'This week’s most popular discussions from the dev community.', 72, 'INBOX', 'CATEGORY_FORUMS', true],
  ['Flash Sale', 'Summer sale: Up to 50% off sitewide', 'Our biggest sale of the season ends Sunday.', 120, 'archive', 'CATEGORY_PROMOTIONS'],
  ['Expéditeur inconnu', 'Offre non sollicitée', 'Exemple de message classé comme indésirable.', 168, 'SPAM', undefined, true],
  ['Crypto Bot', 'Make $10,000/day with this one trick', 'Exemple de message classé comme indésirable.', 120, 'SPAM', undefined, true],
]

const now = new Date()
const mailData: (Email & { folder: string })[] = examples.map(([from, subject, body, hoursAgo, folder, category, unread, starred], index) => {
  const id = String(index + 1)
  const date = subHours(now, hoursAgo)
  const photo = portraits[from]
  const avatar = photo && `https://images.unsplash.com/${photo}?w=96&h=96&fit=crop&crop=faces&auto=format`
  const fromEmail = `${from.toLowerCase().replaceAll(' ', '.')}@example.com`
  const messages = [{ id, from, fromEmail, body, date, avatar }]
  if (index === 0) {
    messages.unshift(
      { id: '1-1', from, fromEmail, body: 'Hi team,\n\nWe saw a 35% increase in engagement compared to last quarter. Let’s discuss the strategy for Q1 next week.', date: subHours(now, 72), avatar },
      { id: '1-2', from: 'You', fromEmail: 'you@example.com', body: 'Great numbers! Could you share the top-performing subject lines?', date: subHours(now, 48), avatar: undefined },
      { id: '1-3', from, fromEmail, body: 'Absolutely! The early-access and exclusive-offer subject lines performed best.', date: subHours(now, 24), avatar },
    )
  }
  return { id, from, subject, preview: body.split('\n')[0], date, avatar, folder, labels: category ? [category] : [],
    isRead: !unread, isStarred: Boolean(starred), messageCount: messages.length, messages }
})

export default function CourrierDemo() {
  const [folder, setFolder] = useState('INBOX')
  const [search, setSearch] = useState('')
  const [query, setQuery] = useState('')
  const [unread, setUnread] = useState(false)
  const [selected, setSelected] = useState<string>()
  const [reading, setReading] = useState(false)
  const visible = mailData.filter(mail => {
    const inFolder = folder.startsWith('CATEGORY_')
      ? mail.folder === 'INBOX' && mail.labels.includes(folder)
      : folder ? mail.folder === folder : mail.folder !== 'SPAM' && mail.folder !== 'TRASH'
    return inFolder && (!unread || !mail.isRead) && `${mail.from} ${mail.subject} ${mail.preview}`.toLowerCase().includes(query)
  })

  return (
    <div style={{ height: '100dvh' }}>
      <EmailApplication01 mailData={visible} folders={MAIL_FOLDERS} folder={folder}
        onFolderChange={setFolder} search={search}
        onSearchChange={value => { setSearch(value); if (!value) setQuery('') }}
        onSearchSubmit={event => { event.preventDefault(); setQuery(search.trim().toLowerCase()) }}
        unread={unread} onUnreadChange={setUnread}
        selectedEmail={visible.find(mail => mail.id === selected)}
        onSelect={id => { setSelected(id); setReading(true) }}
        reading={reading} onBack={() => setReading(false)}
        listStatus={!visible.length && <p className="courrier-list-status">Aucune conversation.</p>}
      />
    </div>
  )
}
