import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import type { Session } from '@supabase/supabase-js'
import { BellRing, CalendarDays, ChevronDown, Clock3, List, MessageCircle, Plus, Search, ShieldAlert, Volume2, VolumeX } from 'lucide-react'

type RequestStatus = 'new' | 'accepted' | 'assigned' | 'in_progress' | 'on_hold' | 'escalated' | 'rescheduled' | 'completed' | 'confirmed_by_guest' | 'rejected' | 'cancelled' | 'closed'
type RequestAction = 'acknowledge' | 'assign' | 'start' | 'hold' | 'complete' | 'close' | 'reject' | 'reschedule' | 'escalate' | 'cancel' | 'note' | 'handover' | 'notifications_read' | 'folio_charge'
type RequestNote = { id: string; author_name: string; body: string; created_at: string }
type StaffRequest = {
  id: string
  parent_request_id: string | null
  reference_number: string
  reservation_id: string
  guest_id: string
  guest_name: string
  guest_tier: string
  room_number: string
  floor_label: string
  title: string
  details: string
  department: string
  category: string
  status: RequestStatus
  priority: string
  items: { name: string; quantity: number }[]
  request_data: Record<string, unknown>
  requested_for: string | null
  requested_for_asap: boolean
  sla_due_at: string | null
  created_at: string
  assigned_to: string | null
  assignee_name: string | null
  approval_required: boolean
  hold_reason: string | null
  completion_notes: string | null
  cancellation_reason: string | null
  rejection_reason: string | null
  alternative_offer: string | null
  reschedule_reason: string | null
  confirmed_at: string | null
  completion_photo_url: string | null
  charge_amount: number | null
  charge_currency: string | null
  charge_posted_to_folio: boolean
  folio_posting_reference?: string | null
  guest_rating: number | null
  guest_feedback: string | null
  attachments: string[]
  internal_notes: RequestNote[]
}
type StaffOption = { id: string; name: string; department: string }
type HandoverNote = { id: string; department: string; author_name: string; shift_label: string; body: string; created_at: string }
type StaffNotification = { id: string; service_request_id: string; title: string; body: string; read_at: string | null; created_at: string }
type BoardResponse = { requests?: StaffRequest[]; staff?: StaffOption[]; handovers?: HandoverNote[]; notifications?: StaffNotification[]; currency?: string; folioPostingConfigured?: boolean; error?: string }
type BoardView = 'board' | 'list' | 'calendar'
type CardAction = 'hold' | 'complete' | 'reject' | 'reschedule' | 'escalate' | 'cancel' | 'note' | 'folio_charge' | 'reply'

const columns: { status: RequestStatus; label: string }[] = [
  { status: 'new', label: 'Submitted' },
  { status: 'accepted', label: 'Acknowledged' },
  { status: 'assigned', label: 'Assigned' },
  { status: 'in_progress', label: 'In Progress' },
  { status: 'on_hold', label: 'On Hold' },
  { status: 'escalated', label: 'Escalated' },
  { status: 'rescheduled', label: 'Rescheduled' },
  { status: 'completed', label: 'Completed' },
  { status: 'confirmed_by_guest', label: 'Guest Confirmed' },
  { status: 'rejected', label: 'Rejected' },
  { status: 'cancelled', label: 'Cancelled' },
  { status: 'closed', label: 'Closed' },
]

function requestStatusLabel(status: RequestStatus) {
  return columns.find((column) => column.status === status)?.label ?? status.replaceAll('_', ' ')
}

function getErrorMessage(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback
}

function formatLocalDateTime(value: string | number) {
  const date = new Date(value)
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16)
}

function formatDue(value: string | null, now: number) {
  if (!value) return 'No SLA'
  const remaining = Date.parse(value) - now
  if (!Number.isFinite(remaining)) return 'SLA unavailable'
  if (remaining <= 0) return `Overdue ${Math.floor(Math.abs(remaining) / 60_000)}m`
  const minutes = Math.ceil(remaining / 60_000)
  return minutes >= 60 ? `${Math.floor(minutes / 60)}h ${minutes % 60}m left` : `${minutes}m left`
}

async function encodeProofPhoto(file: File) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 2_500_000) {
    throw new Error('Choose a JPG, PNG, or WebP photo under 2.5 MB.')
  }
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => typeof reader.result === 'string' ? resolve(reader.result) : reject(new Error('Could not read the completion photo.'))
    reader.onerror = () => reject(new Error('Could not read the completion photo.'))
    reader.readAsDataURL(file)
  })
  return { contentType: file.type, data: dataUrl.slice(dataUrl.indexOf(',') + 1) }
}

export function StaffRequestBoard({
  hotelId,
  session,
  department,
  canManage,
  canOverseeAll,
}: {
  hotelId: string
  session: Session
  department: string | null
  canManage: boolean
  canOverseeAll: boolean
}) {
  const [requests, setRequests] = useState<StaffRequest[]>([])
  const [staff, setStaff] = useState<StaffOption[]>([])
  const [handovers, setHandovers] = useState<HandoverNote[]>([])
  const [notifications, setNotifications] = useState<StaffNotification[]>([])
  const [currency, setCurrency] = useState('USD')
  const [folioPostingConfigured, setFolioPostingConfigured] = useState(false)
  const [view, setView] = useState<BoardView>('board')
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [priorityFilter, setPriorityFilter] = useState('')
  const [floorFilter, setFloorFilter] = useState('')
  const [assigneeFilter, setAssigneeFilter] = useState('')
  const [dateFilter, setDateFilter] = useState('')
  const [expandedId, setExpandedId] = useState('')
  const [cardAction, setCardAction] = useState<CardAction | null>(null)
  const [busy, setBusy] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [clock, setClock] = useState(Date.now())
  const [soundEnabled, setSoundEnabled] = useState(() => localStorage.getItem('staff-request-sound') === 'on')
  const [handoverOpen, setHandoverOpen] = useState(false)
  const priorRequestIds = useRef<Set<string> | null>(null)
  const priorNotificationIds = useRef<Set<string> | null>(null)
  const soundingRef = useRef(soundEnabled)

  const headers = useMemo(() => ({
    Authorization: `Bearer ${session.access_token}`,
    'Content-Type': 'application/json',
  }), [session.access_token])

  const loadBoard = useCallback(async (initial = false) => {
    if (initial) setLoading(true)
    try {
      const response = await fetch(`/api/staff/service-requests?hotelId=${encodeURIComponent(hotelId)}`, {
        headers: { Authorization: `Bearer ${session.access_token}` },
      })
      const result = await response.json() as BoardResponse
      if (!response.ok) throw new Error(result.error || 'Could not load the department request board.')
      const next = result.requests ?? []
      const nextNotifications = result.notifications ?? []
      const knownIds = priorRequestIds.current
      const knownNotificationIds = priorNotificationIds.current
      if (soundingRef.current && ((knownIds && next.some((request) => !knownIds.has(request.id)
        && (request.status === 'new' || request.priority === 'urgent' || request.priority === 'emergency')))
        || (knownNotificationIds && nextNotifications.some((notification) => !knownNotificationIds.has(notification.id))))) {
          try {
            const AudioContextClass = window.AudioContext
            const context = new AudioContextClass()
            const oscillator = context.createOscillator()
            const gain = context.createGain()
            oscillator.type = 'sine'
            oscillator.frequency.value = 880
            gain.gain.setValueAtTime(0.0001, context.currentTime)
            gain.gain.exponentialRampToValueAtTime(0.12, context.currentTime + 0.025)
            gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + 0.35)
            oscillator.connect(gain)
            gain.connect(context.destination)
            oscillator.start()
            oscillator.stop(context.currentTime + 0.36)
            void context.close()
          } catch (soundError) {
            console.warn('A request update arrived, but the browser could not play an alert sound.', soundError)
          }
      }
      priorRequestIds.current = new Set(next.map((request) => request.id))
      priorNotificationIds.current = new Set(nextNotifications.map((notification) => notification.id))
      setRequests(next)
      setStaff(result.staff ?? [])
      setHandovers(result.handovers ?? [])
      setNotifications(nextNotifications)
      setCurrency(result.currency || 'USD')
      setFolioPostingConfigured(Boolean(result.folioPostingConfigured))
      setError('')
    } catch (loadError) {
      setError(getErrorMessage(loadError, 'Could not load the department request board.'))
    } finally {
      if (initial) setLoading(false)
    }
  }, [hotelId, session.access_token])

  useEffect(() => {
    void loadBoard(true)
    const poll = window.setInterval(() => { void loadBoard() }, 20_000)
    const clockTimer = window.setInterval(() => setClock(Date.now()), 15_000)
    return () => {
      window.clearInterval(poll)
      window.clearInterval(clockTimer)
    }
  }, [loadBoard])

  useEffect(() => {
    soundingRef.current = soundEnabled
    localStorage.setItem('staff-request-sound', soundEnabled ? 'on' : 'off')
  }, [soundEnabled])

  const floorOptions = [...new Set(requests.map((request) => request.floor_label).filter(Boolean))].sort()
  const visibleRequests = requests.filter((request) => {
    const needle = query.trim().toLowerCase()
    if (needle && ![
      request.reference_number, request.title, request.details, request.guest_name,
      request.room_number, request.department, request.assignee_name,
    ].some((value) => String(value ?? '').toLowerCase().includes(needle))) return false
    if (statusFilter && request.status !== statusFilter) return false
    if (priorityFilter && request.priority !== priorityFilter) return false
    if (floorFilter && request.floor_label !== floorFilter) return false
    if (assigneeFilter && (assigneeFilter === 'unassigned' ? request.assigned_to : request.assigned_to !== assigneeFilter)) return false
    if (dateFilter && ![request.requested_for, request.created_at].some((value) => value?.slice(0, 10) === dateFilter)) return false
    return true
  })
  const openRequests = requests.filter((request) => !['completed', 'rejected', 'cancelled', 'closed'].includes(request.status))
  const overdueRequests = openRequests.filter((request) => request.sla_due_at && Date.parse(request.sla_due_at) < clock)
  const satisfaction = requests.map((request) => request.guest_rating).filter((rating): rating is number => typeof rating === 'number')
  const departmentLoad = [...new Set(requests.map((request) => request.department))].map((code) => ({
    department: code,
    open: requests.filter((request) => request.department === code && !['completed', 'rejected', 'cancelled', 'closed'].includes(request.status)).length,
    overdue: requests.filter((request) => request.department === code && !['completed', 'rejected', 'cancelled', 'closed'].includes(request.status)
      && request.sla_due_at && Date.parse(request.sla_due_at) < clock).length,
  })).sort((left, right) => right.open - left.open)

  async function sendAction(requestId: string, action: RequestAction, values: Record<string, unknown> = {}) {
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const response = await fetch(`/api/staff/service-requests${requestId ? `/${encodeURIComponent(requestId)}` : ''}?hotelId=${encodeURIComponent(hotelId)}`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify({ action, ...values }),
      })
      const result = await response.json() as { error?: string; handover?: HandoverNote }
      if (!response.ok) throw new Error(result.error || 'Could not complete the request action.')
      if (result.handover) setHandovers((current) => [result.handover!, ...current])
      setNotice(action === 'folio_charge' ? 'PMS confirmed the guest folio charge.' : action === 'notifications_read' ? 'Request notifications marked as read.' : 'Request updated.')
      if (action === 'notifications_read') setNotifications((current) => current.map((notification) => ({ ...notification, read_at: notification.read_at || new Date().toISOString() })))
      setCardAction(null)
      await loadBoard()
    } catch (actionError) {
      setError(getErrorMessage(actionError, 'Could not complete the request action.'))
    } finally {
      setBusy(false)
    }
  }

  async function submitForm(event: FormEvent<HTMLFormElement>, request: StaffRequest, action: CardAction) {
    event.preventDefault()
    const form = event.currentTarget
    const formData = new FormData(form)
    try {
      if (action === 'complete') {
        const file = formData.get('photo')
        const photo = file instanceof File && file.size ? await encodeProofPhoto(file) : undefined
        await sendAction(request.id, 'complete', { notes: String(formData.get('notes') || ''), photo })
      } else if (action === 'folio_charge') {
        await sendAction(request.id, 'folio_charge', {
          amount: Number(formData.get('amount')),
          currency: String(formData.get('currency') || currency).toUpperCase(),
          description: String(formData.get('description') || ''),
        })
      } else if (action === 'note') {
        await sendAction(request.id, 'note', { body: String(formData.get('body') || '') })
      } else if (action === 'reject') {
        await sendAction(request.id, 'reject', {
          reason: String(formData.get('reason') || ''),
          alternativeOffer: String(formData.get('alternativeOffer') || ''),
        })
      } else if (action === 'reschedule') {
        const requestedFor = new Date(String(formData.get('requestedFor') || '')).toISOString()
        await sendAction(request.id, 'reschedule', { requestedFor, reason: String(formData.get('reason') || '') })
      } else if (action === 'reply') {
        setBusy(true)
        setError('')
        const response = await fetch(`/api/staff/conversations/${encodeURIComponent(request.id)}/messages?hotelId=${encodeURIComponent(hotelId)}`, {
          method: 'POST',
          headers,
          body: JSON.stringify({ message: String(formData.get('body') || '') }),
        })
        const result = await response.json() as { error?: string }
        if (!response.ok) throw new Error(result.error || 'Could not send this message to the guest.')
        setNotice('Your reply was sent to the guest.')
        setCardAction(null)
      } else {
        await sendAction(request.id, action, { reason: String(formData.get('reason') || '') })
      }
      form.reset()
    } catch (submitError) {
      setError(getErrorMessage(submitError, 'Could not complete this request action.'))
    } finally {
      setBusy(false)
    }
  }

  async function submitHandover(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const formData = new FormData(event.currentTarget)
    await sendAction('', 'handover', {
      department: department || String(formData.get('department') || ''),
      shiftLabel: String(formData.get('shiftLabel') || ''),
      body: String(formData.get('body') || ''),
    })
    if (!error) event.currentTarget.reset()
  }

  function renderActionForm(request: StaffRequest) {
    if (!cardAction) return null
    if (cardAction === 'hold' || cardAction === 'escalate' || cardAction === 'cancel') {
      const labels = { hold: 'Why is this request on hold?', escalate: 'Why does this need escalation?', cancel: 'Why is this request being cancelled?' }
      return <form className="staff-request-action-form" onSubmit={(event) => void submitForm(event, request, cardAction)}>
        <label>{labels[cardAction]}<textarea name="reason" required minLength={3} maxLength={1000} /></label>
        <button className="button button-primary" disabled={busy}>{busy ? 'Saving…' : 'Confirm'}</button>
      </form>
    }
    if (cardAction === 'reject') return <form className="staff-request-action-form" onSubmit={(event) => void submitForm(event, request, cardAction)}>
      <label>Why can’t the hotel fulfil this request?<textarea name="reason" required minLength={3} maxLength={1000} /></label>
      <label>Alternative offered to the guest<textarea name="alternativeOffer" required minLength={3} maxLength={1000} /></label>
      <button className="button button-primary" disabled={busy}>{busy ? 'Saving…' : 'Reject and notify guest'}</button>
    </form>
    if (cardAction === 'reschedule') return <form className="staff-request-action-form" onSubmit={(event) => void submitForm(event, request, cardAction)}>
      <label>New service time<input name="requestedFor" type="datetime-local" required min={formatLocalDateTime(Date.now() + 60_000)} defaultValue={request.requested_for && request.requested_for !== 'ASAP' ? formatLocalDateTime(request.requested_for) : ''} /></label>
      <label>Reason for rescheduling<textarea name="reason" required minLength={3} maxLength={1000} /></label>
      <button className="button button-primary" disabled={busy}>{busy ? 'Saving…' : 'Reschedule and notify guest'}</button>
    </form>
    if (cardAction === 'complete') return <form className="staff-request-action-form" onSubmit={(event) => void submitForm(event, request, cardAction)}>
      <label>Completion notes<textarea name="notes" maxLength={2000} placeholder="Summarize what was completed for the guest." /></label>
      <label>Photo proof<input type="file" name="photo" accept="image/jpeg,image/png,image/webp" /></label>
      <button className="button button-primary" disabled={busy}>{busy ? 'Saving…' : 'Complete request'}</button>
    </form>
    if (cardAction === 'note' || cardAction === 'reply') return <form className="staff-request-action-form" onSubmit={(event) => void submitForm(event, request, cardAction)}>
      <label>{cardAction === 'note' ? 'Internal note (hotel staff only)' : 'Reply to guest'}<textarea name="body" required maxLength={cardAction === 'note' ? 4000 : 3000} /></label>
      <button className="button button-primary" disabled={busy}>{busy ? 'Sending…' : cardAction === 'note' ? 'Add note' : 'Send reply'}</button>
    </form>
    return <form className="staff-request-action-form" onSubmit={(event) => void submitForm(event, request, cardAction)}>
      <label>Charge description<input name="description" required maxLength={500} defaultValue={request.title} /></label>
      <div className="staff-request-charge-fields"><label>Amount<input name="amount" type="number" min="0.01" step="0.01" required defaultValue={request.charge_amount ?? ''} /></label><label>Currency<input name="currency" maxLength={3} minLength={3} required defaultValue={request.charge_currency || currency} /></label></div>
      <button className="button button-primary" disabled={busy || !folioPostingConfigured}>{busy ? 'Posting…' : 'Post to guest folio'}</button>
      {!folioPostingConfigured && <small className="staff-request-muted">Unavailable until the PMS endpoint and server token are configured.</small>}
    </form>
  }

  function renderCard(request: StaffRequest) {
    const overdue = request.sla_due_at && Date.parse(request.sla_due_at) < clock && !['completed', 'cancelled'].includes(request.status)
    const canAct = canManage && !['completed', 'confirmed_by_guest', 'rejected', 'cancelled', 'closed'].includes(request.status)
    const actionOpen = expandedId === request.id
    return <article className={`staff-request-card ${overdue ? 'is-overdue' : ''}`} key={request.id}>
      <div className="staff-request-card-heading">
        <span className="staff-request-reference">{request.reference_number || request.id.slice(0, 8)}</span>
        <span className={`staff-request-priority priority-${request.priority}`}>{request.priority}</span>
        <span className={`staff-request-status status-${request.status}`}>{requestStatusLabel(request.status)}</span>
      </div>
      <div className="staff-request-guest"><strong>{request.guest_name}</strong><span>{request.guest_tier} guest</span><span>{request.room_number ? `Room ${request.room_number}` : 'Room not set'}</span><span>{request.floor_label || 'Floor not set'}</span></div>
      <h3>{request.title}</h3>
      {request.items?.length > 0 && <ul className="staff-request-items">{request.items.map((item, index) => <li key={`${item.name}-${index}`}>{item.name} <span>× {item.quantity}</span></li>)}</ul>}
      {request.details && <p className="staff-request-details">{request.details}</p>}
      <div className="staff-request-sla"><Clock3 size={14} /><span className={overdue ? 'sla-overdue' : ''}>{formatDue(request.sla_due_at, clock)}</span><span>Target {request.sla_due_at ? new Date(request.sla_due_at).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }) : 'not set'}</span></div>
      <div className="staff-request-assignee"><span>Assigned to</span><strong>{request.assignee_name || 'Unassigned'}</strong></div>
      {request.approval_required && <p className="staff-request-warning"><ShieldAlert size={14} /> Hotel approval is required.</p>}
      {request.hold_reason && <p className="staff-request-warning">On hold: {request.hold_reason}</p>}
      {request.reschedule_reason && <p className="staff-request-warning">Rescheduled: {request.reschedule_reason}</p>}
      {request.rejection_reason && <p className="staff-request-warning">Rejected: {request.rejection_reason}{request.alternative_offer ? ` · Alternative: ${request.alternative_offer}` : ''}</p>}
      {request.cancellation_reason && <p className="staff-request-warning">Cancellation: {request.cancellation_reason}</p>}
      {request.completion_notes && <p className="staff-request-details"><strong>Completion:</strong> {request.completion_notes}</p>}
      {request.completion_photo_url && <a className="staff-request-photo" href={request.completion_photo_url} target="_blank" rel="noreferrer">View completion photo</a>}
      {!!request.attachments?.length && <div className="staff-request-attachments">{request.attachments.map((src, index) => <a href={src} target="_blank" rel="noreferrer" key={src}>Guest attachment {index + 1}</a>)}</div>}
      {request.guest_rating && <p className="staff-request-rating">Guest rating: {'★'.repeat(request.guest_rating)}{'☆'.repeat(5 - request.guest_rating)}{request.guest_feedback ? ` · ${request.guest_feedback}` : ''}</p>}
      <div className="staff-request-actions">
        {canAct && request.status === 'new' && <button type="button" className="button button-outline" disabled={busy} onClick={() => void sendAction(request.id, 'acknowledge')}>Acknowledge</button>}
        {canAct && ['accepted', 'assigned', 'on_hold', 'rescheduled', 'escalated'].includes(request.status) && <label className="staff-request-assign"><span>Assign</span><select value={request.assigned_to || ''} disabled={busy} onChange={(event) => void sendAction(request.id, 'assign', { assignedTo: event.target.value || null })}><option value="">Unassigned</option>{staff.filter((member) => member.department === request.department).map((member) => <option value={member.id} key={member.id}>{member.name}</option>)}</select></label>}
        {canAct && ['assigned', 'on_hold', 'rescheduled', 'escalated'].includes(request.status) && request.assigned_to && <button type="button" className="button button-outline" disabled={busy} onClick={() => void sendAction(request.id, 'start')}>{request.status === 'on_hold' ? 'Resume work' : 'Start work'}</button>}
        {canManage && request.status === 'confirmed_by_guest' && <button type="button" className="button button-primary" disabled={busy} onClick={() => void sendAction(request.id, 'close')}>Close confirmed request</button>}
        {canAct && <button type="button" className="staff-request-more" aria-expanded={actionOpen} onClick={() => setExpandedId(actionOpen ? '' : request.id)}><ChevronDown size={15} /> Actions</button>}
        {request.status === 'completed' && canManage && !request.charge_posted_to_folio && <button type="button" className="button button-outline" onClick={() => { setExpandedId(request.id); setCardAction('folio_charge') }}>Post charge</button>}
        {request.charge_posted_to_folio && <span className="staff-request-posted">Folio charge posted{request.folio_posting_reference ? ` · ${request.folio_posting_reference}` : ''}</span>}
      </div>
      {actionOpen && <>
        <div className="staff-request-secondary-actions">
          {canAct && <><button type="button" onClick={() => setCardAction('hold')}>Put on hold</button>{request.status === 'in_progress' && <button type="button" onClick={() => setCardAction('complete')}>Complete</button>}<button type="button" onClick={() => setCardAction('reschedule')}>Reschedule</button><button type="button" onClick={() => setCardAction('reject')}>Reject</button><button type="button" onClick={() => setCardAction('escalate')}>Escalate</button><button type="button" onClick={() => setCardAction('cancel')}>Cancel</button></>}
          <button type="button" onClick={() => setCardAction('note')}>Internal note</button><button type="button" onClick={() => setCardAction('reply')}><MessageCircle size={13} /> Quick reply</button>
        </div>
        {request.internal_notes?.length > 0 && <ol className="staff-request-notes">{request.internal_notes.map((note) => <li key={note.id}><strong>{note.author_name}</strong><span>{note.body}</span><time>{new Date(note.created_at).toLocaleString()}</time></li>)}</ol>}
        {cardAction && renderActionForm(request)}
      </>}
    </article>
  }

  const title = canOverseeAll ? 'Hotel request operations' : `${department?.replaceAll('_', ' ') || 'Department'} request board`
  return <section className="staff-request-board">
    <header className="staff-request-board-heading">
      <div><p className="panel-kicker">STAFF OPERATIONS · LIVE BOARD</p><h2>{title}</h2><p>Department-scoped requests, guest communications, and service handovers.</p></div>
      <div className="staff-request-board-tools">
        <button type="button" className={`button ${soundEnabled ? 'button-primary' : 'button-outline'}`} onClick={() => setSoundEnabled((enabled) => !enabled)} title={soundEnabled ? 'Turn off request sounds' : 'Turn on request sounds'}>{soundEnabled ? <Volume2 size={15} /> : <VolumeX size={15} />}{soundEnabled ? 'Sound on' : 'Sound off'}</button>
        <button type="button" className="button button-outline" onClick={() => setHandoverOpen((open) => !open)}><Plus size={15} /> Shift handover</button>
        <button type="button" className="button button-outline" onClick={() => void loadBoard(true)}><BellRing size={15} /> Refresh</button>
      </div>
    </header>
    <p className="staff-request-live-note">Requests and status notifications refresh every 20 seconds. Enable sound to hear alerts for new or changed requests.</p>
    {error && <div className="inline-error" role="alert">{error}</div>}
    {notice && <p className="staff-request-notice" role="status">{notice}</p>}
    {notifications.length > 0 && <section className="staff-request-notifications" aria-label="Recent request notifications">
      <header><strong>Request updates</strong><span>{notifications.filter((notification) => !notification.read_at).length} unread</span>
        {notifications.some((notification) => !notification.read_at) && <button type="button" onClick={() => void sendAction('', 'notifications_read')} disabled={busy}>Mark read</button>}
      </header>
      {notifications.slice(0, 5).map((notification) => <article key={notification.id} className={!notification.read_at ? 'is-unread' : ''}>
        <BellRing size={14} /><span><strong>{notification.title}</strong><small>{notification.body}</small><time>{new Date(notification.created_at).toLocaleString()}</time></span>
      </article>)}
    </section>}
    {handoverOpen && <form className="staff-request-handover" onSubmit={(event) => void submitHandover(event)}>
      <label>Shift<select name="shiftLabel" required defaultValue=""><option value="" disabled>Choose shift</option><option>Morning</option><option>Evening</option><option>Night</option><option>Custom handover</option></select></label>
      {canOverseeAll && <label>Department<select name="department" required defaultValue={department || ''}><option value="" disabled>Choose department</option>{[...new Set(staff.map((member) => member.department))].map((code) => <option value={code} key={code}>{code.replaceAll('_', ' ')}</option>)}</select></label>}
      <label className="staff-request-handover-body">Handover notes<textarea name="body" required maxLength={2000} placeholder="Open work, guest commitments, supplies, or follow-up needed." /></label>
      <button className="button button-primary" disabled={busy}>{busy ? 'Saving…' : 'Save handover'}</button>
    </form>}
    {handovers.length > 0 && <details className="staff-request-handover-history"><summary>Recent shift handovers <span>{handovers.length}</span></summary><div>{handovers.slice(0, 8).map((handover) => <article key={handover.id}><strong>{handover.shift_label} · {handover.department.replaceAll('_', ' ')}</strong><span>{handover.body}</span><small>{handover.author_name} · {new Date(handover.created_at).toLocaleString()}</small></article>)}</div></details>}
    <div className="staff-request-metrics">
      <article><span>Open requests</span><strong>{openRequests.length}</strong><small>Active hotel queue</small></article>
      <article className={overdueRequests.length ? 'metric-warning' : ''}><span>Overdue</span><strong>{overdueRequests.length}</strong><small>Past SLA target</small></article>
      <article><span>Unassigned</span><strong>{openRequests.filter((request) => !request.assigned_to).length}</strong><small>Needs an owner</small></article>
      <article><span>Guest satisfaction</span><strong>{satisfaction.length ? `${(satisfaction.reduce((total, rating) => total + rating, 0) / satisfaction.length).toFixed(1)} / 5` : '—'}</strong><small>{satisfaction.length} guest ratings</small></article>
    </div>
    {canOverseeAll && <section className="staff-request-department-load"><div><h3>Department overview</h3><span>{departmentLoad.length} active departments</span></div>{departmentLoad.map((item) => <article key={item.department}><strong>{item.department.replaceAll('_', ' ')}</strong><span>{item.open} open</span>{item.overdue > 0 && <em>{item.overdue} overdue</em>}</article>)}</section>}
    <div className="staff-request-filter-bar">
      <label className="staff-request-search"><Search size={15} /><input value={query} onChange={(event) => setQuery(event.currentTarget.value)} placeholder="Search guest, room, reference…" /></label>
      <select aria-label="Filter by status" value={statusFilter} onChange={(event) => setStatusFilter(event.currentTarget.value)}><option value="">All statuses</option>{columns.map((column) => <option value={column.status} key={column.status}>{column.label}</option>)}</select>
      <select aria-label="Filter by priority" value={priorityFilter} onChange={(event) => setPriorityFilter(event.currentTarget.value)}><option value="">All priorities</option>{['low', 'normal', 'high', 'urgent', 'emergency'].map((value) => <option key={value}>{value}</option>)}</select>
      <select aria-label="Filter by floor" value={floorFilter} onChange={(event) => setFloorFilter(event.currentTarget.value)}><option value="">All floors</option>{floorOptions.map((floor) => <option key={floor}>{floor}</option>)}</select>
      <select aria-label="Filter by assignee" value={assigneeFilter} onChange={(event) => setAssigneeFilter(event.currentTarget.value)}><option value="">All assignees</option><option value="unassigned">Unassigned</option>{staff.map((member) => <option value={member.id} key={member.id}>{member.name}</option>)}</select>
      <label className="staff-request-date-filter"><CalendarDays size={14} /><input type="date" aria-label="Filter by date" value={dateFilter} onChange={(event) => setDateFilter(event.currentTarget.value)} /></label>
      <div className="staff-request-view-switch" role="group" aria-label="Request board view">
        <button type="button" aria-pressed={view === 'board'} onClick={() => setView('board')}>Board</button>
        <button type="button" aria-pressed={view === 'list'} onClick={() => setView('list')}><List size={14} /> List</button>
        <button type="button" aria-pressed={view === 'calendar'} onClick={() => setView('calendar')}><CalendarDays size={14} /> Calendar</button>
      </div>
    </div>
    {loading ? <p className="staff-request-loading" role="status">Loading secure hotel requests…</p>
      : visibleRequests.length === 0 ? <div className="empty-state"><MessageCircle size={22} /><strong>No matching service requests</strong><span>Try adjusting your filters or check again after a guest submits a request.</span></div>
      : view === 'board' ? <div className="staff-request-kanban">{columns.map((column) => {
        const rows = visibleRequests.filter((request) => request.status === column.status)
        return <section className="staff-request-column" key={column.status}><header><h3>{column.label}</h3><span>{rows.length}</span></header>{rows.length ? rows.map(renderCard) : <p className="staff-request-column-empty">No requests</p>}</section>
      })}</div>
      : view === 'list' ? <div className="staff-request-table-wrap"><table className="staff-request-table"><thead><tr><th>Reference</th><th>Guest / room</th><th>Request</th><th>Status</th><th>Priority</th><th>Assignee</th><th>SLA</th><th>Created</th></tr></thead><tbody>{visibleRequests.map((request) => <tr key={request.id} onClick={() => { setExpandedId(request.id); setView('board') }}><td>{request.reference_number}</td><td>{request.guest_name}<small>Room {request.room_number || '—'} · {request.guest_tier}</small></td><td>{request.title}</td><td>{requestStatusLabel(request.status)}</td><td>{request.priority}</td><td>{request.assignee_name || 'Unassigned'}</td><td>{formatDue(request.sla_due_at, clock)}</td><td>{new Date(request.created_at).toLocaleDateString()}</td></tr>)}</tbody></table></div>
      : <div className="staff-request-calendar">{visibleRequests.filter((request) => request.requested_for || request.created_at).sort((a, b) => Date.parse(a.requested_for || a.created_at) - Date.parse(b.requested_for || b.created_at)).map((request) => <article key={request.id}><time>{new Date(request.requested_for || request.created_at).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}</time>{renderCard(request)}</article>)}</div>}
    <p className="staff-request-footnote">All request actions are recorded in the hotel audit log. Internal notes are staff-only. Folio charges are marked posted only after the configured PMS confirms a reference.</p>
  </section>
}
