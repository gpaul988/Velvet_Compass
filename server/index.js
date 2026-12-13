import { createServer } from 'node:http'
import { readFileSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { createClient } from '@supabase/supabase-js'
import WebSocket from 'ws'

const serverDirectory = dirname(fileURLToPath(import.meta.url))
const projectDirectory = resolve(serverDirectory, '..')
const MAX_BODY_BYTES = 16 * 1024
const RATE_LIMIT_WINDOW_MS = 60_000
const RATE_LIMIT_MAX_REQUESTS = 8
const previewRooms = [
  { slug: 'garden-room', name: 'The Garden Room', detail: 'A softer landing · 2 guests · 34 m²', price: 'From ₦185,000 / night', image: 'public-room-one', description: 'A calm, light-filled retreat with considered details and a private view of the garden.', features: ['34 m²', 'Up to 2 guests', 'King bed', 'Garden view'], maxGuests: 2, baseRate: 185000 },
  { slug: 'terrace-suite', name: 'The Terrace Suite', detail: 'Room to linger · 2 guests · 58 m²', price: 'From ₦320,000 / night', image: 'public-room-two', description: 'A generous suite with a private terrace, made for slow mornings and unhurried evenings.', features: ['58 m²', 'Up to 2 guests', 'King bed', 'Private terrace'], maxGuests: 2, baseRate: 320000 },
  { slug: 'velvet-residence', name: 'The Velvet Residence', detail: 'A world of your own · 4 guests · 92 m²', price: 'From ₦540,000 / night', image: 'public-room-three', description: 'A spacious private residence with room to gather, unwind, and make the stay your own.', features: ['92 m²', 'Up to 4 guests', 'Two bedrooms', 'Separate living area'], maxGuests: 4, baseRate: 540000 },
]

const publicPages = [
  { label: 'About', path: '/about' },
  { label: 'Rooms & Suites', path: '/rooms' },
  { label: 'Plan your stay', path: '/booking' },
  { label: 'The Experience', path: '/experience' },
  { label: 'Restaurant', path: '/restaurant' },
  { label: 'Spa & Wellness', path: '/spa' },
  { label: 'Gallery', path: '/gallery' },
  { label: 'Services', path: '/services' },
  { label: 'Facilities', path: '/facilities' },
  { label: 'Careers', path: '/careers' },
  { label: 'FAQs', path: '/faqs' },
  { label: 'Guest stories', path: '/testimonials' },
  { label: 'Journal', path: '/news' },
  { label: 'Location', path: '/location' },
  { label: 'Contact', path: '/contact' },
  { label: 'Guest information', path: '/guest-information' },
  { label: 'Privacy', path: '/privacy' },
]

const publicEditorialPages = {
  services: {
    eyebrow: 'THOUGHTFUL FROM THE FIRST HELLO',
    title: 'Service, shaped around you.',
    accent: 'around you.',
    intro: 'A stay should feel easy to navigate. Explore the ways our team is here to help, with service details confirmed directly by the hotel before your visit.',
    sections: [
      { title: 'A considered welcome', body: 'Our team is here to help you settle in and find your rhythm. Share arrival needs or special requests with us ahead of time so the hotel can confirm what is available.' },
      { title: 'Support throughout your stay', body: 'Guests with an active, verified reservation can use the secure guest dashboard to contact hotel departments during their stay. Access closes at the scheduled checkout time.' },
    ],
    cards: [
      { title: 'Before you arrive', description: 'Ask about arrival arrangements, accessibility needs, or a detail that would make your stay more comfortable.', link: '/contact', action: 'Plan ahead' },
      { title: 'While you are here', description: 'Reach the appropriate hotel team from your verified guest dashboard while your stay is active.', link: '/guest-information', action: 'Guest information' },
      { title: 'A table or treatment', description: 'Ask the hotel to confirm current dining and wellness services, schedules, and availability.', link: '/contact', action: 'Make an enquiry' },
    ],
  },
  facilities: {
    eyebrow: 'SPACES TO MAKE YOUR OWN',
    title: 'A little room to unwind.',
    accent: 'to unwind.',
    intro: 'Discover the spaces envisioned for a more considered stay. Contact the hotel to confirm which facilities are open, their hours, and any access requirements.',
    sections: [
      { title: 'Dining & gathering', body: 'Restaurant and bar information, menus, operating hours, and reservations are not yet confirmed for this preview. Please check with the hotel before making plans.' },
      { title: 'Wellness & quiet', body: 'Spa and wellness offerings, treatments, opening hours, and appointment availability are awaiting confirmation by the hotel.' },
    ],
    cards: [
      { title: 'Restaurant & bar', description: 'Menus, service hours, and table availability must be confirmed with the hotel.', link: '/restaurant', action: 'Explore dining' },
      { title: 'Spa & wellness', description: 'Ask the hotel about current wellness services, treatments, and appointment times.', link: '/spa', action: 'Explore wellness' },
      { title: 'Rooms & suites', description: 'Find a private space to pause, with room details and rates confirmed at enquiry.', link: '/rooms', action: 'View rooms' },
    ],
  },
  careers: {
    eyebrow: 'MAKE HOSPITALITY FEEL DIFFERENT',
    title: 'Bring your care to work.',
    accent: 'care to work.',
    intro: 'We believe the best stays begin with people who take pride in the details. This page is where verified openings at The Velvet House will be shared.',
    sections: [
      { title: 'Work with us', body: 'There are no published vacancies at this time. We do not collect CVs or personal employment information through this preview.' },
      { title: 'Stay in touch', body: 'For a general careers enquiry, contact the hotel team. They can let you know whether applications are being accepted and how to apply.' },
    ],
    cards: [],
    empty: { title: 'No open roles right now', description: 'When the hotel is hiring, current positions and application instructions will appear here. For a general enquiry, contact the hotel.' },
  },
  faqs: {
    eyebrow: 'A FEW HELPFUL DETAILS',
    title: 'Good to know, before you go.',
    accent: 'before you go.',
    intro: 'Clear answers make planning easier. Where hotel-specific details are not yet confirmed, we will say so rather than guess.',
    sections: [],
    cards: [],
    faqs: [
      { question: 'Does submitting a booking enquiry confirm my stay?', answer: 'No. Your request is sent to the hotel for review. A reservation is confirmed only after the hotel responds and confirms it with you. No payment is taken through this enquiry form.' },
      { question: 'How do I check room availability?', answer: 'Enter your dates and party details in the home page search. Live availability appears only when the hotel inventory connection is configured; otherwise, contact the hotel to confirm.' },
      { question: 'When can I use the guest dashboard?', answer: 'Guest dashboard access requires an authenticated account linked to a verified reservation. In-stay services are available only during the active stay and end at scheduled checkout.' },
      { question: 'Where is the hotel and what time is check-in?', answer: 'The exact street address, directions, and arrival times have not been confirmed for this website preview. Please contact the hotel before travelling.' },
      { question: 'Are the restaurant, bar, spa, and other facilities open?', answer: 'Facility listings, service hours, and availability must be confirmed directly with the hotel. Visit Facilities or contact the team for current details.' },
      { question: 'How can I ask a question or make a special request?', answer: 'Use the contact page to send a message. The hotel team will follow up using the email address you provide.' },
    ],
  },
}

function loadEnvironmentFile(filePath) {
  let contents
  try {
    contents = readFileSync(filePath, 'utf8')
  } catch {
    return
  }
  for (const line of contents.split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/)
    if (!match || Object.hasOwn(process.env, match[1])) continue
    process.env[match[1]] = match[2].replace(/^(['"])(.*)\1$/, '$2')
  }
}

if (process.env.NODE_ENV !== 'test') {
  loadEnvironmentFile(resolve(projectDirectory, '.env'))
  loadEnvironmentFile(resolve(projectDirectory, '.env.local'))
}

const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY
const hotelId = process.env.PUBLIC_HOTEL_ID
const resendApiKey = process.env.RESEND_API_KEY
const emailFrom = process.env.HOTEL_EMAIL_FROM
const publicSiteUrl = (process.env.PUBLIC_SITE_URL || 'http://localhost:5173').replace(/\/+$/, '')
const supabase = supabaseUrl && serviceRoleKey
  ? createClient(supabaseUrl, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
      realtime: { transport: WebSocket },
    })
  : null
const rateLimit = new Map()

function sendJson(response, status, payload) {
  response.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  })
  response.end(JSON.stringify(payload))
}

function isIsoDate(value) {
  return typeof value === 'string'
    && /^\d{4}-\d{2}-\d{2}$/.test(value)
    && !Number.isNaN(Date.parse(`${value}T00:00:00Z`))
    && new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value
}

function readJsonBody(request) {
  return new Promise((resolveBody, rejectBody) => {
    const chunks = []
    let bytes = 0
    request.on('data', (chunk) => {
      bytes += chunk.length
      if (bytes > MAX_BODY_BYTES) {
        if (bytes - chunk.length <= MAX_BODY_BYTES) {
          rejectBody(Object.assign(new Error('Request body is too large.'), { status: 413 }))
        }
        return
      }
      chunks.push(chunk)
    })
    request.on('end', () => {
      try {
        resolveBody(JSON.parse(Buffer.concat(chunks).toString('utf8')))
      } catch {
        rejectBody(Object.assign(new Error('Request body must be valid JSON.'), { status: 400 }))
      }
    })
    request.on('error', rejectBody)
  })
}

function validateEnquiry(payload) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return 'Enter valid enquiry details.'
  const { name, email, phone = '', roomSlug = '', checkIn = '', checkOut = '', message, type = 'booking' } = payload
  const adults = Number(payload.adults ?? payload.guests ?? 1)
  const children = Number(payload.children ?? 0)
  const requestedRooms = Number(payload.rooms ?? 1)
  if (type !== 'booking' && type !== 'contact') return 'Enquiry type must be booking or contact.'
  if (typeof name !== 'string' || name.trim().length < 1 || name.trim().length > 120) return 'Name must be between 1 and 120 characters.'
  if (typeof email !== 'string' || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return 'Enter a valid email address.'
  if (typeof phone !== 'string' || phone.length > 40) return 'Phone number must be 40 characters or fewer.'
  if (typeof roomSlug !== 'string' || roomSlug.length > 100) return 'Choose a valid room.'
  if (!Number.isInteger(adults) || adults < 1 || adults > 20) return 'Adult count must be between 1 and 20.'
  if (!Number.isInteger(children) || children < 0 || children > 20) return 'Child count must be between 0 and 20.'
  if (!Number.isInteger(requestedRooms) || requestedRooms < 1 || requestedRooms > 10) return 'Room count must be between 1 and 10.'
  if (typeof message !== 'string' || message.trim().length < 1 || message.trim().length > 2000) return 'Message must be between 1 and 2,000 characters.'
  if (type === 'booking') {
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(roomSlug)) return 'Choose a room before sending a booking enquiry.'
    if (!isIsoDate(checkIn) || !isIsoDate(checkOut) || checkOut <= checkIn) return 'Choose valid arrival and departure dates.'
    if (checkIn < new Date().toISOString().slice(0, 10)) return 'Arrival date cannot be in the past.'
  }
  return null
}

function allowRequest(request) {
  const key = request.socket.remoteAddress || 'unknown'
  const now = Date.now()
  const current = rateLimit.get(key)
  if (!current || now - current.startedAt >= RATE_LIMIT_WINDOW_MS) {
    rateLimit.set(key, { startedAt: now, count: 1 })
    return true
  }
  current.count += 1
  return current.count <= RATE_LIMIT_MAX_REQUESTS
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[character])
}

function isHotelHrMember(membership, permission = 'hr.accounts.create') {
  return membership.department === 'human_resources'
    && (membership.access_level === 'department_manager' || (membership.permissions || []).includes(permission))
}

function canManageHotelAccounts(membership) {
  return membership.access_level === 'general_manager' || isHotelHrMember(membership)
}

function canAcceptReservations(membership) {
  return ['general_manager', 'managing_director'].includes(membership.access_level)
    || (membership.department === 'guest_services'
      && (membership.access_level === 'department_manager' || (membership.permissions || []).includes('reservations.manage')))
}

async function authorizeHotelStaff(request, targetHotelId, authorize) {
  if (!supabase) return { error: 'Hotel staff services are not configured.', status: 503 }
  const token = request.headers.authorization?.match(/^Bearer\s+(.+)$/i)?.[1]
  if (!token) return { error: 'Sign in to a hotel staff account to continue.', status: 401 }
  const { data: { user }, error: authError } = await supabase.auth.getUser(token)
  if (authError || !user) return { error: 'Your staff session is invalid or has expired.', status: 401 }
  const { data: membership, error: membershipError } = await supabase
    .from('hotel_members')
    .select('hotel_id, user_id, access_level, department, subsection, permissions, active')
    .eq('hotel_id', targetHotelId)
    .eq('user_id', user.id)
    .eq('active', true)
    .maybeSingle()
  if (membershipError) return { error: 'Could not verify hotel staff permissions.', status: 502 }
  if (!membership || !authorize(membership)) return { error: 'You do not have permission to perform this action.', status: 403 }
  return { user, membership }
}

function emailConfigurationError() {
  return !resendApiKey || !emailFrom
    ? 'Transactional email is not configured. Set RESEND_API_KEY and HOTEL_EMAIL_FROM before sending invitations or booking confirmations.'
    : null
}

async function sendEmail({ to, subject, html, text, idempotencyKey }) {
  const configurationError = emailConfigurationError()
  if (configurationError) throw new Error(configurationError)
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${resendApiKey}`,
      'Content-Type': 'application/json',
      ...(idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {}),
    },
    body: JSON.stringify({ from: emailFrom, to: [to], subject, html, text }),
  })
  if (!response.ok) throw new Error(`Transactional email delivery failed with status ${response.status}.`)
}

async function sendStaffInvitation({ email, displayName, department, hotelName, actionLink }) {
  const safeName = escapeHtml(displayName)
  const safeHotelName = escapeHtml(hotelName)
  const safeDepartment = escapeHtml(department)
  const safeLink = escapeHtml(actionLink)
  await sendEmail({
    to: email,
    subject: `Your ${safeHotelName} team account`,
    html: `<div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;color:#26382f"><h1>Welcome to ${safeHotelName}</h1><p>Hello ${safeName},</p><p>Your hotel team account is ready for <strong>${safeDepartment}</strong>.</p><p><a href="${safeLink}" style="display:inline-block;padding:14px 22px;background:#21483b;color:#fff;text-decoration:none;border-radius:6px">Activate your secure account</a></p><p>This one-time link is personal to you. Do not forward it. If it expires, use the password reset option on the hotel team sign-in page.</p></div>`,
    text: `Welcome to ${hotelName}, ${displayName}. Your team account is ready for ${department}. Activate your secure account: ${actionLink}. This one-time link is personal to you. If it expires, use password reset on the hotel team sign-in page.`,
  })
}

async function sendBookingConfirmation(outboxId) {
  const { data: outbox, error: outboxError } = await supabase
    .from('booking_confirmation_outbox')
    .select('*')
    .eq('id', outboxId)
    .maybeSingle()
  if (outboxError || !outbox) throw new Error('Booking confirmation could not be loaded.')
  if (outbox.status === 'sent') return { status: 'sent' }

  const reservationIds = Array.isArray(outbox.reservation_ids) && outbox.reservation_ids.length
    ? outbox.reservation_ids
    : [outbox.reservation_id]
  const [{ data: reservations, error: reservationsError }, { data: hotel, error: hotelError }] = await Promise.all([
    supabase.from('reservations')
      .select('id, confirmation_code, check_in, check_out, total_amount, currency, room_id')
      .in('id', reservationIds),
    supabase.from('hotels').select('name').eq('id', outbox.hotel_id).single(),
  ])
  if (reservationsError || hotelError || !reservations?.length || !hotel) throw new Error('Booking confirmation details could not be loaded.')

  const roomIds = [...new Set(reservations.map((reservation) => reservation.room_id))]
  const { data: rooms, error: roomsError } = await supabase
    .from('rooms')
    .select('id, room_number, room_type_id')
    .in('id', roomIds)
  if (roomsError) throw new Error('Reserved room details could not be loaded.')
  const roomTypeIds = [...new Set((rooms || []).map((room) => room.room_type_id))]
  const { data: roomTypes, error: roomTypesError } = roomTypeIds.length
    ? await supabase.from('room_types').select('id, name').in('id', roomTypeIds)
    : { data: [], error: null }
  if (roomTypesError) throw new Error('Room category details could not be loaded.')
  const roomMap = new Map((rooms || []).map((room) => [
    room.id,
    `${roomTypes?.find((type) => type.id === room.room_type_id)?.name || 'Room'} ${room.room_number}`,
  ]))

  let linkData
  let linkError
  const redirectTo = `${publicSiteUrl}/`
  const { data: signupLink, error: signupError } = await supabase.auth.admin.generateLink({
    type: 'signup',
    email: outbox.guest_email,
    options: {
      data: { display_name: outbox.guest_name, account_type: 'guest' },
      redirectTo,
    },
  })
  if (!signupError) {
    linkData = signupLink
  } else if (signupError.code === 'email_exists' || signupError.code === 'user_already_exists'
    || /already (registered|exists)/i.test(signupError.message)) {
    const existingLink = await supabase.auth.admin.generateLink({
      type: 'magiclink',
      email: outbox.guest_email,
      options: { redirectTo },
    })
    linkData = existingLink.data
    linkError = existingLink.error
  } else {
    linkError = signupError
  }
  const actionLink = linkData?.properties?.action_link
  const guestId = linkData?.user?.id
  if (linkError || !actionLink || !guestId) {
    throw new Error('A secure guest sign-in link could not be created.')
  }

  const { error: linkReservationError } = await supabase
    .from('reservations')
    .update({ guest_id: guestId })
    .in('id', reservationIds)
  if (linkReservationError) throw new Error('The guest account could not be linked to the confirmed booking.')

  const safeName = escapeHtml(outbox.guest_name)
  const safeHotelName = escapeHtml(hotel.name)
  const safeLink = escapeHtml(actionLink)
  const bookingRows = reservations.map((reservation) => {
    const roomName = roomMap.get(reservation.room_id) || 'Reserved room'
    const currency = String(reservation.currency || 'NGN').trim()
    const amount = new Intl.NumberFormat('en', { style: 'currency', currency, maximumFractionDigits: 2 }).format(Number(reservation.total_amount))
    return `<tr><td style="padding:10px;border-bottom:1px solid #e8e5de">${escapeHtml(roomName)}</td><td style="padding:10px;border-bottom:1px solid #e8e5de">${escapeHtml(reservation.confirmation_code)}</td><td style="padding:10px;border-bottom:1px solid #e8e5de">${escapeHtml(reservation.check_in)} – ${escapeHtml(reservation.check_out)}</td><td style="padding:10px;border-bottom:1px solid #e8e5de">${escapeHtml(amount)}</td></tr>`
  }).join('')
  const plainRows = reservations.map((reservation) => `${roomMap.get(reservation.room_id) || 'Reserved room'} · ${reservation.confirmation_code} · ${reservation.check_in} to ${reservation.check_out} · ${reservation.total_amount} ${String(reservation.currency || 'NGN').trim()}`)
  const firstReservation = reservations[0]
  await sendEmail({
    to: outbox.guest_email,
    subject: `Booking confirmed · ${hotel.name} · ${firstReservation.confirmation_code}`,
    idempotencyKey: `booking-confirmation-${outbox.id}`,
    html: `<div style="font-family:Arial,sans-serif;max-width:680px;margin:auto;color:#26382f"><p style="letter-spacing:.14em;color:#927348;font-size:12px">VELVET COMPASS · BOOKING CONFIRMATION</p><h1>Your stay is confirmed.</h1><p>Hello ${safeName},</p><p>${safeHotelName} has accepted your booking. Keep this email for your records.</p><table style="width:100%;border-collapse:collapse;text-align:left"><thead><tr><th style="padding:10px">Room</th><th style="padding:10px">Confirmation</th><th style="padding:10px">Stay dates</th><th style="padding:10px">Amount</th></tr></thead><tbody>${bookingRows}</tbody></table><h2>Your private guest access</h2><p>Sign in with <strong>${escapeHtml(outbox.guest_email)}</strong>. This personal one-time link opens your guest account; do not forward it.</p><p><a href="${safeLink}" style="display:inline-block;padding:14px 22px;background:#21483b;color:#fff;text-decoration:none;border-radius:6px">Open your guest account securely</a></p><p>After sign-in, you can review this booking and use guest services during your active stay. For account recovery, request a password reset from the guest sign-in page.</p></div>`,
    text: `Your stay at ${hotel.name} is confirmed, ${outbox.guest_name}.\n\n${plainRows.join('\n')}\n\nSign in with ${outbox.guest_email} using your personal one-time link: ${actionLink}\n\nThis link is private; do not forward it. Your guest services access is available during your active stay.`,
  })

  const { error: markSentError } = await supabase
    .from('booking_confirmation_outbox')
    .update({ status: 'sent', attempts: outbox.attempts + 1, last_error: null, sent_at: new Date().toISOString() })
    .eq('id', outbox.id)
  if (markSentError) throw new Error('The confirmation email was sent, but its delivery record could not be updated.')
  return { status: 'sent' }
}

async function processBookingConfirmation(outboxId) {
  try {
    return await sendBookingConfirmation(outboxId)
  } catch (error) {
    const { data: outbox } = await supabase
      .from('booking_confirmation_outbox')
      .select('attempts')
      .eq('id', outboxId)
      .maybeSingle()
    const message = error instanceof Error ? error.message : 'Booking confirmation delivery failed.'
    const { error: updateError } = await supabase
      .from('booking_confirmation_outbox')
      .update({
        status: 'failed',
        attempts: (outbox?.attempts || 0) + 1,
        last_error: message.slice(0, 500),
      })
      .eq('id', outboxId)
      .neq('status', 'sent')
    if (updateError) console.error('Could not record a booking confirmation delivery failure.')
    return { status: 'failed', error: message }
  }
}

function slugify(value) {
  return value.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
}

function formatLiveRoom(row, index) {
  const baseRate = Number(row.base_rate)
  const features = Array.isArray(row.amenities) ? row.amenities : []
  return {
    id: row.id,
    slug: slugify(row.name),
    name: row.name,
    detail: `${row.description || 'A considered space to settle in'} · Up to ${row.max_guests} guests`,
    description: row.description || 'A considered space to settle in at The Velvet House.',
    features,
    maxGuests: row.max_guests,
    baseRate,
    price: `From ${row.currency || 'NGN'} ${baseRate.toLocaleString('en-NG')} / night`,
    image: `public-room-${['one', 'two', 'three'][index % 3]}`,
  }
}

async function loadPublishedHotel() {
  if (!supabase || !hotelId) return { hotel: null, error: null }
  const { data: hotel, error } = await supabase
    .from('hotels')
    .select('id, name, city, country')
    .eq('id', hotelId)
    .eq('published', true)
    .maybeSingle()
  return { hotel, error }
}

async function handleApiRequest(request, response) {
    const url = new URL(request.url || '/', 'http://localhost')
    const method = request.method || 'GET'

    if (method === 'GET' && url.pathname === '/api/health') {
      return sendJson(response, 200, { status: 'ok', database: Boolean(supabase && hotelId) })
    }

    if (method === 'GET' && url.pathname === '/api/staff/departments') {
      const targetHotelId = url.searchParams.get('hotelId') || ''
      const authorization = await authorizeHotelStaff(request, targetHotelId, canManageHotelAccounts)
      if (authorization.error) return sendJson(response, authorization.status, { error: authorization.error })
      const [{ data: departments, error: departmentsError }, { data: sections, error: sectionsError }] = await Promise.all([
        supabase.from('hotel_departments').select('code, name, description, sort_order').eq('hotel_id', targetHotelId).order('sort_order'),
        supabase.from('hotel_department_sections').select('department_code, code, name').eq('hotel_id', targetHotelId),
      ])
      if (departmentsError || sectionsError) return sendJson(response, 502, { error: 'Could not load the hotel department directory.' })
      return sendJson(response, 200, { departments: departments || [], sections: sections || [] })
    }

    if (method === 'POST' && url.pathname === '/api/staff/accounts') {
      let payload
      try {
        payload = await readJsonBody(request)
      } catch (error) {
        return sendJson(response, error.status || 400, { error: error.message || 'Could not read the account request.' })
      }
      const targetHotelId = typeof payload.hotelId === 'string' ? payload.hotelId : ''
      const authorization = await authorizeHotelStaff(request, targetHotelId, canManageHotelAccounts)
      if (authorization.error) return sendJson(response, authorization.status, { error: authorization.error })
      if (emailConfigurationError()) return sendJson(response, 503, { error: emailConfigurationError() })

      const displayName = typeof payload.displayName === 'string' ? payload.displayName.trim() : ''
      const email = typeof payload.email === 'string' ? payload.email.trim().toLowerCase() : ''
      const phone = typeof payload.phone === 'string' ? payload.phone.trim() : ''
      const department = typeof payload.department === 'string' ? payload.department : ''
      const accessLevel = typeof payload.accessLevel === 'string' ? payload.accessLevel : 'department_staff'
      const subsection = typeof payload.subsection === 'string' && payload.subsection ? payload.subsection : null
      const permissions = Array.isArray(payload.permissions)
        ? payload.permissions.filter((permission) => typeof permission === 'string').map((permission) => permission.trim()).filter(Boolean).slice(0, 30)
        : []
      if (displayName.length < 2 || displayName.length > 120) return sendJson(response, 400, { error: 'Enter an employee name between 2 and 120 characters.' })
      if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return sendJson(response, 400, { error: 'Enter a valid employee email address.' })
      if (phone.length > 40) return sendJson(response, 400, { error: 'Phone number must be 40 characters or fewer.' })
      if (!['general_manager', 'managing_director', 'department_manager', 'subsection_manager', 'department_staff'].includes(accessLevel)) {
        return sendJson(response, 400, { error: 'Choose a valid employee access level.' })
      }
      if (accessLevel === 'general_manager') return sendJson(response, 400, { error: 'General Manager assignment requires trusted administrator provisioning.' })
      if (accessLevel === 'managing_director' && authorization.membership.access_level !== 'general_manager') {
        return sendJson(response, 403, { error: 'Only the General Manager can provision a Managing Director account.' })
      }
      const { data: departmentRecord, error: departmentError } = accessLevel === 'managing_director'
        ? { data: { name: 'Hotel leadership' }, error: null }
        : await supabase.from('hotel_departments')
          .select('name')
          .eq('hotel_id', targetHotelId)
          .eq('code', department)
          .maybeSingle()
      if (departmentError || !departmentRecord) return sendJson(response, 400, { error: 'Choose a department in this hotel.' })
      let sectionRecord = null
      if (accessLevel !== 'managing_director' && accessLevel !== 'general_manager' && accessLevel !== 'department_manager') {
        if (!subsection) return sendJson(response, 400, { error: 'Choose a department subsection for this employee.' })
        const { data, error } = await supabase.from('hotel_department_sections')
          .select('code')
          .eq('hotel_id', targetHotelId)
          .eq('department_code', department)
          .eq('code', subsection)
          .maybeSingle()
        if (error || !data) return sendJson(response, 400, { error: 'Choose a valid subsection in the selected department.' })
        sectionRecord = data
      }
      const isLeadershipRole = accessLevel === 'managing_director'
      const membershipDepartment = isLeadershipRole ? null : department
      const membershipSubsection = isLeadershipRole || accessLevel === 'department_manager' ? null : subsection
      const legacyRoles = {
        housekeeping: 'housekeeping',
        guest_services: 'front_desk',
        event_planning: 'supervisor',
        sales_marketing: 'supervisor',
        food_preparation: 'kitchen',
        food_beverage: 'bar',
        purchasing: 'supervisor',
        accounts: 'finance',
        security: 'supervisor',
        information_technology: 'supervisor',
        maintenance: 'maintenance',
        human_resources: 'hr',
        spa_wellness: 'supervisor',
      }
      const legacyRole = isLeadershipRole ? 'manager' : accessLevel === 'department_manager' ? 'manager'
        : accessLevel === 'subsection_manager' ? 'supervisor' : legacyRoles[department]
      if (!legacyRole) return sendJson(response, 400, { error: 'The selected department cannot be provisioned.' })

      const { data: hotel, error: hotelError } = await supabase.from('hotels').select('name').eq('id', targetHotelId).single()
      if (hotelError) return sendJson(response, 502, { error: 'Could not load the hotel account details.' })
      const { data: invitation, error: invitationError } = await supabase.auth.admin.generateLink({
        type: 'invite',
        email,
        options: {
          data: { display_name: displayName, account_type: 'staff' },
          redirectTo: `${publicSiteUrl}/`,
        },
      })
      if (invitationError || !invitation?.user?.id || !invitation.properties?.action_link) {
        const duplicate = invitationError?.code === 'email_exists'
          || invitationError?.code === 'user_already_exists'
          || /already (registered|exists)/i.test(invitationError?.message || '')
        return sendJson(response, duplicate ? 409 : 502, {
          error: duplicate
            ? 'An account already uses this email. Ask the employee to sign in or request an access update.'
            : 'Could not create a secure employee invitation.',
        })
      }

      const { error: membershipError } = await supabase.from('hotel_members').insert({
        hotel_id: targetHotelId,
        user_id: invitation.user.id,
        role: legacyRole,
        department: membershipDepartment,
        subsection: membershipSubsection,
        access_level: accessLevel,
        permissions,
        invited_by: authorization.user.id,
      })
      if (membershipError) {
        await supabase.auth.admin.deleteUser(invitation.user.id)
        return sendJson(response, 409, { error: 'The employee account could not be assigned to this department. Check for an existing hotel membership.' })
      }
      try {
        await sendStaffInvitation({
          email,
          displayName,
          department: isLeadershipRole ? 'hotel leadership' : departmentRecord.name,
          hotelName: hotel.name,
          actionLink: invitation.properties.action_link,
        })
      } catch {
        const { error: rollbackMembershipError } = await supabase.from('hotel_members')
          .delete().eq('hotel_id', targetHotelId).eq('user_id', invitation.user.id)
        const { error: rollbackUserError } = await supabase.auth.admin.deleteUser(invitation.user.id)
        if (rollbackMembershipError || rollbackUserError) {
          console.error('Could not roll back an employee invitation after email delivery failed.')
        }
        return sendJson(response, 502, { error: 'The employee account was not activated because the invitation email could not be delivered. Verify email configuration and try again.' })
      }
      return sendJson(response, 201, {
        invited: true,
        displayName,
        email,
        department: membershipDepartment,
        subsection: sectionRecord?.code || membershipSubsection,
        accessLevel,
      })
    }

    if (method === 'GET' && url.pathname === '/api/staff/tasks/assignees') {
      const targetHotelId = url.searchParams.get('hotelId') || ''
      const canAssignTasks = (membership) => ['general_manager', 'managing_director'].includes(membership.access_level)
        || isHotelHrMember(membership, 'staff.tasks.manage')
        || ['department_manager', 'subsection_manager'].includes(membership.access_level)
      const authorization = await authorizeHotelStaff(request, targetHotelId, canAssignTasks)
      if (authorization.error) return sendJson(response, authorization.status, { error: authorization.error })
      const actor = authorization.membership
      let query = supabase.from('hotel_members')
        .select('user_id, department, subsection, access_level')
        .eq('hotel_id', targetHotelId)
        .eq('active', true)
        .neq('access_level', 'general_manager')
        .neq('access_level', 'managing_director')
      const broadAccess = ['general_manager', 'managing_director'].includes(actor.access_level)
        || isHotelHrMember(actor, 'staff.tasks.manage')
      if (!broadAccess) {
        query = query.eq('department', actor.department).eq('access_level', 'department_staff')
        if (actor.access_level === 'subsection_manager') query = query.eq('subsection', actor.subsection)
      }
      const { data: members, error: membersError } = await query
      if (membersError) return sendJson(response, 502, { error: 'Could not load eligible task assignees.' })
      const userIds = (members || []).map((member) => member.user_id)
      const { data: profiles, error: profilesError } = userIds.length
        ? await supabase.from('profiles').select('id, display_name').in('id', userIds)
        : { data: [], error: null }
      if (profilesError) return sendJson(response, 502, { error: 'Could not load employee names.' })
      const names = new Map((profiles || []).map((profile) => [profile.id, profile.display_name]))
      return sendJson(response, 200, {
        assignees: (members || []).filter((member) => member.user_id !== actor.user_id).map((member) => ({
          userId: member.user_id,
          displayName: names.get(member.user_id) || 'Hotel team member',
          department: member.department,
          subsection: member.subsection,
          accessLevel: member.access_level,
        })),
      })
    }

    if (method === 'GET' && url.pathname === '/api/staff/enquiries') {
      const targetHotelId = url.searchParams.get('hotelId') || ''
      const canViewBookingEnquiries = (membership) => ['general_manager', 'managing_director'].includes(membership.access_level)
        || (membership.department === 'guest_services' && (
          membership.access_level === 'department_manager'
          || (membership.permissions || []).includes('reservations.view')
          || (membership.permissions || []).includes('reservations.manage')
        ))
      const authorization = await authorizeHotelStaff(request, targetHotelId, canViewBookingEnquiries)
      if (authorization.error) return sendJson(response, authorization.status, { error: authorization.error })
      const { data: enquiries, error } = await supabase.from('public_hotel_enquiries')
        .select('id, guest_name, guest_email, guest_phone, requested_room_type, check_in, check_out, adults, children, requested_rooms, message, status, created_at')
        .eq('hotel_id', targetHotelId)
        .eq('enquiry_type', 'booking')
        .in('status', ['new', 'reviewing', 'responded'])
        .order('created_at', { ascending: true })
        .limit(100)
      if (error) return sendJson(response, 502, { error: 'Could not load booking enquiries.' })
      return sendJson(response, 200, { enquiries: enquiries || [] })
    }

    const enquiryAcceptId = url.pathname.match(/^\/api\/staff\/enquiries\/([0-9a-f-]{36})\/accept$/i)?.[1]
    if (method === 'POST' && enquiryAcceptId) {
      if (emailConfigurationError()) return sendJson(response, 503, { error: emailConfigurationError() })
      const { data: enquiry, error: enquiryError } = await supabase
        .from('public_hotel_enquiries')
        .select('id, hotel_id')
        .eq('id', enquiryAcceptId)
        .maybeSingle()
      if (enquiryError || !enquiry) return sendJson(response, 404, { error: 'Booking enquiry not found.' })
      const authorization = await authorizeHotelStaff(request, enquiry.hotel_id, canAcceptReservations)
      if (authorization.error) return sendJson(response, authorization.status, { error: authorization.error })
      const { data: reservationId, error: acceptanceError } = await supabase.rpc('accept_public_hotel_enquiry', {
        p_enquiry_id: enquiry.id,
        p_actor_id: authorization.user.id,
      })
      if (acceptanceError) return sendJson(response, acceptanceError.code === '42501' ? 403 : 409, { error: acceptanceError.message })
      const { data: outbox, error: outboxError } = await supabase.from('booking_confirmation_outbox')
        .select('id')
        .eq('public_enquiry_id', enquiry.id)
        .single()
      if (outboxError) return sendJson(response, 202, { accepted: true, reservationId, confirmationEmail: 'pending' })
      const emailResult = await processBookingConfirmation(outbox.id)
      const { data: reservation, error: reservationError } = await supabase.from('reservations')
        .select('id, confirmation_code, guest_name, check_in, check_out, total_amount, currency, source, room_id')
        .eq('id', reservationId)
        .single()
      if (reservationError) return sendJson(response, 202, { accepted: true, reservationId, confirmationEmail: emailResult.status })
      const { data: room } = await supabase.from('rooms').select('room_number, room_type_id').eq('id', reservation.room_id).maybeSingle()
      const { data: roomType } = room
        ? await supabase.from('room_types').select('name').eq('id', room.room_type_id).maybeSingle()
        : { data: null }
      return sendJson(response, emailResult.status === 'sent' ? 200 : 202, {
        accepted: true,
        reservation: {
          recordId: reservation.id,
          id: reservation.confirmation_code,
          guest: reservation.guest_name,
          initials: reservation.guest_name.split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase() || '').join(''),
          room: room ? `${roomType?.name || 'Room'} ${room.room_number}` : 'Room',
          arrival: reservation.check_in,
          departure: reservation.check_out,
          dates: `${reservation.check_in} — ${reservation.check_out}`,
          amount: Number(reservation.total_amount),
          source: reservation.source.replaceAll('_', ' '),
          status: 'Confirmed',
          color: 'green',
        },
        confirmationEmail: emailResult.status,
        emailError: emailResult.error,
      })
    }

    const reservationAction = url.pathname.match(/^\/api\/staff\/reservations\/([0-9a-f-]{36})\/(accept|confirmation-email)$/i)
    if (method === 'POST' && reservationAction) {
      if (emailConfigurationError()) return sendJson(response, 503, { error: emailConfigurationError() })
      const [, reservationId, action] = reservationAction
      const { data: reservation, error: reservationError } = await supabase
        .from('reservations')
        .select('id, hotel_id, guest_email')
        .eq('id', reservationId)
        .maybeSingle()
      if (reservationError || !reservation) return sendJson(response, 404, { error: 'Reservation not found.' })
      const authorization = await authorizeHotelStaff(request, reservation.hotel_id, canAcceptReservations)
      if (authorization.error) return sendJson(response, authorization.status, { error: authorization.error })
      if (!reservation.guest_email) return sendJson(response, 409, { error: 'A guest email is required before confirming this reservation.' })

      if (action === 'accept') {
        const { error: acceptanceError } = await supabase.rpc('accept_hotel_reservation', {
          p_reservation_id: reservation.id,
          p_actor_id: authorization.user.id,
        })
        if (acceptanceError) return sendJson(response, acceptanceError.code === '42501' ? 403 : 409, { error: acceptanceError.message })
      }
      const { data: outbox, error: outboxError } = await supabase.from('booking_confirmation_outbox')
        .select('id')
        .eq('reservation_id', reservation.id)
        .single()
      if (outboxError) return sendJson(response, 409, { error: action === 'accept' ? 'The booking was accepted but its confirmation record is missing.' : 'No booking confirmation is waiting to be sent.' })
      const emailResult = await processBookingConfirmation(outbox.id)
      return sendJson(response, emailResult.status === 'sent' ? 200 : 202, {
        accepted: action === 'accept',
        confirmationEmail: emailResult.status,
        emailError: emailResult.error,
      })
    }

    if (method === 'GET' && url.pathname === '/api/public/site-content') {
      if (supabase && hotelId) {
        const { hotel, error } = await loadPublishedHotel()
        if (error) return sendJson(response, 502, { error: 'Could not load the public hotel profile.' })
        if (!hotel) return sendJson(response, 503, { error: 'The configured hotel does not have a published public profile.' })
        const { id, ...publicHotel } = hotel
        return sendJson(response, 200, {
          mode: 'live',
          hotel: publicHotel,
          navigation: publicPages,
          sections: ['Rooms & Suites', 'Services', 'Facilities', 'Restaurant', 'Spa & Wellness', 'Careers', 'FAQs', 'Gallery', 'Guest stories', 'Journal'],
        })
      }
      return sendJson(response, 200, {
        mode: 'preview',
        hotel: { name: 'The Velvet House', city: 'Lagos', country: 'Nigeria' },
        navigation: publicPages,
        sections: ['Rooms & Suites', 'Services', 'Facilities', 'Restaurant', 'Spa & Wellness', 'Careers', 'FAQs', 'Gallery', 'Guest stories', 'Journal'],
      })
    }

    const publicPageSlug = url.pathname.match(/^\/api\/public\/(services|facilities|careers|faqs)$/)?.[1]
    if (method === 'GET' && publicPageSlug) {
      return sendJson(response, 200, {
        mode: 'preview',
        page: { slug: publicPageSlug, ...publicEditorialPages[publicPageSlug] },
      })
    }

    if (method === 'GET' && url.pathname === '/api/public/rooms') {
      if (!supabase || !hotelId) return sendJson(response, 200, { mode: 'preview', rooms: previewRooms })
      const { hotel, error: hotelError } = await loadPublishedHotel()
      if (hotelError) return sendJson(response, 502, { error: 'Could not verify the public hotel profile.' })
      if (!hotel) return sendJson(response, 503, { error: 'The hotel public profile is not published.' })
      const { data, error } = await supabase
        .from('room_types')
        .select('id, name, description, max_guests, base_rate, currency, amenities')
        .eq('hotel_id', hotelId)
        .eq('active', true)
        .order('base_rate')
      if (error) return sendJson(response, 502, { error: 'Could not load room inventory.' })
      return sendJson(response, 200, { mode: 'live', rooms: (data || []).map(formatLiveRoom) })
    }

    if (method === 'GET' && url.pathname === '/api/public/availability') {
      const checkIn = url.searchParams.get('checkIn') || ''
      const checkOut = url.searchParams.get('checkOut') || ''
      const adults = Number(url.searchParams.get('adults') || url.searchParams.get('guests') || 1)
      const children = Number(url.searchParams.get('children') || 0)
      const requestedRooms = Number(url.searchParams.get('rooms') || 1)
      if (!isIsoDate(checkIn) || !isIsoDate(checkOut) || checkOut <= checkIn || checkIn < new Date().toISOString().slice(0, 10)) {
        return sendJson(response, 400, { error: 'Provide a future arrival date and a later departure date.' })
      }
      if (!Number.isInteger(adults) || adults < 1 || adults > 20) return sendJson(response, 400, { error: 'Adult count must be between 1 and 20.' })
      if (!Number.isInteger(children) || children < 0 || children > 20) return sendJson(response, 400, { error: 'Child count must be between 0 and 20.' })
      if (!Number.isInteger(requestedRooms) || requestedRooms < 1 || requestedRooms > 10) return sendJson(response, 400, { error: 'Room count must be between 1 and 10.' })
      if (!supabase || !hotelId) return sendJson(response, 200, { mode: 'preview', liveAvailability: false, rooms: [] })
      const { hotel, error: hotelError } = await loadPublishedHotel()
      if (hotelError) return sendJson(response, 502, { error: 'Could not verify the public hotel profile.' })
      if (!hotel) return sendJson(response, 503, { error: 'The hotel public profile is not published.' })
      const guestsPerRoom = Math.ceil((adults + children) / requestedRooms)

      const [{ data: roomTypes, error: roomTypesError }, { data: inventory, error: inventoryError }, { data: bookings, error: bookingsError }] = await Promise.all([
        supabase.from('room_types').select('id, name, max_guests, base_rate, currency').eq('hotel_id', hotelId).eq('active', true).gte('max_guests', guestsPerRoom),
        supabase.from('rooms').select('id, room_type_id, status').eq('hotel_id', hotelId),
        supabase.from('reservations').select('room_id').eq('hotel_id', hotelId).in('status', ['pending', 'confirmed', 'checked_in']).lt('check_in', checkOut).gt('check_out', checkIn),
      ])
      if (roomTypesError || inventoryError || bookingsError) return sendJson(response, 502, { error: 'Could not check room availability.' })
      const bookedRoomIds = new Set((bookings || []).map((booking) => booking.room_id))
      const rooms = (roomTypes || []).map((roomType) => {
        const typeRooms = (inventory || []).filter((room) => room.room_type_id === roomType.id && room.status === 'available')
        const availableRooms = typeRooms.filter((room) => !bookedRoomIds.has(room.id)).length
        return {
          slug: slugify(roomType.name),
          name: roomType.name,
          availableRooms,
          available: availableRooms >= requestedRooms,
          maxGuests: roomType.max_guests,
          baseRate: Number(roomType.base_rate),
          currency: roomType.currency,
        }
      })
      return sendJson(response, 200, { mode: 'live', liveAvailability: true, checkIn, checkOut, adults, children, roomsRequested: requestedRooms, rooms })
    }

    if (method === 'POST' && url.pathname === '/api/public/enquiries') {
      if (!allowRequest(request)) return sendJson(response, 429, { error: 'Too many requests. Please try again in a minute.' })
      const contentType = request.headers['content-type'] || ''
      if (!contentType.toLowerCase().includes('application/json')) return sendJson(response, 415, { error: 'Content-Type must be application/json.' })

      let payload
      try {
        payload = await readJsonBody(request)
      } catch (error) {
        return sendJson(response, error.status || 400, { error: error.message || 'Could not read request body.' })
      }
      const validationError = validateEnquiry(payload)
      if (validationError) return sendJson(response, 400, { error: validationError })
      if (!supabase || !hotelId) return sendJson(response, 503, { error: 'Enquiry submission is not configured. Please contact the hotel directly.' })
      const { hotel, error: hotelError } = await loadPublishedHotel()
      if (hotelError) return sendJson(response, 502, { error: 'Could not verify the public hotel profile.' })
      if (!hotel) return sendJson(response, 503, { error: 'The hotel public profile is not published.' })

      let requestedRoomType = payload.roomSlug || null
      if (payload.type !== 'contact' && payload.roomSlug) {
        const { data: roomTypes, error: roomTypeError } = await supabase
          .from('room_types')
          .select('name, max_guests')
          .eq('hotel_id', hotelId)
          .eq('active', true)
        if (roomTypeError) return sendJson(response, 502, { error: 'Could not verify the selected room.' })
        const selectedRoom = (roomTypes || []).find((room) => slugify(room.name) === payload.roomSlug)
        if (!selectedRoom) return sendJson(response, 400, { error: 'The selected room is not available for enquiries.' })
        const totalGuests = Number(payload.adults ?? payload.guests ?? 1) + Number(payload.children ?? 0)
        const roomsRequested = Number(payload.rooms ?? 1)
        if (Math.ceil(totalGuests / roomsRequested) > selectedRoom.max_guests) return sendJson(response, 400, { error: 'The selected room does not support that number of guests across the requested rooms.' })
        requestedRoomType = selectedRoom.name
      }

      const { data, error } = await supabase.rpc('submit_public_hotel_enquiry', {
        p_hotel_id: hotelId,
        p_enquiry_type: payload.type || 'booking',
        p_guest_name: payload.name.trim(),
        p_guest_email: payload.email.trim().toLowerCase(),
        p_guest_phone: (payload.phone || '').trim() || null,
        p_requested_room_type: requestedRoomType,
        p_check_in: payload.checkIn || null,
        p_check_out: payload.checkOut || null,
        p_adults: Number(payload.adults ?? payload.guests ?? 1),
        p_children: Number(payload.children ?? 0),
        p_requested_rooms: Number(payload.rooms ?? 1),
        p_message: payload.message.trim(),
      })
      if (error) return sendJson(response, 502, { error: 'Could not save your enquiry. Please try again later.' })
      const savedEnquiry = Array.isArray(data) ? data[0] : null
      if (!savedEnquiry?.enquiry_id) return sendJson(response, 502, { error: 'Enquiry submission did not return a confirmation reference.' })
      return sendJson(response, 201, { received: true, enquiryId: savedEnquiry.enquiry_id, leadId: savedEnquiry.lead_id, createdAt: savedEnquiry.created_at })
    }

    if (url.pathname.startsWith('/api/')) return sendJson(response, 404, { error: 'API route not found.' })
    return sendJson(response, 404, { error: 'Route not found.' })
}

export function createApiServer() {
  return createServer((request, response) => {
    void handleApiRequest(request, response).catch((error) => {
      console.error('Public API request failed:', error)
      if (!response.headersSent) sendJson(response, 500, { error: 'An unexpected server error occurred.' })
      else response.destroy()
    })
  })
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const server = createApiServer()
  server.listen(3001, '127.0.0.1', () => {
    console.log('Velvet Compass API listening at http://127.0.0.1:3001')
  })
}
