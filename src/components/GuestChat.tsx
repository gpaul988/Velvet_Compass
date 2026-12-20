import { useEffect, useRef, useState, type FormEvent } from 'react'
import type { Session } from '@supabase/supabase-js'
import { ArrowUpRight, MessageCircle, Paperclip, Send, ShieldCheck, X } from 'lucide-react'
import { supabase } from '../lib/supabase'

type ChatConversation = {
  id: string
  reservation_id: string
  title: string
  department: string
  status: string
  priority?: string
  created_at: string
  updated_at: string
  guestName?: string
  lastMessage: string
  lastMessageAt: string
}

type ChatMessage = {
  id: string
  sender_id: string | null
  body: string
  created_at: string
  attachments?: string[]
}

type GuestChatProps = {
  audience: 'guest' | 'staff'
  session: Session | null
  demoMode: boolean
  reservationId?: string
  hotelId?: string | null
  hotelName?: string
  departmentName?: string
}

const departmentNames: Record<string, string> = {
  guest_services: 'Guest Services · Front Desk',
  housekeeping: 'Housekeeping',
  event_planning: 'Events',
  food_preparation: 'Kitchen',
  food_beverage: 'Restaurant & Bar',
  accounts: 'Accounts & Billing',
  security: 'Security',
  information_technology: 'Information Technology',
  maintenance: 'Maintenance',
  spa_wellness: 'Spa & Wellness',
}

function messageEndpoint(audience: GuestChatProps['audience'], conversationId: string, contextId?: string) {
  const base = audience === 'guest' ? '/api/guest' : '/api/staff'
  const context = audience === 'guest' ? 'reservationId' : 'hotelId'
  return `${base}/conversations/${encodeURIComponent(conversationId)}/messages?${context}=${encodeURIComponent(contextId || '')}`
}

export function GuestChat({ audience, session, demoMode, reservationId, hotelId, hotelName, departmentName }: GuestChatProps) {
  const [conversations, setConversations] = useState<ChatConversation[]>([])
  const [selectedId, setSelectedId] = useState('')
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [messageText, setMessageText] = useState('')
  const [attachments, setAttachments] = useState<File[]>([])
  const [department, setDepartment] = useState('guest_services')
  const [loadingConversations, setLoadingConversations] = useState(false)
  const [loadingMessages, setLoadingMessages] = useState(false)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const contextId = audience === 'guest' ? reservationId : hotelId || undefined
  const selectedConversation = conversations.find((conversation) => conversation.id === selectedId)
  const canUseLiveChat = !demoMode && Boolean(session?.access_token && contextId)

  useEffect(() => {
    setConversations([])
    setSelectedId('')
    setMessages([])
    setError('')
    if (!canUseLiveChat || !session?.access_token || !contextId) {
      setLoadingConversations(false)
      return
    }

    let active = true
    const endpoint = audience === 'guest'
      ? `/api/guest/conversations?reservationId=${encodeURIComponent(contextId)}`
      : `/api/staff/conversations?hotelId=${encodeURIComponent(contextId)}`
    async function loadConversations() {
      try {
        const response = await fetch(endpoint, { headers: { Authorization: `Bearer ${session!.access_token}` } })
        const result = await response.json() as { conversations?: ChatConversation[]; error?: string }
        if (!response.ok) throw new Error(result.error || 'Could not load hotel conversations.')
        if (active) {
          const nextConversations = Array.isArray(result.conversations) ? result.conversations : []
          setConversations(nextConversations)
          setSelectedId((current) => current && nextConversations.some((conversation) => conversation.id === current)
            ? current
            : nextConversations[0]?.id || '')
          setError('')
        }
      } catch (loadError) {
        if (active) setError(loadError instanceof Error ? loadError.message : 'Could not load hotel conversations.')
      } finally {
        if (active) setLoadingConversations(false)
      }
    }
    setLoadingConversations(true)
    void loadConversations()
    const poll = window.setInterval(() => { void loadConversations() }, 5000)
    return () => {
      active = false
      window.clearInterval(poll)
    }
  }, [audience, canUseLiveChat, contextId, session?.access_token])

  useEffect(() => {
    setMessages([])
    setAttachments([])
    if (!canUseLiveChat || !session?.access_token || !contextId || !selectedId) {
      setLoadingMessages(false)
      return
    }
    let active = true
    const endpoint = messageEndpoint(audience, selectedId, contextId)
    async function loadMessages() {
      try {
        const response = await fetch(endpoint, { headers: { Authorization: `Bearer ${session!.access_token}` } })
        const result = await response.json() as { messages?: ChatMessage[]; error?: string }
        if (!response.ok) throw new Error(result.error || 'Could not load this conversation.')
        if (active) {
          setMessages(Array.isArray(result.messages) ? result.messages : [])
          setError('')
        }
      } catch (loadError) {
        if (active) setError(loadError instanceof Error ? loadError.message : 'Could not load this conversation.')
      } finally {
        if (active) setLoadingMessages(false)
      }
    }
    setLoadingMessages(true)
    void loadMessages()
    const poll = window.setInterval(() => { void loadMessages() }, 5000)
    return () => {
      active = false
      window.clearInterval(poll)
    }
  }, [audience, canUseLiveChat, contextId, selectedId, session?.access_token])

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [messages])

  async function submitMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const message = messageText.trim()
    if ((!message && !attachments.length) || !session?.access_token || !contextId || sending || demoMode) return
    setSending(true)
    setError('')
    setNotice('')
    const uploadedPaths: string[] = []
    try {
      if (attachments.length > 3 || attachments.some((file) => !['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 10 * 1024 * 1024)) {
        throw new Error('Attach up to three JPG, PNG, or WebP photos under 10 MB each.')
      }
      if (attachments.length && !supabase) throw new Error('Secure photo uploads are not configured.')
      const reservationForUpload = audience === 'guest' ? reservationId : selectedConversation?.reservation_id
      if (attachments.length && !reservationForUpload) throw new Error('Choose a guest stay before attaching a photo.')
      for (const file of attachments) {
        const path = `${session.user.id}/${reservationForUpload}/${crypto.randomUUID()}`
        const { error: uploadError } = await supabase!.storage.from('guest-request-attachments')
          .upload(path, file, { contentType: file.type, upsert: false })
        if (uploadError) throw new Error(`The photo could not be uploaded: ${uploadError.message}`)
        uploadedPaths.push(path)
      }
      if (audience === 'guest' && !selectedConversation) {
        const response = await fetch('/api/guest/conversations', {
          method: 'POST',
          headers: { Authorization: `Bearer ${session.access_token}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ reservationId: contextId, department, message, attachmentPaths: uploadedPaths }),
        })
        const result = await response.json() as { conversation?: ChatConversation; message?: ChatMessage; error?: string }
        if (!response.ok || !result.conversation || !result.message) throw new Error(result.error || 'Your message could not be sent.')
        const newConversation = {
          ...result.conversation,
          lastMessage: result.message.body,
          lastMessageAt: result.message.created_at,
        }
        setConversations((current) => [newConversation, ...current.filter((item) => item.id !== newConversation.id)])
        setSelectedId(newConversation.id)
        setMessages([result.message])
      } else if (selectedConversation) {
        const response = await fetch(messageEndpoint(audience, selectedConversation.id, contextId), {
          method: 'POST',
          headers: { Authorization: `Bearer ${session.access_token}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ message, attachmentPaths: uploadedPaths }),
        })
        const result = await response.json() as { message?: ChatMessage; error?: string }
        if (!response.ok || !result.message) throw new Error(result.error || 'Your message could not be sent.')
        setMessages((current) => [...current, result.message!])
        setConversations((current) => current.map((item) => item.id === selectedConversation.id
          ? { ...item, lastMessage: result.message!.body, lastMessageAt: result.message!.created_at }
          : item))
      } else {
        throw new Error('Choose a conversation before replying.')
      }
      setMessageText('')
      setAttachments([])
      setNotice('Message sent securely to the hotel team.')
    } catch (sendError) {
      if (uploadedPaths.length && supabase) await supabase.storage.from('guest-request-attachments').remove(uploadedPaths)
      setError(sendError instanceof Error ? sendError.message : 'Your message could not be sent.')
    } finally {
      setSending(false)
    }
  }

  const chatIsLocked = audience === 'guest' && !reservationId
  const heading = audience === 'guest' ? 'Chat with your hotel team' : 'Guest messages'
  return <section className={`chat-workspace ${audience === 'guest' ? 'guest-chat-workspace' : 'staff-chat-workspace'}`}>
    <header className="chat-page-heading">
      <div><span className="guest-page-kicker">{audience === 'guest' ? 'PERSONAL SUPPORT' : 'GUEST SERVICES'}</span><h2>{heading}</h2><p>{audience === 'guest'
        ? `Choose a department and send a secure message${hotelName ? ` to ${hotelName}` : ''}.`
        : `${departmentName || 'Your department'} conversations are kept in the correct hotel workspace.`}</p></div>
      <span className="chat-secure-badge"><ShieldCheck size={15} /> Private channel</span>
    </header>
    {demoMode && <p className="chat-notice" role="note">Preview only. Messages are not delivered to hotel staff.</p>}
    {chatIsLocked && !demoMode && <div className="chat-locked"><ShieldCheck size={22} /><strong>Messaging is available during an active checked-in stay.</strong><span>Your reservation history remains available after checkout.</span></div>}
    {!chatIsLocked && <div className="chat-panel">
      <aside className="chat-conversation-list" aria-label="Conversations">
        <div className="chat-list-heading"><span>CONVERSATIONS</span><strong>{conversations.length}</strong></div>
        {loadingConversations && !conversations.length ? <div className="chat-list-empty" role="status">Loading conversations…</div>
          : conversations.length ? conversations.map((conversation) => <button type="button" className={`chat-conversation-item ${selectedId === conversation.id ? 'is-selected' : ''}`} key={conversation.id} onClick={() => setSelectedId(conversation.id)}>
            <span className="chat-conversation-avatar"><MessageCircle size={16} /></span><span className="chat-conversation-copy"><strong>{audience === 'staff' ? conversation.guestName || 'Hotel guest' : departmentNames[conversation.department] || conversation.department}{conversation.priority === 'urgent' && <em className="chat-urgent-label">URGENT</em>}</strong><small>{conversation.lastMessage}</small></span><span className="chat-conversation-meta"><time>{new Date(conversation.lastMessageAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</time><ArrowUpRight size={13} /></span>
          </button>) : <div className="chat-list-empty"><MessageCircle size={19} /><strong>No conversations yet</strong><span>{audience === 'guest' ? 'Send a message to start a conversation with a department.' : 'Guest conversations for your department will appear here.'}</span></div>}
      </aside>
      <div className="chat-thread">
        {selectedConversation ? <>
          <div className="chat-thread-header"><span className="chat-conversation-avatar"><MessageCircle size={16} /></span><span><strong>{audience === 'staff' ? selectedConversation.guestName || 'Hotel guest' : departmentNames[selectedConversation.department] || selectedConversation.department}{selectedConversation.priority === 'urgent' && <em className="chat-urgent-label">URGENT</em>}</strong><small>{audience === 'staff' ? departmentNames[selectedConversation.department] || departmentNames.guest_services : hotelName || 'Hotel team'} · {selectedConversation.status.replaceAll('_', ' ')}</small></span><i className="chat-online-dot" title="Messages refresh automatically" /></div>
          <div className="chat-messages" aria-live="polite" aria-label="Conversation messages">
            {loadingMessages && !messages.length ? <p className="chat-message-state" role="status">Opening conversation…</p>
              : messages.length ? messages.map((message) => {
                const isMine = message.sender_id === session?.user.id
                return <article className={`chat-message ${isMine ? 'chat-message-mine' : 'chat-message-theirs'}`} key={message.id}><p>{message.body}</p>{message.attachments?.map((url, index) => <a className="chat-attachment-link" href={url} target="_blank" rel="noreferrer" key={url}><img src={url} alt={`Secure message attachment ${index + 1}`} loading="lazy" /></a>)}<time>{new Date(message.created_at).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}</time></article>
              }) : <p className="chat-message-state">No messages in this conversation yet.</p>}
            <div ref={messagesEndRef} />
          </div>
          <form className="chat-composer" onSubmit={(event) => void submitMessage(event)}>
            <label className="sr-only" htmlFor="chat-reply">Write a message</label><textarea id="chat-reply" value={messageText} maxLength={3000} onChange={(event) => setMessageText(event.currentTarget.value)} placeholder="Write a message…" disabled={!canUseLiveChat || sending} />
            <label className="chat-attachment-picker"><Paperclip size={14} /><span>{attachments.length ? `${attachments.length} photo${attachments.length === 1 ? '' : 's'} attached` : 'Add photos'}</span><input type="file" accept="image/jpeg,image/png,image/webp" multiple disabled={!canUseLiveChat || sending} onChange={(event) => setAttachments(Array.from(event.currentTarget.files ?? []).slice(0, 3))} /></label>
            {attachments.length > 0 && <div className="chat-attachment-pending">{attachments.map((file, index) => <span key={`${file.name}-${index}`}>{file.name}<button type="button" aria-label={`Remove ${file.name}`} onClick={() => setAttachments((current) => current.filter((_, itemIndex) => itemIndex !== index))}><X size={12} /></button></span>)}</div>}
            <div><span>{messageText.length}/3,000 · Messages refresh automatically</span><button className="button button-primary" type="submit" disabled={!canUseLiveChat || sending || (!messageText.trim() && !attachments.length)}>{sending ? 'Sending…' : 'Send'} <Send size={14} /></button></div>
          </form>
        </> : audience === 'guest' ? <form className="chat-start-form" onSubmit={(event) => void submitMessage(event)}>
          <span className="chat-start-icon"><MessageCircle size={21} /></span><span className="guest-page-kicker">START A CONVERSATION</span><h3>How can we help?</h3><p>Your message will be routed directly to the selected department at this hotel.</p>
          <label>Send to<select value={department} onChange={(event) => setDepartment(event.currentTarget.value)} disabled={!canUseLiveChat}><option value="guest_services">Guest Services · Front Desk</option><option value="housekeeping">Housekeeping</option><option value="food_preparation">Kitchen</option><option value="food_beverage">Restaurant & Bar</option><option value="spa_wellness">Spa & Wellness</option><option value="event_planning">Events</option><option value="accounts">Accounts & Billing</option><option value="security">Security</option><option value="information_technology">Information Technology</option><option value="maintenance">Maintenance</option></select></label>
          <label className="sr-only" htmlFor="chat-first-message">Your message</label><textarea id="chat-first-message" value={messageText} maxLength={3000} onChange={(event) => setMessageText(event.currentTarget.value)} placeholder="Tell the team what you need…" disabled={!canUseLiveChat || sending} />
          <label className="chat-attachment-picker"><Paperclip size={14} /><span>{attachments.length ? `${attachments.length} photo${attachments.length === 1 ? '' : 's'} attached` : 'Add photos'}</span><input type="file" accept="image/jpeg,image/png,image/webp" multiple disabled={!canUseLiveChat || sending} onChange={(event) => setAttachments(Array.from(event.currentTarget.files ?? []).slice(0, 3))} /></label>
          {attachments.length > 0 && <div className="chat-attachment-pending">{attachments.map((file, index) => <span key={`${file.name}-${index}`}>{file.name}<button type="button" aria-label={`Remove ${file.name}`} onClick={() => setAttachments((current) => current.filter((_, itemIndex) => itemIndex !== index))}><X size={12} /></button></span>)}</div>}
          <div className="chat-start-actions"><span>{messageText.length}/3,000</span><button className="button button-primary" type="submit" disabled={!canUseLiveChat || sending || (!messageText.trim() && !attachments.length)}>{sending ? 'Sending…' : 'Start conversation'} <Send size={14} /></button></div>
        </form> : <div className="chat-list-empty chat-thread-empty"><MessageCircle size={22} /><strong>Select a guest conversation</strong><span>Choose a message from the inbox to read and reply.</span></div>}
        {error && <p className="chat-error" role="alert">{error}</p>}
        {notice && <p className="chat-success" role="status">{notice}</p>}
      </div>
    </div>}
  </section>
}
