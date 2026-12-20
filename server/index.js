import { createServer } from 'node:http'
import { createHash, randomBytes, randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { createClient } from '@supabase/supabase-js'
import Busboy from 'busboy'
import WebSocket from 'ws'

const serverDirectory = dirname(fileURLToPath(import.meta.url))
const projectDirectory = resolve(serverDirectory, '..')
const MAX_BODY_BYTES = 16 * 1024
const MAX_NEWS_BODY_BYTES = 64 * 1024
const MAX_RESUME_BYTES = 5 * 1024 * 1024
const MAX_CAREER_SUBMISSION_BYTES = 20 * 1024 * 1024
const CAREER_RESPONSE_WINDOW = '5–7 business days'
const RATE_LIMIT_WINDOW_MS = 60_000
const RATE_LIMIT_MAX_REQUESTS = 8
const countryDisplayNames = new Intl.DisplayNames(['en'], { type: 'region' })
const enquiryDepartments = {
  general: ['guest_services'],
  room: ['guest_services'],
  restaurant: ['food_beverage'],
  bar: ['food_beverage'],
  spa: ['spa_wellness'],
  beauty: ['spa_wellness'],
  fitness: ['spa_wellness'],
  wellness: ['spa_wellness'],
  pool: ['spa_wellness'],
  services: ['guest_services'],
  concierge: ['guest_services'],
  transfers: ['guest_services'],
  housekeeping: ['housekeeping'],
  room_service: ['food_beverage'],
  facilities: ['guest_services', 'maintenance'],
  careers: ['human_resources'],
  faqs: ['guest_services'],
  location: ['guest_services'],
  about: ['guest_services'],
  gallery: ['guest_services'],
  experience: ['guest_services'],
  guest_stories: ['guest_services'],
  journal: ['guest_services'],
  privacy: ['guest_services'],
}
const enquiryCategoryLabels = {
  general: 'General hotel enquiry',
  room: 'Room enquiry',
  restaurant: 'Restaurant enquiry',
  bar: 'Bar enquiry',
  spa: 'Spa enquiry',
  beauty: 'Beauty treatment enquiry',
  fitness: 'Fitness enquiry',
  wellness: 'Wellness enquiry',
  pool: 'Pool enquiry',
  services: 'Hotel services enquiry',
  concierge: 'Concierge and local guidance enquiry',
  transfers: 'Airport transfer enquiry',
  housekeeping: 'Housekeeping and in-room care enquiry',
  room_service: 'In-room dining enquiry',
  facilities: 'Facilities enquiry',
  careers: 'Careers enquiry',
  faqs: 'Question about the hotel',
  location: 'Location and directions enquiry',
  about: 'About the hotel enquiry',
  gallery: 'Photography enquiry',
  experience: 'Hotel experience enquiry',
  guest_stories: 'Guest stories enquiry',
  journal: 'Journal enquiry',
  privacy: 'Privacy enquiry',
}
const previewRooms = [
  { slug: 'garden-room', name: 'The Garden Room', detail: 'A softer landing · 2 guests · 34 m²', price: 'From ₦185,000 / night', image: 'public-room-one', description: 'A calm, light-filled retreat with considered details and a private view of the garden.', features: ['34 m²', 'Up to 2 guests', 'King bed', 'Garden view'], maxGuests: 2, baseRate: 185000 },
  { slug: 'terrace-suite', name: 'The Terrace Suite', detail: 'Room to linger · 2 guests · 58 m²', price: 'From ₦320,000 / night', image: 'public-room-two', description: 'A generous suite with a private terrace, made for slow mornings and unhurried evenings.', features: ['58 m²', 'Up to 2 guests', 'King bed', 'Private terrace'], maxGuests: 2, baseRate: 320000 },
  { slug: 'velvet-residence', name: 'The Velvet Residence', detail: 'A world of your own · 4 guests · 92 m²', price: 'From ₦540,000 / night', image: 'public-room-three', description: 'A spacious private residence with room to gather, unwind, and make the stay your own.', features: ['92 m²', 'Up to 4 guests', 'Two bedrooms', 'Separate living area'], maxGuests: 4, baseRate: 540000 },
]
const previewDiningProfile = {
  restaurantName: 'The Restaurant',
  restaurantDescription: 'A welcoming dining room for thoughtful meals and unhurried conversation. Menus, cuisine details, and service arrangements will be shared here once confirmed by the hotel.',
  restaurantHours: [],
  dressCode: 'Please contact the hotel to confirm current dress guidance.',
  terraceDetails: 'Terrace access and service details are awaiting confirmation by the hotel.',
  barName: 'The Bar',
  barDescription: 'A relaxed place to meet over a considered drink. The hotel will share verified bar details, offerings, and service times here.',
  barHours: [],
  barHighlights: [],
  imagePaths: [],
  published: false,
}
const previewSpaProfile = {
  spaDescription: 'Spa treatments and current service details are awaiting confirmation by the hotel.',
  spaHours: [],
  beautyDescription: 'Beauty services and current service details are awaiting confirmation by the hotel.',
  beautyHours: [],
  fitnessDescription: 'Fitness and movement facilities are awaiting confirmation by the hotel.',
  fitnessHours: [],
  wellnessDescription: 'Wellness experiences are being prepared and will be described here once confirmed.',
  wellnessHours: [],
  poolDescription: 'Health club and pool access details are awaiting confirmation by the hotel.',
  poolHours: [],
  etiquette: [],
  imagePaths: [],
  published: false,
}
const previewGalleryItems = [
  { id: 'preview-architecture', src: '/images/rooms/rooms-banner.jpg', mediaType: 'image', category: 'architecture', title: 'A considered welcome', caption: 'An inviting first impression, shaped by quiet details.', altText: 'Warm, carefully composed hotel interior', published: true },
  { id: 'preview-garden-room', src: '/images/rooms/garden-room.jpg', mediaType: 'image', category: 'rooms', title: 'The Garden Room', caption: 'A restful retreat with a softer view.', altText: 'The Garden Room guest accommodation', published: true },
  { id: 'preview-terrace-suite', src: '/images/rooms/terrace-suite.jpg', mediaType: 'image', category: 'rooms', title: 'The Terrace Suite', caption: 'Room to linger, from morning through evening.', altText: 'The Terrace Suite guest accommodation', published: true },
  { id: 'preview-dining', src: '/images/rooms/service-breakfast.jpg', mediaType: 'image', category: 'dining', title: 'A slower morning', caption: 'Thoughtful touches for an easy start to the day.', altText: 'Breakfast service prepared for hotel guests', published: true },
  { id: 'preview-wellness', src: '/images/rooms/service-refreshments.jpg', mediaType: 'image', category: 'spa', title: 'A moment to reset', caption: 'Space to pause and make the stay your own.', altText: 'A quiet moment during a hotel stay', published: true },
  { id: 'preview-residence', src: '/images/rooms/velvet-residence-lounge.jpg', mediaType: 'image', category: 'experiences', title: 'Room to gather', caption: 'Comfortable corners for time well spent.', altText: 'The Velvet Residence lounge', published: true },
  { id: 'preview-terrace', src: '/images/rooms/terrace-suite-view.jpg', mediaType: 'image', category: 'destination', title: 'A change of pace', caption: 'A glimpse of the city beyond the hotel.', altText: 'View from a hotel guest room', published: true },
  { id: 'preview-suite-detail', src: '/images/rooms/garden-room-detail.jpg', mediaType: 'image', category: 'architecture', title: 'The thoughtful details', caption: 'A closer look at the details that make a stay.', altText: 'Thoughtful detail in a guest room', published: true },
]

const previewFaqCategories = [
  { title: 'Reservations & payments', description: 'Planning a stay, rates, deposits, and booking changes.', items: [
    { question: 'Does a booking enquiry confirm my reservation?', answer: 'No. An enquiry is a request for the hotel to review. Your stay is confirmed only when the hotel sends you a reservation confirmation.' },
    { question: 'How can I check availability and rates?', answer: 'Use the booking search to explore rooms for your dates. Availability and prices are confirmed by the hotel; contact the team if live inventory is not shown.' },
    { question: 'When will I be charged for my stay?', answer: 'Payment timing and accepted methods depend on the confirmed reservation terms. The enquiry form does not take payment; confirm any deposit or payment deadline with the hotel.' },
    { question: 'How do I change or cancel a reservation?', answer: 'Contact the hotel using the details in your confirmation and include your reservation reference. Any cancellation terms are those stated in your confirmed booking.' },
  ] },
  { title: 'Rooms & your stay', description: 'Room features, occupancy, housekeeping, and guest access.', items: [
    { question: 'What time are check-in and check-out?', answer: 'Please check your reservation confirmation or contact the hotel before travelling. Arrival and departure times can vary by reservation and have not been verified for this preview.' },
    { question: 'Can I request an early check-in or late check-out?', answer: 'Requests depend on room readiness and availability. Contact the hotel in advance; any arrangement is subject to confirmation and may incur a charge.' },
    { question: 'Can I request a particular room or accessibility feature?', answer: 'Share your needs when enquiring or contact the hotel before booking. The team will confirm which room features and arrangements are available for your dates.' },
    { question: 'How do I request extra towels or room refresh service?', answer: 'During an active verified stay, send a request through your guest dashboard. You can also contact Guest Services for assistance.' },
  ] },
  { title: 'Restaurant, bar & dining', description: 'Dining options, in-room service, dietary requests, and opening hours.', items: [
    { question: 'What dining options are available at the hotel?', answer: 'Visit Restaurant & Bar for the latest published information. Menus, service hours, and availability should be confirmed directly with the hotel.' },
    { question: 'Is in-room dining available?', answer: 'In-room dining arrangements and hours can change. Contact Restaurant & Bar or Guest Services to confirm current availability and menu options.' },
    { question: 'Can the restaurant accommodate dietary requirements?', answer: 'Please share dietary requirements with the team before ordering. The restaurant must confirm ingredients, allergen controls, and whether a request can be accommodated.' },
    { question: 'Do I need to reserve a table?', answer: 'Table availability and booking arrangements depend on the service period. Contact the hotel to confirm whether a reservation is recommended.' },
  ] },
  { title: 'Spa, wellness, fitness & pool', description: 'Treatments, appointments, access, and facility availability.', items: [
    { question: 'What spa treatments and wellness experiences can I book?', answer: 'Explore Spa & Wellness for current published experiences, then contact the team to confirm treatment details, prices, and appointment availability.' },
    { question: 'Can non-residents use the spa, gym, or pool?', answer: 'Access rules may vary by facility and date. Please ask the hotel before visiting; access is not guaranteed unless the team confirms it.' },
    { question: 'Should I book a treatment in advance?', answer: 'Advance booking is recommended where appointments are offered. Contact Spa & Wellness to check available times and any preparation guidance.' },
    { question: 'Are children allowed in the pool or wellness areas?', answer: 'Age limits and supervision requirements vary by facility. Confirm the current policy with the hotel before planning your visit.' },
  ] },
  { title: 'Facilities & accessibility', description: 'Hotel amenities, practical access needs, and available equipment.', items: [
    { question: 'Which facilities are available during my visit?', answer: 'The Facilities page lists hotel amenities, but hours and access may change. Contact the hotel to confirm availability for your dates.' },
    { question: 'Does the hotel have Wi-Fi and parking?', answer: 'Please ask the hotel to confirm current Wi-Fi access, parking availability, any restrictions, and applicable charges before arrival.' },
    { question: 'Can the hotel support mobility or other access needs?', answer: 'Contact the hotel before booking and describe the arrangements you need. The team can confirm specific room and public-area features; please do not assume a feature is available until confirmed.' },
    { question: 'Are meeting or event spaces available?', answer: 'Contact the hotel with your event date, guest count, and setup requirements. The team will confirm suitable spaces, services, and availability.' },
  ] },
  { title: 'Arrival, transport & Lagos', description: 'Directions, airport transfers, concierge help, and local guidance.', items: [
    { question: 'Where is the hotel located?', answer: 'The Velvet House is in Lagos, Nigeria. Confirm the exact street address and directions with the hotel before travelling; preview details may not include a verified address.' },
    { question: 'Can the hotel arrange an airport transfer?', answer: 'Airport transfers are subject to availability and confirmation. Contact Guest Services with your flight details and passenger count to ask about arrangements and charges.' },
    { question: 'Can the concierge recommend places to visit?', answer: 'Contact Guest Services for local guidance and help planning your visit. Recommendations, transport, and third-party services should be confirmed directly.' },
    { question: 'When should I share my arrival details?', answer: 'Once your reservation is confirmed, contact the hotel with your expected arrival time and any transfer request so the team can advise on arrangements.' },
  ] },
  { title: 'Guest services & hotel policies', description: 'Special requests, safety, visitors, and service support.', items: [
    { question: 'How do I make a special request before my stay?', answer: 'Use the Contact page or reply to your reservation correspondence. Include your reservation reference and ask the team to confirm whether the request can be accommodated.' },
    { question: 'How can I contact the hotel during my stay?', answer: 'Guests with an active, verified reservation can use the secure guest dashboard for in-stay requests. For urgent matters, use the contact details provided by the hotel.' },
    { question: 'What is the hotel’s smoking or visitor policy?', answer: 'Please ask the hotel for its current visitor, smoking, and conduct policies before your stay. Follow the terms supplied with your confirmed reservation.' },
    { question: 'What should I do if I need urgent assistance?', answer: 'Contact hotel staff immediately using the on-property contact details. For an immediate emergency, contact the appropriate local emergency service.' },
  ] },
  { title: 'Careers & recruitment', description: 'Open roles, applications, and talent introductions.', items: [
    { question: 'How do I apply for a current vacancy?', answer: 'Review the Careers page and use the application link on the role you are interested in. Submit the requested details and documents through the secure form.' },
    { question: 'Can I introduce myself when there are no open roles?', answer: 'Yes. Select “Introduce Yourself” on the Careers page to share your experience and CV for consideration when a suitable future opportunity arises.' },
    { question: 'Who can see my career application and documents?', answer: 'Career submissions are stored privately and are available only to authorized hotel Human Resources staff and the General Manager for recruitment review.' },
    { question: 'When will I hear back about my application?', answer: 'The team usually reviews submissions within 5–7 business days, though timelines can vary. Only shortlisted candidates may receive a further response.' },
  ] },
  { title: 'Privacy, digital access & contact', description: 'Personal information, guest accounts, and getting additional help.', items: [
    { question: 'How do I access the guest dashboard?', answer: 'Guest dashboard access requires an authenticated account linked to a verified reservation. The hotel provides account access as part of the confirmed booking process.' },
    { question: 'How is my personal information used?', answer: 'Information is used to manage your enquiry or stay and is restricted according to the hotel platform’s access controls. Review the Privacy page and contact the hotel with privacy questions.' },
    { question: 'What if I cannot sign in to my guest account?', answer: 'Use the account recovery option on the guest sign-in page. If you still need help, contact the hotel using the email associated with your reservation.' },
    { question: 'I cannot find my answer. How can I reach the team?', answer: 'Send your question through the Contact page and choose the closest topic. Include only the details needed for the team to respond.' },
  ] },
]

const publicPages = [
  { label: 'About', path: '/about' },
  { label: 'Rooms & Suites', path: '/rooms' },
  { label: 'Plan your stay', path: '/booking' },
  { label: 'The Experience', path: '/experience' },
  { label: 'Restaurant & Bar', path: '/restaurant' },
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
  { label: 'Privacy', path: '/privacy' },
]

const publicEditorialPages = {
  services: {
    eyebrow: 'DISCOVER',
    title: 'Our Services',
    accent: 'Services',
    intro: 'Thoughtful services, shaped around the way you like to stay.',
    heroImage: '/images/services/services-hero.jpg',
    features: [
      { eyebrow: 'DISCOVER', title: 'The Restaurant & Bar', description: 'Settle in for thoughtful dining, seasonal flavours, and a welcoming bar. Explore the restaurant and bar, or contact the team to confirm menus, hours, and table availability.', image: '/images/services/restaurant-bar.jpg', link: '/restaurant', action: 'Explore Restaurant & Bar' },
      { eyebrow: 'EXPERIENCES', title: 'Spa Center', description: 'Make room to slow down with restorative treatments and thoughtful care. Discover Spa & Wellness and contact the team to confirm treatments and appointment availability.', image: '/images/services/spa-retreat.jpg', link: '/spa', action: 'Discover Spa & Wellness' },
      { eyebrow: 'MODERN', title: 'Fitness Center', description: 'Keep to your own rhythm with space for movement during your stay. Ask our Spa & Wellness team about fitness facilities, access, and available equipment.', image: '/images/services/fitness-studio.jpg', link: '/enquiry?topic=fitness', action: 'Ask about Fitness & Movement' },
      { eyebrow: 'EXPERIENCES', title: 'The Health Club & Pool', description: 'Find time to recharge with a refreshing visit to the health club and pool. Contact the team to confirm current opening hours, access, and guest arrangements.', image: '/images/services/pool-club.jpg', link: '/enquiry?topic=pool', action: 'Explore Health Club & Pool' },
      { eyebrow: 'PERSONAL SERVICE', title: 'Concierge & Local Guidance', description: 'Ask our Guest Services team for help planning local visits, arranging practical details, or making the most of your time in Lagos. Recommendations and availability are confirmed by the hotel.', image: '/images/services/concierge.jpg', link: '/enquiry?topic=concierge', action: 'Ask the Concierge' },
      { eyebrow: 'ARRIVE WITH EASE', title: 'Airport Transfers', description: 'Let the team know your arrival plans and ask whether a transfer can be arranged. Transfer availability, provider, and pricing are confirmed directly by the hotel.', image: '/images/services/airport-transfer.jpg', link: '/enquiry?topic=transfers', action: 'Ask about Transfers' },
      { eyebrow: 'THOUGHTFUL DETAILS', title: 'Housekeeping & In-Room Care', description: 'For room refreshes, extra amenities, or a housekeeping request during your stay, contact the team. Service times and available options are confirmed by the hotel.', image: '/images/services/housekeeping.jpg', link: '/enquiry?topic=housekeeping', action: 'Contact Housekeeping' },
      { eyebrow: 'AT YOUR DOOR', title: 'In-Room Dining', description: 'Ask the Restaurant & Bar team about in-room dining options, service times, and current menus. Availability and any applicable charges are confirmed before ordering.', image: '/images/services/in-room-dining.jpg', link: '/enquiry?topic=room_service', action: 'Ask about In-Room Dining' },
    ],
    published: false,
    sections: [],
    cards: [],
  },
  facilities: {
    eyebrow: 'THOUGHTFUL COMFORTS',
    title: 'A little room to unwind.',
    accent: 'to unwind.',
    intro: 'Discover the services guests often ask about. Contact the hotel to confirm current availability, access, service hours, and any arrangements for your visit.',
    sections: [
      { title: 'The details, confirmed', body: 'Service availability and arrangements can vary. Our team will confirm the details before you plan around them.' },
      { title: 'A stay that feels easy', body: 'Choose your dates or contact the hotel team with questions about planning your visit.' },
    ],
    cards: [
      { title: 'Airport Transfers', description: 'Ask Guest Services whether airport pick-up or drop-off can be arranged. Availability and charges are confirmed by the hotel.', link: '/enquiry?topic=transfers', action: 'Ask about transfers' },
      { title: 'Guest Parking', description: 'Contact the hotel to confirm parking arrangements, access, and availability for your visit.', link: '/enquiry?topic=facilities&facility=Parking', action: 'Ask about parking' },
      { title: 'In-Room Dining', description: 'Ask the Restaurant & Bar team about current in-room dining choices and service times.', link: '/enquiry?topic=room_service', action: 'Explore in-room dining' },
      { title: 'Swimming Pool & Health Club', description: 'Ask the team to confirm pool and health club access, opening times, and guest arrangements.', link: '/enquiry?topic=pool', action: 'Ask about the pool' },
      { title: 'Fibre Internet & Wi-Fi', description: 'Ask the hotel to confirm guest Wi-Fi access and connectivity details for your stay.', link: '/enquiry?topic=facilities&facility=Wi-Fi', action: 'Ask about Wi-Fi' },
      { title: 'Breakfast', description: 'Contact the Restaurant & Bar team to confirm breakfast service, current options, and hours.', link: '/enquiry?topic=restaurant', action: 'Ask about breakfast' },
      { title: 'Restaurant & Bar', description: 'Explore dining and drinks, and ask the team to confirm menus, service hours, and table availability.', link: '/restaurant', action: 'Explore dining' },
      { title: 'Spa & Wellness', description: 'Ask about current treatments, wellness experiences, opening hours, and appointment availability.', link: '/spa', action: 'Explore Spa & Wellness' },
      { title: 'Fitness & Movement', description: 'Contact Spa & Wellness to confirm fitness facilities, access arrangements, and available equipment.', link: '/enquiry?topic=fitness', action: 'Ask about fitness' },
      { title: 'Beauty Treatments', description: 'Ask the Spa & Wellness team which beauty services and appointment times are currently available.', link: '/enquiry?topic=beauty', action: 'Ask about beauty services' },
      { title: 'Concierge & Local Guidance', description: 'Ask Guest Services for local recommendations or help planning practical details for your stay.', link: '/enquiry?topic=concierge', action: 'Ask the concierge' },
      { title: 'Housekeeping & In-Room Care', description: 'Contact Housekeeping about room refreshes, extra amenities, or other in-room care requests.', link: '/enquiry?topic=housekeeping', action: 'Contact Housekeeping' },
      { title: 'Laundry & Linen', description: 'Ask Housekeeping to confirm laundry options, service times, and any applicable charges.', link: '/enquiry?topic=housekeeping&request=Laundry', action: 'Ask about laundry' },
      { title: 'Rooms & Suites', description: 'Explore guest rooms and suites. Room details, rates, and availability are confirmed by the hotel.', link: '/rooms', action: 'View rooms' },
      { title: 'Meetings & Events', description: 'Contact the hotel to ask about meeting or event spaces, available arrangements, and guest capacity.', link: '/enquiry?topic=facilities&facility=Meetings%20and%20events', action: 'Ask about event spaces' },
      { title: 'Accessibility Arrangements', description: 'Share any access questions with the hotel so the team can confirm available arrangements before your visit.', link: '/enquiry?topic=facilities&facility=Accessibility', action: 'Discuss access needs' },
      { title: 'Terrace & Outdoor Spaces', description: 'Ask the hotel which outdoor spaces are available during your stay and whether reservations are needed.', link: '/enquiry?topic=facilities&facility=Outdoor%20spaces', action: 'Ask about outdoor spaces' },
      { title: 'Guest Support', description: 'For arrival guidance, hotel information, or help planning your stay, contact Guest Services.', link: '/enquiry?topic=services', action: 'Contact Guest Services' },
      { title: 'Luggage Assistance', description: 'Contact Guest Services to ask about luggage assistance and arrangements for your arrival or departure.', link: '/enquiry?topic=services&service=Luggage%20assistance', action: 'Ask about luggage assistance' },
      { title: 'Business Services', description: 'Ask the hotel whether business services or work-friendly facilities are available during your stay.', link: '/enquiry?topic=facilities&facility=Business%20services', action: 'Ask about business services' },
    ],
  },
  careers: {
    eyebrow: 'MAKE HOSPITALITY FEEL DIFFERENT',
    title: 'Bring your care to work.',
    accent: 'care to work.',
    intro: 'We believe the best stays begin with people who take pride in the details. Explore current openings or introduce yourself for consideration when a role that fits your experience becomes available.',
    sections: [
      { title: 'Work with us', body: 'Apply to an active opening with your contact details, experience, skills, cover letter, and résumé.' },
      { title: 'Stay in touch', body: 'If there is no suitable opening, introduce yourself and join the private talent pool. Authorized HR staff and the General Manager can review your profile when a relevant role opens.' },
    ],
    cards: [],
    empty: { title: 'No open roles right now', description: 'Introduce yourself and share your résumé so the People & Culture team can consider your profile for future openings.' },
  },
  faqs: {
    eyebrow: 'YOUR STAY, CONSIDERED',
    title: 'Everything worth knowing.',
    accent: 'worth knowing.',
    intro: 'Thoughtful answers for every part of your visit—from choosing a room to finding your way around. Hotel details that need confirmation are clearly identified, so you can plan with confidence.',
    sections: [],
    cards: [],
    faqCategories: previewFaqCategories,
    faqs: previewFaqCategories.flatMap((category) => category.items),
  },
}

const legacyServiceFeatureImages = [
  '/images/rooms/service-breakfast.jpg',
  'https://images.unsplash.com/photo-1540555700478-4be289fbecef?auto=format&fit=crop&w=1800&q=85',
  'https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b?auto=format&fit=crop&w=1400&q=85',
  'https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=1400&q=85',
]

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
const configuredHotelId = process.env.PUBLIC_HOTEL_ID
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

async function signGuestMessageAttachments(message) {
  const { attachment_paths: attachmentPaths = [], ...safeMessage } = message
  const attachments = await Promise.all(attachmentPaths.map(async (path) => {
    const { data, error } = await supabase.storage.from('guest-request-attachments').createSignedUrl(path, 300)
    if (error || !data?.signedUrl) throw new Error('Could not securely load a guest message attachment.')
    return data.signedUrl
  }))
  return { ...safeMessage, attachments }
}

function isIsoDate(value) {
  return typeof value === 'string'
    && /^\d{4}-\d{2}-\d{2}$/.test(value)
    && !Number.isNaN(Date.parse(`${value}T00:00:00Z`))
    && new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value
}

function readJsonBody(request, maxBytes = MAX_BODY_BYTES) {
  return new Promise((resolveBody, rejectBody) => {
    const chunks = []
    let bytes = 0
    request.on('data', (chunk) => {
      bytes += chunk.length
      if (bytes > maxBytes) {
        if (bytes - chunk.length <= maxBytes) {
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

export function readCareerFiles(request) {
  return new Promise((resolveFiles, rejectFiles) => {
    let parser
    try {
      parser = Busboy({ headers: request.headers, limits: { fileSize: MAX_RESUME_BYTES, files: 5, fields: 0, parts: 5 } })
    } catch {
      rejectFiles(Object.assign(new Error('Send your career documents using the application form.'), { status: 400 }))
      return
    }

    const files = { resume: null, coverLetterDocument: null, supportingDocuments: [] }
    let failure = null
    let totalBytes = 0
    let settled = false
    const rejectOnce = (error) => {
      if (settled) return
      settled = true
      rejectFiles(error)
    }
    request.on('data', (chunk) => {
      totalBytes += chunk.length
      if (totalBytes > MAX_CAREER_SUBMISSION_BYTES && !failure) {
        failure = Object.assign(new Error('Career documents must total 20 MB or less.'), { status: 413 })
        parser.destroy(failure)
      }
    })
    request.on('error', rejectOnce)
    parser.on('file', (fieldName, stream, info) => {
      if (!['resume', 'coverLetterDocument', 'supportingDocuments'].includes(fieldName)) {
        failure ||= Object.assign(new Error('The career form contains an unsupported document field.'), { status: 400 })
        stream.resume()
        return
      }
      const chunks = []
      let fileBytes = 0
      stream.on('limit', () => {
        failure ||= Object.assign(new Error('Each career document must be 5 MB or smaller.'), { status: 413 })
      })
      stream.on('data', (chunk) => {
        fileBytes += chunk.length
        chunks.push(chunk)
      })
      stream.on('end', () => {
        if (!info.filename) return
        if (info.mimeType !== 'application/pdf' || !info.filename.toLowerCase().endsWith('.pdf')) {
          failure ||= Object.assign(new Error('Career documents must be PDF files.'), { status: 415 })
          return
        }
        const file = { buffer: Buffer.concat(chunks), size: fileBytes }
        if (fieldName === 'resume') {
          if (files.resume) failure ||= Object.assign(new Error('Attach only one CV or résumé.'), { status: 400 })
          else files.resume = file
        } else if (fieldName === 'coverLetterDocument') {
          if (files.coverLetterDocument) failure ||= Object.assign(new Error('Attach only one cover letter document.'), { status: 400 })
          else files.coverLetterDocument = file
        } else {
          files.supportingDocuments.push(file)
        }
      })
    })
    parser.on('filesLimit', () => {
      failure ||= Object.assign(new Error('Attach no more than one CV, one cover letter, and three supporting documents.'), { status: 400 })
    })
    parser.on('partsLimit', () => {
      failure ||= Object.assign(new Error('The career form contains too many document parts.'), { status: 400 })
    })
    parser.on('error', (error) => rejectOnce(failure || Object.assign(error, { status: error.status || 400 })))
    parser.on('finish', () => {
      if (settled) return
      if (failure) return rejectOnce(failure)
      if (!files.resume || files.resume.size === 0 || files.resume.buffer.subarray(0, 5).toString('ascii') !== '%PDF-') {
        return rejectOnce(Object.assign(new Error('Attach a valid PDF CV or résumé.'), { status: 400 }))
      }
      const allFiles = [files.resume, files.coverLetterDocument, ...files.supportingDocuments].filter(Boolean)
      if (allFiles.some((file) => file.buffer.subarray(0, 5).toString('ascii') !== '%PDF-')) {
        return rejectOnce(Object.assign(new Error('One or more uploaded documents are not valid PDFs.'), { status: 400 }))
      }
      settled = true
      resolveFiles(files)
    })
    request.pipe(parser)
  })
}

const careerMatchStopWords = new Set(['and', 'the', 'with', 'for', 'from', 'this', 'that', 'you', 'your', 'our', 'are', 'will', 'have', 'has', 'who', 'what', 'how', 'can', 'all', 'work', 'role', 'hotel', 'team', 'years', 'year', 'experience', 'skills', 'ability', 'must', 'plus', 'into'])

function careerMatchTerms(value) {
  return new Set(String(value || '').toLowerCase().match(/[a-z0-9+#.]+/g)?.filter((term) => term.length > 2 && !careerMatchStopWords.has(term)) || [])
}

export function scoreCareerMatch(candidate, opening) {
  const candidateTerms = careerMatchTerms([
    candidate.desired_role,
    ...(Array.isArray(candidate.skills) ? candidate.skills : []),
    candidate.experience_summary,
    candidate.cover_letter,
  ].join(' '))
  const roleTerms = careerMatchTerms(opening.title)
  const requiredSkills = (Array.isArray(opening.required_skills) ? opening.required_skills : [])
    .map((skill) => careerMatchTerms(skill))
    .filter((terms) => terms.size)
  const matchedSkills = requiredSkills.filter((terms) => [...terms].some((term) => candidateTerms.has(term))).length
  const titleMatches = [...roleTerms].filter((term) => candidateTerms.has(term)).length
  const skillScore = requiredSkills.length ? matchedSkills / requiredSkills.length : 0
  const titleScore = roleTerms.size ? titleMatches / roleTerms.size : 0
  const score = Math.round((skillScore * 0.7 + titleScore * 0.3) * 100)
  return {
    score: Math.min(100, Math.round(score)),
    matchedSkills: requiredSkills.filter((terms) => [...terms].some((term) => candidateTerms.has(term))).map((terms) => [...terms].join(' ')),
    meetsExperienceMinimum: Number(candidate.years_experience || 0) >= Number(opening.minimum_experience_years || 0),
  }
}

function isObjectPayload(payload) {
  return payload !== null && typeof payload === 'object' && !Array.isArray(payload)
}

function isValidPhoneNumber(value) {
  const phone = value.trim()
  return phone.length >= 5
    && phone.length <= 40
    && /^\+?[\d\s().-]+$/.test(phone)
    && (phone.match(/\d/g) || []).length >= 5
}

export function validateEnquiry(payload) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return 'Enter valid enquiry details.'
  const { name, email, phone = '', roomSlug = '', roomName = '', checkIn = '', checkOut = '', message, type = 'booking' } = payload
  const enquiryCategory = payload.enquiryCategory ?? (roomSlug ? 'room' : 'general')
  const adults = Number(payload.adults ?? payload.guests ?? 1)
  const children = Number(payload.children ?? 0)
  const requestedRooms = Number(payload.rooms ?? 1)
  if (type !== 'booking' && type !== 'contact') return 'Enquiry type must be booking or contact.'
  if (type === 'contact' && (typeof enquiryCategory !== 'string' || !Object.prototype.hasOwnProperty.call(enquiryDepartments, enquiryCategory))) return 'Choose a valid enquiry category.'
  if (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 120) return 'Name must be between 2 and 120 characters.'
  if (typeof email !== 'string' || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return 'Enter a valid email address.'
  if (typeof phone !== 'string' || phone.length > 40) return 'Phone number must be 40 characters or fewer.'
  if (payload.subject !== undefined && (typeof payload.subject !== 'string' || payload.subject.trim().length > 120)) return 'Subject must be 120 characters or fewer.'
  if (payload.bookingReference !== undefined && (typeof payload.bookingReference !== 'string' || payload.bookingReference.trim().length > 80)) return 'Booking reference must be 80 characters or fewer.'
  if (payload.preferredContactMethod !== undefined
    && (type !== 'contact' || !['email', 'phone'].includes(payload.preferredContactMethod))) return 'Choose email or phone as your preferred contact method.'
  if (payload.preferredContactMethod === 'phone' && !isValidPhoneNumber(phone)) return 'Enter a valid phone number to request a phone response.'
  if (typeof roomSlug !== 'string' || roomSlug.length > 100) return 'Choose a valid room.'
  if (typeof roomName !== 'string' || roomName.length > 120) return 'Room name must be 120 characters or fewer.'
  if (!Number.isInteger(adults) || adults < 1 || adults > 20) return 'Adult count must be between 1 and 20.'
  if (!Number.isInteger(children) || children < 0 || children > 20) return 'Child count must be between 0 and 20.'
  if (!Number.isInteger(requestedRooms) || requestedRooms < 1 || requestedRooms > 10) return 'Room count must be between 1 and 10.'
  if (typeof message !== 'string' || message.trim().length > 2000 || (type === 'contact' && message.trim().length < 1)) return 'Message must be 2,000 characters or fewer and is required for contact enquiries.'
  if (type === 'contact' && roomSlug && !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(roomSlug)) return 'Choose a valid room.'
  if (type === 'booking') {
    if (!isValidPhoneNumber(phone)) return 'Enter a valid primary guest phone number.'
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(roomSlug)) return 'Choose a room before sending a booking enquiry.'
    if (!isIsoDate(checkIn) || !isIsoDate(checkOut) || checkOut <= checkIn) return 'Choose valid arrival and departure dates.'
    if (checkIn < new Date().toISOString().slice(0, 10)) return 'Arrival date cannot be in the past.'
    const identityType = payload.identityDocumentType
    const identityNumber = payload.identityDocumentNumber
    const identityCountry = payload.identityDocumentCountry
    const identityExpiry = payload.identityDocumentExpiry
    const nextOfKinName = payload.nextOfKinName
    const nextOfKinRelationship = payload.nextOfKinRelationship
    const nextOfKinPhone = payload.nextOfKinPhone
    const nextOfKinEmail = payload.nextOfKinEmail
    const guestAddress = payload.guestAddress
    const nextOfKinAddress = payload.nextOfKinAddress
    if (payload.guestDataConsent !== true) return 'Confirm how your guest information may be used before sending your booking request.'
    if (!['passport', 'national_id', 'drivers_license', 'residence_permit'].includes(identityType)) return 'Choose a valid identification document type.'
    if (typeof identityNumber !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9 -]{4,63}$/.test(identityNumber.trim())) return 'Enter a valid identification number.'
    if (typeof identityCountry !== 'string' || identityCountry.trim().length < 2 || identityCountry.trim().length > 80) return 'Enter the issuing country for your identification.'
    if (!isIsoDate(identityExpiry) || identityExpiry <= checkOut) return 'Identification must be valid through your departure date.'
    if (typeof nextOfKinName !== 'string' || nextOfKinName.trim().length < 2 || nextOfKinName.trim().length > 120) return 'Enter your next-of-kin full name.'
    if (typeof nextOfKinRelationship !== 'string' || nextOfKinRelationship.trim().length < 2 || nextOfKinRelationship.trim().length > 80) return 'Enter your relationship to your next of kin.'
    if (typeof nextOfKinPhone !== 'string' || !isValidPhoneNumber(nextOfKinPhone)) return 'Enter a valid next-of-kin phone number.'
    if (typeof nextOfKinEmail !== 'string' || nextOfKinEmail.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(nextOfKinEmail.trim())) return 'Enter a valid next-of-kin email address.'
    for (const [label, address] of [['guest', guestAddress], ['next-of-kin', nextOfKinAddress]]) {
      if (!address || typeof address !== 'object' || Array.isArray(address)) return `Enter the ${label} address.`
      if (typeof address.line1 !== 'string' || address.line1.trim().length < 3 || address.line1.trim().length > 160) return `Enter a valid ${label} street address.`
      if (typeof address.line2 !== 'string' || address.line2.length > 120) return `The ${label} apartment or unit must be 120 characters or fewer.`
      if (typeof address.city !== 'string' || address.city.trim().length < 2 || address.city.trim().length > 100) return `Enter a valid ${label} city or town.`
      if (typeof address.region !== 'string' || address.region.trim().length < 2 || address.region.trim().length > 100) return `Enter a valid ${label} state, province, or region.`
      if (typeof address.postalCode !== 'string' || address.postalCode.length > 20) return `The ${label} postal code must be 20 characters or fewer.`
      if (typeof address.country !== 'string'
        || !/^[A-Z]{2}$/.test(address.country)
        || ['Unknown Region', address.country].includes(countryDisplayNames.of(address.country) || '')) {
        return `Select a valid country for the ${label} address.`
      }
    }
  }
  return null
}

export function validateGuestReview(payload) {
  if (!isObjectPayload(payload)) return 'Enter valid guest review details.'
  if (typeof payload.reservationId !== 'string' || !/^[0-9a-f-]{36}$/i.test(payload.reservationId)) return 'Choose a valid completed reservation.'
  if (!Number.isInteger(payload.rating) || payload.rating < 1 || payload.rating > 5) return 'Choose a rating from one to five stars.'
  if (payload.title !== undefined && (typeof payload.title !== 'string' || payload.title.trim().length > 100)) return 'Review title must be 100 characters or fewer.'
  if (typeof payload.body !== 'string' || payload.body.trim().length < 20 || payload.body.trim().length > 2000) return 'Review details must be between 20 and 2,000 characters.'
  if (payload.displayName !== undefined && (typeof payload.displayName !== 'string' || payload.displayName.trim().length > 80)) return 'Display name must be 80 characters or fewer.'
  if (payload.publicationConsent !== true) return 'Confirm your publication consent for this review.'
  return null
}

export function validateGuestServiceRequest(payload) {
  if (!isObjectPayload(payload)) return 'Enter valid guest service request details.'
  if (typeof payload.reservationId !== 'string' || !/^[0-9a-f-]{36}$/i.test(payload.reservationId)) return 'Choose a valid reservation.'
  if (typeof payload.department !== 'string'
    || !['guest_services', 'housekeeping', 'event_planning', 'food_preparation', 'food_beverage', 'accounts', 'security', 'information_technology', 'maintenance', 'spa_wellness'].includes(payload.department)) {
    return 'Choose a guest-facing hotel department.'
  }
  if (typeof payload.title !== 'string' || payload.title.trim().length < 1 || payload.title.trim().length > 160) {
    return 'Your request must be between 1 and 160 characters.'
  }
  const departmentByCategory = {
    stay: 'guest_services',
    housekeeping: 'housekeeping',
    maintenance: 'maintenance',
    dining: 'food_beverage',
    spa: 'spa_wellness',
    concierge: 'guest_services',
    'front-desk': 'guest_services',
    laundry: 'housekeeping',
    'special-requests': 'guest_services',
    events: 'event_planning',
    billing: 'accounts',
    feedback: 'guest_services',
    notifications: 'guest_services',
    profile: 'guest_services',
    help: 'security',
    services: 'guest_services',
    messages: 'guest_services',
  }
  if (payload.category !== undefined
    && (typeof payload.category !== 'string'
      || !Object.hasOwn(departmentByCategory, payload.category)
      || departmentByCategory[payload.category] !== payload.department)) {
    return 'Choose the correct department for this guest service category.'
  }
  if (payload.details !== undefined && (typeof payload.details !== 'string' || payload.details.trim().length > 2000)) {
    return 'Request details must be 2,000 characters or fewer.'
  }
  if (payload.requestData !== undefined
    && (!isObjectPayload(payload.requestData) || JSON.stringify(payload.requestData).length > 5000)) {
    return 'Enter valid request options under 5,000 characters.'
  }
  if (payload.priority !== undefined && !['low', 'normal', 'high', 'urgent', 'emergency'].includes(payload.priority)) {
    return 'Choose a valid request priority.'
  }
  if (['urgent', 'emergency'].includes(payload.priority)
    && (payload.category !== 'help' || payload.requestData?.urgent !== 'true')) {
    return 'Urgent and emergency priority are available only for explicit Help and Emergency requests.'
  }
  if (payload.items !== undefined
    && (!Array.isArray(payload.items) || payload.items.length > 20
      || payload.items.some((item) => !isObjectPayload(item)
        || typeof item.name !== 'string' || item.name.trim().length < 1 || item.name.trim().length > 120
        || !Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 99))) {
    return 'Add up to 20 valid request items, each with a quantity from 1 to 99.'
  }
  if (payload.requestedFor !== undefined && payload.requestedFor !== null
    && (typeof payload.requestedFor !== 'string'
      || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/.test(payload.requestedFor)
      || !Number.isFinite(Date.parse(payload.requestedFor))
      || Date.parse(payload.requestedFor) <= Date.now())) {
    return 'Choose a valid future time or leave the request set to ASAP.'
  }
  if (payload.requestedForAsap !== undefined && typeof payload.requestedForAsap !== 'boolean') {
    return 'Choose whether this request is ASAP or scheduled.'
  }
  if (payload.requestedFor && payload.requestedForAsap === true) {
    return 'Mark scheduled requests as not ASAP.'
  }
  if (!payload.requestedFor && payload.requestedForAsap === false) {
    return 'Choose a scheduled time or mark this request as ASAP.'
  }
  if (payload.attachmentPaths !== undefined
    && (!Array.isArray(payload.attachmentPaths) || payload.attachmentPaths.length > 1
      || (payload.attachmentPaths.length > 0 && payload.category !== 'maintenance')
      || payload.attachmentPaths.some((path) => typeof path !== 'string' || !/^[0-9a-f-]{36}\/[0-9a-f-]{36}\/[0-9a-f-]{36}$/i.test(path)))) {
    return 'Attach no more than one supported photo.'
  }
  return null
}

const requestRoutingCategories = [
  'stay', 'housekeeping', 'maintenance', 'dining', 'spa', 'concierge',
  'front-desk', 'laundry', 'special-requests', 'events', 'billing',
  'feedback', 'notifications', 'profile', 'help', 'services', 'messages',
]
const requestRoutingDepartments = [
  'housekeeping', 'guest_services', 'event_planning', 'sales_marketing',
  'food_preparation', 'food_beverage', 'purchasing', 'accounts', 'security',
  'information_technology', 'maintenance', 'human_resources', 'spa_wellness',
]
const requestRoutingPriorities = ['low', 'normal', 'high', 'urgent', 'emergency']
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
const timePattern = /^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/

export function validateGuestRequestRoutingRules(rules) {
  if (!Array.isArray(rules) || rules.length < 1 || rules.length > 100) {
    return 'Provide between one and 100 request routing rules.'
  }
  const names = new Set()
  let fallbackCount = 0
  for (const rule of rules) {
    if (!isObjectPayload(rule) || typeof rule.name !== 'string'
      || rule.name.trim().length < 2 || rule.name.trim().length > 100
      || names.has(rule.name.trim().toLowerCase())) {
      return 'Each routing rule needs a unique name between 2 and 100 characters.'
    }
    names.add(rule.name.trim().toLowerCase())
    for (const [field, allowed, maxItems] of [
      ['categories', requestRoutingCategories, 17],
      ['departments', requestRoutingDepartments, 5],
      ['guest_tiers', ['standard', 'loyalty', 'vip'], 3],
      ['match_priorities', requestRoutingPriorities, 5],
    ]) {
      if (!Array.isArray(rule[field]) || rule[field].length > maxItems
        || rule[field].some((value) => !allowed.includes(value))
        || (field === 'departments' && rule[field].length === 0)) {
        return `Choose valid ${field.replaceAll('_', ' ')} for “${rule.name.trim()}”.`
      }
    }
    for (const field of ['sub_categories', 'keywords']) {
      if (!Array.isArray(rule[field]) || rule[field].length > 40
        || rule[field].some((value) => typeof value !== 'string' || value.trim().length < 1 || value.trim().length > 120)) {
        return `Add no more than 40 valid ${field.replaceAll('_', ' ')} to “${rule.name.trim()}”.`
      }
    }
    if (!Array.isArray(rule.room_type_ids) || rule.room_type_ids.length > 100
      || rule.room_type_ids.some((value) => typeof value !== 'string' || !uuidPattern.test(value))) {
      return `Choose valid room types for “${rule.name.trim()}”.`
    }
    if (!requestRoutingPriorities.includes(rule.default_priority)
      || !Number.isInteger(rule.sla_minutes) || rule.sla_minutes < 1 || rule.sla_minutes > 10080
      || !Number.isInteger(rule.sort_order) || rule.sort_order < 0 || rule.sort_order > 10000) {
      return `Choose a valid priority, response target, and rule order for “${rule.name.trim()}”.`
    }
    for (const field of ['time_start', 'time_end', 'off_hours_start', 'off_hours_end']) {
      if (rule[field] !== '' && rule[field] !== null && rule[field] !== undefined
        && (typeof rule[field] !== 'string' || !timePattern.test(rule[field]))) {
        return `Enter a valid 24-hour time for “${rule.name.trim()}”.`
      }
    }
    if (Boolean(rule.time_start) !== Boolean(rule.time_end)
      || Boolean(rule.off_hours_start) !== Boolean(rule.off_hours_end)) {
      return `Set both start and end times, or clear both, for “${rule.name.trim()}”.`
    }
    if (rule.off_hours_message !== null && rule.off_hours_message !== undefined
      && (typeof rule.off_hours_message !== 'string' || rule.off_hours_message.length > 500)) {
      return `Keep the closed-service message for “${rule.name.trim()}” within 500 characters.`
    }
    if (['approval_required', 'fallback', 'active'].some((field) => typeof rule[field] !== 'boolean')) {
      return `Choose valid rule status and approval settings for “${rule.name.trim()}”.`
    }
    if (rule.fallback) {
      fallbackCount += 1
      if (!rule.active) return 'Keep the fallback queue active so new guest requests are never dropped.'
      if (rule.categories.length || rule.sub_categories.length || rule.keywords.length
        || rule.room_type_ids.length || rule.guest_tiers.length || rule.match_priorities.length
        || rule.time_start || rule.off_hours_start) {
        return 'The fallback queue must not have matching conditions.'
      }
    }
  }
  if (fallbackCount !== 1) return 'Keep exactly one fallback queue enabled in your routing configuration.'
  return null
}

export function validateStaffServiceRequestAction(payload) {
  const actions = ['acknowledge', 'assign', 'start', 'hold', 'complete', 'close', 'reject', 'reschedule', 'escalate', 'cancel', 'note', 'handover', 'notifications_read', 'folio_charge']
  if (!isObjectPayload(payload) || !actions.includes(payload.action)) return 'Choose a supported request action.'
  if (payload.action === 'assign'
    && payload.assignedTo !== null
    && (typeof payload.assignedTo !== 'string' || !uuidPattern.test(payload.assignedTo))) {
    return 'Choose an active team member or leave this request unassigned.'
  }
  const reasonLimit = payload.action === 'hold' ? 500 : 1000
  if (['hold', 'cancel', 'escalate'].includes(payload.action)
    && (typeof payload.reason !== 'string' || payload.reason.trim().length < 3 || payload.reason.trim().length > reasonLimit)) {
    return `Enter a reason between 3 and ${reasonLimit.toLocaleString()} characters.`
  }
  if (payload.action === 'reject'
    && (typeof payload.reason !== 'string' || payload.reason.trim().length < 3 || payload.reason.trim().length > 1000
      || typeof payload.alternativeOffer !== 'string' || payload.alternativeOffer.trim().length < 3 || payload.alternativeOffer.trim().length > 1000)) {
    return 'Provide a rejection reason and an alternative offer, each between 3 and 1,000 characters.'
  }
  if (payload.action === 'reschedule'
    && (typeof payload.reason !== 'string' || payload.reason.trim().length < 3 || payload.reason.trim().length > 1000
      || typeof payload.requestedFor !== 'string' || !Number.isFinite(Date.parse(payload.requestedFor))
      || Date.parse(payload.requestedFor) <= Date.now())) {
    return 'Choose a future date and time and provide a reason of 3 to 1,000 characters.'
  }
  if (payload.action === 'complete'
    && ((payload.notes !== undefined && (typeof payload.notes !== 'string' || payload.notes.trim().length > 2000))
      || (payload.photo !== undefined && payload.photo !== null
        && (!isObjectPayload(payload.photo)
          || !['image/jpeg', 'image/png', 'image/webp'].includes(payload.photo.contentType)
          || typeof payload.photo.data !== 'string'
          || payload.photo.data.length > 3_500_000
          || !/^[A-Za-z0-9+/]+={0,2}$/.test(payload.photo.data))))) {
    return 'Add completion notes within 2,000 characters and use a supported photo under 2.5 MB.'
  }
  if (payload.action === 'note' && (typeof payload.body !== 'string' || payload.body.trim().length < 1 || payload.body.trim().length > 4000)) {
    return 'Internal notes must be between 1 and 4,000 characters.'
  }
  if (payload.action === 'handover'
    && (typeof payload.shiftLabel !== 'string' || payload.shiftLabel.trim().length < 1 || payload.shiftLabel.trim().length > 80
      || typeof payload.body !== 'string' || payload.body.trim().length < 1 || payload.body.trim().length > 2000)) {
    return 'Add a shift label and a handover note of up to 2,000 characters.'
  }
  if (payload.action === 'folio_charge'
    && (!Number.isFinite(payload.amount) || payload.amount <= 0 || payload.amount > 100_000_000
      || typeof payload.currency !== 'string' || !/^[A-Z]{3}$/.test(payload.currency)
      || typeof payload.description !== 'string' || payload.description.trim().length < 1 || payload.description.trim().length > 500)) {
    return 'Enter a positive charge, a three-letter currency, and a description of up to 500 characters.'
  }
  return null
}

const serviceRequestTransitions = {
  new: ['accepted', 'cancelled', 'rejected', 'rescheduled', 'escalated'],
  accepted: ['assigned', 'on_hold', 'cancelled', 'rejected', 'rescheduled', 'escalated'],
  assigned: ['in_progress', 'on_hold', 'cancelled', 'rejected', 'rescheduled', 'escalated'],
  in_progress: ['on_hold', 'completed', 'cancelled', 'rejected', 'rescheduled', 'escalated'],
  on_hold: ['assigned', 'in_progress', 'cancelled', 'rejected', 'rescheduled', 'escalated'],
  rescheduled: ['accepted', 'assigned', 'in_progress', 'on_hold', 'cancelled', 'rejected', 'escalated'],
  escalated: ['accepted', 'assigned', 'in_progress', 'on_hold', 'cancelled', 'rejected', 'rescheduled'],
  completed: ['confirmed_by_guest'],
  confirmed_by_guest: ['closed'],
  rejected: [],
  cancelled: [],
  closed: [],
}

export function canTransitionServiceRequestStatus(from, to) {
  return from === to || (serviceRequestTransitions[from] || []).includes(to)
}

export const guestServiceRequestFields = [
  'id', 'reference_number', 'reservation_id', 'booking_id', 'guest_id', 'room_number', 'parent_request_id',
  'hotel_id', 'property_id', 'title', 'department', 'assigned_department', 'status',
  'category', 'sub_category', 'items', 'details', 'request_data', 'attachment_paths',
  'priority', 'requested_for', 'requested_for_asap', 'assigned_to',
  'assigned_employee_id', 'sla_due_at', 'created_at', 'acknowledged_at', 'assigned_at',
  'started_at', 'on_hold_at', 'escalated_at', 'rescheduled_at', 'rejected_at', 'cancelled_at',
  'completed_at', 'confirmed_at', 'closed_at', 'guest_rating', 'guest_feedback',
  'charge_amount', 'charge_currency', 'charge_posted_to_folio', 'board_name',
  'guest_routing_message', 'approval_required', 'hold_reason', 'escalation_reason', 'completion_notes',
  'cancellation_reason', 'rejection_reason', 'alternative_offer',
  'reschedule_reason',
].join(', ')

export function formatGuestServiceRequest(request, attachments = []) {
  return {
    id: request.id,
    reference_number: request.reference_number,
    reservation_id: request.reservation_id,
    booking_id: request.booking_id,
    guest_id: request.guest_id,
    room_number: request.room_number,
    parent_request_id: request.parent_request_id,
    hotel_id: request.hotel_id,
    property_id: request.property_id,
    title: request.title,
    department: request.department,
    assigned_department: request.assigned_department,
    assigned_to: request.assigned_to,
    assigned_employee_id: request.assigned_employee_id,
    status: request.status,
    category: request.category,
    sub_category: request.sub_category,
    items: request.items,
    details: request.details,
    description: request.details,
    attachments,
    priority: request.priority,
    requested_for: request.requested_for_asap ? 'ASAP' : request.requested_for,
    requested_for_asap: request.requested_for_asap,
    sla_due_at: request.sla_due_at,
    created_at: request.created_at,
    acknowledged_at: request.acknowledged_at,
    assigned_at: request.assigned_at,
    started_at: request.started_at,
    on_hold_at: request.on_hold_at,
    escalated_at: request.escalated_at,
    escalation_reason: request.escalation_reason,
    rescheduled_at: request.rescheduled_at,
    rejected_at: request.rejected_at,
    cancelled_at: request.cancelled_at,
    completed_at: request.completed_at,
    confirmed_at: request.confirmed_at,
    closed_at: request.closed_at,
    hold_reason: request.hold_reason,
    completion_notes: request.completion_notes,
    cancellation_reason: request.cancellation_reason,
    rejection_reason: request.rejection_reason,
    alternative_offer: request.alternative_offer,
    reschedule_reason: request.reschedule_reason,
    guest_rating: request.guest_rating,
    guest_feedback: request.guest_feedback,
    charge_amount: request.charge_amount,
    charge_currency: request.charge_currency,
    charge_posted_to_folio: request.charge_posted_to_folio,
    board_name: request.board_name,
    guest_routing_message: request.guest_routing_message,
    approval_required: request.approval_required,
  }
}

async function presentGuestServiceRequest(request) {
  const { attachment_paths: attachmentPaths = [] } = request
  const attachments = await Promise.all(attachmentPaths.map(async (path) => {
    const { data, error } = await supabase.storage.from('guest-request-attachments').createSignedUrl(path, 300)
    if (error || !data?.signedUrl) throw new Error('Could not securely load a guest request attachment.')
    return data.signedUrl
  }))
  return formatGuestServiceRequest(request, attachments)
}

const guestChatDepartments = [
  'guest_services', 'housekeeping', 'event_planning', 'food_preparation',
  'food_beverage', 'accounts', 'security', 'information_technology',
  'maintenance', 'spa_wellness',
]

export function validateGuestChatMessage(payload) {
  if (!isObjectPayload(payload)) return 'Enter a message to send to the hotel team.'
  if (payload.message !== undefined && typeof payload.message !== 'string') return 'Enter a valid message.'
  const message = typeof payload.message === 'string' ? payload.message.trim() : ''
  if (message.length > 3000 || (!message && !Array.isArray(payload.attachmentPaths))) {
    return 'Your message must be between 1 and 3,000 characters.'
  }
  if (payload.attachmentPaths !== undefined
    && (!Array.isArray(payload.attachmentPaths) || payload.attachmentPaths.length > 3
      || payload.attachmentPaths.some((path) => typeof path !== 'string' || !/^[0-9a-f-]{36}\/[0-9a-f-]{36}\/[0-9a-f-]{36}$/i.test(path)))) {
    return 'Attach up to three supported photos.'
  }
  if (!message && payload.attachmentPaths.length === 0) return 'Write a message or attach a photo.'
  return null
}

export function canAccessGuestChats(membership, department) {
  if (!membership) return false
  if (['general_manager', 'managing_director'].includes(membership.access_level)) return true
  return typeof department === 'string'
    && membership.department === department
    && guestChatDepartments.includes(department)
}

export function isGuestServiceWindowOpen(reservation, now = new Date()) {
  if (!reservation || reservation.status !== 'checked_in' || !isIsoDate(reservation.check_out)) return false
  const checkoutTime = typeof reservation.checkout_time === 'string'
    && /^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/.test(reservation.checkout_time)
    ? reservation.checkout_time
    : '11:00:00'
  try {
    const parts = new Intl.DateTimeFormat('en', {
      timeZone: reservation.hotel_timezone || 'UTC',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(now)
    const local = Object.fromEntries(parts.map(({ type, value }) => [type, value]))
    const localDate = `${local.year}-${local.month}-${local.day}`
    if (localDate > reservation.check_out) return false
    if (localDate < reservation.check_out) return true
    return `${local.hour}:${local.minute}:${local.second}` < checkoutTime
  } catch {
    return false
  }
}

export function validateBookingPreferences(payload) {
  const textFields = [
    ['guestNationality', 'Nationality', 2],
    ['preferredLanguage', 'Preferred language', 80],
    ['accessibilityNeeds', 'Accessibility needs', 1000],
    ['dietaryRequirements', 'Dietary requirements', 500],
  ]
  for (const [field, label, maxLength] of textFields) {
    const value = payload[field]
    if (value !== undefined && value !== null && (typeof value !== 'string' || value.length > maxLength)) {
      return `${label} must be ${maxLength} characters or fewer.`
    }
  }
  const nationality = payload.guestNationality
  if (typeof nationality === 'string' && nationality !== ''
    && (!/^[A-Z]{2}$/.test(nationality)
      || ['Unknown Region', nationality].includes(countryDisplayNames.of(nationality) || ''))) {
    return 'Select a valid nationality.'
  }
  const arrivalTime = payload.arrivalTime
  if (arrivalTime !== undefined && arrivalTime !== null && arrivalTime !== ''
    && (typeof arrivalTime !== 'string' || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(arrivalTime))) {
    return 'Enter a valid estimated arrival time.'
  }
  return null
}

function allowRequest(request) {
  const route = new URL(request.url || '/', 'http://localhost').pathname
  const key = `${request.socket.remoteAddress || 'unknown'}:${request.method || 'GET'}:${route}`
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

export function canViewGuestRecords(membership) {
  return ['general_manager', 'managing_director'].includes(membership.access_level)
    || (membership.department === 'guest_services' && (
      membership.access_level === 'department_manager'
      || (membership.permissions || []).includes('reservations.view')
      || (membership.permissions || []).includes('reservations.manage')
    ))
}

export function canViewDepartmentPublicEnquiries(membership) {
  return ['general_manager', 'managing_director'].includes(membership.access_level)
    || (Boolean(membership.department)
      && (membership.access_level === 'department_manager'
        || (membership.permissions || []).includes('enquiries.view')
        || (membership.department === 'guest_services'
          && ((membership.permissions || []).includes('reservations.view')
            || (membership.permissions || []).includes('reservations.manage')))))
}

export function canViewHotelReviews(membership) {
  return canModerateHotelReviews(membership)
    || (membership.department === 'guest_services' && (membership.permissions || []).includes('reviews.view'))
}

export function canModerateHotelReviews(membership) {
  return membership.access_level === 'general_manager'
    || (membership.department === 'guest_services' && (
      membership.access_level === 'department_manager'
      || (membership.permissions || []).includes('reviews.manage')
    ))
}

export function canManageHotelNews(membership) {
  return membership.access_level === 'general_manager'
    || (membership.department === 'sales_marketing' && (
      membership.access_level === 'department_manager'
      || (membership.permissions || []).includes('news.manage')
    ))
}

export function canApproveHotelNews(membership) {
  return membership.access_level === 'general_manager'
}

export function validateHotelNewsArticle(payload) {
  if (!isObjectPayload(payload)) return 'Enter valid journal article details.'
  if (typeof payload.title !== 'string' || payload.title.trim().length < 5 || payload.title.trim().length > 140) {
    return 'Article title must be between 5 and 140 characters.'
  }
  if (!['weekly', 'monthly', 'yearly'].includes(payload.edition)) return 'Choose a weekly, monthly, or annual edition.'
  if (typeof payload.category !== 'string' || payload.category.trim().length < 2 || payload.category.trim().length > 60) {
    return 'Article category must be between 2 and 60 characters.'
  }
  if (typeof payload.excerpt !== 'string' || payload.excerpt.trim().length < 30 || payload.excerpt.trim().length > 300) {
    return 'Article summary must be between 30 and 300 characters.'
  }
  if (typeof payload.body !== 'string' || payload.body.trim().length < 100 || payload.body.trim().length > 20000) {
    return 'Article body must be between 100 and 20,000 characters.'
  }
  if (typeof payload.coverImage !== 'string' || payload.coverImage.trim().length > 2048
    || !(payload.coverImage.trim().startsWith('/')
      && !payload.coverImage.trim().startsWith('//')
      && !payload.coverImage.includes('\\')
      && !/\s/.test(payload.coverImage)
      || /^https:\/\/[^\s\\]+$/i.test(payload.coverImage.trim()))) {
    return 'Cover image must be an HTTPS URL or a site-root path.'
  }
  if (payload.publishAt !== undefined && payload.publishAt !== null && payload.publishAt !== '') {
    if (typeof payload.publishAt !== 'string' || Number.isNaN(Date.parse(payload.publishAt))) {
      return 'Choose a valid publication date and time.'
    }
  }
  return null
}

async function authorizeHotelStaff(request, targetHotelId, authorize, { allowIncompleteOnboarding = false } = {}) {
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
  if (!allowIncompleteOnboarding) {
    const { data: onboarding, error: onboardingError } = await supabase.from('employee_onboarding')
      .select('status')
      .eq('hotel_id', targetHotelId)
      .eq('employee_id', user.id)
      .maybeSingle()
    if (onboardingError) return { error: 'Could not verify employee onboarding status.', status: 502 }
    if (onboarding?.status !== 'complete') return { error: 'Complete employee onboarding and referee verification before using hotel staff services.', status: 403 }
  }
  return { user, membership }
}

function emailConfigurationError() {
  return !resendApiKey || !emailFrom
    ? 'Transactional email is not configured. Set RESEND_API_KEY and HOTEL_EMAIL_FROM before sending applicant acknowledgements, invitations, or booking confirmations.'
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

async function sendEmployeeVerificationCode({ email, displayName, department, hotelName, code }) {
  const safeName = escapeHtml(displayName)
  const safeDepartment = escapeHtml(department)
  const safeHotelName = escapeHtml(hotelName)
  await sendEmail({
    to: email,
    subject: `Your approved ${safeHotelName} employee account`,
    html: `<div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;color:#26382f"><h1>Your employee account is approved.</h1><p>Hello ${safeName},</p><p>Your request to join <strong>${safeHotelName}</strong> in ${safeDepartment} has been approved. Enter this one-time code on the Hotel team sign-in page to begin your secure onboarding:</p><p style="font-size:30px;font-weight:700;letter-spacing:8px">${escapeHtml(code)}</p><p>This code expires shortly and is for your use only. The hotel will never ask you to forward it.</p></div>`,
    text: `Hello ${displayName}, your employee account for ${hotelName} (${department}) is approved. Enter this one-time code on the Hotel team sign-in page: ${code}. The code expires shortly. Do not forward it.`,
  })
}

async function sendCareerAcknowledgement({ email, displayName, hotelName, candidateType, applicationId }) {
  const safeName = escapeHtml(displayName)
  const safeHotelName = escapeHtml(hotelName)
  const safeResponseWindow = escapeHtml(CAREER_RESPONSE_WINDOW)
  const isIntroduction = candidateType === 'introduction'
  const referenceLabel = isIntroduction ? 'Talent profile reference' : 'Application reference'
  await sendEmail({
    to: email,
    subject: `${isIntroduction ? 'Talent introduction' : 'Career application'} received · ${hotelName}`,
    idempotencyKey: `career-acknowledgement-${applicationId}`,
    html: `<div style="font-family:Arial,sans-serif;max-width:620px;margin:auto;color:#26382f"><p style="letter-spacing:.14em;color:#927348;font-size:12px">THE VELVET HOUSE · PEOPLE &amp; CULTURE</p><h1>Thank you for reaching out.</h1><p>Hello ${safeName},</p><p>We’ve received your ${isIntroduction ? 'talent introduction' : 'career application'} and securely shared it with the authorized People &amp; Culture team at ${safeHotelName}.</p><p><strong>What happens next?</strong> Our team usually reviews submissions within ${safeResponseWindow}. If your experience aligns with a current or future opportunity, we’ll contact you using the details you provided. Please note that timelines can vary and only shortlisted candidates may receive a further response.</p><p>${referenceLabel}: <strong>${escapeHtml(applicationId)}</strong></p><p>This message confirms receipt only; it is not an offer of employment.</p></div>`,
    text: `Hello ${displayName},\n\nWe’ve received your ${isIntroduction ? 'talent introduction' : 'career application'} and securely shared it with the authorized People & Culture team at ${hotelName}.\n\nOur team usually reviews submissions within ${CAREER_RESPONSE_WINDOW}. If your experience aligns with a current or future opportunity, we’ll contact you using the details you provided. Timelines can vary and only shortlisted candidates may receive a further response.\n\n${referenceLabel}: ${applicationId}\n\nThis message confirms receipt only; it is not an offer of employment.`,
  })
}

async function sendPublicEnquiryAcknowledgement({ email, displayName, hotelName, enquiryId, enquiryType, category }) {
  const safeName = escapeHtml(displayName)
  const safeHotelName = escapeHtml(hotelName)
  const safeCategory = escapeHtml(category)
  const isBookingRequest = enquiryType === 'booking'
  const subject = isBookingRequest
    ? `Booking request received · ${hotelName}`
    : `Your enquiry to ${hotelName} has been received`
  const receiptMessage = isBookingRequest
    ? 'We have received your booking request. This is not a confirmed reservation; our team will review availability and follow up using the contact details you provided.'
    : `We have received your ${category.toLowerCase()} and shared it with the appropriate hotel team. A team member will follow up using the contact details you provided.`
  await sendEmail({
    to: email,
    subject,
    idempotencyKey: `public-enquiry-acknowledgement-${enquiryId}`,
    html: `<div style="font-family:Arial,sans-serif;max-width:620px;margin:auto;color:#26382f"><p style="letter-spacing:.14em;color:#927348;font-size:12px">THE VELVET HOUSE · GUEST SERVICES</p><h1>Thank you for getting in touch.</h1><p>Hello ${safeName},</p><p>${isBookingRequest ? 'We have received your booking request.' : `We have received your <strong>${safeCategory}</strong> and shared it with the appropriate hotel team.`}</p><p>${isBookingRequest ? 'This is not a confirmed reservation. Our team will review availability and follow up using the contact details you provided.' : 'A team member will follow up using the contact details you provided.'}</p><p>Reference: <strong>${escapeHtml(enquiryId)}</strong></p><p>This email confirms receipt only. If your enquiry is urgent, please contact the hotel directly.</p></div>`,
    text: `Hello ${displayName},\n\n${receiptMessage}\n\nReference: ${enquiryId}\n\nThis email confirms receipt only. If your enquiry is urgent, please contact the hotel directly.`,
  })
}

async function sendGuestReviewAcknowledgement({ email, displayName, hotelName, reviewId }) {
  const safeName = escapeHtml(displayName)
  const safeHotelName = escapeHtml(hotelName)
  await sendEmail({
    to: email,
    subject: `Your guest review was received · ${hotelName}`,
    idempotencyKey: `guest-review-acknowledgement-${reviewId}`,
    html: `<div style="font-family:Arial,sans-serif;max-width:620px;margin:auto;color:#26382f"><p style="letter-spacing:.14em;color:#927348;font-size:12px">THE VELVET HOUSE · GUEST SERVICES</p><h1>Thank you for sharing your experience.</h1><p>Hello ${safeName},</p><p>Your review has been received by ${safeHotelName} and is awaiting review by the hotel team before it can appear on Guest Stories.</p><p>Reference: <strong>${escapeHtml(reviewId)}</strong></p><p>This message confirms receipt only; it does not confirm publication.</p></div>`,
    text: `Hello ${displayName},\n\nYour review has been received by ${hotelName} and is awaiting review by the hotel team before it can appear on Guest Stories.\n\nReference: ${reviewId}\n\nThis message confirms receipt only; it does not confirm publication.`,
  })
}

async function sendStaffAccountApplicantAcknowledgement({ email, displayName, department, hotelName, requestId }) {
  const safeName = escapeHtml(displayName)
  const safeDepartment = escapeHtml(department)
  const safeHotelName = escapeHtml(hotelName)
  await sendEmail({
    to: email,
    subject: `Your hotel team application was received · ${hotelName}`,
    idempotencyKey: `staff-account-applicant-acknowledgement-${requestId}`,
    html: `<div style="font-family:Arial,sans-serif;max-width:620px;margin:auto;color:#26382f"><p style="letter-spacing:.14em;color:#927348;font-size:12px">THE VELVET HOUSE · PEOPLE &amp; CULTURE</p><h1>Thank you for your interest.</h1><p>Hello ${safeName},</p><p>Your request to join the ${safeDepartment} team at ${safeHotelName} has been received and routed to authorized hotel approvers for review.</p><p>No employee account is created until an authorized General Manager or HR approver reviews and approves the request. The hotel will contact you using the details you provided.</p><p>Reference: <strong>${escapeHtml(requestId)}</strong></p><p>This email confirms receipt only and is not an offer of employment.</p></div>`,
    text: `Hello ${displayName},\n\nYour request to join the ${department} team at ${hotelName} has been received and routed to authorized hotel approvers for review. No employee account is created until an authorized General Manager or HR approver reviews and approves the request. The hotel will contact you using the details you provided.\n\nReference: ${requestId}\n\nThis email confirms receipt only and is not an offer of employment.`,
  })
}

async function sendStaffAccountRequestNotification({ email, displayName, department, hotelName, requestId }) {
  const safeName = escapeHtml(displayName)
  const safeDepartment = escapeHtml(department)
  const safeHotelName = escapeHtml(hotelName)
  const reviewUrl = `${publicSiteUrl}/`
  await sendEmail({
    to: email,
    subject: `Employee access request · ${safeHotelName}`,
    idempotencyKey: `staff-account-request-${requestId}-${createHash('sha256').update(email.toLowerCase()).digest('hex').slice(0, 12)}`,
    html: `<div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;color:#26382f"><h1>A hotel team access request needs review.</h1><p>${safeName} has requested consideration for a position in ${safeDepartment} at ${safeHotelName}.</p><p>Review the application in the protected People &amp; Culture workspace. No employee login is created until an authorized General Manager or HR manager approves it.</p><p><a href="${escapeHtml(reviewUrl)}">Open the hotel team workspace</a></p></div>`,
    text: `${displayName} has requested consideration for a position in ${department} at ${hotelName}. Review it in the protected People & Culture workspace. No employee login is created until an authorized General Manager or HR manager approves it: ${reviewUrl}`,
  })
}

async function recordEnquiryDelivery(enquiryId, notification, acknowledgement) {
  try {
    const { error } = await supabase.from('public_hotel_enquiries')
      .update({
        notification_status: notification.status,
        notification_error: notification.error,
        acknowledgement_status: acknowledgement.status,
        acknowledgement_error: acknowledgement.error,
      })
      .eq('id', enquiryId)
    if (error) throw error
  } catch (error) {
    console.error('Could not persist public enquiry delivery statuses:', error)
    if (notification.status === 'sent') notification.status = 'unknown'
    if (acknowledgement.status === 'sent') acknowledgement.status = 'unknown'
  }
}

async function acknowledgePublicEnquiry({ enquiryId, guestName, guestEmail, hotelName, enquiryType, category }) {
  try {
    await sendPublicEnquiryAcknowledgement({
      email: guestEmail,
      displayName: guestName,
      hotelName,
      enquiryId,
      enquiryType,
      category,
    })
    return { status: 'sent', error: null }
  } catch (error) {
    console.error('Guest enquiry acknowledgement failed:', error)
    return { status: 'failed', error: 'The guest acknowledgement could not be delivered.' }
  }
}

async function notifyRoomEnquiry({ enquiryId, targetHotelId, hotelName, guestName, guestEmail, guestPhone, roomName, message }) {
  if (!supabase) return { status: 'failed', error: 'Hotel staff notifications are not configured.' }
  const { data: members, error: membersError } = await supabase.from('hotel_members')
    .select('user_id, department, access_level')
    .eq('hotel_id', targetHotelId)
    .eq('active', true)
  if (membersError) return { status: 'failed', error: 'Could not load eligible hotel enquiry recipients.' }

  const recipients = (members || []).filter((member) =>
    member.department === 'guest_services'
      || ['general_manager', 'managing_director'].includes(member.access_level))
  const recipientLookups = await Promise.all(recipients.map(async (member) => {
    const { data, error } = await supabase.auth.admin.getUserById(member.user_id)
    return { email: error ? null : data.user?.email?.trim().toLowerCase() || null, failed: Boolean(error) }
  }))
  const emails = [...new Set(recipientLookups.map((result) => result.email).filter(Boolean))]
  if (!emails.length) return { status: 'failed', error: 'No eligible Front Desk, Reservations, or hotel leader email addresses are available.' }

  const safeHotelName = escapeHtml(hotelName)
  const safeGuestName = escapeHtml(guestName)
  const safeGuestEmail = escapeHtml(guestEmail)
  const safeGuestPhone = escapeHtml(guestPhone || 'Not provided')
  const safeRoomName = escapeHtml(roomName)
  const safeMessage = escapeHtml(message)
  const staffUrl = `${publicSiteUrl}/`
  const deliveryResults = await Promise.allSettled(emails.map((email) => sendEmail({
    to: email,
    subject: `Room enquiry · ${safeRoomName} · ${safeHotelName}`,
    idempotencyKey: `room-enquiry-${enquiryId}-${createHash('sha256').update(email).digest('hex').slice(0, 12)}`,
    html: `<div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;color:#26382f"><h1>A room enquiry needs a reply.</h1><p>A guest has asked about <strong>${safeRoomName}</strong> at ${safeHotelName}.</p><p><strong>Guest:</strong> ${safeGuestName}<br><strong>Email:</strong> ${safeGuestEmail}<br><strong>Phone:</strong> ${safeGuestPhone}</p><p style="white-space:pre-wrap"><strong>Message:</strong><br>${safeMessage}</p><p><a href="${escapeHtml(staffUrl)}">Open the hotel team workspace</a></p></div>`,
    text: `A guest has asked about ${roomName} at ${hotelName}.\nGuest: ${guestName}\nEmail: ${guestEmail}\nPhone: ${guestPhone || 'Not provided'}\n\nMessage:\n${message}\n\nOpen the hotel team workspace: ${staffUrl}`,
  })))
  const failedDeliveries = deliveryResults.filter((result) => result.status === 'rejected').length
  if (failedDeliveries || recipientLookups.some((result) => result.failed || !result.email)) {
    return { status: 'failed', error: 'One or more eligible hotel staff notifications could not be delivered.' }
  }
  return { status: 'sent', error: null }
}

async function notifyServiceEnquiry({ enquiryId, targetHotelId, hotelName, guestName, guestEmail, guestPhone, category, message }) {
  if (!supabase) return { status: 'failed', error: 'Hotel staff notifications are not configured.' }
  const departments = enquiryDepartments[category]
  if (!departments) return { status: 'failed', error: 'The enquiry category is not configured for staff routing.' }
  const { data: members, error: membersError } = await supabase.from('hotel_members')
    .select('user_id, department, access_level')
    .eq('hotel_id', targetHotelId)
    .eq('active', true)
  if (membersError) return { status: 'failed', error: 'Could not load eligible hotel enquiry recipients.' }

  const recipients = (members || []).filter((member) =>
    departments.includes(member.department)
      || ['general_manager', 'managing_director'].includes(member.access_level))
  const recipientLookups = await Promise.all(recipients.map(async (member) => {
    const { data, error } = await supabase.auth.admin.getUserById(member.user_id)
    return { email: error ? null : data.user?.email?.trim().toLowerCase() || null, failed: Boolean(error) }
  }))
  const emails = [...new Set(recipientLookups.map((result) => result.email).filter(Boolean))]
  if (!emails.length) return { status: 'failed', error: 'No eligible department or hotel leader email addresses are available.' }

  const categoryLabel = enquiryCategoryLabels[category]
  const safeHotelName = escapeHtml(hotelName)
  const safeGuestName = escapeHtml(guestName)
  const safeGuestEmail = escapeHtml(guestEmail)
  const safeGuestPhone = escapeHtml(guestPhone || 'Not provided')
  const safeCategory = escapeHtml(categoryLabel)
  const safeMessage = escapeHtml(message)
  const staffUrl = `${publicSiteUrl}/`
  const deliveryResults = await Promise.allSettled(emails.map((email) => sendEmail({
    to: email,
    subject: `${categoryLabel} · ${safeHotelName}`,
    idempotencyKey: `public-enquiry-${enquiryId}-${createHash('sha256').update(email).digest('hex').slice(0, 12)}`,
    html: `<div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;color:#26382f"><h1>A guest enquiry needs a reply.</h1><p><strong>Category:</strong> ${safeCategory}<br><strong>Hotel:</strong> ${safeHotelName}</p><p><strong>Guest:</strong> ${safeGuestName}<br><strong>Email:</strong> ${safeGuestEmail}<br><strong>Phone:</strong> ${safeGuestPhone}</p><p style="white-space:pre-wrap"><strong>Details:</strong><br>${safeMessage}</p><p><a href="${escapeHtml(staffUrl)}">Open the hotel team workspace</a></p></div>`,
    text: `A guest enquiry needs a reply.\nCategory: ${categoryLabel}\nHotel: ${hotelName}\nGuest: ${guestName}\nEmail: ${guestEmail}\nPhone: ${guestPhone || 'Not provided'}\n\nDetails:\n${message}\n\nOpen the hotel team workspace: ${staffUrl}`,
  })))
  const failedDeliveries = deliveryResults.filter((result) => result.status === 'rejected').length
  if (failedDeliveries || recipientLookups.some((result) => result.failed || !result.email)) {
    return { status: 'failed', error: 'One or more eligible department staff notifications could not be delivered.' }
  }
  return { status: 'sent', error: null }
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
    imagePaths: Array.isArray(row.image_paths) ? row.image_paths : [],
    checkInDetails: row.check_in_details || '',
    checkOutDetails: row.check_out_details || '',
    arrivalInstructions: row.arrival_instructions || '',
    petPolicy: row.pet_policy || '',
    childrenPolicy: row.children_policy || '',
  }
}

async function loadPublishedHotel(selectedHotelId = configuredHotelId) {
  if (!supabase || !selectedHotelId) return { hotel: null, error: null }
  const { data: hotel, error } = await supabase
    .from('hotels')
    .select('id, slug, name, address, city, country, phone, email, website_url, latitude, longitude')
    .eq('id', selectedHotelId)
    .eq('published', true)
    .maybeSingle()
  return { hotel, error }
}

async function loadPublicLocations() {
  if (!supabase) return { locations: [], error: null }
  const { data, error } = await supabase.from('hotels')
    .select('slug, name, address, city, country, phone, email, website_url, latitude, longitude')
    .eq('published', true)
    .order('city')
    .order('name')
  return { locations: data || [], error }
}

async function handleApiRequest(request, response) {
    const url = new URL(request.url || '/', 'http://localhost')
    const method = request.method || 'GET'
    let hotelId = configuredHotelId
    const isPublicHotelRequest = url.pathname.startsWith('/api/public/')
    const requestedProperty = isPublicHotelRequest ? url.searchParams.get('property') : null
    if (requestedProperty) {
      if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(requestedProperty)) {
        return sendJson(response, 400, { error: 'Choose a valid hotel location.' })
      }
      if (!supabase) return sendJson(response, 503, { error: 'Hotel locations are not configured.' })
      const { data: selectedHotel, error: selectedHotelError } = await supabase.from('hotels')
        .select('id')
        .eq('slug', requestedProperty)
        .eq('published', true)
        .maybeSingle()
      if (selectedHotelError) return sendJson(response, 502, { error: 'Could not verify the selected hotel location.' })
      if (!selectedHotel) return sendJson(response, 404, { error: 'This hotel location is not available.' })
      hotelId = selectedHotel.id
    } else if (isPublicHotelRequest && !hotelId && supabase) {
      const { data: publishedHotels, error: publishedHotelsError } = await supabase.from('hotels')
        .select('id')
        .eq('published', true)
        .limit(2)
      if (publishedHotelsError) return sendJson(response, 502, { error: 'Could not load published hotel locations.' })
      if (publishedHotels?.length === 1) hotelId = publishedHotels[0].id
    }

    if ((method === 'GET' || method === 'PUT') && url.pathname === '/api/staff/request-routing') {
      if (!supabase) return sendJson(response, 503, { error: 'Hotel request routing is not configured.' })
      const targetHotelId = method === 'GET'
        ? url.searchParams.get('hotelId') || ''
        : ''
      let payload
      if (method === 'PUT') {
        if (!(request.headers['content-type'] || '').toLowerCase().includes('application/json')) {
          return sendJson(response, 415, { error: 'Content-Type must be application/json.' })
        }
        try {
          payload = await readJsonBody(request)
        } catch (error) {
          return sendJson(response, error.status || 400, { error: error.message || 'Could not read request routing rules.' })
        }
        if (!isObjectPayload(payload) || typeof payload.hotelId !== 'string') {
          return sendJson(response, 400, { error: 'Choose a hotel before saving request routing rules.' })
        }
      }
      const hotelId = targetHotelId || payload.hotelId
      const authorization = await authorizeHotelStaff(
        request,
        hotelId,
        (membership) => membership.access_level === 'general_manager',
      )
      if (authorization.error) return sendJson(response, authorization.status, { error: authorization.error })

      if (method === 'GET') {
        const [{ data: rules, error: rulesError }, { data: roomTypes, error: roomTypesError }] = await Promise.all([
          supabase.from('service_request_routing_rules')
            .select('*')
            .eq('hotel_id', hotelId)
            .order('sort_order')
            .order('name'),
          supabase.from('room_types')
            .select('id, name')
            .eq('hotel_id', hotelId)
            .eq('active', true)
            .order('name'),
        ])
        if (rulesError) return sendJson(response, 502, { error: 'Could not load this hotel’s request routing rules.' })
        if (roomTypesError) return sendJson(response, 502, { error: 'Could not load this hotel’s room types.' })
        return sendJson(response, 200, { rules: rules || [], roomTypes: roomTypes || [] })
      }

      const validationError = validateGuestRequestRoutingRules(payload.rules)
      if (validationError) return sendJson(response, 400, { error: validationError })
      const { data: rules, error: saveError } = await supabase.rpc('replace_service_request_routing_rules', {
        target_hotel_id: hotelId,
        rule_payload: payload.rules,
      })
      if (saveError) {
        console.error('Request routing rules could not be saved:', saveError.message)
        return sendJson(response, 502, { error: 'Could not save request routing rules. Your previous rules are unchanged.' })
      }
      return sendJson(response, 200, { rules: rules || [] })
    }

    const staffRequestPath = url.pathname.match(/^\/api\/staff\/service-requests(?:\/([0-9a-f-]{36}))?$/i)
    if (staffRequestPath && (method === 'GET' || method === 'PATCH')) {
      if (!supabase) return sendJson(response, 503, { error: 'Staff request boards are not configured.' })
      const targetHotelId = url.searchParams.get('hotelId') || ''
      if (!uuidPattern.test(targetHotelId)) return sendJson(response, 400, { error: 'Choose a valid hotel location.' })
      let payload
      if (method === 'PATCH') {
        if (!(request.headers['content-type'] || '').toLowerCase().includes('application/json')) {
          return sendJson(response, 415, { error: 'Content-Type must be application/json.' })
        }
        try {
          payload = await readJsonBody(request, 5 * 1024 * 1024)
        } catch (error) {
          return sendJson(response, error.status || 400, { error: error.message || 'Could not read the request action.' })
        }
        const validationError = validateStaffServiceRequestAction(payload)
        if (validationError) return sendJson(response, 400, { error: validationError })
      }

      const authorization = await authorizeHotelStaff(request, targetHotelId, (membership) => {
        const leadership = ['general_manager', 'managing_director'].includes(membership.access_level)
        return leadership || membership.access_level === 'department_manager'
          || (membership.permissions || []).some((permission) => [
            method === 'GET' || payload?.action === 'notifications_read' ? 'requests.view' : 'requests.manage',
            'requests.view_all',
            'requests.manage_all',
          ].includes(permission))
      })
      if (authorization.error) return sendJson(response, authorization.status, { error: authorization.error })
      const { membership, user } = authorization
      const leadership = ['general_manager', 'managing_director'].includes(membership.access_level)
      const canViewAll = leadership || (membership.permissions || []).includes('requests.view_all')
        || (membership.permissions || []).includes('requests.manage_all')
      const canManageAll = leadership || (membership.permissions || []).includes('requests.manage_all')
      const canViewDepartment = (department) => canViewAll || (
        membership.department === department
        && (membership.access_level === 'department_manager'
          || (membership.permissions || []).includes('requests.view')
          || (membership.permissions || []).includes('requests.manage'))
      )
      const canManageDepartment = (department) => canManageAll || (
        membership.department === department
        && (membership.access_level === 'department_manager'
          || (membership.permissions || []).includes('requests.manage'))
      )

      if (method === 'GET' && !staffRequestPath[1]) {
        let requestQuery = supabase.from('service_requests')
          .select('*')
          .eq('hotel_id', targetHotelId)
          .order('created_at', { ascending: false })
          .limit(300)
        if (!canViewAll) {
          if (!membership.department || !canViewDepartment(membership.department)) {
            return sendJson(response, 403, { error: 'You do not have permission to view a department request board.' })
          }
          requestQuery = requestQuery.eq('department', membership.department)
        }
        const { data: requests, error: requestsError } = await requestQuery
        if (requestsError) {
          console.error('Staff request board could not be loaded:', requestsError.message)
          return sendJson(response, 502, { error: 'Could not load this hotel’s service requests.' })
        }

        const reservationIds = [...new Set((requests || []).map((item) => item.reservation_id).filter(Boolean))]
        const staffIds = [...new Set((requests || []).map((item) => item.assigned_to).filter(Boolean))]
        const requestIds = (requests || []).map((item) => item.id)
        const departments = canViewAll
          ? requestRoutingDepartments
          : [membership.department].filter(Boolean)
        const [{ data: reservations, error: reservationsError }, { data: members, error: membersError }, { data: handovers, error: handoversError }, { data: internalNotes, error: notesError }, { data: staffNotifications, error: staffNotificationsError }, { data: hotel, error: hotelError }] = await Promise.all([
          reservationIds.length
            ? supabase.from('reservations').select('id, guest_name, guest_tier, room_id, check_in, check_out, status').eq('hotel_id', targetHotelId).in('id', reservationIds)
            : Promise.resolve({ data: [], error: null }),
          supabase.from('hotel_members').select('user_id, department, active').eq('hotel_id', targetHotelId).eq('active', true),
          departments.length
            ? supabase.from('service_request_shift_handover_notes').select('id, department, author_id, shift_label, body, created_at').eq('hotel_id', targetHotelId).in('department', departments).order('created_at', { ascending: false }).limit(50)
            : Promise.resolve({ data: [], error: null }),
          requestIds.length
            ? supabase.from('service_request_internal_notes').select('id, service_request_id, author_id, body, created_at').eq('hotel_id', targetHotelId).in('service_request_id', requestIds).order('created_at', { ascending: true })
            : Promise.resolve({ data: [], error: null }),
          supabase.from('service_request_staff_notifications').select('id, service_request_id, title, body, read_at, created_at')
            .eq('hotel_id', targetHotelId).eq('recipient_id', user.id).order('created_at', { ascending: false }).limit(25),
          supabase.from('hotels').select('currency').eq('id', targetHotelId).single(),
        ])
        if (reservationsError || membersError || handoversError || notesError || staffNotificationsError || hotelError) {
          console.error('Staff request board details could not be loaded:', reservationsError?.message || membersError?.message || handoversError?.message || notesError?.message || staffNotificationsError?.message || hotelError?.message)
          return sendJson(response, 502, { error: 'Could not load request details, notes, or team assignments.' })
        }
        const roomIds = [...new Set((reservations || []).map((reservation) => reservation.room_id).filter(Boolean))]
        const profileIds = [...new Set([
          ...staffIds,
          ...(members || []).map((member) => member.user_id),
          ...(handovers || []).map((note) => note.author_id),
          ...(internalNotes || []).map((note) => note.author_id),
        ].filter(Boolean))]
        const [{ data: rooms, error: roomsError }, { data: profiles, error: profilesError }] = await Promise.all([
          roomIds.length
            ? supabase.from('rooms').select('id, room_number, floor_label').eq('hotel_id', targetHotelId).in('id', roomIds)
            : Promise.resolve({ data: [], error: null }),
          profileIds.length
            ? supabase.from('profiles').select('id, display_name').in('id', profileIds)
            : Promise.resolve({ data: [], error: null }),
        ])
        if (roomsError || profilesError) {
          console.error('Staff request room or employee details could not be loaded:', roomsError?.message || profilesError?.message)
          return sendJson(response, 502, { error: 'Could not load room or employee details for these requests.' })
        }
        const reservationsById = new Map((reservations || []).map((row) => [row.id, row]))
        const roomsById = new Map((rooms || []).map((row) => [row.id, row]))
        const namesById = new Map((profiles || []).map((row) => [row.id, row.display_name]))
        const membersById = new Map((members || []).map((row) => [row.user_id, row]))
        const signedRequests = await Promise.all((requests || []).map(async (item) => {
          let completionPhotoUrl = null
          if (item.completion_photo_path) {
            const { data: photo, error: photoError } = await supabase.storage
              .from('guest-request-attachments').createSignedUrl(item.completion_photo_path, 300)
            if (photoError || !photo?.signedUrl) throw new Error('Could not securely load a completion photo.')
            completionPhotoUrl = photo.signedUrl
          }
          const attachments = await Promise.all((item.attachment_paths || []).map(async (path) => {
            const { data: attachment, error: attachmentError } = await supabase.storage
              .from('guest-request-attachments').createSignedUrl(path, 300)
            if (attachmentError || !attachment?.signedUrl) throw new Error('Could not securely load a guest request attachment.')
            return attachment.signedUrl
          }))
          const reservation = reservationsById.get(item.reservation_id)
          const room = reservation ? roomsById.get(reservation.room_id) : null
          return {
            ...item,
            guest_name: reservation?.guest_name || 'Hotel guest',
            guest_tier: reservation?.guest_tier || 'standard',
            room_number: item.room_number || room?.room_number || '',
            floor_label: room?.floor_label || '',
            check_in: reservation?.check_in || null,
            check_out: reservation?.check_out || null,
            assignee_name: namesById.get(item.assigned_to) || null,
            completion_photo_url: completionPhotoUrl,
            attachments,
          }
        })).catch(() => null)
        if (!signedRequests) return sendJson(response, 502, { error: 'Could not securely load a completion photo.' })
        const staff = (members || [])
          .filter((member) => member.department && (canViewAll || member.department === membership.department))
          .map((member) => ({ id: member.user_id, department: member.department, name: namesById.get(member.user_id) || 'Hotel team member' }))
        return sendJson(response, 200, {
          requests: signedRequests.map((item) => ({
            ...item,
            internal_notes: (internalNotes || [])
              .filter((note) => note.service_request_id === item.id)
              .map((note) => ({ ...note, author_name: namesById.get(note.author_id) || 'Hotel team member' })),
          })),
          staff,
          handovers: (handovers || []).map((note) => ({ ...note, author_name: namesById.get(note.author_id) || 'Hotel team member' })),
          notifications: staffNotifications || [],
          currency: hotel.currency || 'USD',
          folioPostingConfigured: Boolean(process.env.PMS_FOLIO_POST_URL && process.env.PMS_FOLIO_API_TOKEN),
        })
      }

      const requestId = staffRequestPath[1]
      if (payload.action === 'notifications_read') {
        const { error: readError } = await supabase.from('service_request_staff_notifications')
          .update({ read_at: new Date().toISOString() })
          .eq('hotel_id', targetHotelId)
          .eq('recipient_id', user.id)
          .is('read_at', null)
        if (readError) return sendJson(response, 502, { error: 'Could not mark request notifications as read.' })
        return sendJson(response, 200, { read: true })
      }
      if (!requestId && payload.action !== 'handover') return sendJson(response, 405, { error: 'Use PATCH with a request ID to perform a staff request action.' })
      if (payload.action === 'handover') {
        const department = payload.department || membership.department
        if (typeof department !== 'string' || !requestRoutingDepartments.includes(department)
          || (!leadership && department !== membership.department)) {
          return sendJson(response, 403, { error: 'Choose your department to record a shift handover.' })
        }
        const { data: handover, error: handoverError } = await supabase.from('service_request_shift_handover_notes')
          .insert({ hotel_id: targetHotelId, department, author_id: user.id, shift_label: payload.shiftLabel.trim(), body: payload.body.trim() })
          .select('id, department, author_id, shift_label, body, created_at')
          .single()
        if (handoverError) return sendJson(response, 502, { error: 'Could not save this shift handover note.' })
        return sendJson(response, 201, { handover: { ...handover, author_name: 'You' } })
      }
      const { data: serviceRequest, error: serviceRequestError } = await supabase.from('service_requests')
        .select('*')
        .eq('hotel_id', targetHotelId)
        .eq('id', requestId)
        .maybeSingle()
      if (serviceRequestError) return sendJson(response, 502, { error: 'Could not load this hotel service request.' })
      if (!serviceRequest || !canViewDepartment(serviceRequest.department)) {
        return sendJson(response, 404, { error: 'This request is not available to your hotel team.' })
      }
      if (method === 'GET') {
        const [{ data: notes, error: notesError }, { data: audit, error: auditError }] = await Promise.all([
          supabase.from('service_request_internal_notes').select('id, author_id, body, created_at')
            .eq('service_request_id', requestId).eq('hotel_id', targetHotelId).order('created_at'),
          supabase.from('service_request_audit_log').select('id, actor_id, action, changes, created_at')
            .eq('service_request_id', requestId).eq('hotel_id', targetHotelId).order('created_at'),
        ])
        if (notesError || auditError) return sendJson(response, 502, { error: 'Could not load this request’s staff notes and audit history.' })
        return sendJson(response, 200, { notes: notes || [], audit: audit || [] })
      }
      if (!canManageDepartment(serviceRequest.department)) {
        return sendJson(response, 403, { error: 'You have view-only access to this department request.' })
      }

      if (payload.action === 'note') {
        const { data: note, error: noteError } = await supabase.from('service_request_internal_notes')
          .insert({ service_request_id: requestId, hotel_id: targetHotelId, author_id: user.id, body: payload.body.trim() })
          .select('id, service_request_id, author_id, body, created_at')
          .single()
        if (noteError) return sendJson(response, 502, { error: 'Could not save this internal note.' })
        return sendJson(response, 201, { note: { ...note, author_name: 'You' } })
      }

      if (payload.action === 'close') {
        if (serviceRequest.status !== 'confirmed_by_guest') {
          return sendJson(response, 409, { error: 'A request can be closed only after the guest confirms completion.' })
        }
      }

      if (payload.action === 'folio_charge') {
        const configuredUrl = process.env.PMS_FOLIO_POST_URL || ''
        const apiToken = process.env.PMS_FOLIO_API_TOKEN || ''
        let folioUrl
        try { folioUrl = new URL(configuredUrl) } catch { folioUrl = null }
        if (!folioUrl || folioUrl.protocol !== 'https:' || !apiToken) {
          return sendJson(response, 503, { error: 'PMS folio posting is unavailable. Configure PMS_FOLIO_POST_URL (HTTPS) and PMS_FOLIO_API_TOKEN on the server.' })
        }
        if (!canManageAll && membership.access_level !== 'department_manager') {
          return sendJson(response, 403, { error: 'Only hotel or department managers can post request charges to the guest folio.' })
        }
        if (serviceRequest.status !== 'completed') return sendJson(response, 409, { error: 'Complete the service request before posting a charge to the folio.' })
        if (serviceRequest.charge_posted_to_folio) return sendJson(response, 409, { error: 'A charge has already been posted for this request.' })

        const postingFields = {
          hotel_id: targetHotelId,
          service_request_id: requestId,
          reservation_id: serviceRequest.reservation_id,
          amount: payload.amount,
          currency: payload.currency,
          description: payload.description.trim(),
          created_by: user.id,
          updated_at: new Date().toISOString(),
        }
        const { data: existingPosting, error: existingPostingError } = await supabase.from('service_request_folio_postings')
          .select('id, status, amount, currency, description')
          .eq('service_request_id', requestId)
          .maybeSingle()
        if (existingPostingError) return sendJson(response, 502, { error: 'Could not check the folio posting history.' })
        if (existingPosting?.status === 'posted') return sendJson(response, 409, { error: 'A folio charge has already been posted for this request.' })
        if (existingPosting?.status === 'pending') return sendJson(response, 409, { error: 'A folio posting is already in progress. Check the PMS before retrying.' })
        if (existingPosting && (Number(existingPosting.amount) !== payload.amount
          || existingPosting.currency !== payload.currency || existingPosting.description !== payload.description.trim())) {
          return sendJson(response, 409, { error: 'A failed posting exists with different charge details. Contact hotel finance before changing it.' })
        }
        const postingResult = existingPosting
          ? await supabase.from('service_request_folio_postings').update({ ...postingFields, status: 'pending', last_error: null })
            .eq('id', existingPosting.id).eq('status', 'failed').select('id').maybeSingle()
          : await supabase.from('service_request_folio_postings').insert({ ...postingFields, status: 'pending' }).select('id').maybeSingle()
        if (postingResult.error || !postingResult.data) {
          return sendJson(response, 409, { error: 'Another team member is already processing this folio charge.' })
        }
        const controller = new AbortController()
        const timeout = setTimeout(() => controller.abort(), 15000)
        let providerReference = ''
        try {
          const providerResponse = await fetch(folioUrl, {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${apiToken}`,
              'Content-Type': 'application/json',
              'Idempotency-Key': `velvet-compass-request-${requestId}`,
            },
            body: JSON.stringify({
              hotelId: targetHotelId,
              reservationId: serviceRequest.reservation_id,
              requestId,
              reference: serviceRequest.reference_number,
              description: payload.description.trim(),
              amount: payload.amount,
              currency: payload.currency,
            }),
            signal: controller.signal,
          })
          const providerResult = await providerResponse.json().catch(() => null)
          providerReference = typeof providerResult?.folioReference === 'string'
            ? providerResult.folioReference
            : typeof providerResult?.reference === 'string' ? providerResult.reference : ''
          if (!providerResponse.ok || !providerReference) {
            const failure = `PMS rejected or did not confirm the folio posting (HTTP ${providerResponse.status}).`
            await supabase.from('service_request_folio_postings').update({ status: 'failed', last_error: failure })
              .eq('id', postingResult.data.id).eq('status', 'pending')
            return sendJson(response, 502, { error: 'The PMS did not confirm this folio charge. Check the PMS posting history before retrying.' })
          }
        } catch (folioError) {
          const failure = folioError instanceof Error && folioError.name === 'AbortError'
            ? 'PMS folio posting timed out.'
            : 'PMS folio posting could not be confirmed.'
          await supabase.from('service_request_folio_postings').update({ status: 'failed', last_error: failure })
            .eq('id', postingResult.data.id).eq('status', 'pending')
          return sendJson(response, 502, { error: 'PMS folio posting could not be confirmed. Check the PMS before retrying.' })
        } finally {
          clearTimeout(timeout)
        }
        const { error: finalizeError } = await supabase.rpc('finalize_service_request_folio_posting', {
          target_request_id: requestId,
          target_hotel_id: targetHotelId,
          target_amount: payload.amount,
          target_currency: payload.currency,
          target_description: payload.description.trim(),
          target_provider_reference: providerReference,
        })
        if (finalizeError) {
          console.error('PMS accepted a folio charge but local reconciliation failed:', finalizeError.message)
          return sendJson(response, 502, { error: 'The PMS accepted this charge, but the hotel record could not be reconciled. Do not retry; contact hotel finance.' })
        }
        return sendJson(response, 200, { posted: true, folioReference: providerReference })
      }

      const activeStatuses = ['new', 'accepted', 'assigned', 'in_progress', 'on_hold', 'rescheduled', 'escalated']
      const update = { last_actor_id: user.id }
      let uploadedPhotoPath = null
      if (payload.action === 'close') {
        update.status = 'closed'
      } else if (payload.action === 'reject') {
        if (!activeStatuses.includes(serviceRequest.status)) {
          return sendJson(response, 409, { error: 'Only an active request can be rejected.' })
        }
        update.status = 'rejected'
        update.rejection_reason = payload.reason.trim()
        update.alternative_offer = payload.alternativeOffer.trim()
      } else if (payload.action === 'reschedule') {
        if (!activeStatuses.includes(serviceRequest.status)) {
          return sendJson(response, 409, { error: 'Only an active request can be rescheduled.' })
        }
        update.status = 'rescheduled'
        update.requested_for = new Date(payload.requestedFor).toISOString()
        update.requested_for_asap = false
        update.reschedule_reason = payload.reason.trim()
      } else if (payload.action === 'acknowledge') {
        if (serviceRequest.status !== 'new') return sendJson(response, 409, { error: 'Only new requests can be acknowledged.' })
        update.status = 'accepted'
        update.acknowledged_at = new Date().toISOString()
      } else if (payload.action === 'assign') {
        if (!['accepted', 'assigned', 'on_hold', 'rescheduled', 'escalated'].includes(serviceRequest.status)) return sendJson(response, 409, { error: 'Acknowledge this request before assigning it.' })
        if (payload.assignedTo) {
          const { data: assignee, error: assigneeError } = await supabase.from('hotel_members')
            .select('user_id, department, active')
            .eq('hotel_id', targetHotelId).eq('user_id', payload.assignedTo).eq('active', true).maybeSingle()
          if (assigneeError) return sendJson(response, 502, { error: 'Could not verify the selected team member.' })
          if (!assignee || assignee.department !== serviceRequest.department) {
            return sendJson(response, 400, { error: 'Assign this request only to an active member of its department.' })
          }
          update.assigned_to = assignee.user_id
          update.status = 'assigned'
        } else {
          update.assigned_to = null
          update.status = ['on_hold', 'escalated'].includes(serviceRequest.status)
            ? serviceRequest.status
            : serviceRequest.acknowledged_at ? 'accepted' : 'new'
        }
      } else if (payload.action === 'start') {
        if (!['assigned', 'on_hold', 'rescheduled', 'escalated'].includes(serviceRequest.status) || !serviceRequest.assigned_to) return sendJson(response, 409, { error: 'Assign this request to a team member before starting work.' })
        update.status = 'in_progress'
        update.started_at = serviceRequest.started_at || new Date().toISOString()
        update.hold_reason = null
      } else if (payload.action === 'hold') {
        if (!activeStatuses.includes(serviceRequest.status)) return sendJson(response, 409, { error: 'This request is no longer active.' })
        update.status = 'on_hold'
        update.hold_reason = payload.reason.trim()
      } else if (payload.action === 'complete') {
        if (serviceRequest.status !== 'in_progress') return sendJson(response, 409, { error: 'Start work before completing a request.' })
        update.status = 'completed'
        update.completed_at = new Date().toISOString()
        update.completion_notes = payload.notes?.trim() || null
        if (payload.photo) {
          const photo = Buffer.from(payload.photo.data, 'base64')
          if (photo.length > 2_500_000) return sendJson(response, 413, { error: 'Completion photos must be smaller than 2.5 MB.' })
          const extension = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }[payload.photo.contentType]
          const path = `staff-proof/${targetHotelId}/${requestId}/${randomUUID()}.${extension}`
          const { error: uploadError } = await supabase.storage.from('guest-request-attachments')
            .upload(path, photo, { contentType: payload.photo.contentType, upsert: false })
          if (uploadError) return sendJson(response, 502, { error: 'Could not securely save the completion photo. The request was not completed.' })
          uploadedPhotoPath = path
          update.completion_photo_path = path
        }
      } else if (payload.action === 'escalate') {
        if (!activeStatuses.includes(serviceRequest.status) || serviceRequest.status === 'escalated') return sendJson(response, 409, { error: 'Only un-escalated active requests can be escalated.' })
        update.priority = serviceRequest.priority === 'emergency' ? 'emergency' : 'urgent'
        update.escalated_at = new Date().toISOString()
        update.escalation_reason = payload.reason.trim()
        update.status = 'escalated'
      } else if (payload.action === 'cancel') {
        if (!activeStatuses.includes(serviceRequest.status)) return sendJson(response, 409, { error: 'Only active requests can be cancelled.' })
        update.status = 'cancelled'
        update.cancellation_reason = payload.reason.trim()
      } else {
        return sendJson(response, 400, { error: 'This request action is not supported.' })
      }
      if (update.status && !canTransitionServiceRequestStatus(serviceRequest.status, update.status)) {
        return sendJson(response, 409, { error: `This request cannot move from ${serviceRequest.status.replaceAll('_', ' ')} to ${update.status.replaceAll('_', ' ')}.` })
      }
      const { data: updatedRequest, error: updateError } = await supabase.from('service_requests')
        .update(update)
        .eq('hotel_id', targetHotelId)
        .eq('id', requestId)
        .eq('status', serviceRequest.status)
        .select('id, status, assigned_to, priority, updated_at, acknowledged_at, started_at, completed_at, closed_at, hold_reason, completion_notes, completion_photo_path, escalated_at, cancellation_reason')
        .maybeSingle()
      if (updateError) {
        if (uploadedPhotoPath) {
          const { error: cleanupError } = await supabase.storage.from('guest-request-attachments').remove([uploadedPhotoPath])
          if (cleanupError) console.error('Unattached staff completion photo could not be removed:', cleanupError.message)
        }
        console.error('Staff service request action failed:', updateError.message)
        return sendJson(response, 502, { error: 'Could not update this hotel service request.' })
      }
      if (!updatedRequest) {
        if (uploadedPhotoPath) {
          const { error: cleanupError } = await supabase.storage.from('guest-request-attachments').remove([uploadedPhotoPath])
          if (cleanupError) console.error('Unattached staff completion photo could not be removed:', cleanupError.message)
        }
        return sendJson(response, 409, { error: 'This request changed in another team member’s session. Refresh the board and try again.' })
      }
      return sendJson(response, 200, { request: updatedRequest })
    }

    if ((method === 'GET' || method === 'POST') && url.pathname === '/api/guest/requests') {
      if (!supabase) return sendJson(response, 503, { error: 'Guest service requests are not configured.' })
      if (method === 'POST' && !allowRequest(request)) return sendJson(response, 429, { error: 'Too many requests. Please try again in a minute.' })
      const token = request.headers.authorization?.match(/^Bearer\s+(.+)$/i)?.[1]
      if (!token) return sendJson(response, 401, { error: 'Sign in to your guest account to continue.' })
      const { data: { user }, error: authError } = await supabase.auth.getUser(token)
      if (authError || !user) return sendJson(response, 401, { error: 'Your guest session is invalid or has expired.' })

      let payload
      if (method === 'POST') {
        if (!(request.headers['content-type'] || '').toLowerCase().includes('application/json')) {
          return sendJson(response, 415, { error: 'Content-Type must be application/json.' })
        }
        try {
          payload = await readJsonBody(request)
        } catch (error) {
          return sendJson(response, error.status || 400, { error: error.message || 'Could not read your guest service request.' })
        }
        const validationError = validateGuestServiceRequest(payload)
        if (validationError) return sendJson(response, 400, { error: validationError })
      }

      const reservationId = method === 'POST' ? payload.reservationId : url.searchParams.get('reservationId')
      if (method === 'GET' && reservationId === null) {
        const { data, error } = await supabase.from('service_requests')
          .select(guestServiceRequestFields)
          .eq('guest_id', user.id)
          .is('parent_request_id', null)
          .order('created_at', { ascending: false })
        if (error) return sendJson(response, 502, { error: 'Could not load your guest requests.' })
        try {
          return sendJson(response, 200, { requests: await Promise.all((data || []).map(presentGuestServiceRequest)) })
        } catch {
          return sendJson(response, 502, { error: 'Could not securely load a guest request attachment.' })
        }
      }
      if (typeof reservationId !== 'string' || !/^[0-9a-f-]{36}$/i.test(reservationId)) {
        return sendJson(response, 400, { error: 'Choose a valid reservation.' })
      }
      const { data: reservation, error: reservationError } = await supabase.from('reservations')
        .select('id, hotel_id, status, check_out, hotel_timezone, checkout_time')
        .eq('id', reservationId)
        .eq('guest_id', user.id)
        .maybeSingle()
      if (reservationError) return sendJson(response, 502, { error: 'Could not verify this reservation.' })
      if (!reservation) return sendJson(response, 404, { error: 'The reservation was not found for this guest account.' })

      if (method === 'GET') {
        const { data, error } = await supabase.from('service_requests')
          .select(guestServiceRequestFields)
          .eq('reservation_id', reservation.id)
          .eq('guest_id', user.id)
          .is('parent_request_id', null)
          .order('created_at', { ascending: false })
        if (error) return sendJson(response, 502, { error: 'Could not load your stay requests.' })
        try {
          return sendJson(response, 200, { requests: await Promise.all((data || []).map(presentGuestServiceRequest)) })
        } catch {
          return sendJson(response, 502, { error: 'Could not securely load a guest request attachment.' })
        }
      }

      if (!isGuestServiceWindowOpen(reservation)) {
        return sendJson(response, 409, { error: 'Stay services are available only during an active checked-in stay.' })
      }
      const attachmentPaths = method === 'POST' ? payload.attachmentPaths || [] : []
      if (attachmentPaths.some((path) => !path.startsWith(`${user.id}/${reservation.id}/`))) {
        return sendJson(response, 400, { error: 'The attached photo does not belong to this guest reservation.' })
      }
      const { data, error } = await supabase.from('service_requests').insert({
        hotel_id: reservation.hotel_id,
        reservation_id: reservation.id,
        guest_id: user.id,
        department: payload.department,
        title: payload.title.trim(),
        category: payload.category || 'services',
        details: payload.details?.trim() || '',
        request_data: payload.requestData || {},
        items: payload.items || [],
        requested_for: payload.requestedFor || null,
        requested_for_asap: !payload.requestedFor,
        attachment_paths: attachmentPaths,
        priority: payload.priority || 'normal',
        last_actor_id: user.id,
      }).select(guestServiceRequestFields).single()
      if (error) return sendJson(response, 502, { error: 'Could not send your request to the hotel team.' })
      if (payload.details?.trim() || attachmentPaths.length) {
        const { error: messageError } = await supabase.from('service_request_messages')
          .insert({
            service_request_id: data.id,
            sender_id: user.id,
            body: payload.details?.trim() || data.title,
            attachment_paths: attachmentPaths,
          })
        if (messageError) {
          const { error: deleteError } = await supabase.from('service_requests').delete().eq('id', data.id).eq('guest_id', user.id)
          if (deleteError) console.error('Guest request cleanup failed after message insert error:', deleteError.message)
          if (attachmentPaths.length) {
            const { error: storageError } = await supabase.storage.from('guest-request-attachments').remove(attachmentPaths)
            if (storageError) console.error('Guest request photo cleanup failed:', storageError.message)
          }
          return sendJson(response, 502, { error: 'Could not attach the request details to the hotel conversation.' })
        }
      }
      try {
        return sendJson(response, 201, { request: await presentGuestServiceRequest(data) })
      } catch {
        return sendJson(response, 502, { error: 'Your request was saved, but its attachment could not be securely opened.' })
      }
    }

    const guestRequestMatch = url.pathname.match(/^\/api\/guest\/requests\/([0-9a-f-]{36})$/i)
    if (guestRequestMatch && (method === 'PATCH' || method === 'DELETE')) {
      if (!supabase) return sendJson(response, 503, { error: 'Guest service requests are not configured.' })
      if (!allowRequest(request)) return sendJson(response, 429, { error: 'Too many requests. Please try again in a minute.' })
      const token = request.headers.authorization?.match(/^Bearer\s+(.+)$/i)?.[1]
      if (!token) return sendJson(response, 401, { error: 'Sign in to your guest account to continue.' })
      const { data: { user }, error: authError } = await supabase.auth.getUser(token)
      if (authError || !user) return sendJson(response, 401, { error: 'Your guest session is invalid or has expired.' })

      const { data: guestRequest, error: requestError } = await supabase.from('service_requests')
        .select(guestServiceRequestFields)
        .eq('id', guestRequestMatch[1])
        .eq('guest_id', user.id)
        .is('parent_request_id', null)
        .maybeSingle()
      if (requestError) return sendJson(response, 502, { error: 'Could not load your guest request.' })
      if (!guestRequest) return sendJson(response, 404, { error: 'This guest request was not found.' })
      let payload
      if (method === 'PATCH') {
        if (!(request.headers['content-type'] || '').toLowerCase().includes('application/json')) {
          return sendJson(response, 415, { error: 'Content-Type must be application/json.' })
        }
        try {
          payload = await readJsonBody(request)
        } catch (error) {
          return sendJson(response, error.status || 400, { error: error.message || 'Could not read your request update.' })
        }
        if (!isObjectPayload(payload)) return sendJson(response, 400, { error: 'Enter valid request update details.' })
        if (payload.action === 'feedback') {
          if (!['completed', 'confirmed_by_guest', 'closed'].includes(guestRequest.status)
            || !Number.isInteger(payload.rating) || payload.rating < 1 || payload.rating > 5
            || (payload.feedback !== undefined && (typeof payload.feedback !== 'string' || payload.feedback.trim().length > 1000))) {
            return sendJson(response, 400, { error: 'Rate a completed request from one to five stars and keep feedback within 1,000 characters.' })
          }
          const { data, error } = await supabase.from('service_requests')
            .update({
              guest_rating: payload.rating,
              guest_feedback: payload.feedback?.trim() || null,
              last_actor_id: user.id,
            })
            .eq('id', guestRequest.id)
            .eq('guest_id', user.id)
            .in('status', ['completed', 'confirmed_by_guest', 'closed'])
            .is('guest_rating', null)
            .select(guestServiceRequestFields)
            .maybeSingle()
          if (error) return sendJson(response, 502, { error: 'Could not save your request feedback.' })
          if (!data) return sendJson(response, 409, { error: 'Feedback was already submitted for this request.' })
          try {
            return sendJson(response, 200, { request: await presentGuestServiceRequest(data) })
          } catch {
            return sendJson(response, 502, { error: 'Your feedback was saved, but its attachment could not be securely opened.' })
          }
        }
        if (payload.action === 'confirm_completion') {
          if (guestRequest.status !== 'completed') {
            return sendJson(response, 409, { error: 'Only a completed request can be confirmed.' })
          }
          const { data, error } = await supabase.from('service_requests')
            .update({ status: 'confirmed_by_guest', last_actor_id: user.id })
            .eq('id', guestRequest.id)
            .eq('guest_id', user.id)
            .eq('status', 'completed')
            .select(guestServiceRequestFields)
            .maybeSingle()
          if (error) return sendJson(response, 502, { error: 'Could not confirm this completed service.' })
          if (!data) return sendJson(response, 409, { error: 'This request changed before your confirmation could be saved.' })
          try {
            return sendJson(response, 200, { request: await presentGuestServiceRequest(data) })
          } catch {
            return sendJson(response, 502, { error: 'Your confirmation was saved, but its attachment could not be securely opened.' })
          }
        }
        if (payload.action !== undefined) return sendJson(response, 400, { error: 'Choose a supported request update.' })
      }
      if ((method === 'PATCH' && (guestRequest.status !== 'new' || guestRequest.assigned_to))
        || (method === 'DELETE' && (!['new', 'accepted'].includes(guestRequest.status) || guestRequest.assigned_to))) {
        return sendJson(response, 409, { error: 'This request can no longer be changed because the hotel team has started handling it.' })
      }
      const { data: reservation, error: reservationError } = await supabase.from('reservations')
        .select('id, status, check_out, hotel_timezone, checkout_time')
        .eq('id', guestRequest.reservation_id)
        .eq('guest_id', user.id)
        .maybeSingle()
      if (reservationError) return sendJson(response, 502, { error: 'Could not verify this reservation.' })
      if (!isGuestServiceWindowOpen(reservation)) {
        return sendJson(response, 409, { error: 'Guest requests can only be changed during an active checked-in stay.' })
      }
      if (method === 'DELETE') {
        const { data: linkedTasks, error: linkedTasksError } = await supabase.from('service_requests')
          .select('id, status, assigned_to')
          .eq('parent_request_id', guestRequest.id)
        if (linkedTasksError) return sendJson(response, 502, { error: 'Could not verify whether the hotel has started linked request tasks.' })
        if ((linkedTasks || []).some((task) => task.status !== 'new' || task.assigned_to)) {
          return sendJson(response, 409, { error: 'The hotel team has started a linked task. This request can no longer be cancelled.' })
        }
      }
      if (method === 'PATCH') {
        if (!isObjectPayload(payload) || typeof payload.details !== 'string' || payload.details.trim().length > 2000) {
          return sendJson(response, 400, { error: 'Request details must be 2,000 characters or fewer.' })
        }
        const { data, error } = await supabase.from('service_requests')
          .update({ details: payload.details.trim(), last_actor_id: user.id })
          .eq('id', guestRequest.id)
          .eq('guest_id', user.id)
          .eq('status', 'new')
          .is('assigned_to', null)
          .select(guestServiceRequestFields)
          .maybeSingle()
        if (error) return sendJson(response, 502, { error: 'Could not update your guest request.' })
        if (!data) return sendJson(response, 409, { error: 'The hotel team has started handling this request. It can no longer be changed.' })
        try {
          return sendJson(response, 200, { request: await presentGuestServiceRequest(data) })
        } catch {
          return sendJson(response, 502, { error: 'Your request was updated, but its attachment could not be securely opened.' })
        }
      }
      const { data, error } = await supabase.from('service_requests')
        .update({ status: 'cancelled', cancellation_reason: 'Cancelled by guest.', last_actor_id: user.id })
        .eq('id', guestRequest.id)
        .eq('guest_id', user.id)
        .in('status', ['new', 'accepted'])
        .is('assigned_to', null)
        .select(guestServiceRequestFields)
        .maybeSingle()
      if (error) return sendJson(response, 502, { error: 'Could not cancel your guest request.' })
      if (!data) return sendJson(response, 409, { error: 'The hotel team has started handling this request. It can no longer be cancelled.' })
      try {
        return sendJson(response, 200, { request: await presentGuestServiceRequest(data) })
      } catch {
        return sendJson(response, 502, { error: 'Your request was cancelled, but its attachment could not be securely opened.' })
      }
    }

    if ((method === 'GET' || method === 'PATCH') && url.pathname === '/api/guest/notifications') {
      if (!supabase) return sendJson(response, 503, { error: 'Guest notifications are not configured.' })
      const token = request.headers.authorization?.match(/^Bearer\s+(.+)$/i)?.[1]
      if (!token) return sendJson(response, 401, { error: 'Sign in to your guest account to continue.' })
      const { data: { user }, error: authError } = await supabase.auth.getUser(token)
      if (authError || !user) return sendJson(response, 401, { error: 'Your guest session is invalid or has expired.' })
      if (method === 'GET') {
        const { data, error } = await supabase.from('guest_notifications')
          .select('id, title, body, notification_type, created_at, read_at')
          .eq('profile_id', user.id)
          .order('created_at', { ascending: false })
          .limit(100)
        if (error) return sendJson(response, 502, { error: 'Could not load your guest notifications.' })
        return sendJson(response, 200, { notifications: data || [] })
      }
      if (!(request.headers['content-type'] || '').toLowerCase().includes('application/json')) {
        return sendJson(response, 415, { error: 'Content-Type must be application/json.' })
      }
      let payload
      try {
        payload = await readJsonBody(request)
      } catch (error) {
        return sendJson(response, error.status || 400, { error: error.message || 'Could not read your notification update.' })
      }
      if (!isObjectPayload(payload) || payload.markAllRead !== true) {
        return sendJson(response, 400, { error: 'Choose a valid notification update.' })
      }
      const { error } = await supabase.from('guest_notifications')
        .update({ read_at: new Date().toISOString() })
        .eq('profile_id', user.id)
        .is('read_at', null)
      if (error) return sendJson(response, 502, { error: 'Could not mark your notifications as read.' })
      return sendJson(response, 200, { updated: true })
    }

    if (method === 'GET' && url.pathname === '/api/guest/announcements') {
      if (!supabase) return sendJson(response, 503, { error: 'Hotel announcements are not configured.' })
      const token = request.headers.authorization?.match(/^Bearer\s+(.+)$/i)?.[1]
      if (!token) return sendJson(response, 401, { error: 'Sign in to your guest account to continue.' })
      const { data: { user }, error: authError } = await supabase.auth.getUser(token)
      if (authError || !user) return sendJson(response, 401, { error: 'Your guest session is invalid or has expired.' })
      const { data: stays, error: staysError } = await supabase.from('reservations')
        .select('hotel_id')
        .eq('guest_id', user.id)
      if (staysError) return sendJson(response, 502, { error: 'Could not verify the hotels linked to your guest account.' })
      const hotelIds = [...new Set((stays || []).map((stay) => stay.hotel_id))]
      if (!hotelIds.length) return sendJson(response, 200, { announcements: [] })
      const { data: posts, error: postsError } = await supabase.from('hotel_news_posts')
        .select('id, hotel_id, title, slug, category, excerpt, published_at')
        .in('hotel_id', hotelIds)
        .eq('status', 'published')
        .not('published_at', 'is', null)
        .lte('published_at', new Date().toISOString())
        .order('published_at', { ascending: false })
        .limit(50)
      if (postsError) return sendJson(response, 502, { error: 'Could not load hotel announcements.' })
      const { data: hotels, error: hotelsError } = await supabase.from('hotels')
        .select('id, name, slug')
        .in('id', hotelIds)
      if (hotelsError) return sendJson(response, 502, { error: 'Could not load hotel announcement names.' })
      const hotelsById = new Map((hotels || []).map((hotel) => [hotel.id, hotel]))
      return sendJson(response, 200, {
        announcements: (posts || []).map((post) => {
          const hotel = hotelsById.get(post.hotel_id)
          return { ...post, hotelName: hotel?.name || 'Your hotel', hotelSlug: hotel?.slug || '' }
        }),
      })
    }

    if ((method === 'GET' || method === 'POST') && url.pathname === '/api/guest/conversations') {
      if (!supabase) return sendJson(response, 503, { error: 'Guest messaging is not configured.' })
      if (method === 'POST' && !allowRequest(request)) return sendJson(response, 429, { error: 'Too many messages. Please try again in a minute.' })
      const token = request.headers.authorization?.match(/^Bearer\s+(.+)$/i)?.[1]
      if (!token) return sendJson(response, 401, { error: 'Sign in to your guest account to continue.' })
      const { data: { user }, error: authError } = await supabase.auth.getUser(token)
      if (authError || !user) return sendJson(response, 401, { error: 'Your guest session is invalid or has expired.' })

      let payload
      if (method === 'POST') {
        if (!(request.headers['content-type'] || '').toLowerCase().includes('application/json')) {
          return sendJson(response, 415, { error: 'Content-Type must be application/json.' })
        }
        try {
          payload = await readJsonBody(request)
        } catch (error) {
          return sendJson(response, error.status || 400, { error: error.message || 'Could not read your message.' })
        }
        if (typeof payload?.reservationId !== 'string' || !/^[0-9a-f-]{36}$/i.test(payload.reservationId)) {
          return sendJson(response, 400, { error: 'Choose a valid reservation.' })
        }
        if (!payload || !guestChatDepartments.includes(payload.department)) return sendJson(response, 400, { error: 'Choose a guest-facing hotel department.' })
        const validationError = validateGuestChatMessage(payload)
        if (validationError) return sendJson(response, 400, { error: validationError })
      }

      const reservationId = method === 'POST' ? payload.reservationId : url.searchParams.get('reservationId')
      if (typeof reservationId !== 'string' || !/^[0-9a-f-]{36}$/i.test(reservationId)) {
        return sendJson(response, 400, { error: 'Choose a valid reservation.' })
      }
      const { data: reservation, error: reservationError } = await supabase.from('reservations')
        .select('id, hotel_id, status, check_out, hotel_timezone, checkout_time')
        .eq('id', reservationId)
        .eq('guest_id', user.id)
        .maybeSingle()
      if (reservationError) return sendJson(response, 502, { error: 'Could not verify this reservation.' })
      if (!reservation) return sendJson(response, 404, { error: 'The reservation was not found for this guest account.' })
      if (!isGuestServiceWindowOpen(reservation)) {
        return sendJson(response, 409, { error: 'Guest messaging is available only during an active checked-in stay.' })
      }
      const attachmentPaths = method === 'POST' ? payload.attachmentPaths || [] : []
      if (attachmentPaths.some((path) => !path.startsWith(`${user.id}/${reservation.id}/`))) {
        return sendJson(response, 400, { error: 'The attached photo does not belong to this guest reservation.' })
      }

      if (method === 'GET') {
        const { data: conversations, error: conversationsError } = await supabase.from('service_requests')
          .select('id, reservation_id, title, department, status, priority, created_at, updated_at')
          .eq('reservation_id', reservation.id)
          .eq('guest_id', user.id)
          .order('updated_at', { ascending: false })
        if (conversationsError) return sendJson(response, 502, { error: 'Could not load your hotel conversations.' })
        const conversationIds = (conversations || []).map((conversation) => conversation.id)
        const { data: messages, error: messagesError } = conversationIds.length
          ? await supabase.from('service_request_messages')
            .select('service_request_id, body, created_at, attachment_paths')
            .in('service_request_id', conversationIds)
            .order('created_at', { ascending: true })
          : { data: [], error: null }
        if (messagesError) return sendJson(response, 502, { error: 'Could not load your latest hotel messages.' })
        const latestMessages = new Map()
        for (const message of messages || []) latestMessages.set(message.service_request_id, message)
        return sendJson(response, 200, {
          conversations: (conversations || []).map((conversation) => {
            const latest = latestMessages.get(conversation.id)
            return { ...conversation, lastMessage: latest?.body || conversation.title, lastMessageAt: latest?.created_at || conversation.updated_at }
          }),
        })
      }

      const message = payload.message?.trim() || 'Photo attachment'
      const { data: conversation, error: conversationError } = await supabase.from('service_requests')
        .insert({
          hotel_id: reservation.hotel_id,
          reservation_id: reservation.id,
          guest_id: user.id,
          department: payload.department,
          title: message.slice(0, 160),
        })
        .select('id, reservation_id, title, department, status, priority, created_at, updated_at')
        .single()
      if (conversationError) return sendJson(response, 502, { error: 'Could not start a conversation with the hotel team.' })
      const { data: firstMessage, error: messageError } = await supabase.from('service_request_messages')
        .insert({ service_request_id: conversation.id, sender_id: user.id, body: message, attachment_paths: attachmentPaths })
        .select('id, sender_id, body, created_at, attachment_paths')
        .single()
      if (messageError) {
        await supabase.from('service_requests').delete().eq('id', conversation.id).eq('guest_id', user.id)
        return sendJson(response, 502, { error: 'Could not send your first message. Please try again.' })
      }
      return sendJson(response, 201, { conversation, message: await signGuestMessageAttachments(firstMessage) })
    }

    const guestConversationMessagesMatch = url.pathname.match(/^\/api\/guest\/conversations\/([0-9a-f-]{36})\/messages$/i)
    if (guestConversationMessagesMatch && (method === 'GET' || method === 'POST')) {
      if (!supabase) return sendJson(response, 503, { error: 'Guest messaging is not configured.' })
      if (method === 'POST' && !allowRequest(request)) return sendJson(response, 429, { error: 'Too many messages. Please try again in a minute.' })
      const token = request.headers.authorization?.match(/^Bearer\s+(.+)$/i)?.[1]
      if (!token) return sendJson(response, 401, { error: 'Sign in to your guest account to continue.' })
      const { data: { user }, error: authError } = await supabase.auth.getUser(token)
      if (authError || !user) return sendJson(response, 401, { error: 'Your guest session is invalid or has expired.' })

      let payload
      if (method === 'POST') {
        if (!(request.headers['content-type'] || '').toLowerCase().includes('application/json')) {
          return sendJson(response, 415, { error: 'Content-Type must be application/json.' })
        }
        try {
          payload = await readJsonBody(request)
        } catch (error) {
          return sendJson(response, error.status || 400, { error: error.message || 'Could not read your message.' })
        }
        const validationError = validateGuestChatMessage(payload)
        if (validationError) return sendJson(response, 400, { error: validationError })
      }
      const reservationId = url.searchParams.get('reservationId')
      if (!reservationId || !/^[0-9a-f-]{36}$/i.test(reservationId)) return sendJson(response, 400, { error: 'Choose a valid reservation.' })
      const { data: reservation, error: reservationError } = await supabase.from('reservations')
        .select('id, status, check_out, hotel_timezone, checkout_time')
        .eq('id', reservationId)
        .eq('guest_id', user.id)
        .maybeSingle()
      if (reservationError) return sendJson(response, 502, { error: 'Could not verify this reservation.' })
      if (!reservation) return sendJson(response, 404, { error: 'The reservation was not found for this guest account.' })
      if (!isGuestServiceWindowOpen(reservation)) return sendJson(response, 409, { error: 'Guest messaging is available only during an active checked-in stay.' })
      const { data: conversation, error: conversationError } = await supabase.from('service_requests')
        .select('id')
        .eq('id', guestConversationMessagesMatch[1])
        .eq('reservation_id', reservation.id)
        .eq('guest_id', user.id)
        .maybeSingle()
      if (conversationError) return sendJson(response, 502, { error: 'Could not verify this conversation.' })
      if (!conversation) return sendJson(response, 404, { error: 'This conversation was not found for your reservation.' })

      if (method === 'GET') {
        const { data, error } = await supabase.from('service_request_messages')
          .select('id, sender_id, body, created_at, attachment_paths')
          .eq('service_request_id', conversation.id)
          .order('created_at', { ascending: true })
        if (error) return sendJson(response, 502, { error: 'Could not load this conversation.' })
        try {
          return sendJson(response, 200, { messages: await Promise.all((data || []).map(signGuestMessageAttachments)) })
        } catch {
          return sendJson(response, 502, { error: 'Could not securely load a message attachment.' })
        }
      }
      const attachmentPaths = payload.attachmentPaths || []
      if (attachmentPaths.some((path) => !path.startsWith(`${user.id}/${reservation.id}/`))) {
        return sendJson(response, 400, { error: 'The attached photo does not belong to this guest reservation.' })
      }
      const { data, error } = await supabase.from('service_request_messages')
        .insert({ service_request_id: conversation.id, sender_id: user.id, body: payload.message?.trim() || 'Photo attachment', attachment_paths: attachmentPaths })
        .select('id, sender_id, body, created_at, attachment_paths')
        .single()
      if (error) return sendJson(response, 502, { error: 'Your message could not be sent to the hotel team.' })
      try {
        return sendJson(response, 201, { message: await signGuestMessageAttachments(data) })
      } catch {
        return sendJson(response, 502, { error: 'Your message was saved, but its attachment could not be securely opened.' })
      }
    }

    if (method === 'GET' && url.pathname === '/api/staff/conversations') {
      if (!supabase) return sendJson(response, 503, { error: 'Hotel messaging is not configured.' })
      const targetHotelId = url.searchParams.get('hotelId') || ''
      if (!/^[0-9a-f-]{36}$/i.test(targetHotelId)) return sendJson(response, 400, { error: 'Choose a valid hotel location.' })
      const authorization = await authorizeHotelStaff(request, targetHotelId, (membership) =>
        canAccessGuestChats(membership, membership.department))
      if (authorization.error) return sendJson(response, authorization.status, { error: authorization.error })

      let conversationQuery = supabase.from('service_requests')
        .select('id, reservation_id, title, department, status, priority, created_at, updated_at')
        .eq('hotel_id', targetHotelId)
        .order('priority', { ascending: false })
        .order('updated_at', { ascending: false })
        .limit(100)
      if (!['general_manager', 'managing_director'].includes(authorization.membership.access_level)) {
        conversationQuery = conversationQuery.eq('department', authorization.membership.department)
      }
      const { data: conversations, error: conversationsError } = await conversationQuery
      if (conversationsError) return sendJson(response, 502, { error: 'Could not load guest conversations.' })
      const conversationIds = (conversations || []).map((conversation) => conversation.id)
      const reservationIds = [...new Set((conversations || []).map((conversation) => conversation.reservation_id))]
      const [{ data: messages, error: messagesError }, { data: reservations, error: reservationsError }] = await Promise.all([
        conversationIds.length
          ? supabase.from('service_request_messages').select('service_request_id, body, created_at, attachment_paths').in('service_request_id', conversationIds).order('created_at', { ascending: true })
          : Promise.resolve({ data: [], error: null }),
        reservationIds.length
          ? supabase.from('reservations').select('id, guest_name').eq('hotel_id', targetHotelId).in('id', reservationIds)
          : Promise.resolve({ data: [], error: null }),
      ])
      if (messagesError || reservationsError) return sendJson(response, 502, { error: 'Could not load guest conversation details.' })
      const latestMessages = new Map()
      for (const message of messages || []) latestMessages.set(message.service_request_id, message)
      const guestNames = new Map((reservations || []).map((reservation) => [reservation.id, reservation.guest_name]))
      return sendJson(response, 200, {
        conversations: (conversations || []).map((conversation) => {
          const latest = latestMessages.get(conversation.id)
          return {
            ...conversation,
            guestName: guestNames.get(conversation.reservation_id) || 'Hotel guest',
            lastMessage: latest?.body || conversation.title,
            lastMessageAt: latest?.created_at || conversation.updated_at,
          }
        }),
      })
    }

    const staffConversationMessagesMatch = url.pathname.match(/^\/api\/staff\/conversations\/([0-9a-f-]{36})\/messages$/i)
    if (staffConversationMessagesMatch && (method === 'GET' || method === 'POST')) {
      if (!supabase) return sendJson(response, 503, { error: 'Hotel messaging is not configured.' })
      if (method === 'POST' && !allowRequest(request)) return sendJson(response, 429, { error: 'Too many messages. Please try again in a minute.' })
      const targetHotelId = url.searchParams.get('hotelId') || ''
      if (!/^[0-9a-f-]{36}$/i.test(targetHotelId)) return sendJson(response, 400, { error: 'Choose a valid hotel location.' })
      const authorization = await authorizeHotelStaff(request, targetHotelId, (membership) =>
        canAccessGuestChats(membership, membership.department))
      if (authorization.error) return sendJson(response, authorization.status, { error: authorization.error })
      let payload
      if (method === 'POST') {
        if (!(request.headers['content-type'] || '').toLowerCase().includes('application/json')) {
          return sendJson(response, 415, { error: 'Content-Type must be application/json.' })
        }
        try {
          payload = await readJsonBody(request)
        } catch (error) {
          return sendJson(response, error.status || 400, { error: error.message || 'Could not read your message.' })
        }
        const validationError = validateGuestChatMessage(payload)
        if (validationError) return sendJson(response, 400, { error: validationError })
      }
      const { data: conversation, error: conversationError } = await supabase.from('service_requests')
        .select('id, reservation_id, department, status, assigned_to, parent_request_id')
        .eq('id', staffConversationMessagesMatch[1])
        .eq('hotel_id', targetHotelId)
        .maybeSingle()
      if (conversationError) return sendJson(response, 502, { error: 'Could not verify this guest conversation.' })
      if (!conversation || !canAccessGuestChats(authorization.membership, conversation.department)) {
        return sendJson(response, 404, { error: 'This guest conversation is not available to your department.' })
      }
      let conversationThreadId = conversation.id
      let conversationReservationId = conversation.reservation_id
      if (conversation.parent_request_id) {
        const { data: parentRequest, error: parentRequestError } = await supabase.from('service_requests')
          .select('id, reservation_id')
          .eq('id', conversation.parent_request_id)
          .eq('hotel_id', targetHotelId)
          .maybeSingle()
        if (parentRequestError) return sendJson(response, 502, { error: 'Could not verify the guest conversation thread.' })
        if (!parentRequest || parentRequest.reservation_id !== conversation.reservation_id) {
          return sendJson(response, 404, { error: 'This guest conversation is not available to your department.' })
        }
        conversationThreadId = parentRequest.id
        conversationReservationId = parentRequest.reservation_id
      }
      if (method === 'GET') {
        const { data, error } = await supabase.from('service_request_messages')
          .select('id, sender_id, body, created_at, attachment_paths')
          .eq('service_request_id', conversationThreadId)
          .order('created_at', { ascending: true })
        if (error) return sendJson(response, 502, { error: 'Could not load this guest conversation.' })
        if ((data || []).some((message) => (message.attachment_paths || []).some((path) => path.split('/')[1] !== conversationReservationId))) {
          return sendJson(response, 502, { error: 'A guest attachment is not linked to this reservation.' })
        }
        try {
          return sendJson(response, 200, { messages: await Promise.all((data || []).map(signGuestMessageAttachments)) })
        } catch {
          return sendJson(response, 502, { error: 'Could not securely load a guest message attachment.' })
        }
      }
      const attachmentPaths = payload.attachmentPaths || []
      if (attachmentPaths.some((path) => !path.startsWith(`${authorization.user.id}/${conversationReservationId}/`))) {
        return sendJson(response, 400, { error: 'The attached photo does not belong to this guest conversation.' })
      }
      if (conversation.status === 'new' && !conversation.assigned_to) {
        const { data: claimedRequest, error: claimError } = await supabase.from('service_requests')
          .update({ status: 'accepted', assigned_to: authorization.user.id, last_actor_id: authorization.user.id })
          .eq('id', conversation.id)
          .eq('status', 'new')
          .is('assigned_to', null)
          .select('id')
          .maybeSingle()
        if (claimError) return sendJson(response, 502, { error: 'Could not assign this request to you before replying.' })
        if (!claimedRequest) return sendJson(response, 409, { error: 'Another team member has already started this request. Refresh the inbox before replying.' })
      }
      const { data, error } = await supabase.from('service_request_messages')
        .insert({ service_request_id: conversationThreadId, sender_id: authorization.user.id, body: payload.message?.trim() || 'Photo attachment', attachment_paths: attachmentPaths })
        .select('id, sender_id, body, created_at, attachment_paths')
        .single()
      if (error) return sendJson(response, 502, { error: 'Your reply could not be sent to the guest.' })
      try {
        return sendJson(response, 201, { message: await signGuestMessageAttachments(data) })
      } catch {
        return sendJson(response, 502, { error: 'Your reply was saved, but its attachment could not be securely opened.' })
      }
    }

    if (method === 'GET' && url.pathname === '/api/health') {
      return sendJson(response, 200, { status: 'ok', database: Boolean(supabase && hotelId) })
    }

    if (method === 'GET' && url.pathname === '/api/guest/stays') {
      if (!supabase) return sendJson(response, 503, { error: 'Guest stay access is not configured.' })
      const token = request.headers.authorization?.match(/^Bearer\s+(.+)$/i)?.[1]
      if (!token) return sendJson(response, 401, { error: 'Sign in to your guest account to continue.' })
      const { data: { user }, error: authError } = await supabase.auth.getUser(token)
      if (authError || !user) return sendJson(response, 401, { error: 'Your guest session is invalid or has expired.' })

      const { data: reservations, error: reservationsError } = await supabase.from('reservations')
        .select('id, hotel_id, room_id, confirmation_code, status, guest_name, check_in, check_out, hotel_timezone, checkout_time, total_amount, currency, source')
        .eq('guest_id', user.id)
        .order('check_in', { ascending: false })
      if (reservationsError) return sendJson(response, 502, { error: 'Could not load your hotel stays.' })
      if (!reservations?.length) return sendJson(response, 200, { stays: [] })

      const hotelIds = [...new Set(reservations.map((stay) => stay.hotel_id))]
      const roomIds = [...new Set(reservations.map((stay) => stay.room_id))]
      const [{ data: hotels, error: hotelsError }, { data: rooms, error: roomsError }] = await Promise.all([
        supabase.from('hotels').select('id, name, city, country, check_in_time').in('id', hotelIds),
        supabase.from('rooms').select('id, hotel_id, room_type_id, room_number').in('id', roomIds),
      ])
      if (hotelsError || roomsError) return sendJson(response, 502, { error: 'Could not load your hotel and room details.' })
      const roomTypeIds = [...new Set((rooms || []).map((room) => room.room_type_id))]
      const { data: roomTypes, error: roomTypesError } = roomTypeIds.length
        ? await supabase.from('room_types').select('id, hotel_id, name, image_paths').in('id', roomTypeIds)
        : { data: [], error: null }
      if (roomTypesError) return sendJson(response, 502, { error: 'Could not load your room category details.' })

      const hotelsById = new Map((hotels || []).map((hotel) => [hotel.id, hotel]))
      const roomsById = new Map((rooms || []).map((room) => [room.id, room]))
      const roomTypesById = new Map((roomTypes || []).map((roomType) => [roomType.id, roomType]))
      const stays = reservations.map((stay) => {
        const hotel = hotelsById.get(stay.hotel_id)
        const room = roomsById.get(stay.room_id)
        const roomType = room && room.hotel_id === stay.hotel_id ? roomTypesById.get(room.room_type_id) : null
        if (!hotel || !room || !roomType || roomType.hotel_id !== stay.hotel_id) return null
        return {
          recordId: stay.id,
          hotelId: stay.hotel_id,
          hotelName: hotel.name,
          hotelCity: hotel.city,
          hotelCountry: hotel.country,
          checkInTime: hotel.check_in_time,
          id: stay.confirmation_code,
          status: stay.status,
          guest: stay.guest_name,
          room: `${roomType.name} ${room.room_number}`,
          roomImage: Array.isArray(roomType.image_paths)
            ? roomType.image_paths.find((imagePath) => typeof imagePath === 'string'
              && (/^https:\/\/[^\s\\]+$/i.test(imagePath) || /^\/(?!\/)[^\s\\]+$/.test(imagePath)))
            : null,
          arrival: stay.check_in,
          departure: stay.check_out,
          hotelTimezone: stay.hotel_timezone,
          checkoutTime: stay.checkout_time,
          amount: Number(stay.total_amount),
          currency: String(stay.currency || 'NGN').trim(),
          source: String(stay.source).replaceAll('_', ' '),
        }
      })
      if (stays.some((stay) => stay === null)) return sendJson(response, 502, { error: 'A reservation is missing its branch or room assignment. Contact the hotel.' })
      return sendJson(response, 200, { stays })
    }

    if ((method === 'GET' || method === 'POST') && url.pathname === '/api/guest/reviews') {
      if (!supabase) return sendJson(response, 503, { error: 'Guest reviews are not configured.' })
      if (method === 'POST' && !allowRequest(request)) return sendJson(response, 429, { error: 'Too many requests. Please try again in a minute.' })
      const token = request.headers.authorization?.match(/^Bearer\s+(.+)$/i)?.[1]
      if (!token) return sendJson(response, 401, { error: 'Sign in to your guest account to continue.' })
      const { data: { user }, error: authError } = await supabase.auth.getUser(token)
      if (authError || !user) return sendJson(response, 401, { error: 'Your guest session is invalid or has expired.' })

      if (method === 'GET' && url.pathname === '/api/guest/reviews') {
        const { data, error } = await supabase.from('hotel_reviews')
          .select('id, reservation_id, status')
          .eq('guest_id', user.id)
          .order('created_at', { ascending: false })
        if (error) return sendJson(response, 502, { error: 'Could not load your guest review submissions.' })
        return sendJson(response, 200, { reviews: data || [] })
      }

      if (method === 'POST' && url.pathname === '/api/guest/reviews') {
        if (!(request.headers['content-type'] || '').toLowerCase().includes('application/json')) {
          return sendJson(response, 415, { error: 'Content-Type must be application/json.' })
        }
        let payload
        try {
          payload = await readJsonBody(request)
        } catch (error) {
          return sendJson(response, error.status || 400, { error: error.message || 'Could not read your guest review.' })
        }
        const validationError = validateGuestReview(payload)
        if (validationError) return sendJson(response, 400, { error: validationError })

        const { data: reservation, error: reservationError } = await supabase.from('reservations')
          .select('id, hotel_id, status')
          .eq('id', payload.reservationId)
          .eq('guest_id', user.id)
          .maybeSingle()
        if (reservationError) return sendJson(response, 502, { error: 'Could not verify the completed stay.' })
        if (!reservation) return sendJson(response, 404, { error: 'The completed reservation was not found for this guest account.' })
        if (reservation.status !== 'checked_out') return sendJson(response, 409, { error: 'A review can be submitted after the hotel marks the stay as checked out.' })

        const { data: review, error: insertError } = await supabase.from('hotel_reviews').insert({
          hotel_id: reservation.hotel_id,
          reservation_id: reservation.id,
          guest_id: user.id,
          rating: payload.rating,
          title: (payload.title ?? '').trim() || null,
          body: payload.body.trim(),
          display_name: (payload.displayName ?? '').trim() || null,
          publication_consent: true,
        }).select('id, reservation_id, status, created_at').single()
        if (insertError?.code === '23505') return sendJson(response, 409, { error: 'A review has already been submitted for this stay.' })
        if (insertError) return sendJson(response, 502, { error: 'Could not submit your guest review.' })
        let acknowledgement = { status: 'failed', error: 'Could not load the hotel acknowledgement details.' }
        const { data: hotel, error: hotelError } = await supabase.from('hotels')
          .select('name')
          .eq('id', reservation.hotel_id)
          .maybeSingle()
        if (hotelError) {
          console.error('Could not load the hotel name for a guest review acknowledgement:', hotelError.message)
        } else if (hotel?.name && user.email) {
          try {
            await sendGuestReviewAcknowledgement({
              email: user.email,
              displayName: (payload.displayName ?? '').trim() || user.user_metadata?.full_name || 'Guest',
              hotelName: hotel.name,
              reviewId: review.id,
            })
            acknowledgement = { status: 'sent', error: null }
          } catch (error) {
            console.error('Guest review acknowledgement failed:', error)
            acknowledgement = { status: 'failed', error: 'The guest review acknowledgement could not be delivered.' }
          }
        } else {
          acknowledgement = { status: 'failed', error: 'The guest account does not have a verified email address.' }
        }
        try {
          const { error: acknowledgementUpdateError } = await supabase.from('hotel_reviews')
            .update({
              acknowledgement_status: acknowledgement.status,
              acknowledgement_error: acknowledgement.error,
            })
            .eq('id', review.id)
          if (acknowledgementUpdateError) throw acknowledgementUpdateError
        } catch (error) {
          console.error('Could not persist guest review acknowledgement status:', error)
          if (acknowledgement.status === 'sent') acknowledgement.status = 'unknown'
        }
        return sendJson(response, 201, { review, acknowledgementStatus: acknowledgement.status })
      }

      return sendJson(response, 404, { error: 'Route not found.' })
    }

    if (method === 'GET' && url.pathname === '/api/public/careers') {
      let openings = []
      let mode = 'preview'
      if (supabase && hotelId) {
        const { hotel, error: hotelError } = await loadPublishedHotel(hotelId)
        if (hotelError) return sendJson(response, 502, { error: 'Could not verify the public hotel profile.' })
        if (hotel) {
          const { data, error } = await supabase.from('hotel_career_openings')
            .select('id, title, location, employment_type, description, required_skills, minimum_experience_years, active')
            .eq('hotel_id', hotelId)
            .eq('active', true)
            .order('updated_at', { ascending: false })
          if (error) return sendJson(response, 502, { error: 'Could not load current career openings.' })
          openings = data || []
          mode = 'live'
        }
      }
      return sendJson(response, 200, { mode, page: { slug: 'careers', ...publicEditorialPages.careers }, openings })
    }

    if (method === 'POST' && url.pathname === '/api/public/career-applications') {
      if (!allowRequest(request)) return sendJson(response, 429, { error: 'Too many requests. Please try again in a minute.' })
      let payload
      try {
        payload = JSON.parse(String(request.headers['x-career-submission'] || ''))
      } catch (error) {
        return sendJson(response, 400, { error: 'Enter valid career application details.' })
      }
      if (!isObjectPayload(payload)) return sendJson(response, 400, { error: 'Enter valid application details.' })
      const openingId = typeof payload.openingId === 'string' && payload.openingId ? payload.openingId : null
      const candidateType = openingId ? 'application' : 'introduction'
      const name = typeof payload.name === 'string' ? payload.name.trim() : ''
      const email = typeof payload.email === 'string' ? payload.email.trim().toLowerCase() : ''
      const phone = typeof payload.phone === 'string' ? payload.phone.trim() : ''
      const experienceSummary = typeof payload.experienceSummary === 'string' ? payload.experienceSummary.trim() : ''
      const desiredRole = typeof payload.desiredRole === 'string' ? payload.desiredRole.trim() : ''
      const candidateLocation = typeof payload.location === 'string' ? payload.location.trim() : ''
      const education = typeof payload.education === 'string' ? payload.education.trim() : ''
      const coverLetter = typeof payload.coverLetter === 'string' ? payload.coverLetter.trim() : ''
      const skills = Array.isArray(payload.skills)
        ? [...new Set(payload.skills.filter((skill) => typeof skill === 'string').map((skill) => skill.trim()).filter(Boolean))]
        : []
      const yearsExperience = Number(payload.yearsExperience)
      const availabilityDate = typeof payload.availabilityDate === 'string' && payload.availabilityDate ? payload.availabilityDate : null
      if (payload.consent !== true) return sendJson(response, 400, { error: 'Please confirm consent to share your application with the hotel HR team.' })
      if (openingId && !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(openingId)) return sendJson(response, 400, { error: 'Choose a current position before applying.' })
      if (name.length < 2 || name.length > 120) return sendJson(response, 400, { error: 'Enter your name.' })
      if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return sendJson(response, 400, { error: 'Enter a valid email address.' })
      if (!isValidPhoneNumber(phone)) return sendJson(response, 400, { error: 'Enter a valid phone number.' })
      if (desiredRole.length < 2 || desiredRole.length > 160) return sendJson(response, 400, { error: 'Enter the role or work area you are interested in.' })
      if (candidateLocation.length > 120) return sendJson(response, 400, { error: 'Keep your location under 120 characters.' })
      if (experienceSummary.length < 20 || experienceSummary.length > 2000) return sendJson(response, 400, { error: 'Share 20 to 2,000 characters about your relevant experience.' })
      if (!Number.isInteger(yearsExperience) || yearsExperience < 0 || yearsExperience > 60) return sendJson(response, 400, { error: 'Enter years of relevant experience from 0 to 60.' })
      if (skills.length < 1 || skills.length > 20 || skills.some((skill) => skill.length < 2 || skill.length > 60)) return sendJson(response, 400, { error: 'List between 1 and 20 skills, with each skill between 2 and 60 characters.' })
      if (education.length > 160 || coverLetter.length < 20 || coverLetter.length > 3000) return sendJson(response, 400, { error: 'Enter education details and a 20 to 3,000 character introduction or cover letter.' })
      if (availabilityDate && !isIsoDate(availabilityDate)) return sendJson(response, 400, { error: 'Enter a valid availability date.' })
      if (availabilityDate && availabilityDate < new Date().toISOString().slice(0, 10)) return sendJson(response, 400, { error: 'Availability date cannot be in the past.' })
      if (typeof request.headers['content-type'] !== 'string' || !request.headers['content-type'].toLowerCase().startsWith('multipart/form-data;')) {
        return sendJson(response, 415, { error: 'Send your career submission using the application form.' })
      }
      if (Number(request.headers['content-length'] || 0) > MAX_CAREER_SUBMISSION_BYTES) return sendJson(response, 413, { error: 'Career documents must total 20 MB or less.' })
      if (!supabase || !hotelId) return sendJson(response, 503, { error: 'Career applications are not configured. Please contact the hotel directly.' })
      let careerFiles
      try {
        careerFiles = await readCareerFiles(request)
      } catch (error) {
        return sendJson(response, error.status || 400, { error: error.message || 'Could not read your career documents.' })
      }
      const { hotel, error: hotelError } = await loadPublishedHotel(hotelId)
      if (hotelError) return sendJson(response, 502, { error: 'Could not verify the hotel’s application status.' })
      if (!hotel) return sendJson(response, 404, { error: 'The hotel is not currently accepting applications online.' })
      if (openingId) {
        const { data: opening, error: openingError } = await supabase.from('hotel_career_openings')
          .select('id')
          .eq('hotel_id', hotelId)
          .eq('id', openingId)
          .eq('active', true)
          .maybeSingle()
        if (openingError) return sendJson(response, 502, { error: 'Could not verify the selected opening.' })
        if (!opening) return sendJson(response, 404, { error: 'This position is no longer accepting applications.' })
      }
      const applicationId = randomUUID()
      const uploadedPaths = []
      const uploadCareerFile = async (file) => {
        const path = `${hotelId}/${randomUUID()}.pdf`
        const { error } = await supabase.storage.from('career-resumes')
          .upload(path, file.buffer, { contentType: 'application/pdf', upsert: false })
        if (error) throw error
        uploadedPaths.push(path)
        return path
      }
      let resumePath
      let coverLetterPath = null
      let supportingDocumentPaths = []
      try {
        resumePath = await uploadCareerFile(careerFiles.resume)
        if (careerFiles.coverLetterDocument) coverLetterPath = await uploadCareerFile(careerFiles.coverLetterDocument)
        for (const file of careerFiles.supportingDocuments) supportingDocumentPaths.push(await uploadCareerFile(file))
      } catch (error) {
        if (uploadedPaths.length) {
          const { error: cleanupError } = await supabase.storage.from('career-resumes').remove(uploadedPaths)
          if (cleanupError) console.error('Career document cleanup failed after upload error:', cleanupError.message)
        }
        return sendJson(response, 502, { error: 'Could not securely save all career documents. Please try again.' })
      }
      const { error: insertError } = await supabase.from('hotel_career_applications')
        .insert({
          id: applicationId,
          hotel_id: hotelId,
          opening_id: openingId,
          candidate_type: candidateType,
          applicant_name: name,
          email,
          phone,
          desired_role: desiredRole,
          candidate_location: candidateLocation,
          years_experience: yearsExperience,
          education,
          skills,
          experience_summary: experienceSummary,
          cover_letter: coverLetter,
          availability_date: availabilityDate,
          resume_path: resumePath,
          cover_letter_path: coverLetterPath,
          supporting_document_paths: supportingDocumentPaths,
          consent_at: new Date().toISOString(),
        })
      if (insertError) {
        const { error: cleanupError } = await supabase.storage.from('career-resumes').remove(uploadedPaths)
        if (cleanupError) console.error('Career document cleanup failed after application insert error:', cleanupError.message)
        return sendJson(response, 502, { error: 'Could not save your application. Please try again.' })
      }
      let notification = 'sent'
      try {
        await sendCareerAcknowledgement({
          email,
          displayName: name,
          hotelName: hotel.name,
          candidateType,
          applicationId,
        })
      } catch (error) {
        notification = 'failed'
        console.error('Career acknowledgement email failed:', error.message)
      }
      return sendJson(response, notification === 'sent' ? 201 : 202, {
        received: true,
        applicationId,
        notification,
        estimatedResponseTime: CAREER_RESPONSE_WINDOW,
      })
    }

    if (method === 'GET' && url.pathname === '/api/staff/career-openings') {
      const targetHotelId = url.searchParams.get('hotelId') || ''
      const authorization = await authorizeHotelStaff(request, targetHotelId, canManageHotelAccounts)
      if (authorization.error) return sendJson(response, authorization.status, { error: authorization.error })
      const { data, error } = await supabase.from('hotel_career_openings')
        .select('id, title, location, employment_type, description, required_skills, minimum_experience_years, active, updated_at')
        .eq('hotel_id', targetHotelId)
        .order('updated_at', { ascending: false })
      if (error) return sendJson(response, 502, { error: 'Could not load career openings.' })
      return sendJson(response, 200, { openings: data || [] })
    }

    if (method === 'POST' && url.pathname === '/api/staff/career-openings') {
      if (!(request.headers['content-type'] || '').toLowerCase().includes('application/json')) return sendJson(response, 415, { error: 'Content-Type must be application/json.' })
      let payload
      try {
        payload = await readJsonBody(request)
      } catch (error) {
        return sendJson(response, error.status || 400, { error: error.message || 'Could not read the opening.' })
      }
      if (!isObjectPayload(payload)) return sendJson(response, 400, { error: 'Enter valid opening details.' })
      const targetHotelId = typeof payload.hotelId === 'string' ? payload.hotelId : ''
      const authorization = await authorizeHotelStaff(request, targetHotelId, canManageHotelAccounts)
      if (authorization.error) return sendJson(response, authorization.status, { error: authorization.error })
      const title = typeof payload.title === 'string' ? payload.title.trim() : ''
      const location = typeof payload.location === 'string' ? payload.location.trim() : ''
      const employmentType = typeof payload.employmentType === 'string' ? payload.employmentType : ''
      const description = typeof payload.description === 'string' ? payload.description.trim() : ''
      const requiredSkills = Array.isArray(payload.requiredSkills)
        ? [...new Set(payload.requiredSkills.filter((skill) => typeof skill === 'string').map((skill) => skill.trim()).filter(Boolean))]
        : []
      const minimumExperienceYears = Number(payload.minimumExperienceYears ?? 0)
      const validTypes = ['Full-time', 'Part-time', 'Contract', 'Temporary', 'Internship']
      if (title.length < 2 || title.length > 120 || location.length > 120 || !validTypes.includes(employmentType) || description.length < 40 || description.length > 3000
        || requiredSkills.length > 20 || requiredSkills.some((skill) => skill.length < 2 || skill.length > 60)
        || !Number.isInteger(minimumExperienceYears) || minimumExperienceYears < 0 || minimumExperienceYears > 50) {
        return sendJson(response, 400, { error: 'Check the role details, up to 20 required skills, and minimum experience from 0 to 50 years.' })
      }
      const { data, error } = await supabase.from('hotel_career_openings')
        .insert({
          hotel_id: targetHotelId,
          title,
          location,
          employment_type: employmentType,
          description,
          required_skills: requiredSkills,
          minimum_experience_years: minimumExperienceYears,
          active: payload.active === true,
          created_by: authorization.user.id,
        })
        .select('id, title, location, employment_type, description, required_skills, minimum_experience_years, active, updated_at')
        .single()
      if (error) return sendJson(response, 502, { error: 'Could not save the career opening.' })
      return sendJson(response, 201, { opening: data })
    }

    if (method === 'PATCH' && /^\/api\/staff\/career-openings\/[0-9a-f-]+$/i.test(url.pathname)) {
      if (!(request.headers['content-type'] || '').toLowerCase().includes('application/json')) return sendJson(response, 415, { error: 'Content-Type must be application/json.' })
      let payload
      try {
        payload = await readJsonBody(request)
      } catch (error) {
        return sendJson(response, error.status || 400, { error: error.message || 'Could not read the opening update.' })
      }
      if (!isObjectPayload(payload) || typeof payload.active !== 'boolean') return sendJson(response, 400, { error: 'Choose whether this opening should be published.' })
      const targetHotelId = typeof payload.hotelId === 'string' ? payload.hotelId : ''
      const authorization = await authorizeHotelStaff(request, targetHotelId, canManageHotelAccounts)
      if (authorization.error) return sendJson(response, authorization.status, { error: authorization.error })
      const openingId = url.pathname.split('/').pop()
      const { data, error } = await supabase.from('hotel_career_openings')
        .update({ active: payload.active, updated_at: new Date().toISOString() })
        .eq('hotel_id', targetHotelId)
        .eq('id', openingId)
        .select('id, active')
        .maybeSingle()
      if (error) return sendJson(response, 502, { error: 'Could not update the career opening.' })
      if (!data) return sendJson(response, 404, { error: 'Career opening not found.' })
      return sendJson(response, 200, { opening: data })
    }

    if (method === 'GET' && url.pathname === '/api/staff/career-applications') {
      const targetHotelId = url.searchParams.get('hotelId') || ''
      const authorization = await authorizeHotelStaff(request, targetHotelId, canManageHotelAccounts)
      if (authorization.error) return sendJson(response, authorization.status, { error: authorization.error })
      const [{ data: applications, error: applicationsError }, { data: openings, error: openingsError }] = await Promise.all([
        supabase.from('hotel_career_applications')
          .select('id, opening_id, candidate_type, applicant_name, email, phone, desired_role, candidate_location, years_experience, education, skills, experience_summary, cover_letter, availability_date, resume_path, cover_letter_path, supporting_document_paths, status, created_at, hotel_career_openings(title)')
          .eq('hotel_id', targetHotelId)
          .order('created_at', { ascending: false })
          .limit(200),
        supabase.from('hotel_career_openings')
          .select('id, title, required_skills, minimum_experience_years')
          .eq('hotel_id', targetHotelId)
          .eq('active', true),
      ])
      if (applicationsError || openingsError) return sendJson(response, 502, { error: 'Could not load candidate applications and matching openings.' })
      const signedApplications = await Promise.all((applications || []).map(async (application) => {
        const signedUrls = await Promise.all([
          application.resume_path,
          application.cover_letter_path,
          ...(application.supporting_document_paths || []),
        ].map(async (path) => {
          if (!path) return { url: null, error: false }
          const { data, error } = await supabase.storage.from('career-resumes').createSignedUrl(path, 300)
          return { url: data?.signedUrl || null, error: Boolean(error || !data?.signedUrl) }
        }))
        return {
          application,
          resumeUrl: signedUrls[0]?.url || null,
          coverLetterDocumentUrl: signedUrls[1]?.url || null,
          supportingDocumentUrls: signedUrls.slice(2).map((item) => item.url).filter((url) => url !== null),
          error: signedUrls.some((item) => item.error),
        }
      }))
      if (signedApplications.some((item) => item.error)) return sendJson(response, 502, { error: 'Could not securely prepare candidate documents for HR review. Please retry.' })
      const privateApplications = signedApplications.map(({ application, resumeUrl, coverLetterDocumentUrl, supportingDocumentUrls }) => ({
        ...application,
        resumeUrl,
        coverLetterDocumentUrl,
        supportingDocumentUrls,
      }))
      const introductions = privateApplications.filter((application) => application.candidate_type === 'introduction' && ['new', 'reviewing'].includes(application.status))
      const matchingAlerts = (openings || []).map((opening) => ({
        openingId: opening.id,
        openingTitle: opening.title,
        candidates: introductions
          .map((candidate) => ({ candidate, ...scoreCareerMatch(candidate, opening) }))
          .sort((left, right) => Number(right.meetsExperienceMinimum) - Number(left.meetsExperienceMinimum)
            || right.score - left.score
            || right.candidate.years_experience - left.candidate.years_experience)
          .slice(0, 5)
          .map(({ candidate, score, matchedSkills, meetsExperienceMinimum }) => ({
            id: candidate.id,
            name: candidate.applicant_name,
            desiredRole: candidate.desired_role,
            skills: candidate.skills,
            yearsExperience: candidate.years_experience,
            resumeUrl: candidate.resumeUrl,
            score,
            matchedSkills,
            meetsExperienceMinimum,
          })),
      })).filter((alert) => alert.candidates.length > 0)
      return sendJson(response, 200, { applications: privateApplications, matchingAlerts })
    }

    if (method === 'PATCH' && /^\/api\/staff\/career-applications\/[0-9a-f-]+$/i.test(url.pathname)) {
      if (!(request.headers['content-type'] || '').toLowerCase().includes('application/json')) return sendJson(response, 415, { error: 'Content-Type must be application/json.' })
      let payload
      try {
        payload = await readJsonBody(request)
      } catch (error) {
        return sendJson(response, error.status || 400, { error: error.message || 'Could not read the application update.' })
      }
      if (!isObjectPayload(payload) || !['new', 'reviewing', 'declined', 'closed'].includes(payload.status)) return sendJson(response, 400, { error: 'Choose a valid application status.' })
      const targetHotelId = typeof payload.hotelId === 'string' ? payload.hotelId : ''
      const authorization = await authorizeHotelStaff(request, targetHotelId, canManageHotelAccounts)
      if (authorization.error) return sendJson(response, authorization.status, { error: authorization.error })
      const applicationId = url.pathname.split('/').pop()
      const { data, error } = await supabase.from('hotel_career_applications')
        .update({
          status: payload.status,
          reviewed_at: payload.status === 'new' ? null : new Date().toISOString(),
          reviewed_by: payload.status === 'new' ? null : authorization.user.id,
        })
        .eq('hotel_id', targetHotelId)
        .eq('id', applicationId)
        .select('id, status')
        .maybeSingle()
      if (error) return sendJson(response, 502, { error: 'Could not update the application status.' })
      if (!data) return sendJson(response, 404, { error: 'Candidate application not found.' })
      return sendJson(response, 200, { application: data })
    }

    if (method === 'POST' && url.pathname === '/api/public/staff-account-requests') {
      if (!allowRequest(request)) return sendJson(response, 429, { error: 'Too many requests. Please try again in a minute.' })
      if (!(request.headers['content-type'] || '').toLowerCase().includes('application/json')) {
        return sendJson(response, 415, { error: 'Content-Type must be application/json.' })
      }
      let payload
      try {
        payload = await readJsonBody(request)
      } catch (error) {
        return sendJson(response, error.status || 400, { error: error.message || 'Could not read the application.' })
      }
      if (!isObjectPayload(payload)) return sendJson(response, 400, { error: 'Enter valid employee application details.' })
      const displayName = typeof payload.displayName === 'string' ? payload.displayName.trim() : ''
      const email = typeof payload.email === 'string' ? payload.email.trim().toLowerCase() : ''
      const phone = typeof payload.phone === 'string' ? payload.phone.trim() : ''
      const department = typeof payload.department === 'string' ? payload.department : ''
      const preferredPosition = typeof payload.preferredPosition === 'string' ? payload.preferredPosition.trim() : ''
      const experienceSummary = typeof payload.experienceSummary === 'string' ? payload.experienceSummary.trim() : ''
      if (displayName.length < 2 || displayName.length > 120) return sendJson(response, 400, { error: 'Enter your full name.' })
      if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return sendJson(response, 400, { error: 'Enter a valid email address.' })
      if (phone.length < 5 || phone.length > 40) return sendJson(response, 400, { error: 'Enter a valid phone number.' })
      if (preferredPosition.length < 2 || preferredPosition.length > 120) return sendJson(response, 400, { error: 'Enter the position you are applying for.' })
      if (experienceSummary.length > 2000) return sendJson(response, 400, { error: 'Keep your experience summary under 2,000 characters.' })
      if (!supabase || !hotelId) return sendJson(response, 503, { error: 'Employee application is not configured. Please contact the hotel directly.' })
      const { data: departmentRecord, error: departmentError } = await supabase.from('hotel_departments')
        .select('name').eq('hotel_id', hotelId).eq('code', department).maybeSingle()
      if (departmentError || !departmentRecord) return sendJson(response, 400, { error: 'Choose a valid hotel department.' })
      const { data: requestRow, error: requestError } = await supabase.from('staff_account_requests')
        .insert({
          hotel_id: hotelId,
          display_name: displayName,
          email,
          phone,
          requested_department: department,
          preferred_position: preferredPosition,
          experience_summary: experienceSummary,
        })
        .select('id')
        .single()
      if (requestError) {
        return sendJson(response, requestError.code === '23505' ? 409 : 502, {
          error: requestError.code === '23505'
            ? 'An application for this email is already awaiting review.'
            : 'Could not save your employee access request.',
        })
      }
      const { data: hotel, error: hotelError } = await supabase.from('hotels').select('name').eq('id', hotelId).maybeSingle()
      if (hotelError) console.error('Could not load the hotel name for an employee application acknowledgement:', hotelError.message)
      let acknowledgement = { status: 'failed', error: 'Could not load the hotel acknowledgement details.' }
      if (hotel?.name) {
        try {
          await sendStaffAccountApplicantAcknowledgement({
            email,
            displayName,
            department: departmentRecord.name,
            hotelName: hotel.name,
            requestId: requestRow.id,
          })
          acknowledgement = { status: 'sent', error: null }
        } catch (error) {
          console.error('Employee application acknowledgement failed:', error)
          acknowledgement = { status: 'failed', error: 'The applicant acknowledgement could not be delivered.' }
        }
      }
      try {
        const { error: acknowledgementUpdateError } = await supabase.from('staff_account_requests')
          .update({
            applicant_acknowledgement_status: acknowledgement.status,
            applicant_acknowledgement_error: acknowledgement.error,
          })
          .eq('id', requestRow.id)
        if (acknowledgementUpdateError) throw acknowledgementUpdateError
      } catch (error) {
        console.error('Could not persist employee application acknowledgement status:', error)
        if (acknowledgement.status === 'sent') acknowledgement.status = 'unknown'
      }
      const { data: members, error: membersError } = await supabase.from('hotel_members')
        .select('user_id, access_level, department, permissions')
        .eq('hotel_id', hotelId)
        .eq('active', true)
      if (membersError) {
        await supabase.from('staff_account_requests').update({ notification_status: 'failed', notification_error: 'Could not load hotel approvers.' }).eq('id', requestRow.id)
        return sendJson(response, 202, { received: true, requestId: requestRow.id, notification: 'failed', acknowledgement: acknowledgement.status, message: 'Your request was saved, but the hotel approvers could not be notified. Contact the hotel directly.' })
      }
      const approvers = (members || []).filter(canManageHotelAccounts)
      const recipients = await Promise.all(approvers.map(async (member) => {
        const { data, error } = await supabase.auth.admin.getUserById(member.user_id)
        if (error) return null
        return data.user?.email || null
      }))
      const validRecipients = [...new Set(recipients.filter((recipient) => typeof recipient === 'string' && recipient.length > 0))]
      const notifications = await Promise.allSettled(validRecipients.map((recipient) => sendStaffAccountRequestNotification({
        email: recipient,
        displayName,
        department: departmentRecord.name,
        hotelName: hotel?.name || 'the hotel',
        requestId: requestRow.id,
      })))
      const failedNotifications = notifications.filter((result) => result.status === 'rejected')
      if (!validRecipients.length || failedNotifications.length) {
        const notificationError = !validRecipients.length
          ? 'No authorized GM or HR approver has a verified email address.'
          : 'One or more approval notifications could not be delivered.'
        await supabase.from('staff_account_requests')
          .update({ notification_status: 'failed', notification_error: notificationError })
          .eq('id', requestRow.id)
        return sendJson(response, 202, {
          received: true,
          requestId: requestRow.id,
          notification: 'failed',
          acknowledgement: acknowledgement.status,
          message: 'Your request was saved, but an approver notification could not be delivered. Contact the hotel directly.',
        })
      }
      const { error: notificationUpdateError } = await supabase.from('staff_account_requests')
        .update({ notification_status: 'sent', notification_error: null })
        .eq('id', requestRow.id)
      if (notificationUpdateError) {
        return sendJson(response, 202, { received: true, requestId: requestRow.id, notification: 'unknown', acknowledgement: acknowledgement.status, message: 'Your request was saved; notification delivery status could not be confirmed.' })
      }
      return sendJson(response, 201, { received: true, requestId: requestRow.id, notification: 'sent', acknowledgement: acknowledgement.status })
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

    if (method === 'GET' && url.pathname === '/api/staff/account-requests') {
      const targetHotelId = url.searchParams.get('hotelId') || ''
      const authorization = await authorizeHotelStaff(request, targetHotelId, canManageHotelAccounts)
      if (authorization.error) return sendJson(response, authorization.status, { error: authorization.error })
      const { data: requests, error } = await supabase.from('staff_account_requests')
        .select('id, display_name, email, phone, requested_department, preferred_position, experience_summary, status, notification_status, created_at')
        .eq('hotel_id', targetHotelId)
        .eq('status', 'pending')
        .order('created_at', { ascending: true })
        .limit(100)
      if (error) return sendJson(response, 502, { error: 'Could not load employee account requests.' })
      return sendJson(response, 200, { requests: requests || [] })
    }

    if (method === 'POST' && url.pathname === '/api/staff/onboarding') {
      if (!(request.headers['content-type'] || '').toLowerCase().includes('application/json')) {
        return sendJson(response, 415, { error: 'Content-Type must be application/json.' })
      }
      let payload
      try {
        payload = await readJsonBody(request)
      } catch (error) {
        return sendJson(response, error.status || 400, { error: error.message || 'Could not read the onboarding details.' })
      }
      if (!isObjectPayload(payload)) return sendJson(response, 400, { error: 'Enter valid employee onboarding details.' })
      const targetHotelId = typeof payload.hotelId === 'string' ? payload.hotelId : ''
      const authorization = await authorizeHotelStaff(request, targetHotelId, () => true, { allowIncompleteOnboarding: true })
      if (authorization.error) return sendJson(response, authorization.status, { error: authorization.error })
      const employeeId = authorization.user.id
      const credentialsSummary = typeof payload.credentialsSummary === 'string' ? payload.credentialsSummary.trim() : ''
      const legalName = typeof payload.legalName === 'string' ? payload.legalName.trim() : ''
      const dateOfBirth = typeof payload.dateOfBirth === 'string' ? payload.dateOfBirth : ''
      const homeAddress = typeof payload.homeAddress === 'string' ? payload.homeAddress.trim() : ''
      const personalPhone = typeof payload.personalPhone === 'string' ? payload.personalPhone.trim() : ''
      const nextOfKinName = typeof payload.nextOfKinName === 'string' ? payload.nextOfKinName.trim() : ''
      const nextOfKinRelationship = typeof payload.nextOfKinRelationship === 'string' ? payload.nextOfKinRelationship.trim() : ''
      const nextOfKinPhone = typeof payload.nextOfKinPhone === 'string' ? payload.nextOfKinPhone.trim() : ''
      const nextOfKinEmail = typeof payload.nextOfKinEmail === 'string' ? payload.nextOfKinEmail.trim().toLowerCase() : ''
      const refereeName = typeof payload.refereeName === 'string' ? payload.refereeName.trim() : ''
      const refereeRelationship = typeof payload.refereeRelationship === 'string' ? payload.refereeRelationship.trim() : ''
      const refereeEmail = typeof payload.refereeEmail === 'string' ? payload.refereeEmail.trim().toLowerCase() : ''
      const profilePhotoPath = typeof payload.profilePhotoPath === 'string' ? payload.profilePhotoPath : ''
      if (credentialsSummary.length < 2 || credentialsSummary.length > 5000) return sendJson(response, 400, { error: 'Enter your qualifications and work credentials, or state that you have none (maximum 5,000 characters).' })
      if (legalName.length < 2 || legalName.length > 160) return sendJson(response, 400, { error: 'Enter your full legal name.' })
      if (!isIsoDate(dateOfBirth) || dateOfBirth >= new Date().toISOString().slice(0, 10)) return sendJson(response, 400, { error: 'Enter a valid date of birth.' })
      if (homeAddress.length < 8 || homeAddress.length > 500) return sendJson(response, 400, { error: 'Enter your complete residential address.' })
      if (personalPhone.length < 5 || personalPhone.length > 40) return sendJson(response, 400, { error: 'Enter a valid personal phone number.' })
      if (nextOfKinName.length < 2 || nextOfKinName.length > 120 || nextOfKinRelationship.length < 2 || nextOfKinRelationship.length > 80) return sendJson(response, 400, { error: 'Enter complete next-of-kin name and relationship details.' })
      if (nextOfKinPhone.length < 5 || nextOfKinPhone.length > 40 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(nextOfKinEmail)) return sendJson(response, 400, { error: 'Enter valid next-of-kin contact details.' })
      if (refereeName.length < 2 || refereeName.length > 120 || refereeRelationship.length < 2 || refereeRelationship.length > 80) return sendJson(response, 400, { error: 'Enter complete referee name and relationship details.' })
      if (refereeEmail.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(refereeEmail) || refereeEmail === authorization.user.email?.toLowerCase()) return sendJson(response, 400, { error: 'Enter a valid referee email address different from your own.' })
      if (!profilePhotoPath.startsWith(`${targetHotelId}/${employeeId}/`) || profilePhotoPath.includes('..')) return sendJson(response, 400, { error: 'Upload your profile photo to the private employee photo area.' })
      const photoName = profilePhotoPath.split('/').pop() || ''
      if (!/\.(jpe?g|png|webp)$/i.test(photoName)) return sendJson(response, 400, { error: 'Profile photo must be a JPEG, PNG, or WebP image.' })
      const { data: photo, error: photoError } = await supabase.storage.from('staff-onboarding')
        .list(`${targetHotelId}/${employeeId}`, { search: photoName, limit: 1 })
      if (photoError || !photo?.some((item) => item.name === photoName)) return sendJson(response, 400, { error: 'The profile photo could not be verified in private storage.' })
      const { data: profile, error: profileError } = await supabase.from('profiles')
        .select('display_name')
        .eq('id', employeeId)
        .single()
      if (profileError || !profile) return sendJson(response, 502, { error: 'Could not load employee account details.' })

      const verificationToken = randomBytes(32).toString('hex')
      const tokenHash = createHash('sha256').update(verificationToken).digest('hex')
      const { error: onboardingError } = await supabase.from('employee_onboarding').upsert({
        hotel_id: targetHotelId,
        employee_id: employeeId,
        legal_name: legalName,
        date_of_birth: dateOfBirth,
        home_address: homeAddress,
        personal_phone: personalPhone,
        credentials_summary: credentialsSummary,
        next_of_kin_name: nextOfKinName,
        next_of_kin_relationship: nextOfKinRelationship,
        next_of_kin_phone: nextOfKinPhone,
        next_of_kin_email: nextOfKinEmail,
        referee_name: refereeName,
        referee_relationship: refereeRelationship,
        referee_email: refereeEmail,
        profile_photo_path: profilePhotoPath,
        status: 'awaiting_referee',
        referee_token_hash: tokenHash,
        referee_token_expires_at: new Date(Date.now() + 72 * 60 * 60 * 1000).toISOString(),
        referee_verified_at: null,
        submitted_at: new Date().toISOString(),
      }, { onConflict: 'hotel_id,employee_id' })
      if (onboardingError) return sendJson(response, 502, { error: 'Could not save your private employee onboarding details.' })
      const { error: profileUpdateError } = await supabase.from('profiles')
        .update({
          display_name: legalName,
          phone: personalPhone,
          avatar_path: profilePhotoPath,
        })
        .eq('id', employeeId)
      if (profileUpdateError) return sendJson(response, 502, { error: 'Onboarding details were saved, but your employee profile could not be updated.' })

      const verificationUrl = `${publicSiteUrl}/api/public/staff-referee/verify?token=${verificationToken}`
      const safeRefereeName = escapeHtml(refereeName)
      const safeEmployeeName = escapeHtml(profile.display_name || authorization.user.user_metadata?.display_name || 'Hotel employee')
      const safeHotelName = escapeHtml((await supabase.from('hotels').select('name').eq('id', targetHotelId).single()).data?.name || 'the hotel')
      try {
        await sendEmail({
          to: refereeEmail,
          subject: `Employment reference confirmation · ${safeHotelName}`,
          idempotencyKey: `staff-referee-${tokenHash}`,
          html: `<div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;color:#26382f"><h1>Employment reference confirmation</h1><p>Hello ${safeRefereeName},</p><p>${safeEmployeeName} has named you as a professional referee for an employee application at ${safeHotelName}. If you agree to provide a reference, use the secure confirmation below. This confirms your identity and consent to be contacted; it does not submit a reference or guarantee employment.</p><p><a href="${escapeHtml(verificationUrl)}" style="display:inline-block;padding:14px 22px;background:#21483b;color:#fff;text-decoration:none;border-radius:6px">Confirm as referee</a></p><p>If you do not know this person or did not expect this message, you may ignore it.</p></div>`,
          text: `Hello ${refereeName}, ${profile.display_name || 'A hotel employee'} has named you as a professional referee for an employee application at ${safeHotelName}. Confirm your identity and consent to be contacted: ${verificationUrl}. This does not submit a reference or guarantee employment. Ignore this email if unexpected.`,
        })
      } catch {
        return sendJson(response, 502, { error: 'Your details were saved, but the referee verification email could not be delivered. Resubmit to try again.' })
      }
      return sendJson(response, 200, { status: 'awaiting_referee', message: 'Your details are saved. Employee workspace access will unlock after your referee confirms.' })
    }

    if (method === 'GET' && url.pathname === '/api/public/staff-referee/verify') {
      const token = url.searchParams.get('token') || ''
      if (!/^[a-f0-9]{64}$/i.test(token)) return sendJson(response, 400, { error: 'This referee confirmation link is invalid.' })
      response.writeHead(200, {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
        'Referrer-Policy': 'no-referrer',
        'Content-Security-Policy': "default-src 'none'; form-action 'self'; style-src 'unsafe-inline'",
      })
      response.end(`<main style="font:16px Arial,sans-serif;max-width:620px;margin:12vh auto;padding:32px;color:#26382f;border:1px solid #e8e5de"><h1>Confirm as a professional referee</h1><p>Confirm that you are the named referee and consent to be contacted. This does not submit a reference or guarantee employment.</p><form method="post" action="/api/public/staff-referee/verify"><input type="hidden" name="token" value="${escapeHtml(token)}"><button style="padding:14px 22px;background:#21483b;color:#fff;border:0;border-radius:6px">Confirm my identity and consent</button></form></main>`)
      return
    }

    if (method === 'POST' && url.pathname === '/api/public/staff-referee/verify') {
      if (!supabase) return sendJson(response, 503, { error: 'Referee verification is not configured.' })
      let token = ''
      if ((request.headers['content-type'] || '').toLowerCase().includes('application/x-www-form-urlencoded')) {
        const chunks = []
        for await (const chunk of request) chunks.push(chunk)
        const params = new URLSearchParams(Buffer.concat(chunks).toString('utf8'))
        token = params.get('token') || ''
      } else {
        try {
          token = String((await readJsonBody(request)).token || '')
        } catch (error) {
          return sendJson(response, error.status || 400, { error: error.message || 'Could not read referee confirmation.' })
        }
      }
      if (!/^[a-f0-9]{64}$/i.test(token)) return sendJson(response, 400, { error: 'This referee confirmation link is invalid.' })
      const tokenHash = createHash('sha256').update(token).digest('hex')
      const { data: record, error: verificationError } = await supabase.from('employee_onboarding')
        .update({
          status: 'complete',
          referee_verified_at: new Date().toISOString(),
          referee_token_hash: null,
          referee_token_expires_at: null,
        })
        .eq('referee_token_hash', tokenHash)
        .eq('status', 'awaiting_referee')
        .gt('referee_token_expires_at', new Date().toISOString())
        .select('id')
        .maybeSingle()
      const verified = !verificationError && Boolean(record)
      if (verified) {
        const { data: onboarding } = await supabase.from('employee_onboarding')
          .select('hotel_id, employee_id')
          .eq('id', record.id)
          .maybeSingle()
        if (onboarding) {
          const { data: approvers } = await supabase.from('hotel_members')
            .select('user_id, access_level, department, permissions')
            .eq('hotel_id', onboarding.hotel_id)
            .eq('active', true)
          const emails = await Promise.all((approvers || []).filter(canManageHotelAccounts).map(async (member) => {
            const { data } = await supabase.auth.admin.getUserById(member.user_id)
            return data.user?.email || null
          }))
          const recipients = [...new Set(emails.filter((email) => typeof email === 'string' && email.length > 0))]
          await Promise.allSettled(recipients.map((email) => sendEmail({
            to: email,
            subject: 'Employee onboarding referee verified',
            idempotencyKey: `referee-verified-${record.id}-${createHash('sha256').update(email.toLowerCase()).digest('hex').slice(0, 12)}`,
            html: '<div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;color:#26382f"><h1>Employee onboarding verification complete.</h1><p>A named professional referee has confirmed their identity and consent. The employee onboarding record is ready for authorized GM/HR review.</p></div>',
            text: 'A named professional referee has confirmed their identity and consent. The employee onboarding record is ready for authorized GM/HR review.',
          })))
        }
      }
      response.writeHead(verified ? 200 : 410, {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
        'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'",
      })
      response.end(`<main style="font:16px Arial,sans-serif;max-width:620px;margin:12vh auto;padding:32px;color:#26382f;border:1px solid #e8e5de"><h1>${verified ? 'Reference contact confirmed.' : 'This link has expired or was already used.'}</h1><p>${verified ? 'Thank you. Your confirmation has been securely recorded. The employee can now continue to their hotel workspace.' : 'Ask the employee to contact the hotel HR team to request a new verification email.'}</p></main>`)
      return
    }

    const accountRequestAction = url.pathname.match(/^\/api\/staff\/account-requests\/([0-9a-f-]{36})\/(approve|reject)$/i)
    if (method === 'POST' && accountRequestAction) {
      const [, requestId, action] = accountRequestAction
      let payload = {}
      if (action === 'approve') {
        if (!(request.headers['content-type'] || '').toLowerCase().includes('application/json')) {
          return sendJson(response, 415, { error: 'Content-Type must be application/json.' })
        }
        try {
          payload = await readJsonBody(request)
        } catch (error) {
          return sendJson(response, error.status || 400, { error: error.message || 'Could not read the approval details.' })
        }
        if (!isObjectPayload(payload)) return sendJson(response, 400, { error: 'Enter valid employee approval details.' })
      }
      if (!supabase) return sendJson(response, 503, { error: 'Hotel staff services are not configured.' })
      const { data: accountRequest, error: accountRequestError } = await supabase
        .from('staff_account_requests')
        .select('*')
        .eq('id', requestId)
        .maybeSingle()
      if (accountRequestError || !accountRequest) return sendJson(response, 404, { error: 'Employee account request not found.' })
      const authorization = await authorizeHotelStaff(request, accountRequest.hotel_id, canManageHotelAccounts)
      if (authorization.error) return sendJson(response, authorization.status, { error: authorization.error })
      if (accountRequest.status !== 'pending') return sendJson(response, 409, { error: 'This employee account request has already been reviewed.' })

      if (action === 'reject') {
        const { error: rejectionError } = await supabase.from('staff_account_requests')
          .update({ status: 'rejected', reviewed_by: authorization.user.id, reviewed_at: new Date().toISOString() })
          .eq('id', requestId)
          .eq('status', 'pending')
        if (rejectionError) return sendJson(response, 502, { error: 'Could not record the application decision.' })
        return sendJson(response, 200, { rejected: true })
      }

      if (emailConfigurationError()) return sendJson(response, 503, { error: emailConfigurationError() })
      const accessLevel = typeof payload.accessLevel === 'string' ? payload.accessLevel : 'department_staff'
      const subsection = typeof payload.subsection === 'string' && payload.subsection ? payload.subsection : null
      if (!['department_staff', 'subsection_manager', 'department_manager'].includes(accessLevel)) {
        return sendJson(response, 400, { error: 'Choose an allowed department access level.' })
      }
      if (accessLevel === 'department_manager' && subsection) return sendJson(response, 400, { error: 'Department managers do not use a subsection assignment.' })
      if (accessLevel !== 'department_manager' && !subsection) return sendJson(response, 400, { error: 'Choose a department subsection for this employee.' })
      if (subsection) {
        const { data: section, error: sectionError } = await supabase.from('hotel_department_sections')
          .select('code')
          .eq('hotel_id', accountRequest.hotel_id)
          .eq('department_code', accountRequest.requested_department)
          .eq('code', subsection)
          .maybeSingle()
        if (sectionError || !section) return sendJson(response, 400, { error: 'Choose a valid subsection in the applicant’s department.' })
      }
      const { data: hotel, error: hotelError } = await supabase.from('hotels')
        .select('name')
        .eq('id', accountRequest.hotel_id)
        .single()
      if (hotelError) return sendJson(response, 502, { error: 'Could not load hotel account details.' })
      const { data: departmentRecord, error: departmentError } = await supabase.from('hotel_departments')
        .select('name')
        .eq('hotel_id', accountRequest.hotel_id)
        .eq('code', accountRequest.requested_department)
        .single()
      if (departmentError) return sendJson(response, 502, { error: 'Could not load the requested department.' })

      const { data: invitation, error: invitationError } = await supabase.auth.admin.generateLink({
        type: 'invite',
        email: accountRequest.email,
        options: {
          data: { display_name: accountRequest.display_name, account_type: 'staff', phone: accountRequest.phone },
          redirectTo: `${publicSiteUrl}/`,
        },
      })
      const otp = invitation?.properties?.email_otp
      if (invitationError || !invitation?.user?.id || typeof otp !== 'string' || !otp) {
        const duplicate = invitationError?.code === 'email_exists'
          || invitationError?.code === 'user_already_exists'
          || /already (registered|exists)/i.test(invitationError?.message || '')
        return sendJson(response, duplicate ? 409 : 502, {
          error: duplicate
            ? 'An account already uses this email. Verify the applicant’s identity and resolve that account before approval.'
            : 'Could not create a secure employee verification code.',
        })
      }
      const legacyRoles = {
        housekeeping: 'housekeeping', guest_services: 'front_desk', event_planning: 'supervisor',
        sales_marketing: 'supervisor', food_preparation: 'kitchen', food_beverage: 'bar',
        purchasing: 'supervisor', accounts: 'finance', security: 'supervisor',
        information_technology: 'supervisor', maintenance: 'maintenance',
        human_resources: 'hr', spa_wellness: 'supervisor',
      }
      const { error: membershipError } = await supabase.from('hotel_members').insert({
        hotel_id: accountRequest.hotel_id,
        user_id: invitation.user.id,
        role: accessLevel === 'department_manager' ? 'manager' : accessLevel === 'subsection_manager' ? 'supervisor' : legacyRoles[accountRequest.requested_department],
        department: accountRequest.requested_department,
        subsection: accessLevel === 'department_manager' ? null : subsection,
        access_level: accessLevel,
        permissions: [],
        invited_by: authorization.user.id,
      })
      if (membershipError) {
        await supabase.auth.admin.deleteUser(invitation.user.id)
        return sendJson(response, 409, { error: 'The employee account could not be assigned to this department.' })
      }
      try {
        await sendEmployeeVerificationCode({
          email: accountRequest.email,
          displayName: accountRequest.display_name,
          department: departmentRecord.name,
          hotelName: hotel.name,
          code: otp,
        })
      } catch {
        const { error: rollbackMembershipError } = await supabase.from('hotel_members')
          .delete().eq('hotel_id', accountRequest.hotel_id).eq('user_id', invitation.user.id)
        const { error: rollbackUserError } = await supabase.auth.admin.deleteUser(invitation.user.id)
        if (rollbackMembershipError || rollbackUserError) console.error('Could not roll back an employee approval after verification email delivery failed.')
        return sendJson(response, 502, { error: 'The employee account was not activated because the one-time verification code could not be delivered.' })
      }
      const { error: approvalError } = await supabase.from('staff_account_requests')
        .update({
          status: 'approved',
          reviewed_by: authorization.user.id,
          reviewed_at: new Date().toISOString(),
          created_user_id: invitation.user.id,
        })
        .eq('id', requestId)
        .eq('status', 'pending')
      if (approvalError) return sendJson(response, 502, { error: 'The invitation was sent, but the approval record could not be updated. Contact the hotel administrator.' })
      return sendJson(response, 200, { approved: true, email: accountRequest.email })
    }

    if (method === 'POST' && url.pathname === '/api/staff/accounts') {
      return sendJson(response, 410, { error: 'Direct employee account creation has been retired. Submit an employee application and wait for GM/HR approval.' })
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
      const authorization = await authorizeHotelStaff(request, targetHotelId, canViewGuestRecords)
      if (authorization.error) return sendJson(response, authorization.status, { error: authorization.error })
      const [{ data: enquiries, error }, { data: contactEnquiries, error: contactError }] = await Promise.all([
        supabase.from('public_hotel_enquiries')
        .select('id, guest_name, guest_email, guest_phone, requested_room_type, check_in, check_out, adults, children, requested_rooms, message, status, created_at, identity_document_type, identity_document_number, identity_document_country, identity_document_expiry, next_of_kin_name, next_of_kin_relationship, next_of_kin_phone, next_of_kin_email, guest_address_line1, guest_address_line2, guest_address_city, guest_address_region, guest_address_postal_code, guest_address_country, next_of_kin_address_line1, next_of_kin_address_line2, next_of_kin_address_city, next_of_kin_address_region, next_of_kin_address_postal_code, next_of_kin_address_country, guest_nationality, preferred_language, arrival_time, accessibility_needs, dietary_requirements')
        .eq('hotel_id', targetHotelId)
        .eq('enquiry_type', 'booking')
        .in('status', ['new', 'reviewing', 'responded'])
        .order('created_at', { ascending: true })
        .limit(100),
        supabase.from('public_hotel_enquiries')
          .select('id, guest_name, guest_email, guest_phone, message, status, created_at')
          .eq('hotel_id', targetHotelId)
          .eq('enquiry_type', 'contact')
          .ilike('message', 'General hotel enquiry%')
          .in('status', ['new', 'reviewing'])
          .order('created_at', { ascending: true })
          .limit(100),
      ])
      if (error) return sendJson(response, 502, { error: 'Could not load booking enquiries.' })
      if (contactError) return sendJson(response, 502, { error: 'Could not load general contact enquiries.' })
      const safeEnquiries = (enquiries || []).map((enquiry) => {
        const { identity_document_number: documentNumber, ...details } = enquiry
        return {
          ...details,
          identity_document_number_masked: documentNumber
            ? `••••${String(documentNumber).slice(-4)}`
            : '',
        }
      })
      return sendJson(response, 200, { enquiries: safeEnquiries, contactEnquiries: contactEnquiries || [] })
    }

    if (method === 'GET' && url.pathname === '/api/staff/department-enquiries') {
      const targetHotelId = url.searchParams.get('hotelId') || ''
      const authorization = await authorizeHotelStaff(request, targetHotelId, canViewDepartmentPublicEnquiries)
      if (authorization.error) return sendJson(response, authorization.status, { error: authorization.error })
      const membership = authorization.membership
      const isHotelLeader = ['general_manager', 'managing_director'].includes(membership.access_level)
      const routedCategories = Object.entries(enquiryDepartments)
        .filter(([, departments]) => isHotelLeader || departments.includes(membership.department))
        .map(([category]) => enquiryCategoryLabels[category])
      if (!routedCategories.length) return sendJson(response, 200, { enquiries: [] })
      let enquiryQuery = supabase.from('public_hotel_enquiries')
        .select('id, guest_name, guest_email, guest_phone, message, status, created_at')
        .eq('hotel_id', targetHotelId)
        .eq('enquiry_type', 'contact')
        .in('status', ['new', 'reviewing'])
        .order('created_at', { ascending: true })
        .limit(300)
      if (routedCategories.length === 1) {
        enquiryQuery = enquiryQuery.ilike('message', `${routedCategories[0]}%`)
      } else {
        enquiryQuery = enquiryQuery.or(routedCategories.map((label) => `message.ilike.${label}%`).join(','))
      }
      const { data: enquiries, error } = await enquiryQuery
      if (error) return sendJson(response, 502, { error: 'Could not load department enquiries.' })
      const visibleEnquiries = (enquiries || []).flatMap((enquiry) => {
        const [category, categoryLabel] = Object.entries(enquiryCategoryLabels)
          .find(([, label]) => enquiry.message.startsWith(label)) || []
        if (!categoryLabel) return []
        const assignedDepartments = enquiryDepartments[category]
        const canSee = isHotelLeader
          || assignedDepartments.includes(membership.department)
        if (!canSee) return []
        return [{
          ...enquiry,
          category: categoryLabel,
          message: enquiry.message.slice(categoryLabel.length).trim(),
        }]
      })
      return sendJson(response, 200, { enquiries: visibleEnquiries })
    }

    if (url.pathname === '/api/staff/news') {
      if (!supabase) return sendJson(response, 503, { error: 'Hotel journal services are not configured.' })
      if (method === 'GET') {
        const targetHotelId = url.searchParams.get('hotelId') || ''
        const authorization = await authorizeHotelStaff(request, targetHotelId, canManageHotelNews)
        if (authorization.error) return sendJson(response, authorization.status, { error: authorization.error })
        const { data, error } = await supabase.from('hotel_news_posts')
          .select('id, hotel_id, title, slug, edition, category, excerpt, body, cover_image, status, publish_at, published_at, created_by, created_at, updated_at')
          .eq('hotel_id', targetHotelId)
          .order('created_at', { ascending: false })
        if (error) return sendJson(response, 502, { error: 'Could not load hotel journal articles.' })
        return sendJson(response, 200, {
          posts: data || [],
          canApprove: canApproveHotelNews(authorization.membership),
          socialPublishing: { enabled: false, reason: 'Connect an authorized hotel social account before enabling automatic posts.' },
        })
      }
      if (method === 'POST') {
        if (!(request.headers['content-type'] || '').toLowerCase().includes('application/json')) {
          return sendJson(response, 415, { error: 'Content-Type must be application/json.' })
        }
        let payload
        try {
          payload = await readJsonBody(request, MAX_NEWS_BODY_BYTES)
        } catch (error) {
          return sendJson(response, error.status || 400, { error: error.message || 'Enter valid article details.' })
        }
        const validationError = validateHotelNewsArticle(payload)
        if (validationError) return sendJson(response, 400, { error: validationError })
        const targetHotelId = typeof payload.hotelId === 'string' ? payload.hotelId : ''
        const authorization = await authorizeHotelStaff(request, targetHotelId, canManageHotelNews)
        if (authorization.error) return sendJson(response, authorization.status, { error: authorization.error })
        const slug = payload.title.trim().toLowerCase()
          .normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
          .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 100)
        if (!slug) return sendJson(response, 400, { error: 'Article title must contain letters or numbers.' })
        const { data, error } = await supabase.from('hotel_news_posts').insert({
          hotel_id: targetHotelId,
          title: payload.title.trim(),
          slug,
          edition: payload.edition,
          category: payload.category.trim(),
          excerpt: payload.excerpt.trim(),
          body: payload.body.trim(),
          cover_image: payload.coverImage.trim(),
          publish_at: payload.publishAt || null,
          status: 'draft',
          created_by: authorization.user.id,
          updated_by: authorization.user.id,
        }).select('id, hotel_id, title, slug, edition, category, excerpt, body, cover_image, status, publish_at, published_at, created_by, created_at, updated_at').single()
        if (error?.code === '23505') return sendJson(response, 409, { error: 'An article with this title already exists. Choose a distinct title.' })
        if (error) return sendJson(response, 502, { error: 'Could not save this journal draft.' })
        return sendJson(response, 201, { post: data })
      }
      return sendJson(response, 405, { error: 'This method is not supported for hotel journal articles.' })
    }

    const newsActionMatch = url.pathname.match(/^\/api\/staff\/news\/([0-9a-f-]{36})(?:\/(submit|approve|reject|archive))?$/i)
    if (newsActionMatch && (method === 'PATCH' || method === 'POST')) {
      if (!supabase) return sendJson(response, 503, { error: 'Hotel journal services are not configured.' })
      if (!(request.headers['content-type'] || '').toLowerCase().includes('application/json')) {
        return sendJson(response, 415, { error: 'Content-Type must be application/json.' })
      }
      let payload
      try {
        payload = await readJsonBody(request, MAX_NEWS_BODY_BYTES)
      } catch (error) {
        return sendJson(response, error.status || 400, { error: error.message || 'Enter valid article details.' })
      }
      const targetHotelId = typeof payload.hotelId === 'string' ? payload.hotelId : ''
      const action = newsActionMatch[2] || ''
      const permissionCheck = ['approve', 'reject', 'archive'].includes(action) ? canApproveHotelNews : canManageHotelNews
      const authorization = await authorizeHotelStaff(request, targetHotelId, permissionCheck)
      if (authorization.error) return sendJson(response, authorization.status, { error: authorization.error })
      const { data: existing, error: existingError } = await supabase.from('hotel_news_posts')
        .select('id, hotel_id, status, created_by')
        .eq('hotel_id', targetHotelId)
        .eq('id', newsActionMatch[1])
        .maybeSingle()
      if (existingError) return sendJson(response, 502, { error: 'Could not load this journal article.' })
      if (!existing) return sendJson(response, 404, { error: 'Journal article not found.' })

      let changes
      if (action === 'submit') {
        if (!['draft', 'rejected'].includes(existing.status)
          || (existing.created_by !== authorization.user.id && !canApproveHotelNews(authorization.membership))) {
          return sendJson(response, 409, { error: 'Only the article author or General Manager can submit an editable draft for approval.' })
        }
        changes = {
          status: 'pending_approval',
          reviewed_by: null,
          updated_by: authorization.user.id,
          updated_at: new Date().toISOString(),
        }
      } else if (action === 'approve') {
        if (existing.status !== 'pending_approval') return sendJson(response, 409, { error: 'Only articles awaiting approval can be approved.' })
        const publishAt = payload.publishAt || null
        if (publishAt !== null && (typeof publishAt !== 'string' || Number.isNaN(Date.parse(publishAt)))) {
          return sendJson(response, 400, { error: 'Choose a valid publication date and time.' })
        }
        const scheduled = publishAt !== null && Date.parse(publishAt) > Date.now()
        changes = {
          status: scheduled ? 'scheduled' : 'published',
          publish_at: publishAt,
          published_at: scheduled ? null : new Date().toISOString(),
          reviewed_by: authorization.user.id,
          updated_by: authorization.user.id,
          updated_at: new Date().toISOString(),
        }
      } else if (action === 'reject') {
        if (existing.status !== 'pending_approval') return sendJson(response, 409, { error: 'Only articles awaiting approval can be declined.' })
        changes = {
          status: 'rejected',
          reviewed_by: authorization.user.id,
          updated_by: authorization.user.id,
          updated_at: new Date().toISOString(),
        }
      } else if (action === 'archive') {
        if (!['published', 'scheduled'].includes(existing.status)) return sendJson(response, 409, { error: 'Only published or scheduled articles can be archived.' })
        changes = { status: 'archived', updated_by: authorization.user.id, updated_at: new Date().toISOString() }
      } else {
        if (!['draft', 'rejected'].includes(existing.status)
          || (existing.created_by !== authorization.user.id && !canApproveHotelNews(authorization.membership))) {
          return sendJson(response, 409, { error: 'Only the article author or General Manager can edit an unpublished draft.' })
        }
        const validationError = validateHotelNewsArticle(payload)
        if (validationError) return sendJson(response, 400, { error: validationError })
        const slug = payload.title.trim().toLowerCase()
          .normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
          .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 100)
        if (!slug) return sendJson(response, 400, { error: 'Article title must contain letters or numbers.' })
        changes = {
          title: payload.title.trim(),
          slug,
          edition: payload.edition,
          category: payload.category.trim(),
          excerpt: payload.excerpt.trim(),
          body: payload.body.trim(),
          cover_image: payload.coverImage.trim(),
          publish_at: payload.publishAt || null,
          status: 'draft',
          reviewed_by: null,
          updated_by: authorization.user.id,
          updated_at: new Date().toISOString(),
        }
      }
      const { data, error } = await supabase.from('hotel_news_posts')
        .update(changes)
        .eq('hotel_id', targetHotelId)
        .eq('id', existing.id)
        .eq('status', existing.status)
        .select('id, hotel_id, title, slug, edition, category, excerpt, body, cover_image, status, publish_at, published_at, created_by, created_at, updated_at')
        .maybeSingle()
      if (error?.code === '23505') return sendJson(response, 409, { error: 'An article with this title already exists. Choose a distinct title.' })
      if (error) return sendJson(response, 502, { error: 'Could not update this journal article.' })
      if (!data) return sendJson(response, 409, { error: 'This article changed while you were editing it. Reload the journal queue and try again.' })
      return sendJson(response, 200, { post: data })
    }

    if (method === 'GET' && url.pathname === '/api/staff/reviews') {
      const targetHotelId = url.searchParams.get('hotelId') || ''
      const authorization = await authorizeHotelStaff(request, targetHotelId, canViewHotelReviews)
      if (authorization.error) return sendJson(response, authorization.status, { error: authorization.error })
      const { data, error } = await supabase.from('hotel_reviews')
        .select('id, reservation_id, rating, title, body, display_name, status, created_at')
        .eq('hotel_id', targetHotelId)
        .eq('publication_consent', true)
        .order('created_at', { ascending: false })
        .limit(100)
      if (error) return sendJson(response, 502, { error: 'Could not load guest reviews for moderation.' })
      return sendJson(response, 200, { reviews: data || [] })
    }

    if (method === 'PATCH' && /^\/api\/staff\/reviews\/[0-9a-f-]+$/i.test(url.pathname)) {
      if (!(request.headers['content-type'] || '').toLowerCase().includes('application/json')) {
        return sendJson(response, 415, { error: 'Content-Type must be application/json.' })
      }
      let payload
      try {
        payload = await readJsonBody(request)
      } catch (error) {
        return sendJson(response, error.status || 400, { error: error.message || 'Could not read the review decision.' })
      }
      if (!isObjectPayload(payload) || !['published', 'rejected'].includes(payload.status)) {
        return sendJson(response, 400, { error: 'Choose approve or reject for this review.' })
      }
      const targetHotelId = typeof payload.hotelId === 'string' ? payload.hotelId : ''
      const authorization = await authorizeHotelStaff(request, targetHotelId, canModerateHotelReviews)
      if (authorization.error) return sendJson(response, authorization.status, { error: authorization.error })
      const reviewId = url.pathname.split('/').pop()
      const { data, error } = await supabase.from('hotel_reviews')
        .update({
          status: payload.status,
          moderated_by: authorization.user.id,
          moderated_at: new Date().toISOString(),
        })
        .eq('hotel_id', targetHotelId)
        .eq('id', reviewId)
        .eq('status', 'pending')
        .select('id, status, moderated_at')
        .maybeSingle()
      if (error) return sendJson(response, 502, { error: 'Could not record the review decision.' })
      if (!data) return sendJson(response, 409, { error: 'This review was already moderated or is no longer available.' })
      return sendJson(response, 200, { review: data })
    }

    if (method === 'GET' && url.pathname === '/api/staff/guest-identities') {
      const targetHotelId = url.searchParams.get('hotelId') || ''
      const authorization = await authorizeHotelStaff(request, targetHotelId, canViewGuestRecords)
      if (authorization.error) return sendJson(response, authorization.status, { error: authorization.error })
      const { data: records, error } = await supabase.from('guest_identity_records')
        .select('reservation_id, document_type, document_number, document_country, document_expiry, next_of_kin_name, next_of_kin_relationship, next_of_kin_phone, next_of_kin_email, guest_address_line1, guest_address_line2, guest_address_city, guest_address_region, guest_address_postal_code, guest_address_country, next_of_kin_address_line1, next_of_kin_address_line2, next_of_kin_address_city, next_of_kin_address_region, next_of_kin_address_postal_code, next_of_kin_address_country, guest_nationality, preferred_language, arrival_time, accessibility_needs, dietary_requirements')
        .eq('hotel_id', targetHotelId)
        .order('created_at', { ascending: false })
        .limit(500)
      if (error) return sendJson(response, 502, { error: 'Could not load reservation identity summaries.' })
      const summaries = (records || []).map(({ document_number: documentNumber, ...record }) => ({
        ...record,
        document_number_masked: documentNumber ? `••••${String(documentNumber).slice(-4)}` : '',
      }))
      return sendJson(response, 200, { identities: summaries })
    }

    if (method === 'POST' && url.pathname === '/api/staff/reservations') {
      if (!(request.headers['content-type'] || '').toLowerCase().includes('application/json')) {
        return sendJson(response, 415, { error: 'Content-Type must be application/json.' })
      }
      let payload
      try {
        payload = await readJsonBody(request)
      } catch (error) {
        return sendJson(response, error.status || 400, { error: error.message || 'Could not read the reservation details.' })
      }
      if (!isObjectPayload(payload)) return sendJson(response, 400, { error: 'Enter valid reservation details.' })
      const preferencesError = validateBookingPreferences(payload)
      if (preferencesError) return sendJson(response, 400, { error: preferencesError })
      const targetHotelId = typeof payload.hotelId === 'string' ? payload.hotelId : ''
      const authorization = await authorizeHotelStaff(request, targetHotelId, canAcceptReservations)
      if (authorization.error) return sendJson(response, authorization.status, { error: authorization.error })
      const guestName = typeof payload.guestName === 'string' ? payload.guestName.trim() : ''
      const guestEmail = typeof payload.guestEmail === 'string' ? payload.guestEmail.trim().toLowerCase() : ''
      const guestPhone = typeof payload.guestPhone === 'string' ? payload.guestPhone.trim() : ''
      const roomId = typeof payload.roomId === 'string' ? payload.roomId : ''
      const checkIn = typeof payload.checkIn === 'string' ? payload.checkIn : ''
      const checkOut = typeof payload.checkOut === 'string' ? payload.checkOut : ''
      const amount = Number(payload.amount)
      const documentType = typeof payload.identityDocumentType === 'string' ? payload.identityDocumentType : ''
      const documentNumber = typeof payload.identityDocumentNumber === 'string' ? payload.identityDocumentNumber.trim() : ''
      const documentCountry = typeof payload.identityDocumentCountry === 'string' ? payload.identityDocumentCountry.trim() : ''
      const documentExpiry = typeof payload.identityDocumentExpiry === 'string' ? payload.identityDocumentExpiry : ''
      const nextOfKinName = typeof payload.nextOfKinName === 'string' ? payload.nextOfKinName.trim() : ''
      const nextOfKinRelationship = typeof payload.nextOfKinRelationship === 'string' ? payload.nextOfKinRelationship.trim() : ''
      const nextOfKinPhone = typeof payload.nextOfKinPhone === 'string' ? payload.nextOfKinPhone.trim() : ''
      const nextOfKinEmail = typeof payload.nextOfKinEmail === 'string' ? payload.nextOfKinEmail.trim().toLowerCase() : ''
      if (guestName.length < 2 || guestName.length > 160) return sendJson(response, 400, { error: 'Enter the guest’s full name.' })
      if (guestEmail.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(guestEmail)) return sendJson(response, 400, { error: 'Enter a valid guest email address.' })
      if (guestPhone.length > 40) return sendJson(response, 400, { error: 'Guest phone number must be 40 characters or fewer.' })
      if (!roomId || !isIsoDate(checkIn) || !isIsoDate(checkOut) || checkOut <= checkIn || checkIn < new Date().toISOString().slice(0, 10)) return sendJson(response, 400, { error: 'Choose a room and valid future arrival/departure dates.' })
      if (!Number.isFinite(amount) || amount <= 0) return sendJson(response, 400, { error: 'Enter the agreed reservation amount.' })
      if (!['passport', 'national_id', 'drivers_license', 'residence_permit'].includes(documentType)) return sendJson(response, 400, { error: 'Choose a valid identification document type.' })
      if (!/^[A-Za-z0-9][A-Za-z0-9 -]{4,63}$/.test(documentNumber)) return sendJson(response, 400, { error: 'Enter a valid identification number.' })
      if (documentCountry.length < 2 || documentCountry.length > 80 || !isIsoDate(documentExpiry) || documentExpiry <= checkOut) return sendJson(response, 400, { error: 'Enter valid identification country and expiry details.' })
      if (nextOfKinName.length < 2 || nextOfKinName.length > 120 || nextOfKinRelationship.length < 2 || nextOfKinRelationship.length > 80) return sendJson(response, 400, { error: 'Enter the next-of-kin name and relationship.' })
      if (nextOfKinPhone.length < 5 || nextOfKinPhone.length > 40 || nextOfKinEmail.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(nextOfKinEmail)) return sendJson(response, 400, { error: 'Enter valid next-of-kin contact details.' })
      const { data: room, error: roomError } = await supabase.from('rooms')
        .select('id, room_number, room_type_id')
        .eq('hotel_id', targetHotelId)
        .eq('id', roomId)
        .maybeSingle()
      if (roomError || !room) return sendJson(response, 400, { error: 'Choose a room in this hotel.' })
      const { data: roomType, error: roomTypeError } = await supabase.from('room_types')
        .select('name')
        .eq('hotel_id', targetHotelId)
        .eq('id', room.room_type_id)
        .single()
      if (roomTypeError) return sendJson(response, 502, { error: 'Could not load the selected room details.' })
      const { data: reservation, error: reservationError } = await supabase.from('reservations').insert({
        hotel_id: targetHotelId,
        room_id: roomId,
        guest_id: null,
        guest_name: guestName,
        guest_email: guestEmail,
        guest_phone: guestPhone || null,
        check_in: checkIn,
        check_out: checkOut,
        total_amount: amount,
        source: 'walk_in',
        status: 'pending',
        created_by: authorization.user.id,
      }).select('*').single()
      if (reservationError) return sendJson(response, 409, { error: 'The reservation could not be saved. Check room availability and dates.' })
      const { error: identityError } = await supabase.from('guest_identity_records').insert({
        hotel_id: targetHotelId,
        reservation_id: reservation.id,
        guest_name: guestName,
        guest_email: guestEmail,
        guest_phone: guestPhone || null,
        document_type: documentType,
        document_number: documentNumber,
        document_country: documentCountry,
        document_expiry: documentExpiry,
        next_of_kin_name: nextOfKinName,
        next_of_kin_relationship: nextOfKinRelationship,
        next_of_kin_phone: nextOfKinPhone,
        next_of_kin_email: nextOfKinEmail,
        guest_nationality: payload.guestNationality || null,
        preferred_language: payload.preferredLanguage?.trim() || null,
        arrival_time: payload.arrivalTime || null,
        accessibility_needs: payload.accessibilityNeeds?.trim() || null,
        dietary_requirements: payload.dietaryRequirements?.trim() || null,
      })
      if (identityError) {
        const { error: rollbackError } = await supabase.from('reservations').delete()
          .eq('hotel_id', targetHotelId).eq('id', reservation.id)
        if (rollbackError) console.error('Could not roll back a reservation after guest identity details failed to save.')
        return sendJson(response, 502, { error: 'Guest identity details could not be stored securely; no reservation was created.' })
      }
      return sendJson(response, 201, {
        reservation: {
          recordId: reservation.id,
          id: reservation.confirmation_code,
          hotelId: reservation.hotel_id,
          hotelTimezone: reservation.hotel_timezone,
          checkoutTime: reservation.checkout_time,
          guest: guestName,
          room: `${roomType.name} ${room.room_number}`,
          arrival: checkIn,
          departure: checkOut,
          amount,
          source: 'Walk in',
          status: 'Pending',
        },
      })
    }

    const enquiryRejectId = url.pathname.match(/^\/api\/staff\/enquiries\/([0-9a-f-]{36})\/reject$/i)?.[1]
    if (method === 'POST' && enquiryRejectId) {
      const { data: enquiry, error: enquiryError } = await supabase
        .from('public_hotel_enquiries')
        .select('id, hotel_id')
        .eq('id', enquiryRejectId)
        .maybeSingle()
      if (enquiryError || !enquiry) return sendJson(response, 404, { error: 'Booking enquiry not found.' })
      const authorization = await authorizeHotelStaff(request, enquiry.hotel_id, canAcceptReservations)
      if (authorization.error) return sendJson(response, authorization.status, { error: authorization.error })
      const { error: rejectionError } = await supabase.rpc('reject_public_hotel_enquiry', {
        p_enquiry_id: enquiry.id,
        p_actor_id: authorization.user.id,
      })
      if (rejectionError) return sendJson(response, rejectionError.code === '42501' ? 403 : 409, { error: rejectionError.message })
      return sendJson(response, 200, { rejected: true })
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

    const reservationStayAction = url.pathname.match(/^\/api\/staff\/reservations\/([0-9a-f-]{36})\/(check-in|check-out)$/i)
    if (method === 'POST' && reservationStayAction) {
      if (!supabase) return sendJson(response, 503, { error: 'Front-desk reservation services are not configured.' })
      const [, reservationId, requestedAction] = reservationStayAction
      const action = requestedAction.toLowerCase()
      const { data: reservation, error: reservationError } = await supabase
        .from('reservations')
        .select('id, hotel_id, status')
        .eq('id', reservationId)
        .maybeSingle()
      if (reservationError || !reservation) return sendJson(response, 404, { error: 'Reservation not found.' })
      const authorization = await authorizeHotelStaff(request, reservation.hotel_id, canAcceptReservations)
      if (authorization.error) return sendJson(response, authorization.status, { error: authorization.error })
      const expectedStatus = action === 'check-in' ? 'confirmed' : 'checked_in'
      const nextStatus = action === 'check-in' ? 'checked_in' : 'checked_out'
      if (reservation.status !== expectedStatus) {
        return sendJson(response, 409, { error: `Only ${expectedStatus.replaceAll('_', ' ')} reservations can be ${action === 'check-in' ? 'checked in' : 'checked out'}.` })
      }
      const { data: updatedReservation, error: updateError } = await supabase.from('reservations')
        .update({ status: nextStatus })
        .eq('id', reservation.id)
        .eq('status', expectedStatus)
        .select('id')
        .maybeSingle()
      if (updateError) return sendJson(response, 409, { error: 'The reservation status could not be updated.' })
      if (!updatedReservation) return sendJson(response, 409, { error: 'The reservation status changed. Refresh the reservations page and try again.' })
      return sendJson(response, 200, { reservationId: reservation.id, status: nextStatus })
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

    if (method === 'GET' && url.pathname === '/api/public/locations') {
      if (!supabase) return sendJson(response, 200, { mode: 'preview', locations: [] })
      const { locations, error } = await loadPublicLocations()
      if (error) return sendJson(response, 502, { error: 'Could not load published hotel locations.' })
      return sendJson(response, 200, { mode: 'live', locations })
    }

    if (method === 'GET' && url.pathname === '/api/public/site-content') {
      if (supabase) {
        const { locations, error: locationsError } = await loadPublicLocations()
        if (locationsError) return sendJson(response, 502, { error: 'Could not load published hotel locations.' })
        if (hotelId) {
          const { hotel, error } = await loadPublishedHotel(hotelId)
          if (error) return sendJson(response, 502, { error: 'Could not load the public hotel profile.' })
          if (!hotel) return sendJson(response, 503, { error: 'The selected hotel does not have a published public profile.' })
          const { id, ...publicHotel } = hotel
          return sendJson(response, 200, {
            mode: 'live',
            hotel: publicHotel,
            locations,
            navigation: publicPages,
            sections: ['Rooms & Suites', 'Services', 'Facilities', 'Restaurant & Bar', 'Spa & Wellness', 'Careers', 'FAQs', 'Gallery', 'Guest stories', 'Journal'],
          })
        }
        if (locations.length > 1) return sendJson(response, 200, {
          mode: 'live',
          hotel: null,
          locations,
          navigation: publicPages,
          sections: ['Rooms & Suites', 'Services', 'Facilities', 'Restaurant & Bar', 'Spa & Wellness', 'Careers', 'FAQs', 'Gallery', 'Guest stories', 'Journal'],
        })
      }
      return sendJson(response, 200, {
        mode: 'preview',
        hotel: { name: 'The Velvet House', city: 'Lagos', country: 'Nigeria' },
        locations: [],
        navigation: publicPages,
        sections: ['Rooms & Suites', 'Services', 'Facilities', 'Restaurant & Bar', 'Spa & Wellness', 'Careers', 'FAQs', 'Gallery', 'Guest stories', 'Journal'],
      })
    }

    if (method === 'GET' && url.pathname === '/api/public/restaurant') {
      if (!supabase || !hotelId) return sendJson(response, 200, { mode: 'preview', configured: false, profile: previewDiningProfile })
      const { hotel, error: hotelError } = await loadPublishedHotel(hotelId)
      if (hotelError) return sendJson(response, 502, { error: 'Could not verify the public hotel profile.' })
      if (!hotel) return sendJson(response, 503, { error: 'The hotel public profile is not published.' })
      const { data, error } = await supabase
        .from('hotel_dining_profiles')
        .select('restaurant_name, restaurant_description, restaurant_hours, restaurant_dress_code, restaurant_terrace, bar_name, bar_description, bar_hours, bar_highlights, image_paths')
        .eq('hotel_id', hotelId)
        .eq('active', true)
        .maybeSingle()
      if (error) return sendJson(response, 502, { error: 'Could not load the published restaurant and bar profile.' })
      if (!data) return sendJson(response, 200, { mode: 'preview', configured: false, profile: previewDiningProfile })
      return sendJson(response, 200, {
        mode: 'live',
        configured: true,
        profile: {
          restaurantName: data.restaurant_name,
          restaurantDescription: data.restaurant_description,
          restaurantHours: data.restaurant_hours || [],
          dressCode: data.restaurant_dress_code,
          terraceDetails: data.restaurant_terrace,
          barName: data.bar_name,
          barDescription: data.bar_description,
          barHours: data.bar_hours || [],
          barHighlights: data.bar_highlights || [],
          imagePaths: data.image_paths || [],
          published: true,
        },
      })
    }

    if (method === 'GET' && url.pathname === '/api/public/spa') {
      if (!supabase || !hotelId) return sendJson(response, 200, { mode: 'preview', configured: false, profile: previewSpaProfile })
      const { hotel, error: hotelError } = await loadPublishedHotel(hotelId)
      if (hotelError) return sendJson(response, 502, { error: 'Could not verify the public hotel profile.' })
      if (!hotel) return sendJson(response, 503, { error: 'The hotel public profile is not published.' })
      const { data, error } = await supabase
        .from('hotel_spa_profiles')
        .select('spa_description, spa_hours, beauty_description, beauty_hours, fitness_description, fitness_hours, wellness_description, wellness_hours, pool_description, pool_hours, spa_etiquette, image_paths')
        .eq('hotel_id', hotelId)
        .eq('active', true)
        .maybeSingle()
      if (error) return sendJson(response, 502, { error: 'Could not load the published Spa & Wellness profile.' })
      if (!data) return sendJson(response, 200, { mode: 'preview', configured: false, profile: previewSpaProfile })
      return sendJson(response, 200, {
        mode: 'live',
        configured: true,
        profile: {
          spaDescription: data.spa_description,
          spaHours: data.spa_hours || [],
          beautyDescription: data.beauty_description,
          beautyHours: data.beauty_hours || [],
          fitnessDescription: data.fitness_description,
          fitnessHours: data.fitness_hours || [],
          wellnessDescription: data.wellness_description,
          wellnessHours: data.wellness_hours || [],
          poolDescription: data.pool_description,
          poolHours: data.pool_hours || [],
          etiquette: data.spa_etiquette || [],
          imagePaths: data.image_paths || [],
          published: true,
        },
      })
    }

    if (method === 'GET' && url.pathname === '/api/public/gallery') {
      if (!supabase || !hotelId) return sendJson(response, 200, { mode: 'preview', configured: false, items: previewGalleryItems })
      const { hotel, error: hotelError } = await loadPublishedHotel(hotelId)
      if (hotelError) return sendJson(response, 502, { error: 'Could not verify the public hotel profile.', hint: 'Check the Supabase connection and configured hotel ID.' })
      if (!hotel) return sendJson(response, 200, { mode: 'preview', configured: true, items: previewGalleryItems })
      const { data, error } = await supabase
        .from('hotel_gallery_items')
        .select('id, storage_path, media_type, category, title, caption, alt_text')
        .eq('hotel_id', hotelId)
        .eq('active', true)
        .order('sort_order')
        .order('created_at', { ascending: false })
      if (error) return sendJson(response, 502, {
        error: 'Could not load the published hotel gallery.',
        hint: 'Confirm the hotel gallery migration is applied and the public media bucket is configured.',
      })
      return sendJson(response, 200, {
        mode: 'live',
        configured: true,
        items: (data || []).map((item) => ({
          id: item.id,
          src: supabase.storage.from('hotel-public-media').getPublicUrl(item.storage_path).data.publicUrl,
          mediaType: item.media_type,
          category: item.category,
          title: item.title,
          caption: item.caption,
          altText: item.alt_text,
          published: true,
        })),
      })
    }

    if (method === 'GET' && url.pathname === '/api/public/services') {
      if (!supabase || !hotelId) {
        return sendJson(response, 200, {
          mode: 'preview',
          page: { slug: 'services', ...publicEditorialPages.services },
        })
      }
      const { hotel, error: hotelError } = await loadPublishedHotel(hotelId)
      if (hotelError) return sendJson(response, 502, { error: 'Could not verify the public hotel profile.' })
      if (!hotel) {
        return sendJson(response, 200, {
          mode: 'preview',
          page: { slug: 'services', ...publicEditorialPages.services },
        })
      }
      const { data, error } = await supabase
        .from('hotel_service_pages')
        .select('eyebrow, title, accent, intro, hero_image, features')
        .eq('hotel_id', hotelId)
        .eq('active', true)
        .maybeSingle()
      if (error) return sendJson(response, 502, { error: 'Could not load the published hotel services page.' })
      if (!data) {
        return sendJson(response, 200, {
          mode: 'preview',
          page: { slug: 'services', ...publicEditorialPages.services },
        })
      }
      const features = publicEditorialPages.services.features.map((defaultFeature, index) => {
        const savedFeature = Array.isArray(data.features)
          ? data.features.find((feature) => feature && typeof feature === 'object' && feature.title === defaultFeature.title)
          : null
        if (!savedFeature
          || savedFeature.title !== defaultFeature.title
          || typeof savedFeature.description !== 'string'
          || typeof savedFeature.image !== 'string') return defaultFeature
        return {
          ...defaultFeature,
          description: savedFeature.description,
          image: savedFeature.image === legacyServiceFeatureImages[index] ? defaultFeature.image : savedFeature.image,
        }
      })
      return sendJson(response, 200, {
        mode: 'live',
        page: {
          slug: 'services',
          eyebrow: data.eyebrow,
          title: data.title,
          accent: data.accent,
          intro: data.intro,
          heroImage: data.hero_image === '/images/rooms/rooms-banner.jpg' ? publicEditorialPages.services.heroImage : data.hero_image,
          features,
          sections: [],
          cards: [],
          published: true,
        },
      })
    }

    if (method === 'GET' && url.pathname === '/api/public/testimonials') {
      if (!supabase || !hotelId) return sendJson(response, 200, { mode: 'preview', testimonials: [] })
      const { hotel, error: hotelError } = await loadPublishedHotel(hotelId)
      if (hotelError) return sendJson(response, 502, { error: 'Could not verify the public hotel profile.' })
      if (!hotel) return sendJson(response, 200, { mode: 'preview', testimonials: [] })
      const { data, error } = await supabase.from('hotel_reviews')
        .select('id, rating, title, body, display_name, created_at')
        .eq('hotel_id', hotelId)
        .eq('status', 'published')
        .eq('publication_consent', true)
        .order('created_at', { ascending: false })
        .limit(50)
      if (error) return sendJson(response, 502, { error: 'Could not load approved guest stories.' })
      return sendJson(response, 200, { mode: 'live', testimonials: data || [] })
    }

    if (method === 'GET' && url.pathname === '/api/public/news') {
      const edition = url.searchParams.get('edition')
      if (edition && !['weekly', 'monthly', 'yearly'].includes(edition)) {
        return sendJson(response, 400, { error: 'Choose a weekly, monthly, or annual journal edition.' })
      }
      if (!supabase || !hotelId) return sendJson(response, 200, { mode: 'preview', posts: [] })
      const { hotel, error: hotelError } = await loadPublishedHotel(hotelId)
      if (hotelError) return sendJson(response, 502, { error: 'Could not verify the public hotel profile.' })
      if (!hotel) return sendJson(response, 200, { mode: 'preview', posts: [] })
      let query = supabase.from('hotel_news_posts')
        .select('id, title, slug, edition, category, excerpt, cover_image, published_at')
        .eq('hotel_id', hotelId)
        .eq('status', 'published')
        .not('published_at', 'is', null)
        .lte('published_at', new Date().toISOString())
        .order('published_at', { ascending: false })
        .limit(60)
      if (edition) query = query.eq('edition', edition)
      const { data, error } = await query
      if (error) return sendJson(response, 502, { error: 'Could not load the hotel journal.' })
      return sendJson(response, 200, { mode: 'live', posts: data || [] })
    }

    const publicNewsMatch = url.pathname.match(/^\/api\/public\/news\/([a-z0-9-]+)$/i)
    if (method === 'GET' && publicNewsMatch) {
      if (!supabase || !hotelId) return sendJson(response, 404, { error: 'This journal article is not available.' })
      const { hotel, error: hotelError } = await loadPublishedHotel(hotelId)
      if (hotelError) return sendJson(response, 502, { error: 'Could not verify the public hotel profile.' })
      if (!hotel) return sendJson(response, 404, { error: 'This journal article is not available.' })
      const { data, error } = await supabase.from('hotel_news_posts')
        .select('id, title, slug, edition, category, excerpt, body, cover_image, published_at')
        .eq('hotel_id', hotelId)
        .eq('slug', publicNewsMatch[1])
        .eq('status', 'published')
        .not('published_at', 'is', null)
        .lte('published_at', new Date().toISOString())
        .maybeSingle()
      if (error) return sendJson(response, 502, { error: 'Could not load this journal article.' })
      if (!data) return sendJson(response, 404, { error: 'This journal article is not available.' })
      return sendJson(response, 200, { mode: 'live', post: data })
    }

    if (method === 'GET' && url.pathname === '/api/public/faqs') {
      if (!supabase || !hotelId) {
        return sendJson(response, 200, {
          mode: 'preview',
          page: { slug: 'faqs', ...publicEditorialPages.faqs },
        })
      }
      const { hotel, error: hotelError } = await loadPublishedHotel(hotelId)
      if (hotelError) return sendJson(response, 502, { error: 'Could not verify the public hotel profile.' })
      if (!hotel) {
        return sendJson(response, 200, {
          mode: 'preview',
          page: { slug: 'faqs', ...publicEditorialPages.faqs },
        })
      }
      const { data, error } = await supabase.from('hotel_faq_pages')
        .select('eyebrow, title, accent, intro, categories')
        .eq('hotel_id', hotelId)
        .eq('active', true)
        .maybeSingle()
      if (error) return sendJson(response, 502, { error: 'Could not load the published hotel FAQs.' })
      if (!data) {
        return sendJson(response, 200, {
          mode: 'preview',
          page: { slug: 'faqs', ...publicEditorialPages.faqs },
        })
      }
      if (!Array.isArray(data.categories) || !data.categories.every((category) => category
        && typeof category.title === 'string'
        && typeof category.description === 'string'
        && Array.isArray(category.items)
        && category.items.every((item) => item
          && typeof item.question === 'string'
          && typeof item.answer === 'string'))) {
        return sendJson(response, 502, { error: 'Published hotel FAQ content is invalid.' })
      }
      return sendJson(response, 200, {
        mode: 'live',
        page: {
          slug: 'faqs',
          eyebrow: data.eyebrow,
          title: data.title,
          accent: data.accent,
          intro: data.intro,
          sections: [],
          cards: [],
          faqCategories: data.categories,
          faqs: data.categories.flatMap((category) => category.items),
          published: true,
        },
      })
    }

    const publicPageSlug = url.pathname.match(/^\/api\/public\/(facilities|careers)$/)?.[1]
    if (method === 'GET' && publicPageSlug) {
      return sendJson(response, 200, {
        mode: 'preview',
        page: { slug: publicPageSlug, ...publicEditorialPages[publicPageSlug] },
      })
    }

    if (method === 'GET' && url.pathname === '/api/public/rooms') {
      if (!supabase || !hotelId) return sendJson(response, 200, { mode: 'preview', rooms: previewRooms })
      const { hotel, error: hotelError } = await loadPublishedHotel(hotelId)
      if (hotelError) return sendJson(response, 502, { error: 'Could not verify the public hotel profile.' })
      if (!hotel) return sendJson(response, 503, { error: 'The hotel public profile is not published.' })
      const { data, error } = await supabase
        .from('room_types')
        .select('id, name, description, max_guests, base_rate, currency, amenities, image_paths, check_in_details, check_out_details, arrival_instructions, pet_policy, children_policy')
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
      const { hotel, error: hotelError } = await loadPublishedHotel(hotelId)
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
      const preferencesError = validateBookingPreferences(payload)
      if (preferencesError) return sendJson(response, 400, { error: preferencesError })
      const enquiryType = payload.type ?? 'booking'
      const enquiryCategory = payload.enquiryCategory ?? (payload.roomSlug ? 'room' : 'general')
      const categoryLabel = enquiryCategoryLabels[enquiryCategory]
      const enquiryMessage = enquiryType === 'contact' && !payload.roomSlug
        ? `${categoryLabel}\n\n${payload.message.trim()}`
        : payload.message.trim() || 'No special requests'
      if (enquiryMessage.length > 2000) return sendJson(response, 400, { error: 'Enquiry details must be 2,000 characters or fewer.' })
      if (!supabase || !hotelId) return sendJson(response, 503, { error: 'Enquiry submission is not configured. Please contact the hotel directly.' })
      const { hotel, error: hotelError } = await loadPublishedHotel(hotelId)
      if (hotelError) return sendJson(response, 502, { error: 'Could not verify the public hotel profile.' })
      if (!hotel) return sendJson(response, 503, { error: 'The hotel public profile is not published.' })

      let requestedRoomType = payload.roomSlug
        ? payload.roomName?.trim() || payload.roomSlug.replaceAll('-', ' ')
        : null
      if (payload.roomSlug) {
        const { data: roomTypes, error: roomTypeError } = await supabase
          .from('room_types')
          .select('name, max_guests')
          .eq('hotel_id', hotelId)
          .eq('active', true)
        if (roomTypeError) return sendJson(response, 502, { error: 'Could not verify the selected room.' })
        const selectedRoom = (roomTypes || []).find((room) => slugify(room.name) === payload.roomSlug)
        if (selectedRoom) {
          if (enquiryType !== 'contact') {
            const totalGuests = Number(payload.adults ?? payload.guests ?? 1) + Number(payload.children ?? 0)
            const roomsRequested = Number(payload.rooms ?? 1)
            if (Math.ceil(totalGuests / roomsRequested) > selectedRoom.max_guests) return sendJson(response, 400, { error: 'The selected room does not support that number of guests across the requested rooms.' })
          }
          requestedRoomType = selectedRoom.name
        } else if (enquiryType !== 'contact') {
          return sendJson(response, 400, { error: 'The selected room is not available for enquiries.' })
        }
      }

      const { data, error } = await supabase.rpc('submit_public_hotel_enquiry', {
        p_hotel_id: hotelId,
        p_enquiry_type: enquiryType,
        p_guest_name: payload.name.trim(),
        p_guest_email: payload.email.trim().toLowerCase(),
        p_guest_phone: (payload.phone || '').trim() || null,
        p_requested_room_type: requestedRoomType,
        p_check_in: payload.checkIn || null,
        p_check_out: payload.checkOut || null,
        p_adults: Number(payload.adults ?? payload.guests ?? 1),
        p_children: Number(payload.children ?? 0),
        p_requested_rooms: Number(payload.rooms ?? 1),
        p_message: enquiryMessage,
        p_identity_document_type: payload.identityDocumentType || null,
        p_identity_document_number: payload.identityDocumentNumber?.trim() || null,
        p_identity_document_country: payload.identityDocumentCountry?.trim() || null,
        p_identity_document_expiry: payload.identityDocumentExpiry || null,
        p_next_of_kin_name: payload.nextOfKinName?.trim() || null,
        p_next_of_kin_relationship: payload.nextOfKinRelationship?.trim() || null,
        p_next_of_kin_phone: payload.nextOfKinPhone?.trim() || null,
        p_next_of_kin_email: payload.nextOfKinEmail?.trim().toLowerCase() || null,
        p_guest_data_consent: payload.guestDataConsent === true,
        p_guest_address_line1: payload.guestAddress?.line1?.trim() || null,
        p_guest_address_line2: payload.guestAddress?.line2?.trim() || null,
        p_guest_address_city: payload.guestAddress?.city?.trim() || null,
        p_guest_address_region: payload.guestAddress?.region?.trim() || null,
        p_guest_address_postal_code: payload.guestAddress?.postalCode?.trim() || null,
        p_guest_address_country: payload.guestAddress?.country || null,
        p_next_of_kin_address_line1: payload.nextOfKinAddress?.line1?.trim() || null,
        p_next_of_kin_address_line2: payload.nextOfKinAddress?.line2?.trim() || null,
        p_next_of_kin_address_city: payload.nextOfKinAddress?.city?.trim() || null,
        p_next_of_kin_address_region: payload.nextOfKinAddress?.region?.trim() || null,
        p_next_of_kin_address_postal_code: payload.nextOfKinAddress?.postalCode?.trim() || null,
        p_next_of_kin_address_country: payload.nextOfKinAddress?.country || null,
        p_guest_nationality: payload.guestNationality || null,
        p_preferred_language: payload.preferredLanguage?.trim() || null,
        p_arrival_time: payload.arrivalTime || null,
        p_accessibility_needs: payload.accessibilityNeeds?.trim() || null,
        p_dietary_requirements: payload.dietaryRequirements?.trim() || null,
      })
      if (error) return sendJson(response, 502, { error: 'Could not save your enquiry. Please try again later.' })
      const savedEnquiry = Array.isArray(data) ? data[0] : null
      if (!savedEnquiry?.enquiry_id) return sendJson(response, 502, { error: 'Enquiry submission did not return a confirmation reference.' })
      if (enquiryType === 'booking') {
        let notification
        try {
          notification = await notifyServiceEnquiry({
            enquiryId: savedEnquiry.enquiry_id,
            targetHotelId: hotelId,
            hotelName: hotel.name,
            guestName: payload.name.trim(),
            guestEmail: payload.email.trim().toLowerCase(),
            guestPhone: payload.phone.trim(),
            category: payload.roomSlug ? 'room' : 'general',
            message: [
              `Requested stay: ${payload.checkIn} to ${payload.checkOut}`,
              `Guests: ${Number(payload.adults ?? payload.guests ?? 1)} adults, ${Number(payload.children ?? 0)} children`,
              `Rooms requested: ${Number(payload.rooms ?? 1)}`,
              `Guest message: ${payload.message.trim() || 'No special requests'}`,
            ].join('\n'),
          })
        } catch (error) {
          console.error('Booking enquiry staff notification failed:', error)
          notification = { status: 'failed', error: 'Hotel staff could not be notified.' }
        }
        const acknowledgement = await acknowledgePublicEnquiry({
          enquiryId: savedEnquiry.enquiry_id,
          guestName: payload.name.trim(),
          guestEmail: payload.email.trim().toLowerCase(),
          hotelName: hotel.name,
          enquiryType: 'booking',
          category: categoryLabel,
        })
        await recordEnquiryDelivery(savedEnquiry.enquiry_id, notification, acknowledgement)
        return sendJson(response, 202, {
          received: true,
          enquiryId: savedEnquiry.enquiry_id,
          leadId: savedEnquiry.lead_id,
          createdAt: savedEnquiry.created_at,
          notificationStatus: notification.status,
          acknowledgementStatus: acknowledgement.status,
        })
      }
      if (enquiryType === 'contact' && payload.roomSlug) {
        let notification
        try {
          notification = await notifyRoomEnquiry({
            enquiryId: savedEnquiry.enquiry_id,
            targetHotelId: hotelId,
            hotelName: hotel.name,
            guestName: payload.name.trim(),
            guestEmail: payload.email.trim().toLowerCase(),
            guestPhone: payload.phone.trim(),
            roomName: requestedRoomType,
            message: payload.message.trim(),
          })
        } catch (error) {
          console.error('Room enquiry staff notification failed:', error)
          notification = { status: 'failed', error: 'Hotel staff could not be notified.' }
        }
        const acknowledgement = await acknowledgePublicEnquiry({
          enquiryId: savedEnquiry.enquiry_id,
          guestName: payload.name.trim(),
          guestEmail: payload.email.trim().toLowerCase(),
          hotelName: hotel.name,
          enquiryType: 'contact',
          category: categoryLabel,
        })
        await recordEnquiryDelivery(savedEnquiry.enquiry_id, notification, acknowledgement)
        return sendJson(response, 202, {
          received: true,
          enquiryId: savedEnquiry.enquiry_id,
          leadId: savedEnquiry.lead_id,
          createdAt: savedEnquiry.created_at,
          notificationStatus: notification.status,
          acknowledgementStatus: acknowledgement.status,
        })
      }
      if (enquiryType === 'contact') {
        let notification
        try {
          notification = await notifyServiceEnquiry({
            enquiryId: savedEnquiry.enquiry_id,
            targetHotelId: hotelId,
            hotelName: hotel.name,
            guestName: payload.name.trim(),
            guestEmail: payload.email.trim().toLowerCase(),
            guestPhone: payload.phone.trim(),
            category: enquiryCategory,
            message: enquiryMessage,
          })
        } catch (error) {
          console.error('Public service enquiry staff notification failed:', error)
          notification = { status: 'failed', error: 'Hotel staff could not be notified.' }
        }
        const acknowledgement = await acknowledgePublicEnquiry({
          enquiryId: savedEnquiry.enquiry_id,
          guestName: payload.name.trim(),
          guestEmail: payload.email.trim().toLowerCase(),
          hotelName: hotel.name,
          enquiryType: 'contact',
          category: categoryLabel,
        })
        await recordEnquiryDelivery(savedEnquiry.enquiry_id, notification, acknowledgement)
        return sendJson(response, 202, {
          received: true,
          enquiryId: savedEnquiry.enquiry_id,
          leadId: savedEnquiry.lead_id,
          createdAt: savedEnquiry.created_at,
          notificationStatus: notification.status,
          acknowledgementStatus: acknowledgement.status,
        })
      }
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

export async function publishDueNews(now = new Date()) {
  if (!supabase || !configuredHotelId) return 0
  const timestamp = now.toISOString()
  const { data, error } = await supabase.from('hotel_news_posts')
    .update({ status: 'published', published_at: timestamp, updated_at: timestamp })
    .eq('hotel_id', configuredHotelId)
    .eq('status', 'scheduled')
    .lte('publish_at', timestamp)
    .select('id')
  if (error) throw new Error(`Could not publish due hotel journal articles: ${error.message}`)
  return data?.length ?? 0
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const server = createApiServer()
  server.listen(3001, '127.0.0.1', () => {
    console.log('Velvet Compass API listening at http://127.0.0.1:3001')
    void publishDueNews().catch((error) => console.error(error.message))
    const newsScheduler = setInterval(() => {
      void publishDueNews().catch((error) => console.error(error.message))
    }, 60_000)
    newsScheduler.unref()
  })
}
