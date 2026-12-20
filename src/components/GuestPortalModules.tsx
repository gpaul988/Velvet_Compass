import { useEffect, useMemo, useState, type FormEvent } from 'react'
import type { Session } from '@supabase/supabase-js'
import {
  ArrowRight, Bell, BedDouble, CalendarDays, CarFront, Check, ClipboardList, CreditCard,
  Flower2, HeartHandshake, House, MessageCircle, Package,
  PartyPopper, ShieldAlert, Shirt, Sparkles, Star, Wrench, type LucideIcon,
} from 'lucide-react'
import type { Reservation } from '../data'
import { createGuestReceiptPdf } from '../lib/guestReceiptPdf'
import { supabase } from '../lib/supabase'

export type GuestPortalPage =
  | 'overview' | 'stay' | 'housekeeping' | 'maintenance' | 'dining' | 'spa'
  | 'concierge' | 'front-desk' | 'laundry' | 'special-requests' | 'events'
  | 'billing' | 'messages' | 'feedback' | 'notifications' | 'profile' | 'help'
  | 'services' | 'requests' | 'reservations'

export type GuestRequest = {
  id: string
  reference_number?: string
  reservation_id?: string
  booking_id?: string
  guest_id?: string
  room_number?: string | null
  parent_request_id?: string | null
  hotel_id?: string
  property_id?: string
  title: string
  department: string
  assigned_department?: string
  assigned_employee_id?: string | null
  status: string
  category?: string
  sub_category?: string | null
  details?: string
  priority?: string
  assigned_to?: string | null
  request_data?: Record<string, string>
  items?: { name: string; quantity: number }[]
  attachments?: string[]
  requested_for?: string | null
  sla_due_at?: string | null
  created_at?: string
  acknowledged_at?: string | null
  started_at?: string | null
  completed_at?: string | null
  confirmed_at?: string | null
  closed_at?: string | null
  assigned_at?: string | null
  on_hold_at?: string | null
  escalated_at?: string | null
  rescheduled_at?: string | null
  rejected_at?: string | null
  cancelled_at?: string | null
  hold_reason?: string | null
  escalation_reason?: string | null
  rejection_reason?: string | null
  alternative_offer?: string | null
  reschedule_reason?: string | null
  cancellation_reason?: string | null
  guest_rating?: number | null
  guest_feedback?: string | null
  charge_amount?: number | string | null
  charge_currency?: string
  charge_posted_to_folio?: boolean
  board_name?: string | null
  guest_routing_message?: string | null
  approval_required?: boolean
}

type GuestNotification = { id: string; title: string; body: string; created_at: string; read_at: string | null }
type GuestAnnouncement = { id: string; title: string; slug: string; category: string; excerpt: string; published_at: string; hotelName: string; hotelSlug: string }

type GuestPortalModuleLink = {
  page: GuestPortalPage
  label: string
  icon: LucideIcon
  group: string
  department?: string
  requestTypes?: string[]
}

export const guestPortalModules: GuestPortalModuleLink[] = [
  { page: 'overview', label: 'Dashboard', icon: CalendarDays, group: 'YOUR STAY' },
  { page: 'stay', label: 'My Stay', icon: BedDouble, group: 'YOUR STAY', department: 'guest_services', requestTypes: ['Extend my stay', 'Request late checkout', 'Request early check-in', 'Room or booking question'] },
  { page: 'services', label: 'Guest Services', icon: Sparkles, group: 'SERVICES', department: 'guest_services', requestTypes: ['General hotel service request', 'Ask the front desk for help'] },
  { page: 'housekeeping', label: 'Housekeeping', icon: House, group: 'SERVICES', department: 'housekeeping', requestTypes: ['Extra towels', 'Pillows or blankets', 'Toiletries', 'Cot or extra bed', 'Iron or hair dryer', 'Clean my room now', 'Turndown service', 'Do Not Disturb', 'Make Up Room'] },
  { page: 'maintenance', label: 'Maintenance', icon: Wrench, group: 'SERVICES', department: 'maintenance', requestTypes: ['Air conditioning', 'Plumbing', 'Hot water', 'Lights', 'Television', 'Wi-Fi', 'Door lock', 'In-room safe', 'Noise concern', 'Pests', 'Room change request'] },
  { page: 'dining', label: 'Dining and Bar', icon: Sparkles, group: 'SERVICES', department: 'food_beverage', requestTypes: ['Room service order', 'Restaurant table reservation', 'Bar reservation', 'Dietary preference or allergy', 'Breakfast in bed', 'Packed meal', 'In-room celebration'] },
  { page: 'spa', label: 'Spa and Wellness', icon: Flower2, group: 'SERVICES', department: 'spa_wellness', requestTypes: ['Browse or book a treatment', 'Gym access', 'Pool access', 'Sauna access', 'Wellness class', 'Personal trainer', 'In-room treatment'] },
  { page: 'concierge', label: 'Concierge and Transport', icon: CarFront, group: 'SERVICES', department: 'guest_services', requestTypes: ['Airport transfer', 'Taxi', 'Car hire', 'Tour', 'Event tickets', 'Local recommendation', 'Outside reservation'] },
  { page: 'front-desk', label: 'Front Desk Services', icon: Package, group: 'SERVICES', department: 'guest_services', requestTypes: ['Wake-up call', 'Key card replacement', 'Luggage storage or assistance', 'Courier or parcel', 'Printing or scanning', 'Currency exchange', 'Safe deposit'] },
  { page: 'laundry', label: 'Laundry and Dry Cleaning', icon: Shirt, group: 'SERVICES', department: 'housekeeping', requestTypes: ['Laundry pickup', 'Dry cleaning pickup', 'Express service', 'Check laundry prices', 'Track an existing order'] },
  { page: 'special-requests', label: 'Special Requests', icon: HeartHandshake, group: 'SERVICES', department: 'guest_services', requestTypes: ['Quiet room', 'Higher floor', 'Adjoining rooms', 'Accessibility request', 'Babysitting', 'Medical assistance', 'Room decorations', 'Flowers or gifts'] },
  { page: 'events', label: 'Meetings and Events', icon: PartyPopper, group: 'SERVICES', department: 'event_planning', requestTypes: ['Meeting room inquiry', 'Event space booking'] },
  { page: 'billing', label: 'Billing', icon: CreditCard, group: 'ACCOUNT', department: 'accounts', requestTypes: ['Dispute a charge', 'Request an itemized folio', 'Invoice or receipt question'] },
  { page: 'messages', label: 'Messages', icon: MessageCircle, group: 'ACCOUNT' },
  { page: 'feedback', label: 'Feedback and Complaints', icon: Star, group: 'ACCOUNT', department: 'guest_services', requestTypes: ['Rate a hotel service', 'Report an issue', 'Request a manager callback'] },
  { page: 'notifications', label: 'Notifications', icon: Bell, group: 'ACCOUNT', department: 'guest_services', requestTypes: ['Ask about a hotel announcement', 'Offer or promotion question'] },
  { page: 'profile', label: 'Profile and Preferences', icon: ClipboardList, group: 'ACCOUNT', department: 'guest_services', requestTypes: ['Update my guest preferences', 'Request help with my profile'] },
  { page: 'help', label: 'Help and Emergency', icon: ShieldAlert, group: 'ACCOUNT', department: 'security', requestTypes: ['Urgent assistance', 'Medical assistance', 'Security assistance', 'Hotel information'] },
  { page: 'requests', label: 'My Requests', icon: ClipboardList, group: 'ACCOUNT' },
  { page: 'reservations', label: 'Reservations', icon: CalendarDays, group: 'ACCOUNT' },
]

const requestFieldHints: Partial<Record<GuestPortalPage, { label: string; options: string[] }>> = {
  dining: { label: 'Preferred time', options: [] },
  spa: { label: 'Preferred date and time', options: [] },
  concierge: { label: 'Pickup or reservation time', options: [] },
  'front-desk': { label: 'Requested time', options: [] },
  laundry: { label: 'Pickup date and time', options: [] },
  events: { label: 'Event date and time', options: [] },
  'special-requests': { label: 'When should we arrange this?', options: [] },
  stay: { label: 'Requested date and time', options: [] },
}

const editableStatuses = new Set(['new'])
const requestReferencePrefixes: Partial<Record<GuestPortalPage, string>> = {
  housekeeping: 'HK', maintenance: 'MT', dining: 'DN', spa: 'SP',
  concierge: 'CN', 'front-desk': 'FD', laundry: 'LD', 'special-requests': 'SR',
  events: 'EV', billing: 'BL', feedback: 'FB', notifications: 'NT',
  profile: 'PF', help: 'EM', messages: 'MS',
}
const requestSlaMinutes: Record<string, number> = {
  low: 480, normal: 240, high: 60, urgent: 15, emergency: 5,
}

function isUnassigned(request: GuestRequest) {
  return editableStatuses.has(request.status.toLowerCase()) && !request.assigned_to
}

function isOpen(request: GuestRequest) {
  return !['rejected', 'cancelled', 'closed'].includes(request.status.toLowerCase())
}

function canGuestCancel(request: GuestRequest) {
  return !request.assigned_to && ['new', 'accepted'].includes(request.status.toLowerCase())
}

export function guestRequestStatusLabel(status: string) {
  const labels: Record<string, string> = {
    new: 'Submitted',
    accepted: 'Acknowledged',
    assigned: 'Assigned',
    in_progress: 'In Progress',
    completed: 'Completed',
    on_hold: 'On Hold',
    escalated: 'Escalated',
    rescheduled: 'Rescheduled',
    cancelled: 'Cancelled',
    rejected: 'Rejected',
    confirmed_by_guest: 'Confirmed by Guest',
    closed: 'Closed',
  }
  return labels[status] || status.replaceAll('_', ' ').replace(/\b\w/g, (letter) => letter.toUpperCase())
}

function guestRequestTimeline(request: GuestRequest) {
  const events = [
    { label: 'Submitted', at: request.created_at },
    { label: 'Acknowledged', at: request.acknowledged_at },
    { label: 'Assigned', at: request.assigned_at },
    { label: 'In progress', at: request.started_at },
    { label: 'On hold', at: request.on_hold_at },
    { label: 'Escalated', at: request.escalated_at },
    { label: 'Rescheduled', at: request.rescheduled_at },
    { label: 'Completed', at: request.completed_at },
    { label: 'Confirmed by you', at: request.confirmed_at },
    { label: 'Closed by hotel', at: request.closed_at },
    { label: 'Rejected', at: request.rejected_at },
    { label: 'Cancelled', at: request.cancelled_at },
  ]
  return events
    .filter((event): event is { label: string; at: string } => Boolean(event.at))
    .sort((left, right) => Date.parse(left.at) - Date.parse(right.at))
}

function signedInHeaders(session: Session) {
  return { Authorization: `Bearer ${session.access_token}` }
}

export function GuestModulePage({
  page, activeStay, reservations, session, demoMode, requests, requestsLoading, requestsError, onRequestsChange, onUnreadCountChange, onNavigate,
}: {
  page: GuestPortalPage
  activeStay?: Reservation
  reservations: Reservation[]
  session: Session | null
  demoMode: boolean
  requests: GuestRequest[]
  requestsLoading: boolean
  requestsError: string
  onRequestsChange: (requests: GuestRequest[]) => void
  onUnreadCountChange: (count: number) => void
  onNavigate: (page: GuestPortalPage) => void
}) {
  const module = guestPortalModules.find((item) => item.page === page)
  const categoryRequests = useMemo(() => page === 'requests'
    ? requests
    : requests.filter((request) => request.category === page), [page, requests])
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const [sending, setSending] = useState(false)
  const [editingId, setEditingId] = useState('')
  const [editDetails, setEditDetails] = useState('')
  const [doNotDisturb, setDoNotDisturb] = useState(false)
  const [notifications, setNotifications] = useState<GuestNotification[]>([])
  const [announcements, setAnnouncements] = useState<GuestAnnouncement[]>([])
  const [preferences, setPreferences] = useState<Record<string, string>>({})
  const [preferencesLoading, setPreferencesLoading] = useState(false)
  const [requestItems, setRequestItems] = useState<{ name: string; quantity: number }[]>([])
  const [feedbackRatings, setFeedbackRatings] = useState<Record<string, number>>({})
  const [feedbackSubmittingId, setFeedbackSubmittingId] = useState('')
  const [completionConfirmingId, setCompletionConfirmingId] = useState('')

  useEffect(() => {
    if (page === 'profile' && demoMode) {
      try {
        const saved = window.localStorage.getItem('velvet-compass-guest-preferences')
        setPreferences(saved ? JSON.parse(saved) as Record<string, string> : {})
      } catch {
        setError('Saved preview preferences could not be read from this browser.')
      }
    } else if (page === 'profile' && session) {
      const saved = session.user.user_metadata?.guest_preferences
      setPreferences(saved && typeof saved === 'object' && !Array.isArray(saved) ? saved as Record<string, string> : {})
    }
  }, [demoMode, page, session])

  useEffect(() => {
    if (!['overview', 'notifications'].includes(page) || demoMode || !session) return
    let active = true
    const loadNotifications = async () => {
      try {
        const [response, announcementResponse] = await Promise.all([
          fetch('/api/guest/notifications', { headers: signedInHeaders(session) }),
          fetch('/api/guest/announcements', { headers: signedInHeaders(session) }),
        ])
        const result = await response.json() as { notifications?: GuestNotification[]; error?: string }
        const announcementResult = await announcementResponse.json() as { announcements?: GuestAnnouncement[]; error?: string }
        if (!response.ok) throw new Error(result.error || 'Could not load your notifications.')
        if (!announcementResponse.ok) throw new Error(announcementResult.error || 'Could not load hotel announcements.')
        if (active) {
          const nextNotifications = result.notifications ?? []
          setNotifications(nextNotifications)
          setAnnouncements(announcementResult.announcements ?? [])
          onUnreadCountChange(nextNotifications.filter((item) => !item.read_at).length)
        }
      } catch (loadError) {
        if (active) setError(loadError instanceof Error ? loadError.message : 'Could not load your notifications.')
      }
    }
    void loadNotifications()
    const timer = window.setInterval(() => { void loadNotifications() }, 30_000)
    return () => { active = false; window.clearInterval(timer) }
  }, [demoMode, onUnreadCountChange, page, session])

  async function submitRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!module?.department || !module.requestTypes || sending) return
    if (!activeStay?.recordId) {
      setError('A current reservation is required to send this request.')
      return
    }
    const form = event.currentTarget
    const formData = new FormData(form)
    const submitter = (event.nativeEvent as SubmitEvent).submitter
    const urgentAction = formData.get('urgent') === 'on'
      || (submitter instanceof HTMLButtonElement && submitter.name === 'urgent')
    const selectedPriority = String(formData.get('priority') || 'normal')
    const urgency = urgentAction || selectedPriority === 'urgent' || selectedPriority === 'emergency'
    const requestType = urgentAction ? 'Urgent assistance' : String(formData.get('requestType') || '').trim()
    const details = String(formData.get('details') || '').trim()
    const when = String(formData.get('when') || '').trim()
    const requestedFor = when ? new Date(when).toISOString() : null
    const items = requestItems.filter((item) => item.name.trim()).map((item) => ({ name: item.name.trim(), quantity: item.quantity }))
    const photo = formData.get('photo')
    if (!module.requestTypes.includes(requestType)) {
      setError('Choose an option from this service’s request list.')
      return
    }
    const title = `${module.label}: ${requestType}`.slice(0, 160)
    const requestData = {
      requestType,
      when,
      priority: selectedPriority === 'emergency' ? 'emergency' : urgency ? 'urgent' : selectedPriority,
      dietaryNeeds: String(formData.get('dietaryNeeds') || '').trim(),
      pickupLocation: String(formData.get('pickupLocation') || '').trim(),
      guestCount: String(formData.get('guestCount') || '').trim(),
      rating: String(formData.get('rating') || '').trim(),
      doNotDisturb: String(requestType === 'Do Not Disturb'),
      urgent: String(urgency),
    }
    setSending(true)
    setError('')
    setNotice('')
    try {
      if (demoMode) {
        const demoRequest: GuestRequest = {
          id: `demo-${Date.now()}`,
          reference_number: `${requestReferencePrefixes[page] || 'GS'}-${new Date().toISOString().slice(0, 10).replaceAll('-', '')}-${String(requests.length + 1).padStart(4, '0')}`,
          reservation_id: activeStay.recordId,
          booking_id: activeStay.recordId,
          guest_id: session?.user.id,
          room_number: activeStay.room,
          property_id: activeStay.hotelId,
          hotel_id: activeStay.hotelId,
          title,
          department: module.department,
          assigned_department: module.department,
          assigned_employee_id: null,
          assigned_to: null,
          status: 'new',
          category: page,
          sub_category: requestType,
          details,
          request_data: requestData,
          items,
          attachments: [],
          priority: requestData.priority,
          requested_for: requestedFor || 'ASAP',
          sla_due_at: new Date(Date.now() + (requestSlaMinutes[requestData.priority] || requestSlaMinutes.normal) * 60_000).toISOString(),
          created_at: new Date().toISOString(),
          acknowledged_at: null,
          started_at: null,
          completed_at: null,
          closed_at: null,
          guest_rating: null,
          guest_feedback: null,
          charge_amount: null,
          charge_currency: activeStay.currency || 'NGN',
          charge_posted_to_folio: false,
        }
        onRequestsChange([demoRequest, ...requests])
        setNotice('Added to this local preview. The hotel team will not receive demo requests.')
        form.reset()
        setDoNotDisturb(false)
        setRequestItems([])
        return
      }
      if (!session?.access_token) throw new Error('Sign in again before sending a guest request.')

      const attachmentPaths: string[] = []
      if (photo instanceof File && photo.size > 0) {
        if (page !== 'maintenance') throw new Error('Photo attachments are available for maintenance requests.')
        if (!['image/jpeg', 'image/png', 'image/webp'].includes(photo.type) || photo.size > 10 * 1024 * 1024) {
          throw new Error('Choose a JPG, PNG, or WebP photo under 10 MB.')
        }
        if (!supabase) throw new Error('Secure photo uploads are not configured.')
        const path = `${session.user.id}/${activeStay.recordId}/${crypto.randomUUID()}`
        const { error: uploadError } = await supabase.storage.from('guest-request-attachments')
          .upload(path, photo, { contentType: photo.type, upsert: false })
        if (uploadError) throw new Error(`The photo could not be uploaded: ${uploadError.message}`)
        attachmentPaths.push(path)
      }
      const response = await fetch('/api/guest/requests', {
        method: 'POST',
        headers: { ...signedInHeaders(session), 'Content-Type': 'application/json' },
        body: JSON.stringify({
          reservationId: activeStay.recordId,
          department: module.department,
          category: page,
          title,
          details,
          requestData,
          items,
          requestedFor,
          requestedForAsap: !requestedFor,
          attachmentPaths,
          priority: requestData.priority,
        }),
      })
      const result = await response.json() as { request?: GuestRequest; error?: string }
      if (!response.ok || !result.request) {
        if (attachmentPaths.length && supabase) await supabase.storage.from('guest-request-attachments').remove(attachmentPaths)
        throw new Error(result.error || 'Your request could not be sent.')
      }
      onRequestsChange([result.request, ...requests])
      setNotice(result.request.guest_routing_message || 'Your request has been sent to the correct hotel team.')
      form.reset()
      setDoNotDisturb(false)
      setRequestItems([])
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'Your request could not be sent.')
    } finally {
      setSending(false)
    }
  }

  async function submitRequestFeedback(event: FormEvent<HTMLFormElement>, request: GuestRequest) {
    event.preventDefault()
    if (!['completed', 'confirmed_by_guest', 'closed'].includes(request.status) || request.guest_rating || feedbackSubmittingId) return
    const formData = new FormData(event.currentTarget)
    const rating = feedbackRatings[request.id] ?? 5
    const feedback = String(formData.get('feedback') || '').trim()
    setFeedbackSubmittingId(request.id)
    setError('')
    try {
      if (demoMode) {
        onRequestsChange(requests.map((item) => item.id === request.id
          ? { ...item, guest_rating: rating, guest_feedback: feedback || null }
          : item))
      } else {
        if (!session?.access_token) throw new Error('Sign in again before sending request feedback.')
        const response = await fetch(`/api/guest/requests/${encodeURIComponent(request.id)}`, {
          method: 'PATCH',
          headers: { ...signedInHeaders(session), 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'feedback', rating, feedback }),
        })
        const result = await response.json() as { request?: GuestRequest; error?: string }
        if (!response.ok || !result.request) throw new Error(result.error || 'Your feedback could not be saved.')
        onRequestsChange(requests.map((item) => item.id === request.id ? result.request! : item))
      }
      setNotice('Thank you. Your feedback has been saved for the hotel team.')
    } catch (feedbackError) {
      setError(feedbackError instanceof Error ? feedbackError.message : 'Your feedback could not be saved.')
    } finally {
      setFeedbackSubmittingId('')
    }
  }

  async function confirmRequestCompletion(request: GuestRequest) {
    if (request.status !== 'completed' || completionConfirmingId) return
    setCompletionConfirmingId(request.id)
    setError('')
    setNotice('')
    try {
      if (demoMode) {
        onRequestsChange(requests.map((item) => item.id === request.id
          ? { ...item, status: 'confirmed_by_guest', confirmed_at: new Date().toISOString() }
          : item))
      } else {
        if (!session?.access_token) throw new Error('Sign in again before confirming this service.')
        const response = await fetch(`/api/guest/requests/${encodeURIComponent(request.id)}`, {
          method: 'PATCH',
          headers: { ...signedInHeaders(session), 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'confirm_completion' }),
        })
        const result = await response.json() as { request?: GuestRequest; error?: string }
        if (!response.ok || !result.request) throw new Error(result.error || 'Your confirmation could not be saved.')
        onRequestsChange(requests.map((item) => item.id === request.id ? result.request! : item))
      }
      setNotice('Thank you. The hotel has been notified that this service is complete.')
    } catch (confirmError) {
      setError(confirmError instanceof Error ? confirmError.message : 'Your confirmation could not be saved.')
    } finally {
      setCompletionConfirmingId('')
    }
  }

  async function updateRequest(request: GuestRequest, action: 'edit' | 'cancel') {
    if (action === 'edit' ? !isUnassigned(request) : !canGuestCancel(request)) return
    setError('')
    setNotice('')
    try {
      if (demoMode) {
        onRequestsChange(action === 'cancel'
          ? requests.map((item) => item.id === request.id ? { ...item, status: 'cancelled' } : item)
          : requests.map((item) => item.id === request.id ? { ...item, details: editDetails } : item))
      } else {
        if (!session?.access_token) throw new Error('Sign in again to manage your request.')
        const response = await fetch(`/api/guest/requests/${encodeURIComponent(request.id)}`, {
          method: action === 'cancel' ? 'DELETE' : 'PATCH',
          headers: { ...signedInHeaders(session), ...(action === 'edit' ? { 'Content-Type': 'application/json' } : {}) },
          ...(action === 'edit' ? { body: JSON.stringify({ details: editDetails }) } : {}),
        })
        const result = await response.json() as { request?: GuestRequest; error?: string }
        if (!response.ok || !result.request) throw new Error(result.error || 'Your request could not be updated.')
        onRequestsChange(requests.map((item) => item.id === request.id ? result.request! : item))
      }
      setEditingId('')
      setNotice(action === 'cancel' ? 'Request cancelled.' : 'Request details updated.')
    } catch (updateError) {
      setError(updateError instanceof Error ? updateError.message : 'Your request could not be updated.')
    }
  }

  async function savePreferences(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (preferencesLoading) return
    const form = new FormData(event.currentTarget)
    const next = Object.fromEntries(['language', 'pillowType', 'dietaryNeeds', 'communicationChannel']
      .map((key) => [key, String(form.get(key) || '').trim()]))
    if (demoMode) {
      try {
        window.localStorage.setItem('velvet-compass-guest-preferences', JSON.stringify(next))
        setPreferences(next)
        setNotice('Your preferences are saved in this local browser preview.')
        setError('')
      } catch {
        setError('Your preferences could not be saved in this browser.')
      }
      return
    }
    if (!session || !supabase) {
      setError('Sign in to save your guest preferences.')
      return
    }
    setPreferencesLoading(true)
    setError('')
    setNotice('')
    try {
      const { error: saveError } = await supabase.auth.updateUser({
        data: { guest_preferences: next },
      })
      if (saveError) throw saveError
      setPreferences(next)
      setNotice('Your preferences are saved to your guest account.')
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Your preferences could not be saved.')
    } finally {
      setPreferencesLoading(false)
    }
  }

  async function markNotificationsRead() {
    if (!session || demoMode) return
    setError('')
    try {
      const response = await fetch('/api/guest/notifications', {
        method: 'PATCH',
        headers: { ...signedInHeaders(session), 'Content-Type': 'application/json' },
        body: JSON.stringify({ markAllRead: true }),
      })
      const result = await response.json() as { error?: string }
      if (!response.ok) throw new Error(result.error || 'Could not mark notifications as read.')
      setNotifications((current) => current.map((item) => ({ ...item, read_at: item.read_at || new Date().toISOString() })))
      onUnreadCountChange(0)
    } catch (readError) {
      setError(readError instanceof Error ? readError.message : 'Could not mark notifications as read.')
    }
  }

  async function downloadReceipt(stay: Reservation) {
    let logoUrl = ''
    let pdfUrl = ''
    try {
      const response = await fetch('/brand/velvet-compass-dark.svg')
      if (!response.ok) throw new Error('The hotel logo could not be loaded.')
      const logoImage = new Image()
      logoUrl = URL.createObjectURL(await response.blob())
      logoImage.src = logoUrl
      await logoImage.decode()
      const canvas = document.createElement('canvas')
      canvas.width = 1280
      canvas.height = 323
      const context = canvas.getContext('2d')
      if (!context) throw new Error('Your browser could not prepare the receipt logo.')
      context.fillStyle = '#173b2f'
      context.fillRect(0, 0, canvas.width, canvas.height)
      context.drawImage(logoImage, 0, 0, canvas.width, canvas.height)
      const encodedLogo = canvas.toDataURL('image/jpeg', 0.94).split(',')[1]
      const logoJpeg = Uint8Array.from(window.atob(encodedLogo), (character) => character.charCodeAt(0))
      const contents = createGuestReceiptPdf({
        hotelName: stay.hotelName || 'Hotel',
        confirmation: stay.id,
        room: stay.room,
        stay: stay.dates,
        amount: stay.amount,
        currency: stay.currency || 'NGN',
        status: stay.status,
      }, logoJpeg)
      pdfUrl = URL.createObjectURL(new Blob([contents], { type: 'application/pdf' }))
      const link = document.createElement('a')
      link.href = pdfUrl
      link.download = `velvet-compass-receipt-${stay.id.replace(/[^a-z0-9-]/gi, '-')}.pdf`
      link.click()
    } catch (downloadError) {
      setError(downloadError instanceof Error ? downloadError.message : 'Your receipt could not be downloaded.')
    } finally {
      if (logoUrl) URL.revokeObjectURL(logoUrl)
      if (pdfUrl) window.setTimeout(() => URL.revokeObjectURL(pdfUrl), 1000)
    }
  }

  const openCount = requests.filter(isOpen).length
  const title = module?.label ?? 'Guest services'
  const canCreateRequest = Boolean(module?.department && module.requestTypes)
  const fieldHint = requestFieldHints[page]
  const profileName = session?.user.user_metadata?.full_name
  const firstName = (typeof profileName === 'string' ? profileName : undefined)?.split(' ')[0]
    || activeStay?.guest?.split(' ')[0]
    || 'there'
  const quickActions = [
    { page: 'housekeeping' as const, label: 'Room & housekeeping', description: 'Fresh towels, room refresh and more.', icon: House },
    { page: 'dining' as const, label: 'Dining', description: 'Room service, tables and special meals.', icon: Sparkles },
    { page: 'concierge' as const, label: 'Getting around', description: 'Transfers, taxis and local plans.', icon: CarFront },
    { page: 'spa' as const, label: 'Spa & wellness', description: 'Treatments, classes and facilities.', icon: Flower2 },
    { page: 'messages' as const, label: 'Message the team', description: 'Talk privately with the right team.', icon: MessageCircle },
    { page: 'help' as const, label: 'Help & urgent support', description: 'Hotel assistance when you need it.', icon: ShieldAlert },
  ]

  return <section className={`guest-module-page${page === 'overview' ? ' guest-module-page-overview' : ''}`}>
    {page !== 'overview' && <header className="guest-module-intro">
      <span className="guest-page-kicker">{page === 'help' ? 'HERE WHEN YOU NEED US' : 'PERSONAL HOTEL SERVICES'}</span>
      <h2>{title}</h2>
      <p>{page === 'billing'
        ? 'Review your reservation totals and request billing assistance. Final folio line items are provided by the hotel.'
        : page === 'help'
          ? 'For an immediate life-threatening emergency, contact local emergency services first. Urgent requests are flagged for hotel staff.'
          : 'Send a request to the right hotel team and follow its status here.'}</p>
    </header>}

    {page === 'overview' && <>
      <section className="guest-overview-hero">
        <div className="guest-overview-copy">
          <span className="guest-overview-eyebrow"><Sparkles size={13} /> YOUR PERSONAL STAY DESK</span>
          <h2>{activeStay ? `Welcome, ${firstName}.` : `Good to see you, ${firstName}.`}</h2>
          <p>{activeStay ? 'Your hotel team and everything you need for a smoother stay are right here.' : 'Your reservations, preferences and hotel updates are all in one calm place.'}</p>
          {activeStay
            ? <div className="guest-overview-stayline"><span className="guest-overview-live-dot" /> Checked in <i /> {activeStay.hotelName} <i /> {activeStay.room}</div>
            : <div className="guest-overview-stayline"><CalendarDays size={14} /> No active stay right now</div>}
          <div className="guest-overview-actions">
            {activeStay && <button className="guest-overview-primary" type="button" onClick={() => onNavigate('stay')}>View my stay <ArrowRight size={15} /></button>}
            <button className="guest-overview-secondary" type="button" onClick={() => onNavigate(activeStay ? 'services' : 'reservations')}>{activeStay ? 'Make a request' : 'View reservations'} <ArrowRight size={15} /></button>
          </div>
        </div>
        <div className="guest-overview-compass" aria-hidden="true"><span><BedDouble size={31} /></span><i /><i /><i /><i /></div>
        <div className="guest-overview-stats" aria-label="Your account at a glance">
          <span><strong>{openCount}</strong><small>open requests</small></span>
          <span><strong>{reservations.length}</strong><small>reservations</small></span>
        </div>
      </section>

      <section className="guest-overview-section">
        <div className="guest-overview-section-heading"><div><span className="guest-page-kicker">A LITTLE HELP, RIGHT AWAY</span><h3>What can we help with?</h3></div><button type="button" onClick={() => onNavigate('services')}>All services <ArrowRight size={14} /></button></div>
        <div className="guest-overview-actions-grid">
          {quickActions.map(({ page: targetPage, label, description, icon: Icon }) => <button className="guest-overview-action-card" key={targetPage} type="button" onClick={() => onNavigate(targetPage)}>
            <span className={`guest-overview-action-icon guest-overview-action-icon-${targetPage}`}><Icon size={18} /></span>
            <span><strong>{label}</strong><small>{description}</small></span>
            <ArrowRight size={15} />
          </button>)}
        </div>
      </section>

      <section className="guest-overview-section guest-overview-requests">
        <div className="guest-overview-section-heading"><div><span className="guest-page-kicker">WE’RE ON IT</span><h3>Recent requests</h3></div><button type="button" onClick={() => onNavigate('requests')}>View all <ArrowRight size={14} /></button></div>
        {requestsLoading && !requests.length
          ? <p className="guest-overview-empty" role="status">Loading your requests…</p>
          : requests.length
            ? requests.slice(0, 3).map((request) => <article className="guest-overview-request" key={request.id}><span className={`guest-module-status status-${request.status.toLowerCase().replaceAll('_', '-')}`}>{guestRequestStatusLabel(request.status)}</span><strong>{request.title}</strong><small>{request.created_at ? new Date(request.created_at).toLocaleDateString() : 'Just now'}</small></article>)
            : <p className="guest-overview-empty">No requests yet. Choose a service above whenever you need a hand.</p>}
      </section>
    </>}

    {page === 'stay' && activeStay && <section className="guest-module-card guest-module-stay">
      <div><BedDouble size={20} /><span><small>CHECKED-IN ROOM</small><strong>{activeStay.room} · {activeStay.hotelName}</strong></span></div>
      <div><CalendarDays size={20} /><span><small>CHECK-IN / CHECK-OUT</small><strong>{activeStay.dates}</strong><small>Check-in: {activeStay.checkInTime?.slice(0, 5) || 'Hotel confirmation'} · Check-out: {activeStay.checkoutTime?.slice(0, 5) || '11:00'} hotel local time</small></span></div>
      <p>Need to extend your stay, arrange an early arrival, or request a later checkout? Send a request below. Changes are not confirmed until the front desk approves them.</p>
    </section>}

    {page === 'billing' && <section className="guest-module-card guest-billing-list">
      <h3>Reservation totals</h3>
      {reservations.length ? reservations.map((stay) => <article key={stay.recordId ?? stay.id}>
        <div><strong>{stay.hotelName}</strong><small>{stay.id} · {stay.dates} · {stay.status}</small></div>
        <strong>{new Intl.NumberFormat('en', { style: 'currency', currency: stay.currency || 'NGN' }).format(stay.amount)}</strong>
        <button type="button" className="guest-module-secondary" onClick={() => downloadReceipt(stay)}>Download receipt</button>
      </article>) : <p>No reservation totals are available yet.</p>}
      <p className="guest-module-note">Pending room, dining, tax, and incidental charges are not available in the current hotel folio system. Ask Accounts for a live itemized folio before relying on a final balance.</p>
    </section>}

    {page === 'profile' && <form className="guest-module-form guest-preferences-form" onSubmit={savePreferences}>
      <h3>Saved preferences for future stays</h3>
      <label>Preferred language<input name="language" maxLength={60} value={preferences.language ?? ''} onChange={(event) => setPreferences((current) => ({ ...current, language: event.currentTarget.value }))} placeholder="e.g. English" /></label>
      <label>Pillow preference<input name="pillowType" maxLength={80} value={preferences.pillowType ?? ''} onChange={(event) => setPreferences((current) => ({ ...current, pillowType: event.currentTarget.value }))} placeholder="e.g. Firm or feather-free" /></label>
      <label>Dietary needs<textarea name="dietaryNeeds" maxLength={500} value={preferences.dietaryNeeds ?? ''} onChange={(event) => setPreferences((current) => ({ ...current, dietaryNeeds: event.currentTarget.value }))} placeholder="Share only the information needed to support your stay." /></label>
      <label>Preferred communication<select name="communicationChannel" value={preferences.communicationChannel ?? ''} onChange={(event) => setPreferences((current) => ({ ...current, communicationChannel: event.currentTarget.value }))}><option value="">Choose a channel</option><option>Email</option><option>In-app message</option><option>Phone</option></select></label>
      <button className="button button-primary" disabled={preferencesLoading}>{preferencesLoading ? 'Saving…' : 'Save preferences'}</button>
    </form>}

    {(page === 'notifications' || page === 'overview') && <section className="guest-module-card guest-notification-list">
      <div className="guest-module-card-heading"><h3>{page === 'overview' ? 'Latest hotel updates' : 'Stay updates and announcements'}</h3>{page === 'notifications' ? <button type="button" className="guest-module-secondary" onClick={() => void markNotificationsRead()} disabled={demoMode || !notifications.some((item) => !item.read_at)}>Mark all read</button> : <button type="button" className="guest-module-secondary" onClick={() => onNavigate('notifications')}>View all</button>}</div>
      {demoMode ? <p>Preview notifications appear after a hotel team updates a request.</p>
        : notifications.length ? notifications.slice(0, page === 'overview' ? 3 : notifications.length).map((item) => <article key={item.id} className={!item.read_at ? 'is-unread' : ''}><Bell size={16} /><span><strong>{item.title}</strong><small>{item.body}</small><time>{new Date(item.created_at).toLocaleString()}</time></span></article>)
          : <p>No hotel updates yet. Request status changes and staff replies will appear here.</p>}
    </section>}
    {(page === 'notifications' || page === 'overview') && <section className="guest-module-card guest-announcement-list">
      <h3>Hotel announcements and offers</h3>
      {announcements.length ? announcements.slice(0, page === 'overview' ? 2 : announcements.length).map((item) => <a href={`/news/${encodeURIComponent(item.slug)}?property=${encodeURIComponent(item.hotelSlug)}`} key={item.id}><span><strong>{item.title}</strong><small>{item.hotelName} · {item.category} · {new Date(item.published_at).toLocaleDateString()}</small><p>{item.excerpt}</p></span><Bell size={15} /></a>)
        : <p>No current announcements from your hotels.</p>}
    </section>}

    {page === 'help' && <section className="guest-module-card guest-emergency-note">
      <ShieldAlert size={20} /><span><strong>Immediate assistance</strong><small>This sends a high-priority request to your hotel’s Security team; it does not contact public emergency services. Call your local emergency number for immediate danger.</small></span>
    </section>}

    {canCreateRequest && <form className="guest-module-form" onSubmit={submitRequest}>
      <h3>{page === 'billing' ? 'Ask Accounts for help' : page === 'help' ? 'Contact hotel assistance' : 'Make a request'}</h3>
      {!activeStay && <p className="guest-module-note">Requests are available during an active checked-in stay.</p>}
      <label>What do you need?
        <select name="requestType" required defaultValue={page === 'help' ? 'Urgent assistance' : ''} onChange={(event) => setDoNotDisturb(event.currentTarget.value === 'Do Not Disturb')}>
          <option value="" disabled>Choose a request</option>
          {module?.requestTypes?.map((option) => <option key={option} value={option}>{option}</option>)}
        </select>
      </label>
      {fieldHint && <label>{fieldHint.label}<input name="when" type="datetime-local" min={new Date().toISOString().slice(0, 16)} /></label>}
      {(page === 'dining' || page === 'spa' || page === 'events' || page === 'concierge') && <label>Number of guests<input name="guestCount" type="number" min="1" max="30" inputMode="numeric" /></label>}
      {(page === 'dining' || page === 'profile') && <label>Dietary preferences or allergies<textarea name="dietaryNeeds" maxLength={500} placeholder="Please share only what the team needs to know." /></label>}
      {page === 'feedback' && <label>Rate your service<select name="rating" defaultValue="5"><option value="5">5 — Excellent</option><option value="4">4 — Very good</option><option value="3">3 — Good</option><option value="2">2 — Needs improvement</option><option value="1">1 — Poor</option></select></label>}
      {page === 'housekeeping' && <label className="guest-dnd-toggle"><input type="checkbox" checked={doNotDisturb} onChange={(event) => {
        const enabled = event.currentTarget.checked
        setDoNotDisturb(enabled)
        const requestType = event.currentTarget.form?.querySelector<HTMLSelectElement>('select[name="requestType"]')
        if (requestType) requestType.value = enabled ? 'Do Not Disturb' : 'Make Up Room'
      }} /><span>Do Not Disturb / Make Up Room</span><small>Choose whether you would like the room left undisturbed or refreshed.</small></label>}
      {(page === 'concierge' || page === 'front-desk') && <label>Pickup or delivery location<input name="pickupLocation" maxLength={120} placeholder="e.g. hotel lobby" /></label>}
      {page === 'maintenance' && <label>Attach a photo (JPG, PNG or WebP, up to 10 MB)<input name="photo" type="file" accept="image/jpeg,image/png,image/webp" /></label>}
      <fieldset className="guest-request-items">
        <legend>Items and quantities <small>Optional</small></legend>
        {requestItems.map((item, index) => <div className="guest-request-item-row" key={index}>
          <label>Item<input value={item.name} maxLength={120} placeholder="e.g. extra towels" onChange={(event) => setRequestItems((current) => current.map((entry, itemIndex) => itemIndex === index ? { ...entry, name: event.currentTarget.value } : entry))} /></label>
          <label>Quantity<input type="number" min="1" max="99" value={item.quantity} onChange={(event) => setRequestItems((current) => current.map((entry, itemIndex) => itemIndex === index ? { ...entry, quantity: Math.max(1, Math.min(99, Number(event.currentTarget.value) || 1)) } : entry))} /></label>
          <button type="button" aria-label={`Remove item ${index + 1}`} onClick={() => setRequestItems((current) => current.filter((_, itemIndex) => itemIndex !== index))}>Remove</button>
        </div>)}
        {requestItems.length < 20 && <button className="guest-module-secondary" type="button" onClick={() => setRequestItems((current) => [...current, { name: '', quantity: 1 }])}>Add an item</button>}
      </fieldset>
      <label>Details<textarea name="details" maxLength={2000} placeholder="Add helpful details, preferred arrangements, or item quantities." /></label>
      <label>Priority<select name="priority" defaultValue="normal">
        <option value="low">Low</option><option value="normal">Normal</option><option value="high">High</option>
        {page === 'help' && <><option value="urgent">Urgent</option><option value="emergency">Emergency</option></>}
      </select></label>
      <p className="guest-module-note">{page === 'help' ? 'Urgent requests are flagged for the hotel team but do not replace emergency services.' : 'The hotel team will confirm availability, timing, and any additional charges before providing chargeable services.'}</p>
      {page === 'help' && <button className="guest-urgent-button" type="submit" name="urgent" value="true" disabled={sending || !activeStay?.recordId}><ShieldAlert size={16} /> {sending ? 'Sending urgent request…' : 'Get urgent assistance now'}</button>}
      <button className="button button-primary" type="submit" disabled={sending || !activeStay?.recordId}>{sending ? 'Sending…' : 'Send request'}</button>
    </form>}

    {page === 'reservations' && <section className="guest-module-card guest-billing-list">
      <h3>Your reservations</h3>
      {reservations.length ? reservations.map((stay) => <article key={stay.recordId ?? stay.id}><div><strong>{stay.hotelName}</strong><small>{stay.room} · {stay.dates} · Confirmation {stay.id}</small></div><strong>{stay.status}</strong><button type="button" className="guest-module-secondary" onClick={() => downloadReceipt(stay)}>Download receipt</button></article>) : <p>No reservations linked to this account yet.</p>}
    </section>}

    {(module?.requestTypes || page === 'requests') && <section className="guest-module-card guest-module-history">
      <div className="guest-module-card-heading"><h3>{page === 'requests' ? 'All requests' : `My ${title.toLowerCase()} requests`}</h3><span>{categoryRequests.length}</span></div>
      {requestsLoading && !categoryRequests.length ? <p role="status">Loading your requests…</p>
        : categoryRequests.length ? categoryRequests.map((request) => <article className="guest-module-request" key={request.id}>
        <span className={`guest-module-status status-${request.status.toLowerCase().replaceAll('_', '-')}`}>{guestRequestStatusLabel(request.status)}</span>
        <div><strong>{request.title}</strong><small>{request.reference_number ? `Reference ${request.reference_number} · ` : ''}{reservations.find((stay) => stay.recordId === request.booking_id)?.hotelName ? `${reservations.find((stay) => stay.recordId === request.booking_id)?.hotelName} · ` : ''}{request.department.replaceAll('_', ' ')} · {request.board_name ? `${request.board_name} · ` : ''}{request.room_number ? `Room ${request.room_number} · ` : ''}{request.created_at ? new Date(request.created_at).toLocaleString() : 'Just now'}</small>
          {request.guest_routing_message && <p className="guest-request-routing-message">{request.guest_routing_message}</p>}
          {request.approval_required && !request.guest_routing_message && <p className="guest-request-routing-message">This request needs hotel approval before it can be confirmed.</p>}
          {editingId === request.id
            ? <div className="guest-module-edit"><textarea value={editDetails} onChange={(event) => setEditDetails(event.currentTarget.value)} maxLength={2000} /><button type="button" onClick={() => void updateRequest(request, 'edit')}>Save</button><button type="button" onClick={() => setEditingId('')}>Discard</button></div>
            : request.details && <p>{request.details}</p>}
          {request.items?.length ? <ul className="guest-request-item-list">{request.items.map((item, index) => <li key={`${item.name}-${index}`}>{item.name} <span>× {item.quantity}</span></li>)}</ul> : null}
          <div className="guest-request-meta-grid">
            {request.sub_category && <span><small>REQUEST TYPE</small><strong>{request.sub_category}</strong></span>}
            <span><small>PRIORITY</small><strong>{request.priority || 'normal'}</strong></span>
            <span><small>REQUESTED FOR</small><strong>{request.requested_for && request.requested_for !== 'ASAP' ? new Date(request.requested_for).toLocaleString() : 'ASAP'}</strong></span>
            {request.sla_due_at && <span><small>RESPONSE TARGET</small><strong>{new Date(request.sla_due_at).toLocaleString()}</strong></span>}
          </div>
          {guestRequestTimeline(request).length > 0 && <ol className="guest-request-timeline" aria-label="Request progress">
            {guestRequestTimeline(request).map((event) => <li key={`${event.label}-${event.at}`}><strong>{event.label}</strong><time>{new Date(event.at).toLocaleString()}</time></li>)}
          </ol>}
          {request.hold_reason && request.status === 'on_hold' && <p className="guest-request-routing-message">On hold: {request.hold_reason}</p>}
          {request.escalation_reason && request.status === 'escalated' && <p className="guest-request-routing-message">Escalated for priority attention: {request.escalation_reason}</p>}
          {request.reschedule_reason && <p className="guest-request-routing-message">Rescheduled: {request.reschedule_reason}</p>}
          {request.rejection_reason && <p className="guest-request-routing-message">The hotel cannot fulfil this request: {request.rejection_reason}{request.alternative_offer ? ` Alternative offered: ${request.alternative_offer}` : ''}</p>}
          {request.cancellation_reason && <p className="guest-request-routing-message">{request.cancellation_reason}</p>}
          {request.attachments?.length ? <div className="guest-request-attachments">{request.attachments.map((url, index) => <a href={url} target="_blank" rel="noreferrer" key={url}>View attachment {index + 1}</a>)}</div> : null}
          {request.charge_amount !== undefined && request.charge_amount !== null && <p className="guest-request-charge">
            Charge: {new Intl.NumberFormat('en', { style: 'currency', currency: request.charge_currency || 'NGN' }).format(Number(request.charge_amount))}
            {request.charge_posted_to_folio ? ' · Posted to your folio' : ' · Not yet posted to your folio'}
          </p>}
          {request.guest_rating && <p className="guest-request-feedback-receipt">Your rating: {request.guest_rating}/5{request.guest_feedback ? ` · ${request.guest_feedback}` : ''}</p>}
          {request.status === 'completed' && <button type="button" className="guest-module-secondary" onClick={() => void confirmRequestCompletion(request)} disabled={completionConfirmingId === request.id}>{completionConfirmingId === request.id ? 'Confirming…' : 'Confirm service completed'}</button>}
          {['completed', 'confirmed_by_guest', 'closed'].includes(request.status) && !request.guest_rating && <form className="guest-request-feedback" onSubmit={(event) => void submitRequestFeedback(event, request)}>
            <label>Rate this request<select value={feedbackRatings[request.id] ?? 5} onChange={(event) => setFeedbackRatings((current) => ({ ...current, [request.id]: Number(event.currentTarget.value) }))}><option value="5">5 — Excellent</option><option value="4">4 — Very good</option><option value="3">3 — Good</option><option value="2">2 — Needs improvement</option><option value="1">1 — Poor</option></select></label>
            <label>Optional feedback<textarea name="feedback" maxLength={1000} placeholder="Tell us how we did." /></label>
            <button type="submit" className="guest-module-secondary" disabled={feedbackSubmittingId === request.id}>{feedbackSubmittingId === request.id ? 'Saving…' : 'Send feedback'}</button>
          </form>}
        </div>
        {isUnassigned(request) && <div className="guest-module-request-actions">
          <button type="button" onClick={() => { setEditingId(request.id); setEditDetails(request.details ?? '') }}>Edit</button>
        </div>}
        {canGuestCancel(request) && <div className="guest-module-request-actions">
          <button type="button" onClick={() => void updateRequest(request, 'cancel')}>Cancel request</button>
        </div>}
      </article>) : <p>No requests in this category yet.</p>}
    </section>}

    {requestsError && <p className="guest-module-message is-error" role="alert">{requestsError}</p>}
    {error && <p className="guest-module-message is-error" role="alert">{error}</p>}
    {notice && <p className="guest-module-message" role="status"><Check size={15} />{notice}</p>}
  </section>
}
