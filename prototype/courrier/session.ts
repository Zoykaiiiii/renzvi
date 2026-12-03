import { useEffect, useRef, useState } from 'react'
import { gmail, GmailError, type GmailRead } from '../components/ui/gmail-client'

export type GmailReturn = { code: string; state: string } | { cancelled: true }
type Action = { action: 'start'; read: boolean; send: boolean; sameAccount: boolean } | { action: 'restore' | 'disconnect' } | { action: 'finish'; code: string; state: string }
type Access = { status: 'ready'; email: string; token: string; expiresAt: number; read?: boolean; send?: boolean }
type Result = Access | { status: 'missing' } | { status: 'reconnect'; email: string } | { status: 'authorize'; url: string }
export type GmailSessionRequest = (body: Action) => Promise<Result>
type State = { status: 'checking' | 'missing' | 'ready' | 'reconnect' | 'retry'; email: string; read?: boolean; send?: boolean }

export function useGmailSession(configured: boolean, request: GmailSessionRequest, returned?: GmailReturn) {
  const [state, setState] = useState<State>({ status: configured ? 'checking' : 'missing', email: '' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const access = useRef<Access>(undefined)
  const renewal = useRef<Promise<Access | undefined>>(undefined)
  const generation = useRef(0)
  const disconnecting = useRef(false)

  function receive(result: Result) {
    if (result.status === 'authorize') throw new Error('Réponse Gmail inattendue')
    access.current = result.status === 'ready' ? result : undefined
    setState({
      status: result.status, email: result.status === 'missing' ? '' : result.email,
      read: result.status === 'ready' && result.read !== false,
      send: result.status === 'ready' && result.send === true,
    })
    return access.current
  }

  async function restore(returned?: GmailReturn) {
    setError('')
    setState(previous => ({ ...previous, status: 'checking' }))
    const current = generation.current
    try {
      if (returned && 'code' in returned) {
        try {
          const result = await request({ action: 'finish', code: returned.code, state: returned.state })
          if (current === generation.current) receive(result)
          return
        } catch {
          if (current === generation.current) setError('La connexion à Gmail n’a pas abouti. Réessaie.')
        }
      } else if (returned) {
        setError('La connexion à Gmail a été annulée.')
      }
      const result = await request({ action: 'restore' })
      if (current === generation.current) receive(result)
    } catch {
      if (current === generation.current) {
        setState({ status: 'retry', email: '' })
        setError('Impossible de vérifier la connexion Gmail. Réessaie.')
      }
    }
  }

  useEffect(() => {
    if (configured) void restore(returned)
    return () => { generation.current++ }
  }, [])

  async function connect(read: boolean, send: boolean, sameAccount: boolean) {
    if (busy || !(read || send)) return false
    setBusy(true)
    setError('')
    try {
      const response = await request({ action: 'start', read, send, sameAccount })
      if (response.status !== 'authorize') throw new Error('Autorisation Gmail indisponible')
      const url = new URL(response.url)
      const state = url.searchParams.get('state')
      if (url.origin !== 'https://accounts.google.com' || url.pathname !== '/o/oauth2/v2/auth' || !state) throw new Error('URL Gmail invalide')
      sessionStorage.setItem('flowzvi:mail-oauth', JSON.stringify({ state, returnTo: location.pathname + location.search + location.hash }))
      location.assign(url.href)
      return true
    } catch {
      setError('Impossible de lancer la connexion à Gmail. Réessaie.')
      setBusy(false)
      return false
    }
  }

  async function disconnect() {
    if (busy) return
    disconnecting.current = true
    setBusy(true)
    setError('')
    try {
      const result = await request({ action: 'disconnect' })
      if (result.status !== 'missing') throw new Error('Déconnexion Gmail indisponible')
      generation.current++
      receive(result)
    } catch {
      setError('Impossible de déconnecter Gmail. Réessaie.')
    } finally {
      disconnecting.current = false
      setBusy(false)
    }
  }

  function getAccess() {
    if (access.current && access.current.expiresAt > Date.now() + 15_000) return Promise.resolve(access.current)
    if (!renewal.current) {
      const current = generation.current
      renewal.current = request({ action: 'restore' })
        .then(result => current === generation.current && !disconnecting.current ? receive(result) : undefined)
        .finally(() => { renewal.current = undefined })
    }
    return renewal.current
  }

  const read: GmailRead = async <T,>(path: string, signal: AbortSignal) => {
    let token = await getAccess()
    signal.throwIfAborted()
    if (!token || token.read === false) throw new GmailError(401)
    try {
      return await gmail<T>(token.token, path, signal)
    } catch (error) {
      if (!(error instanceof GmailError) || error.status !== 401) throw error
      signal.throwIfAborted()
      if (access.current === token) access.current = undefined
      token = await getAccess()
      signal.throwIfAborted()
      if (!token || token.read === false) throw error
      return gmail<T>(token.token, path, signal)
    }
  }

  async function send(email: string, message: { raw: string; threadId?: string }) {
    const token = await getAccess()
    if (token && token.email !== email) throw new Error('Le compte Gmail a changé. Vérifie ton compte avant d’envoyer.')
    if (!token?.send) throw new Error('Vérifie l’autorisation d’envoi dans les réglages Gmail.')
    try {
      await gmail(token.token, 'messages/send', AbortSignal.timeout(15_000), message)
    } catch (error) {
      if (error instanceof GmailError && error.status === 401 && access.current === token) access.current = undefined
      throw new Error(error instanceof GmailError && error.status < 500
        ? 'Gmail a refusé l’envoi. Ton texte a été conservé.'
        : 'Envoi non confirmé. Vérifie dans Gmail avant de réessayer.')
    }
  }

  return { ...state, busy, error, readMessages: read, sendMessage: send, connect, disconnect, retry: () => restore() }
}
