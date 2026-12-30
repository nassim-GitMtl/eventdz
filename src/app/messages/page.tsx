'use client'

import Image from 'next/image'
import Link from 'next/link'
import { Suspense, useState, useEffect, useRef } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { Send, ImagePlus, ArrowLeft, Search, MessageSquare, Users, RefreshCw, ArrowDown, CalendarDays, Loader2, BellOff, Bell, MoreHorizontal } from 'lucide-react'
import { createSupabaseClient, uploadFile, getPrivateImageUrl } from '@/lib/supabase'
import { useAuth } from '@/hooks/useAuth'
import { useLocale } from '@/hooks/useLocale'
import { useActivity } from '@/contexts/ActivityContext'
import { Avatar } from '@/components/ui/Avatar'
import { Button } from '@/components/ui/Button'
import { MemberSafetyModal, type SafetyTarget } from '@/components/messages/MemberSafetyModal'
import { groupLink } from '@/lib/whatsapp-group'
import { sendMessage } from '@/services/events'
import { formatRelativeTime, cn } from '@/lib/utils'
import { getPublicProfiles } from '@/lib/public-profiles'
import { errorMessage } from '@/lib/error-message'
import { isUuid, mergeMessages, olderMessagesFilter } from '@/lib/messaging'
import toast from 'react-hot-toast'
import type { Chat, Message } from '@/types'

interface Conversation extends Chat { preview?: Message; last_read_at: string | null; is_muted: boolean }
interface ChatMessage extends Message { attachmentUnavailable?: boolean }
interface Membership { last_read_at: string | null; is_muted: boolean; chat: (Chat & { members: { user_id: string }[]; last_message: Message[] }) | null }
const PAGE_SIZE = 50

export default function MessagesPage() {
  return <Suspense fallback={<div className="app-page p-6" role="status">Chargement des conversations…</div>}><MessagesContent /></Suspense>
}

function MessagesContent() {
  const { user, loading: authLoading } = useAuth()
  const { refresh: refreshActivity } = useActivity()
  const userId = user?.id
  const { locale } = useLocale()
  const router = useRouter()
  const params = useSearchParams()
  const requestedChat = params?.get('chat')
  const [supabase] = useState(createSupabaseClient)
  const [chats, setChats] = useState<Conversation[]>([])
  const [selectedId, setSelectedId] = useState<string | null>(isUuid(requestedChat) ? requestedChat : null)
  const [query, setQuery] = useState('')
  const [drafts, setDrafts] = useState<Record<string, string>>({})
  const [chatError, setChatError] = useState('')
  const [loading, setLoading] = useState(true)
  const [revision, setRevision] = useState(0)
  const [thread, setThread] = useState<{ id: string | null; rows: ChatMessage[] }>({ id: null, rows: [] })
  const [threadLoading, setThreadLoading] = useState(false)
  const [threadError, setThreadError] = useState('')
  const [hasOlder, setHasOlder] = useState(false)
  const [olderLoading, setOlderLoading] = useState(false)
  const [sending, setSending] = useState(false)
  const [connection, setConnection] = useState('Connexion…')
  const [muteBusy, setMuteBusy] = useState(false)
  const [newBelow, setNewBelow] = useState(false)
  const [safetyTarget, setSafetyTarget] = useState<SafetyTarget | null>(null)
  const sendingRef = useRef(false)
  const olderRef = useRef(false)
  const fileRef = useRef<HTMLInputElement>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  const stickToBottom = useRef(true)
  const previousHeight = useRef<number | null>(null)
  const threadEpoch = useRef(0)
  const selectedChat = chats.find(chat => chat.id === selectedId)
  const messages = thread.id === selectedId ? thread.rows : []
  const draft = selectedId ? drafts[selectedId] ?? '' : ''

  // Open the conversation named in ?chat= when the URL changes (adjusted during render).
  const [syncedChat, setSyncedChat] = useState(requestedChat)
  if (requestedChat !== syncedChat) {
    setSyncedChat(requestedChat)
    setSelectedId(isUuid(requestedChat) ? requestedChat : null)
  }

  useEffect(() => {
    if (authLoading) return
    if (!userId) { router.replace('/login?redirectTo=%2Fmessages'); return }
    let active = true
    let version = 0
    const load = async (initial = false) => {
      const request = ++version
      if (initial) setLoading(true)
      try {
        const { data, error } = await supabase.from('chat_members')
          .select('last_read_at, is_muted, chat:chats(*, members:chat_members(user_id), last_message:messages(*))')
          .eq('user_id', userId).order('joined_at', { ascending: false })
          .order('created_at', { referencedTable: 'chat.last_message', ascending: false })
          .limit(1, { referencedTable: 'chat.last_message' }).limit(100).returns<Membership[]>()
        if (error) throw error
        const rows = data ?? []
        const profiles = await getPublicProfiles(supabase, rows.flatMap(row => row.chat?.members?.map(member => member.user_id) ?? []))
        if (!active || request !== version) return
        const accessible = new Set(rows.flatMap(row => row.chat ? [row.chat.id] : []))
        setSelectedId(current => current && !accessible.has(current) ? null : current)
        setChats(rows.flatMap(row => {
          if (!row.chat) return []
          const chat = row.chat
          const other = chat.members?.find(member => member.user_id !== userId)
          const name = chat.name || (chat.type === 'direct' && other ? profiles.get(other.user_id)?.full_name : null) || 'Conversation'
          return [{ ...chat, name, preview: chat.last_message?.[0] as Message | undefined, last_read_at: row.last_read_at, is_muted: row.is_muted } as Conversation]
        }).sort((a, b) => (b.preview?.created_at ?? b.created_at).localeCompare(a.preview?.created_at ?? a.created_at)))
        setChatError('')
      } catch (error) { if (active && request === version) setChatError(errorMessage(error, 'Impossible de charger les conversations.')) }
      finally { if (active && request === version) setLoading(false) }
    }
    void load(true)
    const visible = () => { if (document.visibilityState === 'visible') void load() }
    const timer = setInterval(visible, 30000)
    window.addEventListener('focus', visible)
    document.addEventListener('visibilitychange', visible)
    const channel = supabase.channel(`inbox:${userId}`).on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, payload => {
      if (!active) return
      const message = payload.new as Message
      setChats(current => current.map(chat => chat.id === message.chat_id && (!chat.preview || message.created_at >= chat.preview.created_at) ? { ...chat, preview: message } : chat)
        .sort((a, b) => (b.preview?.created_at ?? b.created_at).localeCompare(a.preview?.created_at ?? a.created_at)))
    }).subscribe()
    return () => { active = false; clearInterval(timer); window.removeEventListener('focus', visible); document.removeEventListener('visibilitychange', visible); void supabase.removeChannel(channel) }
  }, [authLoading, userId, supabase, router, revision])

  async function hydrate(rows: Message[]): Promise<ChatMessage[]> {
    const profiles = await getPublicProfiles(supabase, rows.map(row => row.sender_id)).catch(() => new Map())
    return Promise.all(rows.map(async row => {
      const image = row.image_url ? await getPrivateImageUrl(row.image_url).catch(() => null) : null
      return { ...row, sender: profiles.get(row.sender_id), image_url: image, attachmentUnavailable: !!row.image_url && !image }
    }))
  }

  useEffect(() => {
    threadEpoch.current += 1
    if (!selectedId || !userId) return
    const chatId = selectedId
    let active = true
    let requestVersion = 0
    let initialized = false
    setThread({ id: chatId, rows: [] })
    setThreadError('')
    setThreadLoading(true)
    setConnection('Connexion…')
    setHasOlder(false)
    stickToBottom.current = true
    previousHeight.current = null
    setNewBelow(false)
    const read = async (through: string) => {
      if (!active || !stickToBottom.current || document.visibilityState !== 'visible') return
      const { error } = await supabase.from('chat_members').update({ last_read_at: through }).eq('chat_id', chatId).eq('user_id', userId)
        .or(`last_read_at.is.null,last_read_at.lt.${through}`)
      if (!active || error) return
      setChats(current => current.map(chat => chat.id === chatId && (!chat.last_read_at || through > chat.last_read_at) ? { ...chat, last_read_at: through } : chat))
      // The conversation is read, so its alerts leave the bell and the Messages tab.
      const { error: alertsError } = await supabase.from('notifications')
        .update({ is_read: true })
        .eq('user_id', userId).eq('type', 'new_message').eq('is_read', false).eq('data->>chat_id', chatId)
      if (active && !alertsError) refreshActivity()
    }
    const load = async () => {
      const request = ++requestVersion
      try {
        const { data, error } = await supabase.from('messages').select('*').eq('chat_id', chatId)
          .order('created_at', { ascending: false }).order('id', { ascending: false }).limit(PAGE_SIZE)
        if (error) throw error
        const rows = await hydrate((data ?? []) as Message[])
        if (!active || request !== requestVersion) return
        setThread(current => ({ id: chatId, rows: mergeMessages(current.id === chatId ? current.rows : [], rows, chatId) }))
        if (!initialized) { setHasOlder(rows.length === PAGE_SIZE); initialized = true }
        setThreadError('')
        if (rows[0]) void read(rows[0].created_at)
      } catch (error) { if (active && request === requestVersion) setThreadError(errorMessage(error, 'Impossible de charger les messages.')) }
      finally { if (active && request === requestVersion) setThreadLoading(false) }
    }
    const channel = supabase.channel(`thread:${chatId}:${userId}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter: `chat_id=eq.${chatId}` }, async payload => {
        try {
          const [message] = await hydrate([payload.new as Message])
          if (!active) return
          setThread(current => current.id === chatId ? { ...current, rows: mergeMessages(current.rows, [message], chatId) } : current)
          if (!stickToBottom.current) setNewBelow(true)
          void read(message.created_at)
        } catch { if (active) void load() }
      }).subscribe(status => {
        if (!active) return
        setConnection(status === 'SUBSCRIBED' ? 'Connecté' : status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED' ? 'Actualisation périodique' : 'Connexion…')
        if (status === 'SUBSCRIBED') void load()
      })
    void load()
    const visible = () => { if (document.visibilityState === 'visible') void load() }
    const timer = setInterval(visible, 30000)
    window.addEventListener('focus', visible)
    document.addEventListener('visibilitychange', visible)
    return () => { active = false; clearInterval(timer); window.removeEventListener('focus', visible); document.removeEventListener('visibilitychange', visible); void supabase.removeChannel(channel) }
    // hydrate uses only the singleton client; this effect owns the selected thread's lifetime.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId, userId, supabase, revision, refreshActivity])

  useEffect(() => {
    const element = scrollRef.current
    if (!element) return
    if (previousHeight.current != null) { element.scrollTop += element.scrollHeight - previousHeight.current; previousHeight.current = null }
    else if (stickToBottom.current) element.scrollTop = element.scrollHeight
  }, [thread])

  async function loadOlder() {
    if (!selectedId || !messages[0] || olderRef.current) return
    const chatId = selectedId
    const epoch = threadEpoch.current
    olderRef.current = true
    setOlderLoading(true)
    try {
      const { data, error } = await supabase.from('messages').select('*').eq('chat_id', chatId).or(olderMessagesFilter(messages[0]))
        .order('created_at', { ascending: false }).order('id', { ascending: false }).limit(PAGE_SIZE)
      if (error) throw error
      const rows = await hydrate((data ?? []) as Message[])
      if (epoch !== threadEpoch.current) return
      setThread(current => {
        if (current.id !== chatId) return current
        previousHeight.current = scrollRef.current?.scrollHeight ?? null
        return { ...current, rows: mergeMessages(current.rows, rows, chatId) }
      })
      setHasOlder(rows.length === PAGE_SIZE)
    } catch (error) { toast.error(errorMessage(error, 'Impossible de charger les anciens messages.')) }
    finally { olderRef.current = false; setOlderLoading(false) }
  }

  async function submit(file?: File) {
    if (!userId || !selectedId || sendingRef.current || (!file && !draft.trim())) return
    if (file && (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024 || file.size === 0)) { toast.error('Choisissez une image JPG, PNG ou WebP de moins de 5 Mo.'); return }
    const chatId = selectedId
    const epoch = threadEpoch.current
    const content = draft.trim()
    sendingRef.current = true
    setSending(true)
    try {
      const path = file ? `messages/${chatId}/${crypto.randomUUID()}.${file.type.split('/')[1]}` : undefined
      const image = file && path ? await uploadFile('message-images', path, file) : undefined
      const row = await sendMessage(chatId, userId, file ? 'Image' : content, image)
      const [message] = await hydrate([row as Message])
      setThread(current => current.id === chatId ? { ...current, rows: mergeMessages(current.rows, [message], chatId) } : current)
      setChats(current => current.map(chat => chat.id === chatId ? { ...chat, preview: row as Message } : chat))
      if (!file) setDrafts(current => current[chatId] === draft ? { ...current, [chatId]: '' } : current)
      if (epoch === threadEpoch.current) { stickToBottom.current = true; setNewBelow(false) }
    } catch (error) { toast.error(errorMessage(error, 'Message non envoyé. Votre texte est conservé.')) }
    finally { sendingRef.current = false; setSending(false); if (fileRef.current) fileRef.current.value = '' }
  }

  function selectChat(id: string | null) {
    setSelectedId(id)
    window.history.replaceState(window.history.state, '', id ? `/messages?chat=${id}` : '/messages')
  }

  async function toggleMute() {
    if (!selectedChat || !userId || muteBusy) return
    const chat = selectedChat
    setMuteBusy(true)
    try {
      const { error } = await supabase.from('chat_members').update({ is_muted: !chat.is_muted }).eq('chat_id', chat.id).eq('user_id', userId).select('id').single()
      if (error) throw error
      setChats(current => current.map(row => row.id === chat.id ? { ...row, is_muted: !chat.is_muted } : row))
      toast.success(chat.is_muted ? 'Notifications de la conversation activées' : 'Notifications de la conversation désactivées')
    } catch (error) { toast.error(errorMessage(error, 'Impossible de modifier cette préférence.')) }
    finally { setMuteBusy(false) }
  }

  if (!userId) return null
  const filteredChats = chats.filter(chat => chat.name?.toLocaleLowerCase().includes(query.toLocaleLowerCase()))
  return <div className="app-page pt-2">
    <div className="mb-5 flex items-end justify-between gap-4 px-1"><div><p className="section-eyebrow mb-2">Votre espace</p><h1 className="section-title-lg">Messages</h1></div><p className="hidden text-sm text-[var(--ink-700)] sm:block">Les échanges autour de vos sorties</p></div>
    <div className="grid h-[calc(100dvh-16.5rem)] overflow-hidden rounded-[var(--radius-2xl)] border border-[var(--line)] bg-white min-h-96 md:h-[calc(100dvh-12rem)] md:grid-cols-[300px_minmax(0,1fr)]">
      <aside aria-label="Conversations" className={cn('min-h-0 flex-col border-e border-[var(--line)]', selectedId ? 'hidden md:flex' : 'flex')}>
        <div className="border-b border-[var(--line)] p-4"><div className="mb-4 flex items-center justify-between"><h2 className="text-sm font-semibold">Conversations</h2><button aria-label="Actualiser les conversations" className="icon-btn h-9 w-9" onClick={() => setRevision(value => value + 1)}><RefreshCw className="h-4 w-4" /></button></div><div className="relative"><Search className="absolute start-3 top-3 h-4 w-4 text-[var(--ink-500)]" /><input aria-label="Rechercher une conversation" value={query} onChange={event => setQuery(event.target.value)} placeholder="Rechercher" className="h-10 w-full rounded-full bg-[var(--bg-muted)] pe-3 ps-9 text-sm outline-none focus:ring-2 focus:ring-[var(--brand-dark)]/30" /></div></div>
        <div className="min-h-0 flex-1 overflow-y-auto p-2">
          {chatError && <div role="alert" className="p-3 text-sm"><p>{chatError}</p><button className="mt-2 underline" onClick={() => setRevision(value => value + 1)}>Réessayer</button></div>}
          {loading && !chats.length ? <p role="status" className="p-4 text-sm text-[var(--ink-700)]">Chargement…</p> : !filteredChats.length ? <div className="px-4 py-8 text-sm text-[var(--ink-700)]"><MessageSquare className="mb-3 h-6 w-6" /><p>{query ? 'Aucune conversation correspondante' : 'Aucune conversation pour le moment'}</p>{!query && <Link href="/explore" className="mt-4 inline-block text-[var(--brand-dark)] underline">Trouver une sortie</Link>}</div> : filteredChats.map(chat => {
            const unread = chat.preview && chat.preview.sender_id !== userId && (!chat.last_read_at || chat.preview.created_at > chat.last_read_at)
            return <button key={chat.id} onClick={() => selectChat(chat.id)} aria-pressed={selectedId === chat.id} className={cn('mb-1 flex w-full items-center gap-3 rounded-[var(--radius-md)] p-3 text-start transition-colors', selectedId === chat.id ? 'bg-[var(--bg-muted)]' : 'hover:bg-[var(--bg-muted)]/60')}><span className={cn('flex h-11 w-11 shrink-0 items-center justify-center rounded-full', selectedId === chat.id ? 'bg-[var(--forest)] text-[var(--forest-ink)]' : 'bg-[var(--bg-muted)] text-[var(--ink-700)]')}><Users className="h-5 w-5" /></span><span className="min-w-0 flex-1"><span className="flex items-center justify-between gap-2"><span className="truncate text-sm font-semibold">{chat.name}</span>{unread && <span className="h-2 w-2 shrink-0 rounded-full bg-[var(--brand)]" aria-label="Nouveau message" />}</span><span className="mt-1 block truncate text-xs text-[var(--ink-700)]">{chat.preview?.image_url ? 'Image partagée' : chat.preview?.content ?? 'Commencer la conversation'}</span></span></button>
          })}
        </div>
        <p className="border-t border-[var(--line)] px-4 py-3 text-xs leading-relaxed text-[var(--ink-700)]">Les groupes de sortie sont accessibles après confirmation de votre participation.</p>
      </aside>
      <section aria-label="Conversation sélectionnée" className={cn('min-h-0 min-w-0 flex-col', selectedId ? 'flex' : 'hidden md:flex')}>
        {selectedId ? <>
          <header className="flex min-h-20 items-center gap-3 border-b border-[var(--line)] px-4 sm:px-6">
            <button aria-label="Retour aux conversations" onClick={() => selectChat(null)} className="icon-btn h-10 w-10 md:hidden"><ArrowLeft className="h-5 w-5 rtl:rotate-180" /></button>
            <div className="min-w-0 flex-1"><h2 className="truncate text-sm font-semibold">{selectedChat?.name ?? 'Conversation'}</h2><p className="mt-1 text-xs text-[var(--ink-700)]" role="status">{connection}</p></div>
            {selectedChat && <button onClick={toggleMute} disabled={muteBusy} aria-label={selectedChat.is_muted ? 'Activer les notifications de cette conversation' : 'Désactiver les notifications de cette conversation'} aria-pressed={selectedChat.is_muted} className="icon-btn h-10 w-10 text-[var(--ink-700)]">{selectedChat.is_muted ? <BellOff className="h-5 w-5" /> : <Bell className="h-5 w-5" />}</button>}
            {selectedChat?.event_id && <Link href={`/events/${selectedChat.event_id}`} aria-label="Voir la sortie" className="icon-btn h-10 w-10"><CalendarDays className="h-5 w-5" /></Link>}
          </header>
          <div ref={scrollRef} onScroll={event => { const el = event.currentTarget; stickToBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 100; if (stickToBottom.current) setNewBelow(false) }} className="min-h-0 flex-1 overflow-y-auto bg-white px-4 py-5 sm:px-6">
            {threadError && <div role="alert" className="mb-4 rounded-[var(--radius-md)] border border-[var(--line-strong)] bg-white p-4 text-sm"><p>{threadError}</p><Button size="sm" variant="outline" className="mt-3" onClick={() => setRevision(value => value + 1)}>Réessayer</Button></div>}
            {threadLoading ? <p role="status" className="text-center text-sm text-[var(--ink-700)]">Chargement des messages…</p> : <>
              {hasOlder && <div className="mb-5 text-center"><Button variant="ghost" size="sm" loading={olderLoading} onClick={loadOlder}>Messages précédents</Button></div>}
              {!messages.length && !threadError && <p className="py-12 text-center text-sm text-[var(--ink-700)]">Aucun message. Lancez la conversation.</p>}
              <ol aria-label="Messages" className="space-y-5">{messages.map(message => {
                const mine = message.sender_id === userId
                return <li key={message.id} className={cn('flex items-end gap-2', mine ? 'justify-end' : 'justify-start')}>
                  {!mine && <Avatar src={message.sender?.avatar_url} name={message.sender?.full_name ?? '?'} size="xs" />}
                  <div className="flex max-w-[85%] flex-col gap-1.5 sm:max-w-[72%]">
                    {!mine && <div className="flex items-center gap-1 px-1 text-xs font-semibold text-[var(--ink-700)]"><span className="truncate">{message.sender?.full_name ?? 'Membre'}</span><button type="button" aria-label={`Signaler ou bloquer ${message.sender?.full_name ?? 'ce membre'}`} onClick={() => setSafetyTarget({ memberId: message.sender_id, name: message.sender?.full_name ?? 'ce membre', messageId: message.id, excerpt: message.image_url ? 'Image partagée' : message.content })} className="icon-btn -my-2 h-9 w-9 shrink-0"><MoreHorizontal className="h-4 w-4" /></button></div>}
                    {message.image_url ? <a href={message.image_url} target="_blank" rel="noopener noreferrer"><Image src={message.image_url} unoptimized alt="Image partagée dans la conversation" width={320} height={240} className="max-h-64 w-auto rounded-2xl object-contain" /></a> : <p dir="auto" className={cn('whitespace-pre-wrap break-words rounded-2xl px-4 py-3 text-sm leading-relaxed [overflow-wrap:anywhere]', mine ? 'rounded-ee-sm bg-[var(--forest)] text-[var(--forest-ink)]' : 'rounded-es-sm bg-[var(--bg-muted)] text-[var(--ink-950)]')}>{message.attachmentUnavailable ? 'Image indisponible. Réessayez en actualisant la conversation.' : message.content?.split('\n').map((line, i) => {
                      const link = groupLink(line)
                      return <span key={i}>{i > 0 && '\n'}{link ? <a className="font-semibold underline" href={link} target="_blank" rel="noopener noreferrer">Rejoindre le groupe WhatsApp</a> : line}</span>
                    })}</p>}
                    <time dateTime={message.created_at} className={cn('px-1 text-[11px] text-[var(--ink-700)]', mine && 'text-end')}>{formatRelativeTime(message.created_at, locale)}</time>
                  </div>
                </li>
              })}</ol>
            </>}
          </div>
          {newBelow && <button onClick={() => { const element = scrollRef.current; if (element) element.scrollTop = element.scrollHeight; stickToBottom.current = true; setNewBelow(false) }} className="flex items-center justify-center gap-2 border-t border-[var(--line)] py-2 text-xs font-semibold text-[var(--brand-dark)]"><ArrowDown className="h-4 w-4" />Nouveaux messages</button>}
          <form onSubmit={event => { event.preventDefault(); void submit() }} className="border-t border-[var(--line)] p-3 sm:p-4">
            <div className="flex items-end gap-2"><button type="button" aria-label="Joindre une image" disabled={sending || threadLoading || !!threadError} onClick={() => fileRef.current?.click()} className="icon-btn h-11 w-11 shrink-0 text-[var(--ink-700)] disabled:opacity-40"><ImagePlus className="h-5 w-5" /></button><input ref={fileRef} aria-label="Image à partager" type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={event => { const file = event.target.files?.[0]; if (file) void submit(file) }} /><textarea aria-label="Votre message" value={draft} maxLength={4000} rows={2} disabled={threadLoading || !!threadError} onChange={event => setDrafts(current => ({ ...current, [selectedId]: event.target.value }))} onKeyDown={event => { if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); void submit() } }} placeholder="Écrivez votre message…" className="max-h-32 min-h-11 min-w-0 flex-1 resize-y rounded-[var(--radius-md)] border-[1.5px] border-[var(--line-strong)] bg-white px-3 py-2.5 text-sm focus:border-[var(--brand-dark)] focus:outline-none" /><Button type="submit" aria-label="Envoyer le message" disabled={sending || !draft.trim() || threadLoading || !!threadError} className="h-11 w-11 shrink-0 p-0">{sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}</Button></div><p className="mt-2 ps-1 text-[11px] text-[var(--ink-700)]">Entrée pour envoyer · Maj + Entrée pour une nouvelle ligne</p>
          </form>
        </> : <div className="flex flex-1 flex-col items-center justify-center px-8 text-center"><MessageSquare className="mb-6 h-10 w-10 text-[var(--brand-dark)]" strokeWidth={1.25} /><h2 className="font-display text-3xl">Préparez votre prochaine sortie</h2><p className="mt-3 max-w-xs text-sm leading-relaxed text-[var(--ink-700)]">Choisissez une conversation pour échanger avec les membres de votre groupe.</p></div>}
      </section>
    </div>
    {safetyTarget && <MemberSafetyModal key={safetyTarget.messageId} userId={userId} target={safetyTarget} onClose={() => setSafetyTarget(null)} onBlocked={() => { setSafetyTarget(null); setRevision(value => value + 1) }} />}
  </div>
}
