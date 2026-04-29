'use client'

import { useState, useEffect, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { Send, Image as ImageIcon, ArrowLeft } from 'lucide-react'
import { createSupabaseClient } from '@/lib/supabase'
import { uploadFile } from '@/lib/supabase'
import { useAuth } from '@/hooks/useAuth'
import { useLocale } from '@/hooks/useLocale'
import { Avatar } from '@/components/ui/Avatar'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import { sendMessage } from '@/services/events'
import { formatRelativeTime } from '@/lib/utils'
import toast from 'react-hot-toast'
import type { Chat, Message, Profile } from '@/types'

interface ChatWithMeta extends Chat {
  last_message?: Message
  other_member?: Profile
  unread_count?: number
}

export default function MessagesPage() {
  const { user, profile, loading: authLoading } = useAuth()
  const { t, locale } = useLocale()
  const router = useRouter()
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  const [chats, setChats] = useState<ChatWithMeta[]>([])
  const [selectedChat, setSelectedChat] = useState<ChatWithMeta | null>(null)
  const [messages, setMessages] = useState<Message[]>([])
  const [newMessage, setNewMessage] = useState('')
  const [loading, setLoading] = useState(false)
  const [sending, setSending] = useState(false)

  const supabase = createSupabaseClient()

  useEffect(() => {
    if (authLoading) return
    if (!user) { router.push('/login'); return }
    fetchChats()
  }, [user, authLoading])

  useEffect(() => {
    if (selectedChat) {
      fetchMessages(selectedChat.id)
      subscribeToMessages(selectedChat.id)
    }
  }, [selectedChat])

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  const fetchChats = async () => {
    if (!user) return
    setLoading(true)
    try {
      const { data } = await supabase
        .from('chat_members')
        .select(`
          chat:chats(
            *,
            last_message:messages(id, content, created_at, sender_id)
          )
        `)
        .eq('user_id', user.id)
        .order('joined_at', { ascending: false })

      setChats((data?.map(d => d.chat) ?? []) as unknown as ChatWithMeta[])
    } finally {
      setLoading(false)
    }
  }

  const fetchMessages = async (chatId: string) => {
    const { data } = await supabase
      .from('messages')
      .select(`
        *,
        sender:profiles(id, full_name, avatar_url)
      `)
      .eq('chat_id', chatId)
      .order('created_at', { ascending: true })
      .limit(50)

    setMessages(data as unknown as Message[] ?? [])
  }

  const subscribeToMessages = (chatId: string) => {
    const subscription = supabase
      .channel(`messages:${chatId}`)
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'messages',
        filter: `chat_id=eq.${chatId}`,
      }, (payload) => {
        setMessages(prev => [...prev, payload.new as Message])
      })
      .subscribe()

    return () => supabase.removeChannel(subscription)
  }

  const handleSend = async () => {
    if (!user || !selectedChat || !newMessage.trim()) return
    setSending(true)
    try {
      await sendMessage(selectedChat.id, user.id, newMessage.trim())
      setNewMessage('')
    } catch { toast.error(t('somethingWentWrong')) }
    finally { setSending(false) }
  }

  const handleImageSend = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file || !user || !selectedChat) return
    if (file.size > 5 * 1024 * 1024) { toast.error('Image max 5MB'); return }
    setSending(true)
    try {
      const path = `messages/${selectedChat.id}/${Date.now()}-${file.name}`
      const url = await uploadFile('message-images', path, file)
      await sendMessage(selectedChat.id, user.id, '📷 Image', url)
    } catch { toast.error(t('somethingWentWrong')) }
    finally { setSending(false) }
  }

  if (!user) return null

  return (
    <div className="max-w-4xl mx-auto h-[calc(100vh-8rem)] flex border-x border-gray-100 bg-white">
      {/* Sidebar - Chat list */}
      <div className={`w-full md:w-72 border-r border-gray-100 flex flex-col ${selectedChat ? 'hidden md:flex' : 'flex'}`}>
        <div className="p-4 border-b border-gray-100">
          <h1 className="font-bold text-gray-900">{t('messages')}</h1>
        </div>

        <div className="flex-1 overflow-y-auto">
          {loading ? (
            <div className="p-4 text-center text-gray-400 text-sm">Chargement...</div>
          ) : chats.length === 0 ? (
            <EmptyState
              icon="💬"
              title={t('noMessages')}
              description="Rejoignez un événement pour accéder au chat."
            />
          ) : (
            chats.map(chat => (
              <button
                key={chat.id}
                onClick={() => setSelectedChat(chat)}
                className={`w-full flex items-center gap-3 px-4 py-3 hover:bg-gray-50 text-left transition-colors ${
                  selectedChat?.id === chat.id ? 'bg-orange-50' : ''
                }`}
              >
                <div className="w-10 h-10 rounded-full bg-gradient-to-br from-orange-400 to-orange-600 flex items-center justify-center text-white text-sm font-bold flex-shrink-0">
                  {chat.type === 'event' ? '🎉' : chat.name?.[0] ?? '?'}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-gray-900 text-sm truncate">
                    {chat.name ?? 'Chat'}
                  </p>
                  <p className="text-xs text-gray-500 truncate">
                    {chat.type === 'event' ? 'Groupe événement' : 'Message privé'}
                  </p>
                </div>
              </button>
            ))
          )}
        </div>
      </div>

      {/* Chat window */}
      <div className={`flex-1 flex flex-col ${!selectedChat ? 'hidden md:flex' : 'flex'}`}>
        {selectedChat ? (
          <>
            {/* Chat header */}
            <div className="flex items-center gap-3 p-4 border-b border-gray-100">
              <button
                onClick={() => setSelectedChat(null)}
                className="md:hidden p-1 text-gray-600"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
              <div className="w-9 h-9 rounded-full bg-gradient-to-br from-orange-400 to-orange-600 flex items-center justify-center text-white text-lg">
                {selectedChat.type === 'event' ? '🎉' : '💬'}
              </div>
              <div>
                <p className="font-semibold text-gray-900 text-sm">{selectedChat.name ?? 'Chat'}</p>
                <p className="text-xs text-gray-500">
                  {selectedChat.type === 'event' ? 'Groupe événement' : 'Conversation'}
                </p>
              </div>
            </div>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {messages.map(msg => {
                const isMe = msg.sender_id === user.id
                return (
                  <div key={msg.id} className={`flex items-end gap-2 ${isMe ? 'justify-end' : 'justify-start'}`}>
                    {!isMe && (
                      <Avatar
                        src={msg.sender?.avatar_url}
                        name={msg.sender?.full_name ?? '?'}
                        size="xs"
                      />
                    )}
                    <div className={`max-w-[70%] ${isMe ? 'items-end' : 'items-start'} flex flex-col gap-1`}>
                      {!isMe && (
                        <p className="text-xs text-gray-500 px-1">{msg.sender?.full_name}</p>
                      )}
                      {msg.image_url ? (
                        <img src={msg.image_url} alt="Image" className="max-w-48 rounded-xl" />
                      ) : (
                        <div className={`px-4 py-2 rounded-2xl text-sm ${
                          isMe
                            ? 'bg-orange-500 text-white rounded-br-sm'
                            : 'bg-gray-100 text-gray-900 rounded-bl-sm'
                        }`}>
                          {msg.content}
                        </div>
                      )}
                      <p className="text-[10px] text-gray-400 px-1">
                        {formatRelativeTime(msg.created_at, locale)}
                      </p>
                    </div>
                  </div>
                )
              })}
              <div ref={messagesEndRef} />
            </div>

            {/* Message input */}
            <div className="p-4 border-t border-gray-100">
              <div className="flex items-center gap-2">
                <button
                  onClick={() => fileRef.current?.click()}
                  className="p-2 text-gray-400 hover:text-gray-600 flex-shrink-0"
                >
                  <ImageIcon className="w-5 h-5" />
                </button>
                <input ref={fileRef} type="file" accept="image/*" onChange={handleImageSend} className="hidden" />
                <input
                  type="text"
                  value={newMessage}
                  onChange={e => setNewMessage(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && !e.shiftKey && handleSend()}
                  placeholder="Votre message..."
                  className="flex-1 text-sm border border-gray-200 rounded-xl px-4 py-2.5 focus:outline-none focus:border-orange-400"
                />
                <Button
                  onClick={handleSend}
                  disabled={!newMessage.trim() || sending}
                  loading={sending}
                  className="flex-shrink-0"
                >
                  <Send className="w-4 h-4" />
                </Button>
              </div>
            </div>
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center">
            <EmptyState
              icon="💬"
              title="Sélectionnez une conversation"
              description="Choisissez un chat dans la liste à gauche."
            />
          </div>
        )}
      </div>
    </div>
  )
}
