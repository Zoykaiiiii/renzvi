import { Check, Circle, X } from 'lucide-react'

export type Choice = 'allow' | 'later' | 'deny'
export type Choices = { read: Choice; send: Choice }

const options = [
  { value: 'allow', label: 'Autoriser', Icon: Check },
  { value: 'later', label: 'Plus tard', Icon: Circle },
  { value: 'deny', label: 'Refuser', Icon: X },
] as const
const permissions = [
  { key: 'read', label: 'Lire mes mails' },
  { key: 'send', label: 'Envoyer des mails' },
] as const

export function savedChoices(key: string): Choices | undefined {
  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? 'null')
    if (saved && options.some(option => option.value === saved.read) && options.some(option => option.value === saved.send)) return saved
  } catch {}
}

export function PermissionChoices({ choices, onChange, busy }: {
  choices: Choices
  onChange: (key: keyof Choices, value: Choice) => void
  busy: boolean
}) {
  return <div className="courrier-permissions">
    {permissions.map(({ key, label }) => (
      <fieldset key={key} disabled={busy}>
        <legend>{label}</legend>
        <div className="courrier-permission-options">
          {options.map(({ value, label, Icon }) => (
            <label key={value}>
              <input type="radio" name={`courrier-${key}`} value={value} checked={choices[key] === value}
                onChange={() => onChange(key, value)} />
              <span><Icon size={16} aria-hidden="true" />{label}</span>
            </label>
          ))}
        </div>
      </fieldset>
    ))}
  </div>
}
