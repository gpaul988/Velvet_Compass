import test, { after, before } from 'node:test'
import assert from 'node:assert/strict'
import { PassThrough } from 'node:stream'

process.env.NODE_ENV = 'test'
const { canAccessGuestChats, canApproveHotelNews, canManageHotelNews, canModerateHotelReviews, canTransitionServiceRequestStatus, canViewDepartmentPublicEnquiries, canViewGuestRecords, canViewHotelReviews, createApiServer, formatGuestServiceRequest, guestServiceRequestFields, isGuestServiceWindowOpen, publishDueNews, readCareerFiles, scoreCareerMatch, validateBookingPreferences, validateEnquiry, validateGuestChatMessage, validateGuestReview, validateGuestServiceRequest, validateGuestRequestRoutingRules, validateStaffServiceRequestAction, validateHotelNewsArticle } = await import('./index.js')
const server = createApiServer()
let baseUrl
const futureDate = (days) => {
  const date = new Date()
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}

before(async () => {
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  baseUrl = `http://127.0.0.1:${server.address().port}`
})

after(async () => {
  await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()))
})

test('health API endpoint reports status and database configuration', async () => {
  const response = await fetch(`${baseUrl}/api/health`)
  assert.equal(response.status, 200)
  assert.deepEqual(await response.json(), { status: 'ok', database: false })
})

test('guest stay and front-desk status APIs fail clearly when Supabase is not configured', async () => {
  const guestResponse = await fetch(`${baseUrl}/api/guest/stays`)
  assert.equal(guestResponse.status, 503)
  assert.match((await guestResponse.json()).error, /not configured/i)

  const requestResponse = await fetch(`${baseUrl}/api/guest/requests?reservationId=4a9e3f67-a0d4-4f34-996f-7c74d70514ce`)
  assert.equal(requestResponse.status, 503)
  assert.match((await requestResponse.json()).error, /not configured/i)

  const guestNotificationsResponse = await fetch(`${baseUrl}/api/guest/notifications`)
  assert.equal(guestNotificationsResponse.status, 503)
  assert.match((await guestNotificationsResponse.json()).error, /not configured/i)

  const guestAnnouncementsResponse = await fetch(`${baseUrl}/api/guest/announcements`)
  assert.equal(guestAnnouncementsResponse.status, 503)
  assert.match((await guestAnnouncementsResponse.json()).error, /not configured/i)

  const guestChatResponse = await fetch(`${baseUrl}/api/guest/conversations?reservationId=4a9e3f67-a0d4-4f34-996f-7c74d70514ce`)
  assert.equal(guestChatResponse.status, 503)
  assert.match((await guestChatResponse.json()).error, /not configured/i)

  const staffChatResponse = await fetch(`${baseUrl}/api/staff/conversations?hotelId=4a9e3f67-a0d4-4f34-996f-7c74d70514ce`)
  assert.equal(staffChatResponse.status, 503)
  assert.match((await staffChatResponse.json()).error, /not configured/i)

  const routingResponse = await fetch(`${baseUrl}/api/staff/request-routing?hotelId=4a9e3f67-a0d4-4f34-996f-7c74d70514ce`)
  assert.equal(routingResponse.status, 503)
  assert.match((await routingResponse.json()).error, /not configured/i)

  const staffRequestsResponse = await fetch(`${baseUrl}/api/staff/service-requests?hotelId=4a9e3f67-a0d4-4f34-996f-7c74d70514ce`)
  assert.equal(staffRequestsResponse.status, 503)
  assert.match((await staffRequestsResponse.json()).error, /not configured/i)

  const checkInResponse = await fetch(`${baseUrl}/api/staff/reservations/4a9e3f67-a0d4-4f34-996f-7c74d70514ce/check-in`, { method: 'POST' })
  assert.equal(checkInResponse.status, 503)
  assert.match((await checkInResponse.json()).error, /not configured/i)
})

test('guest record access is limited to leadership and authorized reservations staff', () => {
  assert.equal(canViewGuestRecords({ access_level: 'general_manager' }), true)
  assert.equal(canViewGuestRecords({ access_level: 'managing_director' }), true)
  assert.equal(canViewGuestRecords({ access_level: 'department_manager', department: 'guest_services' }), true)
  assert.equal(canViewGuestRecords({ access_level: 'department_staff', department: 'guest_services', permissions: ['reservations.view'] }), true)
  assert.equal(canViewGuestRecords({ access_level: 'department_staff', department: 'guest_services', permissions: ['reservations.manage'] }), true)
  assert.equal(canViewGuestRecords({ access_level: 'department_staff', department: 'housekeeping', permissions: ['reservations.view'] }), false)
  assert.equal(canViewGuestRecords({ access_level: 'department_staff', department: 'guest_services', permissions: [] }), false)
  assert.equal(canViewGuestRecords({ access_level: 'department_staff', department: 'guest_services' }), false)
})

test('department public enquiries are visible only to leaders and authorized department members', () => {
  assert.equal(canViewDepartmentPublicEnquiries({ access_level: 'general_manager' }), true)
  assert.equal(canViewDepartmentPublicEnquiries({ access_level: 'managing_director' }), true)
  assert.equal(canViewDepartmentPublicEnquiries({ access_level: 'department_manager', department: 'food_beverage' }), true)
  assert.equal(canViewDepartmentPublicEnquiries({ access_level: 'department_staff', department: 'human_resources', permissions: ['enquiries.view'] }), true)
  assert.equal(canViewDepartmentPublicEnquiries({ access_level: 'department_staff', department: 'guest_services', permissions: ['reservations.view'] }), true)
  assert.equal(canViewDepartmentPublicEnquiries({ access_level: 'department_staff', department: 'housekeeping', permissions: ['reservations.view'] }), false)
  assert.equal(canViewDepartmentPublicEnquiries({ access_level: 'department_staff', department: null, permissions: ['enquiries.view'] }), false)
})

test('guest reviews accept only completed-stay submissions and Guest Services moderation roles', () => {
  const validReview = {
    reservationId: '4a9e3f67-a0d4-4f34-996f-7c74d70514ce',
    rating: 5,
    title: 'A lovely stay',
    body: 'The team made our visit comfortable and memorable.',
    displayName: 'A guest',
    publicationConsent: true,
  }
  assert.equal(validateGuestReview(validReview), null)
  assert.equal(validateGuestReview({ reservationId: validReview.reservationId, rating: 4, body: validReview.body, publicationConsent: true }), null)
  assert.match(validateGuestReview({ ...validReview, rating: 6 }), /rating/i)
  assert.match(validateGuestReview({ ...validReview, body: 'Too short' }), /20 and 2,000/i)
  assert.match(validateGuestReview({ ...validReview, publicationConsent: false }), /consent/i)
  assert.equal(canViewHotelReviews({ access_level: 'general_manager' }), true)
  assert.equal(canModerateHotelReviews({ access_level: 'general_manager' }), true)
  assert.equal(canModerateHotelReviews({ access_level: 'department_manager', department: 'guest_services' }), true)
  assert.equal(canModerateHotelReviews({ access_level: 'department_staff', department: 'guest_services', permissions: ['reviews.manage'] }), true)
  assert.equal(canViewHotelReviews({ access_level: 'department_staff', department: 'guest_services', permissions: ['reviews.view'] }), true)
  assert.equal(canModerateHotelReviews({ access_level: 'department_staff', department: 'housekeeping', permissions: ['reviews.manage'] }), false)
  assert.equal(canViewHotelReviews({ access_level: 'department_staff', department: 'guest_services', permissions: [] }), false)
})

test('guest service requests validate reservation-scoped guest-facing requests', () => {
  const validRequest = {
    reservationId: '4a9e3f67-a0d4-4f34-996f-7c74d70514ce',
    department: 'housekeeping',
    title: 'Could we have an extra towel?',
  }
  assert.equal(validateGuestServiceRequest(validRequest), null)
  assert.match(validateGuestServiceRequest({ ...validRequest, department: 'human_resources' }), /guest-facing/i)
  assert.match(validateGuestServiceRequest({ ...validRequest, title: ' '.repeat(161) }), /1 and 160/i)
  assert.match(validateGuestServiceRequest({ ...validRequest, reservationId: 'invalid' }), /valid reservation/i)
  const moduleRequest = {
    ...validRequest,
    department: 'maintenance',
    category: 'maintenance',
    requestData: { requestType: 'Air conditioning', urgent: 'false' },
    details: 'The room is warmer than expected.',
    attachmentPaths: ['4a9e3f67-a0d4-4f34-996f-7c74d70514ce/4a9e3f67-a0d4-4f34-996f-7c74d70514ce/4a9e3f67-a0d4-4f34-996f-7c74d70514ce'],
  }
  assert.equal(validateGuestServiceRequest(moduleRequest), null)
  assert.match(validateGuestServiceRequest({ ...moduleRequest, department: 'guest_services' }), /correct department/i)
  assert.match(validateGuestServiceRequest({ ...moduleRequest, priority: 'urgent' }), /Help and Emergency/i)
  const urgentRequest = { ...moduleRequest, category: 'help', department: 'security', priority: 'urgent', requestData: { urgent: 'true' }, attachmentPaths: [] }
  assert.equal(validateGuestServiceRequest(urgentRequest), null)
  assert.match(validateGuestServiceRequest({ ...urgentRequest, requestData: { urgent: 'false' } }), /Help and Emergency/i)
  assert.equal(validateGuestServiceRequest({
    ...moduleRequest,
    items: [{ name: 'Bath towels', quantity: 2 }],
    requestedFor: '2030-06-15T10:00:00.000Z',
    requestedForAsap: false,
    priority: 'high',
  }), null)
  assert.match(validateGuestServiceRequest({ ...moduleRequest, items: [{ name: 'Towels', quantity: 0 }] }), /quantity/i)
  assert.match(validateGuestServiceRequest({ ...moduleRequest, items: Array.from({ length: 21 }, () => ({ name: 'Towel', quantity: 1 })) }), /up to 20/i)
  assert.match(validateGuestServiceRequest({ ...moduleRequest, requestedFor: 'tomorrow morning' }), /future time/i)
  assert.match(validateGuestServiceRequest({ ...moduleRequest, requestedFor: '2030-06-15T10:00:00.000Z', requestedForAsap: true }), /not ASAP/i)
  assert.equal(validateGuestServiceRequest({
    ...urgentRequest,
    priority: 'emergency',
  }), null)
  assert.match(validateGuestServiceRequest({ ...urgentRequest, priority: 'emergency', category: 'housekeeping', department: 'housekeeping' }), /Help and Emergency/i)
  assert.match(validateGuestServiceRequest({ ...moduleRequest, details: 'x'.repeat(2001) }), /2,000 characters/i)
  assert.match(validateGuestServiceRequest({ ...moduleRequest, attachmentPaths: ['https://example.com/photo.png'] }), /supported photo/i)
})

test('guest request responses include guest-safe unified fields but no staff notes or audit data', () => {
  for (const field of [
    'reference_number', 'booking_id', 'guest_id', 'room_number', 'property_id',
    'category', 'sub_category', 'items', 'attachment_paths', 'priority',
    'requested_for', 'status', 'assigned_department', 'assigned_employee_id',
    'sla_due_at', 'created_at', 'acknowledged_at', 'started_at', 'completed_at',
    'assigned_at', 'on_hold_at', 'escalated_at', 'rescheduled_at', 'rejected_at',
    'cancelled_at', 'closed_at', 'escalation_reason', 'guest_rating', 'guest_feedback', 'charge_amount',
    'charge_currency', 'charge_posted_to_folio', 'board_name',
    'guest_routing_message', 'approval_required', 'parent_request_id',
  ]) {
    assert.match(guestServiceRequestFields, new RegExp(`(?:^|, )${field}(?:,|$)`))
  }
  assert.doesNotMatch(guestServiceRequestFields, /internal_notes|audit_log/)
  const formatted = formatGuestServiceRequest({
    id: 'request-id',
    reference_number: 'HK-20261220-0001',
    requested_for_asap: true,
    details: 'Please bring two towels.',
    attachment_paths: ['private/storage/path'],
    internal_notes: ['not for guests'],
    audit_log: [{ actor_id: 'staff-id' }],
  }, ['https://signed.example/attachment'])
  for (const field of ['reference_number', 'booking_id', 'guest_id', 'room_number', 'property_id', 'category', 'sub_category', 'items', 'attachments', 'priority', 'requested_for', 'status', 'assigned_department', 'assigned_employee_id', 'sla_due_at', 'created_at', 'acknowledged_at', 'assigned_at', 'started_at', 'on_hold_at', 'escalated_at', 'escalation_reason', 'rescheduled_at', 'rejected_at', 'cancelled_at', 'completed_at', 'closed_at', 'guest_rating', 'guest_feedback', 'charge_amount', 'charge_currency', 'charge_posted_to_folio', 'board_name', 'guest_routing_message', 'approval_required', 'parent_request_id']) {
    assert.ok(Object.hasOwn(formatted, field), `guest request response should include ${field}`)
  }
  assert.equal(formatted.requested_for, 'ASAP')
  assert.deepEqual(formatted.attachments, ['https://signed.example/attachment'])
  assert.equal(formatted.description, 'Please bring two towels.')
  assert.equal('attachment_paths' in formatted, false)
  assert.equal('internal_notes' in formatted, false)
  assert.equal('audit_log' in formatted, false)
})

test('guest routing rules validate match criteria, destinations, and a single fallback queue', () => {
  const baseRule = {
    name: 'Housekeeping',
    categories: ['housekeeping'],
    sub_categories: ['Extra towels'],
    keywords: ['linen'],
    room_type_ids: [],
    guest_tiers: ['vip'],
    match_priorities: ['normal'],
    time_start: null,
    time_end: null,
    departments: ['housekeeping'],
    board_name: 'Housekeeping Board',
    default_priority: 'normal',
    sla_minutes: 20,
    off_hours_start: null,
    off_hours_end: null,
    off_hours_message: null,
    approval_required: false,
    fallback: false,
    active: true,
    sort_order: 10,
  }
  const fallbackRule = {
    ...baseRule,
    name: 'Fallback',
    categories: [],
    sub_categories: [],
    keywords: [],
    guest_tiers: [],
    match_priorities: [],
    departments: ['guest_services'],
    board_name: 'Manager Queue',
    fallback: true,
    sort_order: 10000,
  }

  assert.equal(validateGuestRequestRoutingRules([baseRule, fallbackRule]), null)
  assert.match(validateGuestRequestRoutingRules([baseRule]), /exactly one fallback/i)
  assert.match(validateGuestRequestRoutingRules([{ ...baseRule, departments: ['unmapped_department'] }, fallbackRule]), /departments/i)
  assert.equal(validateGuestRequestRoutingRules([{ ...baseRule, departments: ['spa_wellness'] }, fallbackRule]), null)
  assert.match(validateGuestRequestRoutingRules([{ ...baseRule, sla_minutes: 0 }, fallbackRule]), /response target/i)
  assert.match(validateGuestRequestRoutingRules([{ ...baseRule, off_hours_start: '22:00' }, fallbackRule]), /both start and end/i)
  assert.match(validateGuestRequestRoutingRules([{ ...baseRule, guest_tiers: ['celebrity'] }, fallbackRule]), /guest tiers/i)
})

test('staff request actions validate assignees, reasons, notes, proof photos, and folio charges', () => {
  assert.equal(validateStaffServiceRequestAction({ action: 'acknowledge' }), null)
  assert.equal(validateStaffServiceRequestAction({ action: 'assign', assignedTo: null }), null)
  assert.match(validateStaffServiceRequestAction({ action: 'assign', assignedTo: 'not-a-uuid' }), /active team member/i)
  assert.match(validateStaffServiceRequestAction({ action: 'hold', reason: ' ' }), /reason/i)
  assert.equal(validateStaffServiceRequestAction({ action: 'hold', reason: 'Waiting for a replacement part.' }), null)
  assert.match(validateStaffServiceRequestAction({ action: 'hold', reason: 'x'.repeat(501) }), /reason/i)
  assert.match(validateStaffServiceRequestAction({ action: 'note', body: '' }), /internal notes/i)
  assert.equal(validateStaffServiceRequestAction({ action: 'complete', notes: 'Repaired and tested.' }), null)
  assert.match(validateStaffServiceRequestAction({ action: 'complete', photo: { contentType: 'text/plain', data: 'abc' } }), /supported photo/i)
  assert.equal(validateStaffServiceRequestAction({ action: 'handover', shiftLabel: 'Night', body: 'Room 214 needs a follow-up.' }), null)
  assert.match(validateStaffServiceRequestAction({ action: 'folio_charge', amount: 25, currency: 'usd', description: 'Laundry' }), /currency/i)
  assert.equal(validateStaffServiceRequestAction({ action: 'folio_charge', amount: 25, currency: 'USD', description: 'Laundry' }), null)
  assert.match(validateStaffServiceRequestAction({ action: 'reject', reason: 'Unavailable', alternativeOffer: '' }), /alternative offer/i)
  assert.match(validateStaffServiceRequestAction({ action: 'reschedule', requestedFor: 'not-a-date', reason: 'Staffing issue' }), /future date/i)
  assert.equal(validateStaffServiceRequestAction({ action: 'reject', reason: 'Unavailable', alternativeOffer: 'Tomorrow at 10 AM' }), null)
  assert.equal(validateStaffServiceRequestAction({ action: 'reschedule', requestedFor: new Date(Date.now() + 60_000).toISOString(), reason: 'Room access is delayed.' }), null)
})

test('service request workflow permits only the defined state transitions', () => {
  assert.equal(canTransitionServiceRequestStatus('new', 'accepted'), true)
  assert.equal(canTransitionServiceRequestStatus('accepted', 'assigned'), true)
  assert.equal(canTransitionServiceRequestStatus('new', 'assigned'), false)
  assert.equal(canTransitionServiceRequestStatus('accepted', 'in_progress'), false)
  assert.equal(canTransitionServiceRequestStatus('assigned', 'in_progress'), true)
  assert.equal(canTransitionServiceRequestStatus('in_progress', 'completed'), true)
  assert.equal(canTransitionServiceRequestStatus('completed', 'confirmed_by_guest'), true)
  assert.equal(canTransitionServiceRequestStatus('confirmed_by_guest', 'closed'), true)
  assert.equal(canTransitionServiceRequestStatus('new', 'escalated'), true)
  assert.equal(canTransitionServiceRequestStatus('escalated', 'assigned'), true)
  assert.equal(canTransitionServiceRequestStatus('escalated', 'completed'), false)
  assert.equal(canTransitionServiceRequestStatus('in_progress', 'on_hold'), true)
  assert.equal(canTransitionServiceRequestStatus('rescheduled', 'cancelled'), true)
  assert.equal(canTransitionServiceRequestStatus('new', 'completed'), false)
  assert.equal(canTransitionServiceRequestStatus('completed', 'closed'), false)
  assert.equal(canTransitionServiceRequestStatus('rejected', 'closed'), false)
  assert.equal(canTransitionServiceRequestStatus('closed', 'in_progress'), false)
})

test('guest chat messages validate size and department-scoped staff access', () => {
  assert.equal(validateGuestChatMessage({ message: 'Please arrange a late dinner.' }), null)
  assert.equal(validateGuestChatMessage({ message: '', attachmentPaths: ['4a9e3f67-a0d4-4f34-996f-7c74d70514ce/4a9e3f67-a0d4-4f34-996f-7c74d70514ce/4a9e3f67-a0d4-4f34-996f-7c74d70514ce'] }), null)
  assert.match(validateGuestChatMessage({ message: '', attachmentPaths: [] }), /message or attach/i)
  assert.match(validateGuestChatMessage({ message: 'Hello', attachmentPaths: ['https://example.com/image.jpg'] }), /photos/i)
  assert.match(validateGuestChatMessage({ message: 123, attachmentPaths: [] }), /valid message/i)
  assert.match(validateGuestChatMessage({ message: '  ' }), /1 and 3,000/i)
  assert.match(validateGuestChatMessage({ message: 'x'.repeat(3001) }), /1 and 3,000/i)
  assert.equal(canAccessGuestChats({ access_level: 'general_manager', department: null }), true)
  assert.equal(canAccessGuestChats({ access_level: 'managing_director', department: null }), true)
  assert.equal(canAccessGuestChats({ access_level: 'department_staff', department: 'housekeeping' }, 'housekeeping'), true)
  assert.equal(canAccessGuestChats({ access_level: 'department_staff', department: 'housekeeping' }, 'accounts'), false)
  assert.equal(canAccessGuestChats({ access_level: 'department_staff', department: 'human_resources' }, 'human_resources'), false)
  assert.equal(canAccessGuestChats(null, 'guest_services'), false)
})

test('guest service requests close at local checkout and reject inactive or invalid stays', () => {
  const reservation = {
    status: 'checked_in',
    check_out: '2026-03-19',
    checkout_time: '11:00:00',
    hotel_timezone: 'Africa/Lagos',
  }
  assert.equal(isGuestServiceWindowOpen(reservation, new Date('2026-03-19T09:59:59Z')), true)
  assert.equal(isGuestServiceWindowOpen(reservation, new Date('2026-03-19T10:00:00Z')), false)
  assert.equal(isGuestServiceWindowOpen({ ...reservation, status: 'checked_out' }, new Date('2026-03-19T09:00:00Z')), false)
  assert.equal(isGuestServiceWindowOpen({ ...reservation, hotel_timezone: 'Invalid/Timezone' }, new Date('2026-03-19T09:00:00Z')), false)
})

test('hotel journal access is limited to Sales & Marketing editors and GM approval', () => {
  assert.equal(canManageHotelNews({ access_level: 'general_manager' }), true)
  assert.equal(canManageHotelNews({ access_level: 'department_manager', department: 'sales_marketing' }), true)
  assert.equal(canManageHotelNews({ access_level: 'department_staff', department: 'sales_marketing', permissions: ['news.manage'] }), true)
  assert.equal(canManageHotelNews({ access_level: 'department_staff', department: 'sales_marketing', permissions: [] }), false)
  assert.equal(canManageHotelNews({ access_level: 'department_manager', department: 'guest_services' }), false)
  assert.equal(canApproveHotelNews({ access_level: 'general_manager' }), true)
  assert.equal(canApproveHotelNews({ access_level: 'department_manager', department: 'sales_marketing' }), false)
})

test('hotel journal article validation enforces edition, content, and safe cover-image URLs', () => {
  const validArticle = {
    title: 'A thoughtful weekend in Lagos',
    edition: 'weekly',
    category: 'Hotel news',
    excerpt: 'A considered look at the small moments that make a hotel stay feel different.',
    body: 'A good stay is made of a hundred small details. The welcome at the door, the room prepared with care, and the time to settle into a slower rhythm all shape the memory guests take home.',
    coverImage: '/images/services/services-hero.jpg',
  }
  assert.equal(validateHotelNewsArticle(validArticle), null)
  assert.match(validateHotelNewsArticle({ ...validArticle, edition: 'daily' }), /weekly, monthly, or annual/)
  assert.match(validateHotelNewsArticle({ ...validArticle, body: '<script>bad</script>' }), /100 and 20,000/)
  assert.match(validateHotelNewsArticle({ ...validArticle, coverImage: '//outside.example/image.jpg' }), /HTTPS URL or a site-root path/)
  assert.match(validateHotelNewsArticle({ ...validArticle, coverImage: 'javascript:alert(1)' }), /HTTPS URL or a site-root path/)
  assert.match(validateHotelNewsArticle({ ...validArticle, publishAt: 'not-a-date' }), /valid publication date/)
})

test('booking preferences accept optional details and reject malformed values', () => {
  assert.equal(validateBookingPreferences({
    guestNationality: 'NG',
    preferredLanguage: 'English',
    arrivalTime: '15:30',
    accessibilityNeeds: 'Step-free access',
    dietaryRequirements: 'Vegetarian',
  }), null)
  assert.match(validateBookingPreferences({ arrivalTime: '25:61' }), /arrival time/i)
  assert.match(validateBookingPreferences({ guestNationality: 'ZZ' }), /nationality/i)
  assert.match(validateBookingPreferences({ dietaryRequirements: 'x'.repeat(501) }), /dietary requirements/i)
})

test('booking validation requires a primary guest phone and contact requests do not need booking details', () => {
  assert.match(validateEnquiry({
    type: 'booking',
    name: 'Guest Example',
    email: 'guest@example.com',
    phone: '',
    roomSlug: 'garden-room',
    checkIn: futureDate(8),
    checkOut: futureDate(9),
    message: '',
  }), /primary guest phone/i)
  assert.equal(validateEnquiry({
    type: 'contact',
    name: 'Guest Example',
    email: 'guest@example.com',
    phone: '',
    message: 'Please contact me.',
  }), null)
  assert.equal(validateEnquiry({
    type: 'contact',
    enquiryCategory: 'restaurant',
    name: 'Guest Example',
    email: 'guest@example.com',
    phone: '+234 802 000 0000',
    subject: 'Table for two',
    bookingReference: 'VH-12345',
    preferredContactMethod: 'phone',
    message: 'Please contact me about dinner.',
  }), null)
  assert.match(validateEnquiry({
    type: 'contact',
    name: 'Guest Example',
    email: 'guest@example.com',
    phone: '',
    preferredContactMethod: 'phone',
    message: 'Please contact me.',
  }), /valid phone number/i)
  assert.match(validateEnquiry({
    type: 'contact',
    name: 'Guest Example',
    email: 'guest@example.com',
    preferredContactMethod: 'sms',
    message: 'Please contact me.',
  }), /choose email or phone/i)
  assert.equal(validateEnquiry({
    type: 'contact',
    name: 'Guest Example',
    email: 'guest@example.com',
    roomSlug: 'garden-room',
    roomName: 'The Garden Room',
    message: 'Please tell me about this room.',
  }), null)
  assert.match(validateEnquiry({
    type: 'contact',
    name: 'Guest Example',
    email: 'guest@example.com',
    roomSlug: '../other',
    message: 'Please contact me.',
  }), /valid room/i)
})

test('service enquiries accept supported teams and reject unknown routing categories', () => {
  const categories = [
    'general', 'room', 'restaurant', 'bar', 'spa', 'beauty', 'fitness', 'wellness',
    'pool', 'services', 'concierge', 'transfers', 'housekeeping', 'room_service',
    'facilities', 'careers', 'faqs', 'location', 'about',
    'gallery', 'experience', 'guest_stories', 'journal', 'privacy',
  ]
  for (const enquiryCategory of categories) {
    assert.equal(validateEnquiry({
      type: 'contact',
      enquiryCategory,
      name: 'Guest Example',
      email: 'guest@example.com',
      message: 'Please share more information.',
    }), null, `${enquiryCategory} should be accepted`)
  }
  assert.match(validateEnquiry({
    type: 'contact',
    enquiryCategory: 'unrouted-department',
    name: 'Guest Example',
    email: 'guest@example.com',
    message: 'Please share more information.',
  }), /valid enquiry category/i)
})

test('staff provisioning endpoints fail closed and direct account creation is retired', async () => {
  const [departments, assignees, enquiries, departmentEnquiries, identities, accounts] = await Promise.all([
    fetch(`${baseUrl}/api/staff/departments?hotelId=00000000-0000-0000-0000-000000000001`),
    fetch(`${baseUrl}/api/staff/tasks/assignees?hotelId=00000000-0000-0000-0000-000000000001`),
    fetch(`${baseUrl}/api/staff/enquiries?hotelId=00000000-0000-0000-0000-000000000001`),
    fetch(`${baseUrl}/api/staff/department-enquiries?hotelId=00000000-0000-0000-0000-000000000001`),
    fetch(`${baseUrl}/api/staff/guest-identities?hotelId=00000000-0000-0000-0000-000000000001`),
    fetch(`${baseUrl}/api/staff/accounts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ hotelId: '00000000-0000-0000-0000-000000000001' }),
    }),
  ])
  for (const response of [departments, assignees, enquiries, departmentEnquiries, identities]) {
    assert.equal(response.status, 503)
  }
  assert.equal(accounts.status, 410)
})

test('onboarding APIs reject malformed bodies and require JSON', async () => {
  const jsonHeaders = { 'Content-Type': 'application/json' }
  const [application, onboarding, approval, reservation, wrongContentType] = await Promise.all([
    fetch(`${baseUrl}/api/public/staff-account-requests`, {
      method: 'POST',
      headers: jsonHeaders,
      body: 'null',
    }),
    fetch(`${baseUrl}/api/staff/onboarding`, {
      method: 'POST',
      headers: jsonHeaders,
      body: 'null',
    }),
    fetch(`${baseUrl}/api/staff/account-requests/00000000-0000-0000-0000-000000000001/approve`, {
      method: 'POST',
      headers: jsonHeaders,
      body: 'null',
    }),
    fetch(`${baseUrl}/api/staff/reservations`, {
      method: 'POST',
      headers: jsonHeaders,
      body: 'null',
    }),
    fetch(`${baseUrl}/api/staff/onboarding`, {
      method: 'POST',
      body: '{}',
    }),
  ])
  for (const response of [application, onboarding, approval, reservation]) {
    assert.equal(response.status, 400)
    assert.equal(typeof (await response.json()).error, 'string')
  }
  assert.equal(wrongContentType.status, 415)
})

test('site content and preview room, dining, spa, and gallery routes provide public content', async () => {
  const [siteResponse, roomsResponse, restaurantResponse, spaResponse, galleryResponse] = await Promise.all([
    fetch(`${baseUrl}/api/public/site-content`),
    fetch(`${baseUrl}/api/public/rooms`),
    fetch(`${baseUrl}/api/public/restaurant`),
    fetch(`${baseUrl}/api/public/spa`),
    fetch(`${baseUrl}/api/public/gallery`),
  ])
  const site = await siteResponse.json()
  const rooms = await roomsResponse.json()
  const restaurant = await restaurantResponse.json()
  const spa = await spaResponse.json()
  const gallery = await galleryResponse.json()
  assert.equal(siteResponse.status, 200)
  assert.ok(site.navigation.some((item) => item.path === '/restaurant'))
  assert.ok(site.navigation.some((item) => item.label === 'Restaurant & Bar'))
  assert.ok(site.sections.includes('Restaurant & Bar'))
  assert.ok(!site.navigation.some((item) => item.path === '/guest-information'))
  assert.ok(site.navigation.some((item) => item.path === '/services'))
  assert.ok(!site.navigation.some((item) => item.label === 'Home'))
  assert.equal(roomsResponse.status, 200)
  assert.equal(rooms.mode, 'preview')
  assert.ok(rooms.rooms.some((room) => room.slug === 'garden-room'))
  assert.equal(restaurantResponse.status, 200)
  assert.equal(restaurant.mode, 'preview')
  assert.equal(restaurant.profile.published, false)
  assert.ok(restaurant.profile.restaurantName)
  assert.ok(restaurant.profile.barName)
  assert.equal(spaResponse.status, 200)
  assert.equal(spa.mode, 'preview')
  assert.equal(spa.profile.published, false)
  assert.ok(spa.profile.wellnessDescription)
  assert.equal(galleryResponse.status, 200)
  assert.equal(gallery.mode, 'preview')
  assert.ok(gallery.items.length >= 6)
  assert.ok(gallery.items.some((item) => item.category === 'dining'))
  assert.ok(gallery.items.every((item) => ['image', 'video'].includes(item.mediaType)))
  assert.ok(gallery.items.every((item) => item.src && item.title && item.altText))
})

test('public guest stories route returns only live verified testimonials or an empty preview', async () => {
  const response = await fetch(`${baseUrl}/api/public/testimonials`)
  assert.equal(response.status, 200)
  assert.deepEqual(await response.json(), { mode: 'preview', testimonials: [] })
})

test('public hotel journal APIs return empty preview data without exposing unconfigured staff routes', async () => {
  const [listResponse, invalidEditionResponse, articleResponse, staffResponse] = await Promise.all([
    fetch(`${baseUrl}/api/public/news`),
    fetch(`${baseUrl}/api/public/news?edition=daily`),
    fetch(`${baseUrl}/api/public/news/not-published`),
    fetch(`${baseUrl}/api/staff/news?hotelId=4a9e3f67-a0d4-4f34-996f-7c74d70514ce`),
  ])
  assert.equal(listResponse.status, 200)
  assert.deepEqual(await listResponse.json(), { mode: 'preview', posts: [] })
  assert.equal(invalidEditionResponse.status, 400)
  assert.equal(articleResponse.status, 404)
  assert.equal(staffResponse.status, 503)
  assert.equal((await staffResponse.json()).error, 'Hotel journal services are not configured.')
  assert.equal(await publishDueNews(), 0)
})

test('guest review and staff moderation routes fail closed when database services are unavailable', async () => {
  const [guestResponse, staffResponse] = await Promise.all([
    fetch(`${baseUrl}/api/guest/reviews`),
    fetch(`${baseUrl}/api/staff/reviews?hotelId=4a9e3f67-a0d4-4f34-996f-7c74d70514ce`),
  ])
  assert.equal(guestResponse.status, 503)
  assert.equal((await guestResponse.json()).error, 'Guest reviews are not configured.')
  assert.equal(staffResponse.status, 503)
  assert.equal((await staffResponse.json()).error, 'Hotel staff services are not configured.')
})

test('services, facilities, careers, and FAQs have dedicated API page routes', async () => {
  const slugs = ['services', 'facilities', 'careers', 'faqs']
  const responses = await Promise.all(slugs.map((slug) => fetch(`${baseUrl}/api/public/${slug}`)))
  const pages = await Promise.all(responses.map((response) => response.json()))
  responses.forEach((response) => assert.equal(response.status, 200))
  pages.forEach((result, index) => {
    assert.equal(result.mode, 'preview')
    assert.equal(result.page.slug, slugs[index])
    assert.ok(result.page.title)
    assert.ok(result.page.intro)
  })
  assert.equal(pages[0].page.eyebrow, 'DISCOVER')
  assert.equal(pages[0].page.heroImage, '/images/services/services-hero.jpg')
  assert.equal(pages[0].page.features.length, 8)
  assert.deepEqual(pages[2].openings, [])
  assert.ok(pages[0].page.features.every((feature) => feature.image && feature.link && feature.action))
  assert.deepEqual(pages[0].page.features.map((feature) => feature.image), [
    '/images/services/restaurant-bar.jpg',
    '/images/services/spa-retreat.jpg',
    '/images/services/fitness-studio.jpg',
    '/images/services/pool-club.jpg',
    '/images/services/concierge.jpg',
    '/images/services/airport-transfer.jpg',
    '/images/services/housekeeping.jpg',
    '/images/services/in-room-dining.jpg',
  ])
  assert.deepEqual(pages[0].page.features.map(({ title, link }) => [title, link]), [
    ['The Restaurant & Bar', '/restaurant'],
    ['Spa Center', '/spa'],
    ['Fitness Center', '/enquiry?topic=fitness'],
    ['The Health Club & Pool', '/enquiry?topic=pool'],
    ['Concierge & Local Guidance', '/enquiry?topic=concierge'],
    ['Airport Transfers', '/enquiry?topic=transfers'],
    ['Housekeeping & In-Room Care', '/enquiry?topic=housekeeping'],
    ['In-Room Dining', '/enquiry?topic=room_service'],
  ])
  assert.deepEqual(pages[0].page.features.slice(4).map((feature) => feature.image), [
    '/images/services/concierge.jpg',
    '/images/services/airport-transfer.jpg',
    '/images/services/housekeeping.jpg',
    '/images/services/in-room-dining.jpg',
  ])
  assert.ok(!pages[0].page.cards.some((card) => card.link === '/guest-information'))
  assert.equal(pages[1].page.cards.length, 20)
  assert.deepEqual(pages[1].page.cards.map(({ title, link }) => [title, link]), [
    ['Airport Transfers', '/enquiry?topic=transfers'],
    ['Guest Parking', '/enquiry?topic=facilities&facility=Parking'],
    ['In-Room Dining', '/enquiry?topic=room_service'],
    ['Swimming Pool & Health Club', '/enquiry?topic=pool'],
    ['Fibre Internet & Wi-Fi', '/enquiry?topic=facilities&facility=Wi-Fi'],
    ['Breakfast', '/enquiry?topic=restaurant'],
    ['Restaurant & Bar', '/restaurant'],
    ['Spa & Wellness', '/spa'],
    ['Fitness & Movement', '/enquiry?topic=fitness'],
    ['Beauty Treatments', '/enquiry?topic=beauty'],
    ['Concierge & Local Guidance', '/enquiry?topic=concierge'],
    ['Housekeeping & In-Room Care', '/enquiry?topic=housekeeping'],
    ['Laundry & Linen', '/enquiry?topic=housekeeping&request=Laundry'],
    ['Rooms & Suites', '/rooms'],
    ['Meetings & Events', '/enquiry?topic=facilities&facility=Meetings%20and%20events'],
    ['Accessibility Arrangements', '/enquiry?topic=facilities&facility=Accessibility'],
    ['Terrace & Outdoor Spaces', '/enquiry?topic=facilities&facility=Outdoor%20spaces'],
    ['Guest Support', '/enquiry?topic=services'],
    ['Luggage Assistance', '/enquiry?topic=services&service=Luggage%20assistance'],
    ['Business Services', '/enquiry?topic=facilities&facility=Business%20services'],
  ])
  assert.ok(pages[1].page.cards.every((card) => card.description.length >= 40))
  assert.equal(pages[2].page.empty.title, 'No open roles right now')
  assert.ok(pages[3].page.faqs.length >= 5)
  assert.equal(pages[3].page.faqCategories.length, 9)
  assert.ok(pages[3].page.faqCategories.every((category) => category.description.length >= 10 && category.items.length >= 4))
  assert.ok(pages[3].page.faqCategories.reduce((total, category) => total + category.items.length, 0) >= 30)
  assert.deepEqual(pages[3].page.faqCategories.map((category) => category.title), [
    'Reservations & payments',
    'Rooms & your stay',
    'Restaurant, bar & dining',
    'Spa, wellness, fitness & pool',
    'Facilities & accessibility',
    'Arrival, transport & Lagos',
    'Guest services & hotel policies',
    'Careers & recruitment',
    'Privacy, digital access & contact',
  ])
  assert.ok(pages[3].page.faqCategories.every((category) => category.items.every((item) => item.question.length >= 8 && item.answer.length >= 20)))
})

test('public career application endpoint requires consent and reports an unconfigured service clearly', async () => {
  const careerSubmission = {
    openingId: '4a62af11-b5ec-4af4-8a2c-fb1d08bc15a1',
    name: 'Candidate Example',
    email: 'candidate@example.com',
    phone: '+2348012345678',
    desiredRole: 'Guest experience',
    yearsExperience: 3,
    education: 'Hospitality certificate',
    skills: ['Guest relations'],
    experienceSummary: 'Several years of relevant guest service experience.',
    coverLetter: 'I would like to bring my guest service experience to your hotel team.',
    consent: false,
  }
  const missingConsent = await fetch(`${baseUrl}/api/public/career-applications`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/pdf', 'X-Career-Submission': JSON.stringify(careerSubmission) },
    body: Buffer.from('%PDF-1.4\n'),
  })

  assert.equal(missingConsent.status, 400)
  assert.match((await missingConsent.json()).error, /consent/i)

  const careerDocuments = new FormData()
  careerDocuments.append('resume', new Blob(['%PDF-1.4\n'], { type: 'application/pdf' }), 'resume.pdf')
  const unconfigured = await fetch(`${baseUrl}/api/public/career-applications`, {
    method: 'POST',
    headers: { 'X-Career-Submission': JSON.stringify({ ...careerSubmission, consent: true }) },
    body: careerDocuments,
  })
  assert.equal(unconfigured.status, 503)
  assert.match((await unconfigured.json()).error, /not configured/i)
})

test('career document parser securely accepts the CV and optional PDF attachments', async () => {
  const form = new FormData()
  form.append('resume', new Blob(['%PDF-1.4\nresume'], { type: 'application/pdf' }), 'resume.pdf')
  form.append('coverLetterDocument', new Blob(['%PDF-1.4\nletter'], { type: 'application/pdf' }), 'cover-letter.pdf')
  form.append('supportingDocuments', new Blob(['%PDF-1.4\ncertificate'], { type: 'application/pdf' }), 'certificate.pdf')
  const encoded = new Response(form)
  const body = Buffer.from(await encoded.arrayBuffer())
  const request = new PassThrough()
  request.headers = { 'content-type': encoded.headers.get('content-type'), 'content-length': String(body.length) }
  const parsed = readCareerFiles(request)
  request.end(body)

  const documents = await parsed
  assert.ok(documents.resume)
  assert.ok(documents.coverLetterDocument)
  assert.equal(documents.supportingDocuments.length, 1)
})

test('career document parser rejects invalid PDFs and more than three supporting documents', async () => {
  async function parseDocuments(attachments) {
    const form = new FormData()
    for (const [field, content, type, filename] of attachments) form.append(field, new Blob([content], { type }), filename)
    const encoded = new Response(form)
    const body = Buffer.from(await encoded.arrayBuffer())
    const request = new PassThrough()
    request.headers = { 'content-type': encoded.headers.get('content-type'), 'content-length': String(body.length) }
    const parsed = readCareerFiles(request)
    request.end(body)
    return parsed
  }

  await assert.rejects(parseDocuments([
    ['resume', 'not a pdf', 'application/pdf', 'resume.pdf'],
  ]), (error) => error.status === 400 && /valid PDF/i.test(error.message))
  await assert.rejects(parseDocuments([
    ['resume', '%PDF-1.4\nresume', 'application/pdf', 'resume.pdf'],
    ['supportingDocuments', '%PDF-1.4\none', 'application/pdf', 'one.pdf'],
    ['supportingDocuments', '%PDF-1.4\ntwo', 'application/pdf', 'two.pdf'],
    ['supportingDocuments', '%PDF-1.4\nthree', 'application/pdf', 'three.pdf'],
    ['supportingDocuments', '%PDF-1.4\nfour', 'application/pdf', 'four.pdf'],
  ]), (error) => error.status === 400 && /too many|no more than/i.test(error.message))
})

test('career matching ranks candidates using declared skills and role fit', () => {
  const opening = {
    title: 'Guest Experience Manager',
    required_skills: ['guest relations', 'team leadership', 'Opera PMS'],
    minimum_experience_years: 3,
  }
  const strongMatch = scoreCareerMatch({
    desired_role: 'Guest Experience Manager',
    skills: ['Guest relations', 'Team leadership', 'Opera PMS'],
    years_experience: 5,
    experience_summary: 'Managed guest experience teams and front desk operations.',
  }, opening)
  const closestMatch = scoreCareerMatch({
    desired_role: 'Kitchen assistant',
    skills: ['Food safety'],
    years_experience: 1,
    experience_summary: 'Supported kitchen preparation and service.',
  }, opening)
  assert.equal(strongMatch.score, 100)
  assert.equal(strongMatch.meetsExperienceMinimum, true)
  assert.ok(strongMatch.score > closestMatch.score)
  assert.equal(closestMatch.meetsExperienceMinimum, false)
})

test('availability validates requested dates and guest count', async () => {
  const arrival = futureDate(8)
  const departure = futureDate(7)
  const validDeparture = futureDate(9)
  const invalidDates = await fetch(`${baseUrl}/api/public/availability?checkIn=${arrival}&checkOut=${departure}&guests=2`)
  const invalidGuests = await fetch(`${baseUrl}/api/public/availability?checkIn=${arrival}&checkOut=${validDeparture}&guests=21`)
  assert.equal(invalidDates.status, 400)
  assert.equal(invalidGuests.status, 400)
})

test('enquiries reject invalid payloads and require configured persistence', async () => {
  const bookingPayload = {
    type: 'booking',
    name: 'Guest Example',
    email: 'guest@example.com',
    phone: '+2348000000000',
    roomSlug: 'garden-room',
    checkIn: futureDate(8),
    checkOut: futureDate(9),
    guests: 2,
    message: '',
    identityDocumentType: 'passport',
    identityDocumentNumber: 'AB123456',
    identityDocumentCountry: 'Nigeria',
    identityDocumentExpiry: futureDate(400),
    nextOfKinName: 'Contact Example',
    nextOfKinRelationship: 'Sibling',
    nextOfKinPhone: '+2348000000000',
    nextOfKinEmail: 'contact@example.com',
    guestAddress: {
      line1: '12 Example Street',
      line2: '',
      city: 'Lagos',
      region: 'Lagos',
      postalCode: '',
      country: 'NG',
    },
    nextOfKinAddress: {
      line1: '14 Example Avenue',
      line2: 'Flat 2',
      city: 'Lagos',
      region: 'Lagos',
      postalCode: '100001',
      country: 'NG',
    },
    guestNationality: 'NG',
    preferredLanguage: 'English',
    arrivalTime: '15:30',
    accessibilityNeeds: 'Step-free access',
    dietaryRequirements: 'Vegetarian',
    guestDataConsent: true,
  }
  const missingIdentityResponse = await fetch(`${baseUrl}/api/public/enquiries`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      ...bookingPayload,
      identityDocumentType: undefined,
    }),
  })
  assert.equal(missingIdentityResponse.status, 400)
  assert.match((await missingIdentityResponse.json()).error, /identification/i)

  const missingConsentResponse = await fetch(`${baseUrl}/api/public/enquiries`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...bookingPayload, guestDataConsent: false }),
  })
  assert.equal(missingConsentResponse.status, 400)
  assert.match((await missingConsentResponse.json()).error, /confirm how your guest information/i)

  const missingAddressResponse = await fetch(`${baseUrl}/api/public/enquiries`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...bookingPayload, guestAddress: undefined }),
  })
  assert.equal(missingAddressResponse.status, 400)
  assert.match((await missingAddressResponse.json()).error, /guest address/i)

  const invalidCountryResponse = await fetch(`${baseUrl}/api/public/enquiries`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      ...bookingPayload,
      nextOfKinAddress: { ...bookingPayload.nextOfKinAddress, country: 'ZZ' },
    }),
  })
  assert.equal(invalidCountryResponse.status, 400)
  assert.match((await invalidCountryResponse.json()).error, /valid country/i)

  const invalidExpiryResponse = await fetch(`${baseUrl}/api/public/enquiries`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...bookingPayload, identityDocumentExpiry: bookingPayload.checkOut }),
  })
  assert.equal(invalidExpiryResponse.status, 400)
  assert.match((await invalidExpiryResponse.json()).error, /valid through your departure/i)

  const validResponse = await fetch(`${baseUrl}/api/public/enquiries`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(bookingPayload),
  })
  assert.equal(validResponse.status, 503)

  const contactResponse = await fetch(`${baseUrl}/api/public/enquiries`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      type: 'contact',
      name: 'Guest Example',
      email: 'guest@example.com',
      phone: '',
      message: 'Please contact me.',
    }),
  })
  assert.equal(contactResponse.status, 503)

})

test('unknown API routes return a JSON 404 response', async () => {
  const response = await fetch(`${baseUrl}/api/not-a-route`)
  assert.equal(response.status, 404)
  assert.deepEqual(await response.json(), { error: 'API route not found.' })
})
