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

loadEnvironmentFile(resolve(projectDirectory, '.env'))
loadEnvironmentFile(resolve(projectDirectory, '.env.local'))

const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY
const hotelId = process.env.PUBLIC_HOTEL_ID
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
