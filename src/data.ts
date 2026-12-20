export type ReservationStatus = 'Confirmed' | 'Pending' | 'Checked in' | 'Checked out' | 'Cancelled' | 'No show'

export type Reservation = {
  id: string
  recordId?: string
  publicEnquiryId?: string
  hotelId?: string
  hotelName?: string
  hotelCity?: string
  hotelCountry?: string
  hotelTimezone?: string
  checkInTime?: string
  checkoutTime?: string
  currency?: string
  guest: string
  initials: string
  room: string
  roomImage?: string
  dates: string
  arrival: string
  departure: string
  amount: number
  source: string
  status: ReservationStatus
  color: string
}

export const initialReservations: Reservation[] = [
  { id: 'VC-2841', guest: 'Amara Okafor', initials: 'AO', room: 'Suite 204', dates: 'Dec 12 — Dec 15', arrival: '2026-12-12', departure: '2026-12-15', amount: 1240, source: 'Direct', status: 'Confirmed', color: 'plum' },
  { id: 'VC-2840', guest: 'Oliver James', initials: 'OJ', room: 'Garden 108', dates: 'Dec 12 — Dec 14', arrival: '2026-12-12', departure: '2026-12-14', amount: 680, source: 'Booking.com', status: 'Pending', color: 'blue' },
  { id: 'VC-2839', guest: 'Zainab Bello', initials: 'ZB', room: 'Terrace 301', dates: 'Dec 11 — Dec 16', arrival: '2026-12-11', departure: '2026-12-16', amount: 2150, source: 'Airbnb', status: 'Checked in', color: 'green' },
  { id: 'VC-2838', guest: 'Theodore Clark', initials: 'TC', room: 'Garden 105', dates: 'Dec 11 — Dec 13', arrival: '2026-12-11', departure: '2026-12-13', amount: 540, source: 'Direct', status: 'Checked in', color: 'amber' },
  { id: 'VC-2837', guest: 'Chiamaka Eze', initials: 'CE', room: 'Suite 201', dates: 'Dec 10 — Dec 14', arrival: '2026-12-10', departure: '2026-12-14', amount: 1680, source: 'Instagram', status: 'Checked out', color: 'rose' },
]

export const revenueData = [
  { day: 'Mon', current: 1680, previous: 1220 },
  { day: 'Tue', current: 2240, previous: 1690 },
  { day: 'Wed', current: 1870, previous: 1940 },
  { day: 'Thu', current: 2890, previous: 2010 },
  { day: 'Fri', current: 2420, previous: 2180 },
  { day: 'Sat', current: 3410, previous: 2470 },
  { day: 'Sun', current: 2780, previous: 1930 },
]

export const channelData = [
  { name: 'Direct', value: 42, fill: '#174d43' },
  { name: 'Booking.com', value: 27, fill: '#bd8b52' },
  { name: 'Airbnb', value: 18, fill: '#b76f61' },
  { name: 'Other', value: 13, fill: '#c9c4b8' },
]

export const navigation = [
  { label: 'Overview', icon: 'overview' },
  { label: 'Department dashboard', icon: 'overview' },
  { label: 'Tasks', icon: 'briefcase' },
  { label: 'Departments', icon: 'building' },
  { label: 'Reservations', icon: 'calendar' },
  { label: 'Rooms & rates', icon: 'bed' },
  { label: 'Guest experience', icon: 'sparkles' },
  { label: 'Guest messages', icon: 'message' },
  { label: 'CRM & pipeline', icon: 'users' },
  { label: 'People & HR', icon: 'briefcase' },
  { label: 'Finance', icon: 'wallet' },
  { label: 'Channels', icon: 'share' },
  { label: 'Reports', icon: 'chart' },
]
