import { useEffect, useId, useMemo, useRef, useState, type FormEvent, type MouseEvent, type ReactNode, type UIEvent } from 'react'
import {
  ArrowDownLeft, ArrowRight, ArrowUpRight, Bath, Bell, BedDouble, BriefcaseBusiness, CarFront, Eye, EyeOff,
  CalendarDays, Check, ChevronDown, ChevronLeft, ChevronRight, CircleHelp, ClipboardList, Clock3, Coffee, CreditCard,
  Building2, Ellipsis, ExternalLink, Facebook, FileBarChart, Filter, Globe2, Headphones, House,
  Instagram, Images, LayoutDashboard, Linkedin, LogOut, Mail, MapPin, Menu, MessageCircle, Newspaper, ParkingCircle, PhoneCall, Plus, Search, Settings2, Shirt,
  Share2, ShieldCheck, Sparkles, Star, Sun, Moon, Users, WalletCards, X, Youtube, Printer, Pause, Play,
} from 'lucide-react'
import {
  Area, AreaChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer,
  Tooltip, XAxis, YAxis,
} from 'recharts'
import type { Session } from '@supabase/supabase-js'
import { channelData, initialReservations, navigation, revenueData, type Reservation, type ReservationStatus } from './data'
import { guestCheckoutPassed, guestServiceWindowOpen, isValidDateInput, nextDateInputValue } from './lib/bookingRules'
import { countries, countryNameForCode } from './lib/countries'
import { isSupabaseConfigured, supabase } from './lib/supabase'
import { DepartmentDashboard } from './components/DepartmentDashboard'
import { FrontDeskDashboard } from './components/FrontDeskDashboard'
import { ReservationCalendar } from './components/ReservationCalendar'
import { SpaWellnessDashboard, type SpaAppointment, type SpaTreatment } from './components/SpaWellnessDashboard'
import { departmentDashboardProfiles } from './data/departmentDashboards'
import { fallbackRoomGallery, roomPhotoGalleries } from './data/roomGalleries'
import { HotelLocationsMap, type HotelLocation } from './components/HotelLocationsMap'
import { GuestChat } from './components/GuestChat'
import { GuestModulePage, guestPortalModules, type GuestPortalPage, type GuestRequest } from './components/GuestPortalModules'
import { RequestRoutingSettings } from './components/RequestRoutingSettings'
import { StaffRequestBoard } from './components/StaffRequestBoard'

type IconName = typeof navigation[number]['icon']
type Modal = 'reservation' | 'help' | null
type AuthPortal = 'staff' | 'guest'
type DemoAccessProfile = {
  id: string
  name: string
  email: string
  portal: AuthPortal
  access: DepartmentAccess | null
  initialPage: string
}
type RoomOption = { id: string; label: string; baseRate: number }
type ActionRequest = { title: string; detail: string; nextStep: string }
type PublicRoom = { id?: string; slug: string; name: string; detail: string; price: string; image: string; description: string; features: string[]; imagePaths?: string[]; checkInDetails?: string; checkOutDetails?: string; arrivalInstructions?: string; petPolicy?: string; childrenPolicy?: string; maxGuests: number; baseRate: number }
type RestaurantProfile = { restaurantName: string; restaurantDescription: string; restaurantHours: string[]; dressCode: string; terraceDetails: string; barName: string; barDescription: string; barHours: string[]; barHighlights: string[]; imagePaths: string[]; published: boolean }
type SpaProfile = { spaDescription: string; spaHours: string[]; beautyDescription: string; beautyHours: string[]; fitnessDescription: string; fitnessHours: string[]; wellnessDescription: string; wellnessHours: string[]; poolDescription: string; poolHours: string[]; etiquette: string[]; imagePaths: string[]; published: boolean }
type GalleryItem = { id: string; src: string; mediaType: 'image' | 'video'; category: string; title: string; caption: string; altText: string; published: boolean }
type PublicAvailability = { mode: 'live' | 'preview' | 'offline'; liveAvailability: boolean; rooms: { slug: string; availableRooms: number; available: boolean }[] }
type DepartmentAccess = { access_level: 'general_manager' | 'managing_director' | 'department_manager' | 'subsection_manager' | 'department_staff'; department: string | null; subsection: string | null; permissions: string[] }
type HotelDepartment = { code: string; name: string; description: string; sort_order: number }
type HotelDepartmentSection = { department_code: string; code: string; name: string }
type ManagedMember = { user_id: string; department: string | null; subsection: string | null; access_level: DepartmentAccess['access_level']; permissions: string[]; display_name: string }
type RoomCategory = { id: string; name: string; description: string; maxGuests: number; baseRate: number; currency: string; amenities: string[]; imagePaths: string[]; checkInDetails: string; checkOutDetails: string; arrivalInstructions: string; petPolicy: string; childrenPolicy: string; active: boolean; units: number; available: number; occupied: number }
type NewRoomInventory = { name: string; description: string; maxGuests: number; baseRate: number; currency: string; amenities: string[]; imagePaths: string[]; checkInDetails: string; checkOutDetails: string; arrivalInstructions: string; petPolicy: string; childrenPolicy: string; roomNumbers?: string[] }
type GuestReviewReceipt = { id: string; reservation_id: string; status: 'pending' | 'published' | 'rejected' }
type GuestReview = GuestReviewReceipt & { rating: number; title: string | null; body: string; display_name: string | null; created_at: string }
type PublicTestimonial = Pick<GuestReview, 'id' | 'rating' | 'title' | 'body' | 'display_name' | 'created_at'>
type HotelNewsPost = { id: string; hotel_id: string; title: string; slug: string; edition: 'weekly' | 'monthly' | 'yearly'; category: string; excerpt: string; body: string; cover_image: string; status: 'draft' | 'pending_approval' | 'scheduled' | 'published' | 'rejected' | 'archived'; publish_at: string | null; published_at: string | null; created_by: string; created_at: string; updated_at: string }
type AddressField = 'line1' | 'line2' | 'city' | 'region' | 'postal_code' | 'country'
type AddressFields<Prefix extends string> = { [Field in AddressField as `${Prefix}_${Field}`]: string | null }
type BookingPreferences = { guest_nationality: string | null; preferred_language: string | null; arrival_time: string | null; accessibility_needs: string | null; dietary_requirements: string | null }
type BookingEnquiry = { id: string; guest_name: string; guest_email: string; guest_phone: string | null; requested_room_type: string | null; check_in: string; check_out: string; adults: number; children: number; requested_rooms: number; message: string; status: string; created_at: string; identity_document_type: string | null; identity_document_number_masked: string; identity_document_country: string | null; identity_document_expiry: string | null; next_of_kin_name: string | null; next_of_kin_relationship: string | null; next_of_kin_phone: string | null; next_of_kin_email: string | null } & BookingPreferences & AddressFields<'guest_address'> & AddressFields<'next_of_kin_address'>
type GeneralContactEnquiry = { id: string; guest_name: string; guest_email: string; guest_phone: string | null; message: string; status: string; created_at: string }
type DepartmentPublicEnquiry = GeneralContactEnquiry & { category: string }
type GuestIdentitySummary = { reservation_id: string; document_type: string | null; document_number_masked: string; document_country: string | null; document_expiry: string | null; next_of_kin_name: string | null; next_of_kin_relationship: string | null; next_of_kin_phone: string | null; next_of_kin_email: string | null } & BookingPreferences & AddressFields<'guest_address'> & AddressFields<'next_of_kin_address'>
type StaffAccountRequest = { id: string; display_name: string; email: string; phone: string; requested_department: string; preferred_position: string; experience_summary: string; status: string; notification_status: string; created_at: string }
type CareerOpening = { id: string; title: string; location: string; employment_type: string; description: string; required_skills?: string[]; minimum_experience_years?: number; active: boolean }
type CareerApplication = { id: string; opening_id: string | null; candidate_type: 'application' | 'introduction'; applicant_name: string; email: string; phone: string; desired_role: string; candidate_location: string; years_experience: number; education: string; skills: string[]; experience_summary: string; cover_letter: string; availability_date: string | null; resumeUrl: string | null; coverLetterDocumentUrl: string | null; supportingDocumentUrls: string[]; status: 'new' | 'reviewing' | 'declined' | 'closed'; created_at: string; hotel_career_openings?: { title: string } | null }
type CareerMatchAlert = { openingId: string; openingTitle: string; candidates: { id: string; name: string; desiredRole: string; skills: string[]; yearsExperience: number; resumeUrl: string | null; score: number; matchedSkills: string[]; meetsExperienceMinimum: boolean }[] }
type StaffTask = { id: string; hotel_id: string; department: string; subsection: string | null; title: string; description: string; assigned_to: string; assigned_by: string; due_at: string | null; priority: 'low' | 'normal' | 'high' | 'urgent'; status: 'assigned' | 'acknowledged' | 'completed' | 'verified' | 'cancelled'; created_at: string; completed_at: string | null }
type TaskAssignee = { userId: string; displayName: string; department: string; subsection: string | null; accessLevel: DepartmentAccess['access_level'] }
type PublicEditorialPage = {
  slug: string
  eyebrow: string
  title: string
  accent: string
  intro: string
  heroImage?: string
  features?: ServicePageFeature[]
  sections: { title: string; body: string }[]
  cards: { title: string; description: string; link: string; action: string }[]
  faqs?: { question: string; answer: string }[]
  faqCategories?: FaqCategory[]
  empty?: { title: string; description: string }
  published?: boolean
  openings?: CareerOpening[]
}
type FaqCategory = { title: string; description: string; items: { question: string; answer: string }[] }
type ServicePageFeature = { eyebrow: string; title: string; description: string; image: string; link: string; action: string }
type ServicePageContent = Pick<PublicEditorialPage, 'eyebrow' | 'title' | 'accent' | 'intro'> & { heroImage: string; features: ServicePageFeature[]; active: boolean }

function isFaqCategory(value: unknown): value is FaqCategory {
  if (!value || typeof value !== 'object') return false
  const category = value as Record<string, unknown>
  return typeof category.title === 'string'
    && typeof category.description === 'string'
    && Array.isArray(category.items)
    && category.items.every((item) => item && typeof item === 'object'
      && typeof (item as Record<string, unknown>).question === 'string'
      && typeof (item as Record<string, unknown>).answer === 'string')
}

function isServicePageFeature(value: unknown): value is ServicePageFeature {
  if (!value || typeof value !== 'object') return false
  const feature = value as Record<string, unknown>
  return ['eyebrow', 'title', 'description', 'image', 'link', 'action'].every((field) => typeof feature[field] === 'string')
}

const previewPublicRooms: PublicRoom[] = [
  { slug: 'garden-room', name: 'The Garden Room', detail: 'A softer landing · 2 guests · 34 m²', price: 'From ₦185,000 / night', image: 'public-room-one', description: 'A calm, light-filled retreat with considered details and a private view of the garden.', features: ['34 m²', 'Up to 2 guests', 'King bed', 'Garden view'], maxGuests: 2, baseRate: 185000 },
  { slug: 'terrace-suite', name: 'The Terrace Suite', detail: 'Room to linger · 2 guests · 58 m²', price: 'From ₦320,000 / night', image: 'public-room-two', description: 'A generous suite with a private terrace, made for slow mornings and unhurried evenings.', features: ['58 m²', 'Up to 2 guests', 'King bed', 'Private terrace'], maxGuests: 2, baseRate: 320000 },
  { slug: 'velvet-residence', name: 'The Velvet Residence', detail: 'A world of your own · 4 guests · 92 m²', price: 'From ₦540,000 / night', image: 'public-room-three', description: 'A spacious private residence with room to gather, unwind, and make the stay your own.', features: ['92 m²', 'Up to 4 guests', 'Two bedrooms', 'Separate living area'], maxGuests: 4, baseRate: 540000 },
]

const previewRestaurantProfile: RestaurantProfile = {
  restaurantName: 'The Restaurant',
  restaurantDescription: 'Restaurant details and menus are awaiting confirmation by the hotel.',
  restaurantHours: [],
  dressCode: 'Please contact the hotel to confirm current dress guidance.',
  terraceDetails: 'Terrace access and service details are awaiting confirmation by the hotel.',
  barName: 'The Bar',
  barDescription: 'Bar details and offerings are awaiting confirmation by the hotel.',
  barHours: [],
  barHighlights: [],
  imagePaths: [],
  published: false,
}

type DiningEditorAccess = { restaurant: boolean; bar: boolean; canPublish: boolean }
type SpaEditorAccess = { spa: boolean; beauty: boolean; fitness: boolean; wellness: boolean; etiquette: boolean; images: boolean; canPublish: boolean }

const previewSpaProfile: SpaProfile = {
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
const previewServicePage: ServicePageContent = {
  eyebrow: 'DISCOVER',
  title: 'Our Services',
  accent: 'Services',
  intro: 'Thoughtful services, shaped around the way you like to stay.',
  heroImage: '/images/services/services-hero.jpg',
  active: false,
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
}
const previewFacilityCards: PublicEditorialPage['cards'] = [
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
]
const legacyServiceFeatureImages = [
  '/images/rooms/service-breakfast.jpg',
  'https://images.unsplash.com/photo-1540555700478-4be289fbecef?auto=format&fit=crop&w=1800&q=85',
  'https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b?auto=format&fit=crop&w=1400&q=85',
  'https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=1400&q=85',
]

function requestAction(title: string, detail: string, nextStep: string) {
  window.dispatchEvent(new CustomEvent<ActionRequest>('vc:action', { detail: { title, detail, nextStep } }))
}

function exportCsv(filename: string, rows: string[][]) {
  const contents = rows.map((row) => row.map((field) => `"${field.replaceAll('"', '""')}"`).join(',')).join('\r\n')
  const blob = new Blob([contents], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function dateInputValue(daysFromToday = 0) {
  const date = new Date()
  date.setDate(date.getDate() + daysFromToday)
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

function formatGuestAddress(fields: (string | null | undefined)[]) {
  const parts = fields.filter((part): part is string => Boolean(part?.trim()))
  const country = countryNameForCode(parts.at(-1))
  if (country) parts[parts.length - 1] = country
  return parts.join(', ') || 'Not provided'
}

const iconMap = {
  overview: LayoutDashboard,
  calendar: CalendarDays,
  bed: BedDouble,
  sparkles: Sparkles,
  message: MessageCircle,
  users: Users,
  briefcase: BriefcaseBusiness,
  wallet: WalletCards,
  share: Share2,
  chart: FileBarChart,
  building: Building2,
} satisfies Record<IconName, typeof LayoutDashboard>

const statusClass: Record<ReservationStatus, string> = {
  Confirmed: 'confirmed',
  Pending: 'pending',
  'Checked in': 'checked-in',
  'Checked out': 'checked-out',
  Cancelled: 'cancelled',
  'No show': 'no-show',
}
const reservationStatusLabel: Record<string, ReservationStatus> = {
  pending: 'Pending',
  confirmed: 'Confirmed',
  checked_in: 'Checked in',
  checked_out: 'Checked out',
  cancelled: 'Cancelled',
  no_show: 'No show',
}

function readDemoReservations(): Reservation[] {
  const saved = window.localStorage.getItem('velvet-compass-demo-reservations')
  if (!saved) return initialReservations
  const parsed: unknown = JSON.parse(saved)
  return Array.isArray(parsed) ? parsed as Reservation[] : initialReservations
}

const demoAccessProfiles: DemoAccessProfile[] = [
  {
    id: 'guest',
    name: 'Guest',
    email: 'guest@demo.velvetcompass.local',
    portal: 'guest',
    access: null,
    initialPage: 'Overview',
  },
  {
    id: 'general-manager',
    name: 'General Manager',
    email: 'general.manager@demo.velvetcompass.local',
    portal: 'staff',
    access: { access_level: 'general_manager', department: null, subsection: null, permissions: [] },
    initialPage: 'Overview',
  },
  {
    id: 'managing-director',
    name: 'Managing Director',
    email: 'managing.director@demo.velvetcompass.local',
    portal: 'staff',
    access: { access_level: 'managing_director', department: null, subsection: null, permissions: [] },
    initialPage: 'Overview',
  },
  ...Object.entries(departmentDashboardProfiles).map(([department, profile]) => ({
    id: department,
    name: `${profile.department} Manager`,
    email: `${department.replaceAll('_', '.')}@demo.velvetcompass.local`,
    portal: 'staff' as const,
    access: { access_level: 'department_manager' as const, department, subsection: null, permissions: [] },
    initialPage: 'Department dashboard',
  })),
  {
    id: 'spa-wellness',
    name: 'Spa & Wellness Manager',
    email: 'spa.wellness@demo.velvetcompass.local',
    portal: 'staff',
    access: { access_level: 'department_manager', department: 'spa_wellness', subsection: null, permissions: ['spa.dashboard.view'] },
    initialPage: 'Department dashboard',
  },
]

function createDemoGuestStay(): Reservation {
  const arrival = new Date()
  arrival.setDate(arrival.getDate() - 1)
  const departure = new Date()
  departure.setDate(departure.getDate() + 2)
  const asDateInput = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
  const arrivalDate = asDateInput(arrival)
  const departureDate = asDateInput(departure)
  const formatDate = (date: Date) => date.toLocaleDateString('en', { month: 'short', day: 'numeric' })

  return {
    id: 'VC-DEMO-01',
    recordId: 'demo-active-stay',
    hotelId: 'demo-hotel',
    hotelName: 'The Velvet House',
    hotelCity: 'Lagos',
    hotelCountry: 'Nigeria',
    hotelTimezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    checkoutTime: '11:00:00',
    currency: 'NGN',
    guest: 'Amara Okafor',
    initials: 'AO',
    room: 'Garden Room 108',
    dates: `${formatDate(arrival)} — ${formatDate(departure)}`,
    arrival: arrivalDate,
    departure: departureDate,
    amount: 370000,
    source: 'Direct',
    status: 'Checked in',
    color: 'green',
  }
}

function App() {
  useEffect(() => {
    const preloader = document.getElementById('app-preloader')
    if (!preloader) return
    const frame = window.requestAnimationFrame(() => {
      preloader.classList.add('app-preloader-hidden')
      preloader.setAttribute('aria-hidden', 'true')
    })
    const timeout = window.setTimeout(() => preloader.remove(), 500)
    return () => {
      window.cancelAnimationFrame(frame)
      window.clearTimeout(timeout)
    }
  }, [])

  const [activePage, setActivePage] = useState('Overview')
  const [publicSite, setPublicSite] = useState(() => !/^\/guest(?:\/|$)/.test(window.location.pathname))
  const [authPortal, setAuthPortal] = useState<AuthPortal | null>(() => /^\/guest(?:\/|$)/.test(window.location.pathname) ? 'guest' : null)
  const [demoProfile, setDemoProfile] = useState<DemoAccessProfile | null>(null)
  const [guestMode, setGuestMode] = useState(false)
  const [guestReservations, setGuestReservations] = useState<Reservation[]>([])
  const [mobileMenu, setMobileMenu] = useState(false)
  const [query, setQuery] = useState('')
  const [modal, setModal] = useState<Modal>(null)
  const [actionRequest, setActionRequest] = useState<ActionRequest | null>(null)
  const [notificationOpen, setNotificationOpen] = useState(false)
  const [session, setSession] = useState<Session | null>(null)
  const [authReady, setAuthReady] = useState(!isSupabaseConfigured)
  const [authTransition, setAuthTransition] = useState(false)
  const [workspaceLoading, setWorkspaceLoading] = useState(isSupabaseConfigured)
  const [staffOnboardingStatus, setStaffOnboardingStatus] = useState<'required' | 'awaiting_referee' | 'complete' | null>(null)
  const [activeHotelId, setActiveHotelId] = useState<string | null>(null)
  const [hotelName, setHotelName] = useState('The Velvet House')
  const [hotelTimezone, setHotelTimezone] = useState(Intl.DateTimeFormat().resolvedOptions().timeZone)
  const [roomOptions, setRoomOptions] = useState<RoomOption[]>([])
  const [roomCategories, setRoomCategories] = useState<RoomCategory[]>([])
  const [departmentAccess, setDepartmentAccess] = useState<DepartmentAccess | null>(null)
  const [bookingEnquiries, setBookingEnquiries] = useState<BookingEnquiry[]>([])
  const [contactEnquiries, setContactEnquiries] = useState<GeneralContactEnquiry[]>([])
  const [departmentEnquiries, setDepartmentEnquiries] = useState<DepartmentPublicEnquiry[]>([])
  const [guestIdentitySummaries, setGuestIdentitySummaries] = useState<GuestIdentitySummary[]>([])
  const [spaTreatments, setSpaTreatments] = useState<SpaTreatment[]>([])
  const [spaAppointments, setSpaAppointments] = useState<SpaAppointment[]>([])
  const [spaDashboardLoading, setSpaDashboardLoading] = useState(false)
  const [spaDashboardError, setSpaDashboardError] = useState('')
  const [savingRoomInventory, setSavingRoomInventory] = useState(false)
  const [roomInventoryError, setRoomInventoryError] = useState('')
  const [restaurantSetupOpen, setRestaurantSetupOpen] = useState(false)
  const [spaSetupOpen, setSpaSetupOpen] = useState(false)
  const [servicesSetupOpen, setServicesSetupOpen] = useState(false)
  const [faqSetupOpen, setFaqSetupOpen] = useState(false)
  const [newsSetupOpen, setNewsSetupOpen] = useState(false)
  const [gallerySetupOpen, setGallerySetupOpen] = useState(false)
  const [gallerySetupSection, setGallerySetupSection] = useState<'image' | 'video'>('image')
  const [dataError, setDataError] = useState('')
  const [savingReservation, setSavingReservation] = useState(false)
  const [reservationActionId, setReservationActionId] = useState('')
  const [reservationActionError, setReservationActionError] = useState('')
  const [confirmationEmailStatuses, setConfirmationEmailStatuses] = useState<Record<string, 'sent' | 'failed' | 'pending'>>({})
  const [reservations, setReservations] = useState<Reservation[]>(() => {
    try {
      return readDemoReservations()
    } catch {
      return initialReservations
    }
  })
  const demoMode = demoProfile !== null

  function enterDemoProfile(profile: DemoAccessProfile) {
    setDemoProfile(profile)
    setAuthPortal(profile.portal)
    setPublicSite(false)
    setGuestMode(profile.portal === 'guest')
    setGuestReservations(profile.portal === 'guest' ? [createDemoGuestStay()] : [])
    setActiveHotelId(null)
    setHotelName('The Velvet House')
    setHotelTimezone(Intl.DateTimeFormat().resolvedOptions().timeZone)
    setDepartmentAccess(profile.access)
    setStaffOnboardingStatus('complete')
    setActivePage(profile.initialPage)
    setWorkspaceLoading(false)
    setDataError('')
    setMobileMenu(false)
    if (profile.id === 'spa-wellness') {
      setSpaTreatments([
        { id: 'demo-treatment-1', name: 'Velvet Signature Massage', category: 'Massage', duration_minutes: 60, base_price: 85000, currency: 'NGN' },
        { id: 'demo-treatment-2', name: 'Restorative Facial', category: 'Beauty', duration_minutes: 45, base_price: 65000, currency: 'NGN' },
        { id: 'demo-treatment-3', name: 'Aromatic Body Ritual', category: 'Wellness', duration_minutes: 75, base_price: 110000, currency: 'NGN' },
      ])
      setSpaAppointments([{
        id: 'demo-appointment-1',
        guest_name: 'Amara Okafor',
        treatment_name: 'Velvet Signature Massage',
        scheduled_start: new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString(),
        duration_minutes: 60,
        status: 'confirmed',
      }])
    } else {
      setSpaTreatments([])
      setSpaAppointments([])
    }
  }

  function exitDemoProfile() {
    setDemoProfile(null)
    setDepartmentAccess(null)
    setActiveHotelId(null)
    setGuestMode(false)
    setGuestReservations([])
    setAuthPortal('staff')
    setPublicSite(false)
    setActivePage('Overview')
  }

  useEffect(() => {
    function handleNavigation(event: Event) {
      const page = (event as CustomEvent<string>).detail
      if (navigation.some((item) => item.label === page) || page === 'Settings') setActivePage(page)
    }
    document.addEventListener('navigate', handleNavigation)
    function handleAction(event: Event) {
      setActionRequest((event as CustomEvent<ActionRequest>).detail)
    }
    window.addEventListener('vc:action', handleAction)
    function handleOpenSite() {
      setPublicSite(true)
    }
    document.addEventListener('open-public-site', handleOpenSite)
    return () => {
      document.removeEventListener('navigate', handleNavigation)
      window.removeEventListener('vc:action', handleAction)
      document.removeEventListener('open-public-site', handleOpenSite)
    }
  }, [])

  useEffect(() => {
    if (!supabase) return
    let active = true
    let authTransitionTimeout: number | undefined
    supabase.auth.getSession().then(({ data, error }) => {
      if (!active) return
      if (error) setDataError(`Could not restore your session: ${error.message}`)
      setSession(data.session)
      setAuthReady(true)
    }).catch((error: unknown) => {
      if (!active) return
      setDataError(`Could not restore your session: ${error instanceof Error ? error.message : 'Unexpected error'}`)
      setAuthReady(true)
    })
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (authTransitionTimeout !== undefined) {
        window.clearTimeout(authTransitionTimeout)
        authTransitionTimeout = undefined
      }
      if (event === 'SIGNED_IN' && nextSession) {
        setAuthTransition(true)
        setAuthReady(true)
        const duration = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 80 : 760
        authTransitionTimeout = window.setTimeout(() => {
          setSession(nextSession)
          setAuthTransition(false)
          authTransitionTimeout = undefined
        }, duration)
        return
      }
      setAuthTransition(false)
      setSession(nextSession)
      setAuthReady(true)
      if (!nextSession) {
        setActiveHotelId(null)
        setRoomOptions([])
        setRoomCategories([])
        setDepartmentAccess(null)
        setStaffOnboardingStatus(null)
        setBookingEnquiries([])
        setContactEnquiries([])
        setDepartmentEnquiries([])
        setGuestIdentitySummaries([])
        setSpaTreatments([])
        setSpaAppointments([])
        setSpaDashboardError('')
      }
    })
    return () => {
      active = false
      if (authTransitionTimeout !== undefined) window.clearTimeout(authTransitionTimeout)
      subscription.unsubscribe()
    }
  }, [])

  useEffect(() => {
    if (!supabase || !session || publicSite || !authPortal) return
    let active = true
    let loadingSpaDashboard = false
    setWorkspaceLoading(true)
    setDataError('')
    async function loadWorkspace() {
      try {
        if (authPortal === 'guest') {
          const { error: claimError } = await supabase!.rpc('claim_guest_reservations')
          if (claimError) throw claimError
          const staysResponse = await fetch('/api/guest/stays', {
            headers: { Authorization: `Bearer ${session!.access_token}` },
          })
          const staysResult = await staysResponse.json() as { stays?: Array<{
            id: string
            recordId: string
            hotelId: string
            hotelName: string
            hotelCity: string | null
            hotelCountry: string | null
            hotelTimezone: string
            checkoutTime: string
            guest: string
            room: string
            roomImage: string | null
            arrival: string
            departure: string
            amount: number
            currency: string
            source: string
            status: string
          }>; error?: string }
          if (!staysResponse.ok || !Array.isArray(staysResult.stays)) {
            throw new Error(staysResult.error || 'Could not load your hotel stays.')
          }
          if (active) {
            setGuestReservations(staysResult.stays.map((stay) => ({
              ...stay,
              roomImage: stay.roomImage ?? undefined,
              hotelTimezone: stay.hotelTimezone,
              checkoutTime: stay.checkoutTime,
              hotelCity: stay.hotelCity ?? undefined,
              hotelCountry: stay.hotelCountry ?? undefined,
              dates: `${new Date(`${stay.arrival}T12:00:00`).toLocaleDateString('en', { month: 'short', day: 'numeric' })} — ${new Date(`${stay.departure}T12:00:00`).toLocaleDateString('en', { month: 'short', day: 'numeric' })}`,
              initials: stay.guest.split(/\s+/).slice(0, 2).map((part: string) => part[0]?.toUpperCase() ?? '').join(''),
              status: reservationStatusLabel[stay.status] ?? 'Pending',
              color: 'green',
            })))
            setGuestMode(true)
            setWorkspaceLoading(false)
          }
          return
        }
        const { data: memberships, error: membershipError } = await supabase!
          .from('hotel_members')
          .select('hotel_id, access_level, department, subsection, permissions, hotels(name, timezone)')
          .eq('user_id', session!.user.id)
          .eq('active', true)
          .limit(1)
        if (membershipError) throw membershipError
        const membership = memberships?.[0] as ({ hotel_id: string; access_level: DepartmentAccess['access_level']; department: string | null; subsection: string | null; permissions: string[]; hotels: { name: string; timezone: string }[] | null }) | undefined
        if (!membership) {
          if (active) {
            setGuestMode(false)
            setActiveHotelId(null)
            setDepartmentAccess(null)
            setDataError('No hotel workspace or reservation is linked to this account yet. Ask the hotel to invite you or associate your reservation with this email.')
            setWorkspaceLoading(false)
          }
          return
        }
        const isGeneralManager = membership.access_level === 'general_manager'
        const isManagingDirector = membership.access_level === 'managing_director'
        const isSpaDepartment = membership.department === 'spa_wellness'
        const { data: onboarding, error: onboardingError } = await supabase!
          .from('employee_onboarding')
          .select('status')
          .eq('hotel_id', membership.hotel_id)
          .eq('employee_id', session!.user.id)
          .maybeSingle()
        if (onboardingError) throw onboardingError
        const onboardingStatus = onboarding?.status === 'complete'
          ? 'complete'
          : onboarding ? 'awaiting_referee' : 'required'
        if (active && onboardingStatus !== 'complete') {
          setGuestMode(false)
          setActiveHotelId(membership.hotel_id)
          setHotelName(membership.hotels?.[0]?.name ?? 'Your hotel')
          setHotelTimezone(membership.hotels?.[0]?.timezone ?? Intl.DateTimeFormat().resolvedOptions().timeZone)
          setDepartmentAccess({
            access_level: membership.access_level,
            department: membership.department,
            subsection: membership.subsection,
            permissions: membership.permissions ?? [],
          })
          setStaffOnboardingStatus(onboardingStatus)
          setWorkspaceLoading(false)
          return
        }
        let liveBookings: Reservation[] = []
        let liveRoomOptions: RoomOption[] = []
        let liveRoomCategories: RoomCategory[] = []
        let liveBookingEnquiries: BookingEnquiry[] = []
        let liveContactEnquiries: GeneralContactEnquiry[] = []
        let liveDepartmentEnquiries: DepartmentPublicEnquiry[] = []
        let liveGuestIdentitySummaries: GuestIdentitySummary[] = []
        let liveSpaTreatments: SpaTreatment[] = []
        let liveSpaAppointments: SpaAppointment[] = []
        let roomNames = new Map<string, string>()

        const canViewBookingEnquiries = isGeneralManager || isManagingDirector
          || (membership.department === 'guest_services' && (
            membership.access_level === 'department_manager'
            || (membership.permissions ?? []).includes('reservations.view')
            || (membership.permissions ?? []).includes('reservations.manage')
          ))
        const canViewDepartmentEnquiries = membership.access_level === 'department_manager'
          || (membership.permissions ?? []).includes('enquiries.view')
          || (membership.department === 'guest_services' && (
            (membership.permissions ?? []).includes('reservations.view')
            || (membership.permissions ?? []).includes('reservations.manage')
          ))
        if (membership.department && canViewDepartmentEnquiries) {
          const departmentEnquiryResponse = await fetch(`/api/staff/department-enquiries?hotelId=${encodeURIComponent(membership.hotel_id)}`, {
            headers: { Authorization: `Bearer ${session!.access_token}` },
          })
          const departmentEnquiryResult = await departmentEnquiryResponse.json() as { enquiries?: DepartmentPublicEnquiry[]; error?: string }
          if (!departmentEnquiryResponse.ok) throw new Error(departmentEnquiryResult.error || 'Could not load department enquiries.')
          liveDepartmentEnquiries = departmentEnquiryResult.enquiries ?? []
        }
        if (canViewBookingEnquiries) {
          const enquiryResponse = await fetch(`/api/staff/enquiries?hotelId=${encodeURIComponent(membership.hotel_id)}`, {
            headers: { Authorization: `Bearer ${session!.access_token}` },
          })
          const enquiryResult = await enquiryResponse.json() as { enquiries?: BookingEnquiry[]; contactEnquiries?: GeneralContactEnquiry[]; error?: string }
          if (!enquiryResponse.ok) throw new Error(enquiryResult.error || 'Could not load booking enquiries.')
          liveBookingEnquiries = enquiryResult.enquiries ?? []
          liveContactEnquiries = enquiryResult.contactEnquiries ?? []
          const identityResponse = await fetch(`/api/staff/guest-identities?hotelId=${encodeURIComponent(membership.hotel_id)}`, {
            headers: { Authorization: `Bearer ${session!.access_token}` },
          })
          const identityResult = await identityResponse.json() as { identities?: GuestIdentitySummary[]; error?: string }
          if (!identityResponse.ok) throw new Error(identityResult.error || 'Could not load reservation identity summaries.')
          liveGuestIdentitySummaries = identityResult.identities ?? []
        }

        if (isGeneralManager) {
          const [{ data: bookingRows, error: bookingError }, { data: roomRows, error: roomError }, { data: typeRows, error: typeError }] = await Promise.all([
            supabase!.from('reservations').select('*').eq('hotel_id', membership.hotel_id).order('check_in', { ascending: true }),
            supabase!.from('rooms').select('id, room_number, room_type_id, status').eq('hotel_id', membership.hotel_id),
            supabase!.from('room_types').select('id, name, description, max_guests, base_rate, currency, amenities, image_paths, check_in_details, check_out_details, arrival_instructions, pet_policy, children_policy, active').eq('hotel_id', membership.hotel_id).order('base_rate'),
          ])
          if (bookingError) throw bookingError
          if (roomError) throw roomError
          if (typeError) throw typeError
          const typeMap = new Map((typeRows ?? []).map((roomType) => [roomType.id, { name: roomType.name, baseRate: Number(roomType.base_rate), active: roomType.active }]))
          roomNames = new Map((roomRows ?? []).map((room) => [room.id, `${typeMap.get(room.room_type_id)?.name ?? 'Room'} ${room.room_number}`]))
          liveRoomCategories = (typeRows ?? []).map((roomType) => {
            const assignedRooms = (roomRows ?? []).filter((room) => room.room_type_id === roomType.id)
            return {
              id: roomType.id,
              name: roomType.name,
              description: roomType.description || '',
              maxGuests: roomType.max_guests,
              baseRate: Number(roomType.base_rate),
              currency: roomType.currency || 'NGN',
              amenities: roomType.amenities ?? [],
              imagePaths: roomType.image_paths ?? [],
              checkInDetails: roomType.check_in_details ?? '',
              checkOutDetails: roomType.check_out_details ?? '',
              arrivalInstructions: roomType.arrival_instructions ?? '',
              petPolicy: roomType.pet_policy ?? '',
              childrenPolicy: roomType.children_policy ?? '',
              active: roomType.active,
              units: assignedRooms.length,
              available: assignedRooms.filter((room) => room.status === 'available').length,
              occupied: assignedRooms.filter((room) => room.status === 'occupied').length,
            }
          })
          liveBookings = (bookingRows ?? []).map((booking) => ({
            id: booking.confirmation_code,
            recordId: booking.id,
            publicEnquiryId: booking.public_enquiry_id ?? undefined,
            hotelId: booking.hotel_id,
            hotelTimezone: booking.hotel_timezone,
            checkoutTime: booking.checkout_time,
            guest: booking.guest_name,
            initials: booking.guest_name.split(/\s+/).slice(0, 2).map((part: string) => part[0]?.toUpperCase() ?? '').join(''),
            room: roomNames.get(booking.room_id) ?? 'Room',
            arrival: booking.check_in,
            departure: booking.check_out,
            dates: `${new Date(`${booking.check_in}T12:00:00`).toLocaleDateString('en', { month: 'short', day: 'numeric' })} — ${new Date(`${booking.check_out}T12:00:00`).toLocaleDateString('en', { month: 'short', day: 'numeric' })}`,
            amount: Number(booking.total_amount),
            source: String(booking.source).replaceAll('_', ' '),
            status: reservationStatusLabel[booking.status] ?? 'Pending',
            color: ['plum', 'blue', 'green', 'amber', 'rose'][booking.guest_name.length % 5],
          }))
          liveRoomOptions = (roomRows ?? []).filter((room) => typeMap.get(room.room_type_id)?.active).map((room) => ({ id: room.id, label: roomNames.get(room.id) ?? room.room_number, baseRate: typeMap.get(room.room_type_id)?.baseRate ?? 0 }))
        } else if (isSpaDepartment) {
          if (membership.access_level === 'department_manager' || (membership.permissions ?? []).includes('spa.dashboard.view')) {
            loadingSpaDashboard = true
            setSpaDashboardLoading(true)
            setSpaDashboardError('')
            const [{ data: treatments, error: treatmentsError }, { data: appointments, error: appointmentsError }] = await Promise.all([
              supabase!.from('spa_treatments').select('id, name, category, duration_minutes, base_price, currency').eq('hotel_id', membership.hotel_id).eq('active', true).order('category').order('name'),
              supabase!.from('spa_appointments').select('id, guest_name, treatment_name, scheduled_start, duration_minutes, status').eq('hotel_id', membership.hotel_id).gte('scheduled_start', new Date().toISOString().slice(0, 10)).order('scheduled_start'),
            ])
            if (treatmentsError) throw treatmentsError
            if (appointmentsError) throw appointmentsError
            liveSpaTreatments = treatments ?? []
            liveSpaAppointments = appointments ?? []
          }
        } else if (membership.department) {
          const permissions = membership.permissions ?? []
          const departmentManager = membership.access_level === 'department_manager'
          const canViewReservations = membership.department === 'guest_services'
            && (departmentManager || permissions.includes('reservations.view') || permissions.includes('reservations.manage'))
          const canViewRooms = membership.department === 'information_technology'
            || (['guest_services', 'housekeeping', 'maintenance'].includes(membership.department)
              && (departmentManager
                || permissions.includes('rooms.view')
                || (membership.department === 'guest_services'
                  && (permissions.includes('reservations.view') || permissions.includes('reservations.manage')))))

          if (canViewRooms) {
            const [{ data: roomRows, error: roomError }, { data: typeRows, error: typeError }] = await Promise.all([
              supabase!.from('rooms').select('id, room_number, room_type_id, status').eq('hotel_id', membership.hotel_id),
              supabase!.from('room_types').select('id, name, description, max_guests, base_rate, currency, amenities, image_paths, check_in_details, check_out_details, arrival_instructions, pet_policy, children_policy, active').eq('hotel_id', membership.hotel_id).order('base_rate'),
            ])
            if (roomError) throw roomError
            if (typeError) throw typeError
            const typeMap = new Map((typeRows ?? []).map((roomType) => [roomType.id, { name: roomType.name, baseRate: Number(roomType.base_rate), active: roomType.active }]))
            roomNames = new Map((roomRows ?? []).map((room) => [room.id, `${typeMap.get(room.room_type_id)?.name ?? 'Room'} ${room.room_number}`]))
            liveRoomOptions = (roomRows ?? []).filter((room) => typeMap.get(room.room_type_id)?.active).map((room) => ({ id: room.id, label: roomNames.get(room.id) ?? room.room_number, baseRate: typeMap.get(room.room_type_id)?.baseRate ?? 0 }))
            liveRoomCategories = (typeRows ?? []).map((roomType) => {
              const assignedRooms = (roomRows ?? []).filter((room) => room.room_type_id === roomType.id)
              return {
                id: roomType.id,
                name: roomType.name,
                description: roomType.description || '',
                maxGuests: roomType.max_guests,
                baseRate: Number(roomType.base_rate),
                currency: roomType.currency || 'NGN',
                amenities: roomType.amenities ?? [],
                imagePaths: roomType.image_paths ?? [],
                checkInDetails: roomType.check_in_details ?? '',
                checkOutDetails: roomType.check_out_details ?? '',
                arrivalInstructions: roomType.arrival_instructions ?? '',
                petPolicy: roomType.pet_policy ?? '',
                childrenPolicy: roomType.children_policy ?? '',
                active: roomType.active,
                units: assignedRooms.length,
                available: assignedRooms.filter((room) => room.status === 'available').length,
                occupied: assignedRooms.filter((room) => room.status === 'occupied').length,
              }
            })
          }

          if (canViewReservations) {
            const { data: bookingRows, error: bookingError } = await supabase!
              .from('reservations').select('*').eq('hotel_id', membership.hotel_id).order('check_in', { ascending: true })
            if (bookingError) throw bookingError
            liveBookings = (bookingRows ?? []).map((booking) => ({
              id: booking.confirmation_code,
              recordId: booking.id,
              publicEnquiryId: booking.public_enquiry_id ?? undefined,
              hotelId: booking.hotel_id,
              hotelTimezone: booking.hotel_timezone,
              checkoutTime: booking.checkout_time,
              guest: booking.guest_name,
              initials: booking.guest_name.split(/\s+/).slice(0, 2).map((part: string) => part[0]?.toUpperCase() ?? '').join(''),
              room: roomNames.get(booking.room_id) ?? 'Room',
              arrival: booking.check_in,
              departure: booking.check_out,
              dates: `${new Date(`${booking.check_in}T12:00:00`).toLocaleDateString('en', { month: 'short', day: 'numeric' })} — ${new Date(`${booking.check_out}T12:00:00`).toLocaleDateString('en', { month: 'short', day: 'numeric' })}`,
              amount: Number(booking.total_amount),
              source: String(booking.source).replaceAll('_', ' '),
              status: reservationStatusLabel[booking.status] ?? 'Pending',
              color: ['plum', 'blue', 'green', 'amber', 'rose'][booking.guest_name.length % 5],
            }))
          }

        }
        if (active) {
          setGuestMode(false)
          setActiveHotelId(membership.hotel_id)
          setStaffOnboardingStatus('complete')
          setHotelName(membership.hotels?.[0]?.name ?? 'Your hotel')
          setHotelTimezone(membership.hotels?.[0]?.timezone ?? Intl.DateTimeFormat().resolvedOptions().timeZone)
          setDepartmentAccess({
            access_level: membership.access_level,
            department: membership.department,
            subsection: membership.subsection,
            permissions: membership.permissions ?? [],
          })
          setActivePage(
            isGeneralManager ? 'Overview' : isManagingDirector ? 'Tasks' : 'Department dashboard',
          )
          setRoomOptions(liveRoomOptions)
          setRoomCategories(liveRoomCategories)
          setBookingEnquiries(liveBookingEnquiries)
          setContactEnquiries(liveContactEnquiries)
          setDepartmentEnquiries(liveDepartmentEnquiries)
          setGuestIdentitySummaries(liveGuestIdentitySummaries)
          setSpaTreatments(liveSpaTreatments)
          setSpaAppointments(liveSpaAppointments)
          setSpaDashboardLoading(false)
          setReservations(liveBookings)
          setWorkspaceLoading(false)
        }
      } catch (error) {
        if (active) {
          const message = error instanceof Error ? error.message : 'Unexpected error'
          setDataError(`Could not load hotel workspace: ${message}`)
          if (loadingSpaDashboard) setSpaDashboardError(message)
          setSpaDashboardLoading(false)
          setWorkspaceLoading(false)
        }
      }
    }
    void loadWorkspace()
    return () => { active = false }
  }, [session, authPortal, publicSite, staffOnboardingStatus])

  const filteredReservations = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return needle
      ? reservations.filter((booking) => `${booking.guest} ${booking.id} ${booking.room} ${booking.source}`.toLowerCase().includes(needle))
      : reservations
  }, [query, reservations])

  const isGeneralManager = departmentAccess?.access_level === 'general_manager'
  const isManagingDirector = departmentAccess?.access_level === 'managing_director'
  const isHotelItStaff = departmentAccess?.department === 'information_technology'
  const canModerateGuestReviews = isGeneralManager || (departmentAccess?.department === 'guest_services'
    && (departmentAccess.access_level === 'department_manager' || departmentAccess.permissions.includes('reviews.manage')))
  const canViewGuestReviews = canModerateGuestReviews || (departmentAccess?.department === 'guest_services'
    && departmentAccess.permissions.includes('reviews.view'))
  const canManagePublicContent = !demoMode && (!isSupabaseConfigured || isGeneralManager || isHotelItStaff)
  const canManageHotelJournal = !demoMode && (!isSupabaseConfigured || isGeneralManager
    || (departmentAccess?.department === 'sales_marketing'
      && (departmentAccess.access_level === 'department_manager' || departmentAccess.permissions.includes('news.manage'))))
  const isSpaWellnessMember = departmentAccess?.department === 'spa_wellness'
  const isWorkspaceAdmin = demoMode ? isGeneralManager : !isSupabaseConfigured || isGeneralManager
  const canEditDiningRestaurant = canManagePublicContent
  const canEditDiningBar = canManagePublicContent
  const canManageDining = canEditDiningRestaurant || canEditDiningBar
  const canManageGallery = canManagePublicContent
  const canManageServices = canManagePublicContent
  const spaAccessFor = (_subsection: string) => canManagePublicContent
  const spaEditorAccess: SpaEditorAccess = {
    spa: spaAccessFor('spa_reception') || spaAccessFor('massage_therapy'),
    beauty: spaAccessFor('beauty_treatments'),
    fitness: spaAccessFor('fitness'),
    wellness: spaAccessFor('wellness_experiences'),
    etiquette: spaAccessFor('spa_reception'),
    images: ['spa_reception', 'massage_therapy', 'beauty_treatments', 'wellness_experiences', 'fitness'].some(spaAccessFor),
    canPublish: canManagePublicContent,
  }
  const canManageSpa = spaEditorAccess.spa || spaEditorAccess.beauty || spaEditorAccess.fitness || spaEditorAccess.wellness || spaEditorAccess.etiquette
  const activeDepartmentName = isManagingDirector ? 'Hotel leadership' : isSpaWellnessMember
    ? 'Spa & Wellness'
    : departmentDashboardProfiles[departmentAccess?.department ?? '']?.department ?? 'Department'
  const canViewDepartmentEnquiryQueue = Boolean(departmentAccess && (
    departmentAccess.access_level === 'department_manager'
    || departmentAccess.permissions.includes('enquiries.view')
    || (departmentAccess.department === 'guest_services'
      && (departmentAccess.permissions.includes('reservations.view')
        || departmentAccess.permissions.includes('reservations.manage')))
  ))
  const canCreateFrontDeskReservation = Boolean(departmentAccess && departmentAccess.department === 'guest_services'
    && (departmentAccess.access_level === 'department_manager' || departmentAccess.permissions.includes('reservations.manage')))
  const canManageReservations = isGeneralManager || canCreateFrontDeskReservation
  const staffInitials = (session?.user.email?.split('@')[0] ?? 'VC').slice(0, 2).toUpperCase()
  function canAccessPage(label: string) {
    if (demoMode) {
      if (isGeneralManager) return ['Overview', 'Reservations', 'Settings', 'Guest messages'].includes(label)
      if (isManagingDirector) return ['Overview', 'Tasks', 'Guest messages'].includes(label)
      if (label === 'Guest messages') return Boolean(departmentAccess?.department)
      if (departmentAccess?.department === 'spa_wellness' && label === 'Guest experience') return departmentAccess.access_level === 'department_manager' || departmentAccess.permissions.includes('requests.view') || departmentAccess.permissions.includes('requests.manage')
      if (departmentAccess?.department === 'guest_services' && label === 'Reservations') return true
      return Boolean(departmentAccess && ['Department dashboard', 'Tasks'].includes(label))
    }
    if (!isSupabaseConfigured) return label !== 'Department dashboard'
    if (isGeneralManager) return label !== 'Department dashboard'
    if (isManagingDirector) return ['Tasks', 'Guest experience', 'Guest messages'].includes(label)
    const department = departmentAccess?.department
    const accessLevel = departmentAccess?.access_level
    const permissions = departmentAccess?.permissions ?? []
    const departmentManager = accessLevel === 'department_manager'
    if (label === 'Department dashboard') return Boolean(department)
    if (label === 'Guest messages') return Boolean(department && guestChatDepartments.includes(department))
    if (label === 'Tasks') return Boolean(departmentAccess)
    if (label === 'Settings' || label === 'Departments' || label === 'Overview') return false
    if (department === 'spa_wellness' && label === 'Guest experience') return departmentManager || permissions.includes('requests.view') || permissions.includes('requests.manage') || permissions.includes('requests.view_all') || permissions.includes('requests.manage_all')
    if (department === 'spa_wellness') return false
    if (label === 'Reservations') return department === 'guest_services' && (departmentManager || permissions.includes('reservations.view') || permissions.includes('reservations.manage'))
    if (label === 'Rooms & rates') return isHotelItStaff || (['guest_services', 'housekeeping', 'maintenance'].includes(department ?? '') && (departmentManager || permissions.includes('rooms.view')))
    if (label === 'Guest experience') return (['guest_services', 'housekeeping', 'food_preparation', 'food_beverage', 'maintenance', 'spa_wellness', 'accounts', 'security', 'information_technology', 'event_planning'].includes(department ?? '') && (departmentManager || permissions.includes('requests.view') || permissions.includes('requests.manage') || permissions.includes('requests.view_all') || permissions.includes('requests.manage_all')))
      || (department === 'guest_services' && (permissions.includes('reviews.view') || permissions.includes('reviews.manage')))
    if (label === 'CRM & pipeline') return department === 'sales_marketing' && (departmentManager || permissions.includes('leads.view') || permissions.includes('leads.manage'))
    if (label === 'People & HR') return department === 'human_resources' && (departmentManager || permissions.includes('hr.records.view') || permissions.includes('hr.records.manage') || permissions.includes('hr.accounts.create'))
    if (label === 'Finance') return department === 'accounts' && (departmentManager || permissions.includes('accounts.transactions.view') || permissions.includes('accounts.transactions.manage'))
    if (label === 'Channels') return department === 'sales_marketing' && (departmentManager || permissions.includes('channels.view') || permissions.includes('channels.manage'))
    if (label === 'Reports') return permissions.includes('reports.hotel.view') && department !== 'spa_wellness'
    return false
  }
  const visibleNavigation = navigation.filter((item) => canAccessPage(item.label))

  useEffect(() => {
    if (departmentAccess && !isGeneralManager && activePage !== 'Department dashboard' && !canAccessPage(activePage)) {
      setActivePage('Department dashboard')
    }
  }, [activePage, departmentAccess, isGeneralManager, isHotelItStaff])

  function updateReservations(next: Reservation[]) {
    setReservations(next)
    try {
      window.localStorage.setItem('velvet-compass-demo-reservations', JSON.stringify(next))
    } catch {
      setModal('help')
    }
  }

  async function createReservation(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const formData = new FormData(event.currentTarget)
    const guest = String(formData.get('guest')).trim()
    const guestEmail = String(formData.get('guest_email')).trim().toLowerCase()
    const guestPhone = String(formData.get('guest_phone')).trim()
    const arrival = String(formData.get('arrival'))
    const departure = String(formData.get('departure'))
    const room = String(formData.get('room'))
    const amount = Number(formData.get('amount') || 0)
    if (!guest || !arrival || !departure || departure <= arrival) return
    if (!Number.isFinite(amount) || amount < 0 || (supabase && activeHotelId && amount <= 0)) return
    if (supabase && activeHotelId && session) {
      setSavingReservation(true)
      setDataError('')
      try {
        const response = await fetch('/api/staff/reservations', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${session.access_token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            hotelId: activeHotelId,
            guestName: guest,
            guestEmail,
            guestPhone,
            roomId: room,
            checkIn: arrival,
            checkOut: departure,
            amount,
            identityDocumentType: String(formData.get('identityDocumentType') ?? ''),
            identityDocumentNumber: String(formData.get('identityDocumentNumber') ?? ''),
            identityDocumentCountry: String(formData.get('identityDocumentCountry') ?? ''),
            identityDocumentExpiry: String(formData.get('identityDocumentExpiry') ?? ''),
            nextOfKinName: String(formData.get('nextOfKinName') ?? ''),
            nextOfKinRelationship: String(formData.get('nextOfKinRelationship') ?? ''),
            nextOfKinPhone: String(formData.get('nextOfKinPhone') ?? ''),
            nextOfKinEmail: String(formData.get('nextOfKinEmail') ?? ''),
            guestNationality: String(formData.get('guestNationality') ?? ''),
            preferredLanguage: String(formData.get('preferredLanguage') ?? ''),
            arrivalTime: String(formData.get('arrivalTime') ?? ''),
            accessibilityNeeds: String(formData.get('accessibilityNeeds') ?? ''),
            dietaryRequirements: String(formData.get('dietaryRequirements') ?? ''),
          }),
        })
        const result = await response.json() as { reservation?: Omit<Reservation, 'initials' | 'dates' | 'color'>; error?: string }
        if (!response.ok || !result.reservation) throw new Error(result.error || 'Reservation details were not returned.')
        const booking: Reservation = {
          ...result.reservation,
          initials: guest.split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase() ?? '').join(''),
          dates: `${new Date(`${arrival}T12:00:00`).toLocaleDateString('en', { month: 'short', day: 'numeric' })} — ${new Date(`${departure}T12:00:00`).toLocaleDateString('en', { month: 'short', day: 'numeric' })}`,
          color: 'blue',
        }
        setReservations([booking, ...reservations])
        if (booking.recordId) {
          const documentNumber = String(formData.get('identityDocumentNumber') ?? '').trim()
          setGuestIdentitySummaries((current) => [...current.filter((item) => item.reservation_id !== booking.recordId), {
            reservation_id: booking.recordId!,
            document_type: String(formData.get('identityDocumentType') ?? ''),
            document_number_masked: documentNumber ? `••••${documentNumber.slice(-4)}` : '',
            document_country: String(formData.get('identityDocumentCountry') ?? ''),
            document_expiry: String(formData.get('identityDocumentExpiry') ?? ''),
            next_of_kin_name: String(formData.get('nextOfKinName') ?? ''),
            next_of_kin_relationship: String(formData.get('nextOfKinRelationship') ?? ''),
            next_of_kin_phone: String(formData.get('nextOfKinPhone') ?? ''),
            next_of_kin_email: String(formData.get('nextOfKinEmail') ?? ''),
            guest_address_line1: null,
            guest_address_line2: null,
            guest_address_city: null,
            guest_address_region: null,
            guest_address_postal_code: null,
            guest_address_country: null,
            next_of_kin_address_line1: null,
            next_of_kin_address_line2: null,
            next_of_kin_address_city: null,
            next_of_kin_address_region: null,
            next_of_kin_address_postal_code: null,
            next_of_kin_address_country: null,
            guest_nationality: String(formData.get('guestNationality') ?? '') || null,
            preferred_language: String(formData.get('preferredLanguage') ?? '').trim() || null,
            arrival_time: String(formData.get('arrivalTime') ?? '') || null,
            accessibility_needs: String(formData.get('accessibilityNeeds') ?? '').trim() || null,
            dietary_requirements: String(formData.get('dietaryRequirements') ?? '').trim() || null,
          }])
        }
        setModal(null)
      } catch (error) {
        setDataError(`Reservation could not be saved: ${error instanceof Error ? error.message : 'Unexpected error'}`)
      } finally {
        setSavingReservation(false)
      }
      return
    }
    const booking: Reservation = {
      id: `VC-${Math.floor(2850 + Math.random() * 700)}`,
      guest,
      initials: guest.split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase() ?? '').join(''),
      room,
      arrival,
      departure,
      dates: `${new Date(`${arrival}T12:00:00`).toLocaleDateString('en', { month: 'short', day: 'numeric' })} — ${new Date(`${departure}T12:00:00`).toLocaleDateString('en', { month: 'short', day: 'numeric' })}`,
      amount,
      source: 'Front desk',
      status: 'Pending',
      color: 'blue',
    }
    updateReservations([booking, ...reservations])
    setModal(null)
  }

  async function createRoomInventory(input: NewRoomInventory) {
    if (!supabase || !activeHotelId || !canManagePublicContent) {
      throw new Error('Only the General Manager or hotel IT staff can create room inventory.')
    }
    setSavingRoomInventory(true)
    setRoomInventoryError('')
    try {
      const { data: roomTypeId, error } = await supabase.rpc('create_hotel_room_listing_draft', {
        target_hotel_id: activeHotelId,
        room_name: input.name,
        room_description: input.description,
        room_max_guests: input.maxGuests,
        room_base_rate: input.baseRate,
        room_currency: input.currency,
        room_amenities: input.amenities,
        room_numbers: input.roomNumbers,
        room_image_paths: input.imagePaths,
        room_check_in_details: input.checkInDetails,
        room_check_out_details: input.checkOutDetails,
        room_arrival_instructions: input.arrivalInstructions,
        room_pet_policy: input.petPolicy,
        room_children_policy: input.childrenPolicy,
      })
      if (error) throw error
      if (typeof roomTypeId !== 'string') throw new Error('Room inventory was created without a room category reference.')
      const { data: createdRooms, error: roomError } = await supabase
        .from('rooms')
        .select('id, room_number, room_type_id')
        .eq('hotel_id', activeHotelId)
        .eq('room_type_id', roomTypeId)
      if (roomError) throw roomError
      const createdRoomOptions = (createdRooms ?? []).map((room) => ({
        id: room.id,
        label: `${input.name} ${room.room_number}`,
        baseRate: input.baseRate,
      }))
      setRoomOptions((current) => [...current, ...createdRoomOptions])
      setRoomCategories((current) => [...current, {
        id: roomTypeId,
        name: input.name,
        description: input.description,
        maxGuests: input.maxGuests,
        baseRate: input.baseRate,
        currency: input.currency,
        amenities: input.amenities,
        imagePaths: input.imagePaths,
        checkInDetails: input.checkInDetails,
        checkOutDetails: input.checkOutDetails,
        arrivalInstructions: input.arrivalInstructions,
        petPolicy: input.petPolicy,
        childrenPolicy: input.childrenPolicy,
        active: false,
        units: createdRoomOptions.length,
        available: createdRoomOptions.length,
        occupied: 0,
      }])
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Room inventory could not be saved.'
      setRoomInventoryError(message)
      throw new Error(message)
    } finally {
      setSavingRoomInventory(false)
    }
  }

  async function updateRoomListing(roomId: string, input: NewRoomInventory) {
    if (!supabase || !activeHotelId || !canManagePublicContent) {
      throw new Error('Only the General Manager or hotel IT staff can configure room listings.')
    }
    setSavingRoomInventory(true)
    setRoomInventoryError('')
    try {
      const { data, error } = await supabase.from('room_types').update({
        name: input.name,
        description: input.description,
        max_guests: input.maxGuests,
        base_rate: input.baseRate,
        currency: input.currency,
        amenities: input.amenities,
        image_paths: input.imagePaths,
        check_in_details: input.checkInDetails,
        check_out_details: input.checkOutDetails,
        arrival_instructions: input.arrivalInstructions,
        pet_policy: input.petPolicy,
        children_policy: input.childrenPolicy,
      }).eq('id', roomId).eq('hotel_id', activeHotelId).eq('active', false).select('id').maybeSingle()
      if (error) throw error
      if (!data) throw new Error('This room is no longer an unpublished draft. Refresh the room list before editing.')
      setRoomCategories((current) => current.map((room) => room.id === roomId ? {
        ...room,
        name: input.name,
        description: input.description,
        maxGuests: input.maxGuests,
        baseRate: input.baseRate,
        currency: input.currency,
        amenities: input.amenities,
        imagePaths: input.imagePaths,
        checkInDetails: input.checkInDetails,
        checkOutDetails: input.checkOutDetails,
        arrivalInstructions: input.arrivalInstructions,
        petPolicy: input.petPolicy,
        childrenPolicy: input.childrenPolicy,
      } : room))
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Room listing could not be updated.'
      setRoomInventoryError(message)
      throw new Error(message)
    } finally {
      setSavingRoomInventory(false)
    }
  }

  async function publishRoomListing(roomId: string) {
    if (!supabase || !canManagePublicContent) {
      throw new Error('Only the General Manager or hotel IT staff can publish room listings.')
    }
    setSavingRoomInventory(true)
    setRoomInventoryError('')
    try {
      const { error } = await supabase.rpc('publish_room_listing', { target_room_type_id: roomId })
      if (error) throw error
      setRoomCategories((current) => current.map((room) => room.id === roomId ? { ...room, active: true } : room))
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Room listing could not be published.'
      setRoomInventoryError(message)
      throw new Error(message)
    } finally {
      setSavingRoomInventory(false)
    }
  }

  async function acceptReservation(reservation: Reservation) {
    if (!supabase || !session || !reservation.recordId || !canAccessPage('Reservations')) {
      throw new Error('You do not have permission to accept this reservation.')
    }
    setReservationActionId(reservation.recordId)
    setReservationActionError('')
    try {
      const response = await fetch(`/api/staff/reservations/${encodeURIComponent(reservation.recordId)}/accept`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${session.access_token}` },
      })
      const result = await response.json() as { accepted?: boolean; confirmationEmail?: 'sent' | 'failed' | 'pending'; emailError?: string; error?: string }
      if (!response.ok && response.status !== 202) throw new Error(result.error || 'The reservation could not be accepted.')
      if (!result.accepted) throw new Error(result.error || 'The reservation was not accepted.')
      setReservations((current) => current.map((item) => item.recordId === reservation.recordId ? { ...item, status: 'Confirmed' } : item))
      setConfirmationEmailStatuses((current) => ({ ...current, [reservation.recordId!]: result.confirmationEmail ?? 'pending' }))
      if (result.confirmationEmail !== 'sent') setReservationActionError(result.emailError || 'The booking was accepted. Its guest email is waiting to be sent; use the retry action below.')
    } catch (error) {
      setReservationActionError(error instanceof Error ? error.message : 'The reservation could not be accepted.')
    } finally {
      setReservationActionId('')
    }
  }

  async function acceptBookingEnquiry(enquiry: BookingEnquiry) {
    if (!supabase || !session || !canAccessPage('Reservations')) {
      throw new Error('You do not have permission to accept this booking enquiry.')
    }
    setReservationActionId(enquiry.id)
    setReservationActionError('')
    try {
      const response = await fetch(`/api/staff/enquiries/${encodeURIComponent(enquiry.id)}/accept`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${session.access_token}` },
      })
      const result = await response.json() as {
        accepted?: boolean
        reservationId?: string
        confirmationEmail?: 'sent' | 'failed' | 'pending'
        emailError?: string
        error?: string
        reservation?: Reservation
      }
      if (!response.ok && response.status !== 202) throw new Error(result.error || 'The booking enquiry could not be accepted.')
      if (!result.accepted) throw new Error(result.error || 'The booking enquiry was not accepted.')
      setBookingEnquiries((current) => current.filter((item) => item.id !== enquiry.id))
      if (result.reservationId) {
        setGuestIdentitySummaries((current) => [...current.filter((item) => item.reservation_id !== result.reservationId), {
          reservation_id: result.reservationId!,
          document_type: enquiry.identity_document_type,
          document_number_masked: enquiry.identity_document_number_masked,
          document_country: enquiry.identity_document_country,
          document_expiry: enquiry.identity_document_expiry,
          next_of_kin_name: enquiry.next_of_kin_name,
          next_of_kin_relationship: enquiry.next_of_kin_relationship,
          next_of_kin_phone: enquiry.next_of_kin_phone,
          next_of_kin_email: enquiry.next_of_kin_email,
          guest_address_line1: enquiry.guest_address_line1,
          guest_address_line2: enquiry.guest_address_line2,
          guest_address_city: enquiry.guest_address_city,
          guest_address_region: enquiry.guest_address_region,
          guest_address_postal_code: enquiry.guest_address_postal_code,
          guest_address_country: enquiry.guest_address_country,
          next_of_kin_address_line1: enquiry.next_of_kin_address_line1,
          next_of_kin_address_line2: enquiry.next_of_kin_address_line2,
          next_of_kin_address_city: enquiry.next_of_kin_address_city,
          next_of_kin_address_region: enquiry.next_of_kin_address_region,
          next_of_kin_address_postal_code: enquiry.next_of_kin_address_postal_code,
          next_of_kin_address_country: enquiry.next_of_kin_address_country,
          guest_nationality: enquiry.guest_nationality,
          preferred_language: enquiry.preferred_language,
          arrival_time: enquiry.arrival_time,
          accessibility_needs: enquiry.accessibility_needs,
          dietary_requirements: enquiry.dietary_requirements,
        }])
      }
      setReservations((current) => {
        const updated = current.map((reservation) => reservation.publicEnquiryId === enquiry.id
          ? { ...reservation, status: 'Confirmed' as const, publicEnquiryId: undefined }
          : reservation)
        if (!result.reservation) return updated
        const acceptedReservation = { ...result.reservation, publicEnquiryId: undefined }
        return [acceptedReservation, ...updated.filter((reservation) => reservation.recordId !== acceptedReservation.recordId)]
      })
      if (result.reservation?.recordId) {
        setConfirmationEmailStatuses((current) => ({ ...current, [result.reservation!.recordId!]: result.confirmationEmail ?? 'pending' }))
      }
      if (result.confirmationEmail !== 'sent') setReservationActionError(result.emailError || 'The booking was accepted. Its guest email is waiting to be sent.')
    } catch (error) {
      setReservationActionError(error instanceof Error ? error.message : 'The booking enquiry could not be accepted.')
    } finally {
      setReservationActionId('')
    }
  }

  async function retryBookingConfirmation(reservation: Reservation) {
    if (!supabase || !session || !reservation.recordId || !canAccessPage('Reservations')) {
      throw new Error('You do not have permission to retry this booking email.')
    }
    setReservationActionId(reservation.recordId)
    setReservationActionError('')
    try {
      const response = await fetch(`/api/staff/reservations/${encodeURIComponent(reservation.recordId)}/confirmation-email`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${session.access_token}` },
      })
      const result = await response.json() as { confirmationEmail?: 'sent' | 'failed' | 'pending'; emailError?: string; error?: string }
      if (!response.ok && response.status !== 202) throw new Error(result.error || 'The confirmation email could not be retried.')
      setConfirmationEmailStatuses((current) => ({ ...current, [reservation.recordId!]: result.confirmationEmail ?? 'pending' }))
      if (result.confirmationEmail !== 'sent') setReservationActionError(result.emailError || 'The confirmation email is still pending.')
    } catch (error) {
      setReservationActionError(error instanceof Error ? error.message : 'The confirmation email could not be retried.')
    } finally {
      setReservationActionId('')
    }
  }

  async function updateReservationStayStatus(reservation: Reservation, action: 'check-in' | 'check-out') {
    if (!supabase || !session || !reservation.recordId || !canAccessPage('Reservations')) {
      throw new Error('You do not have permission to update this reservation stay.')
    }
    setReservationActionId(reservation.recordId)
    setReservationActionError('')
    try {
      const response = await fetch(`/api/staff/reservations/${encodeURIComponent(reservation.recordId)}/${action}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${session.access_token}` },
      })
      const result = await response.json() as { reservationId?: string; status?: string; error?: string }
      if (!response.ok || result.reservationId !== reservation.recordId) {
        throw new Error(result.error || `The guest could not be checked ${action === 'check-in' ? 'in' : 'out'}.`)
      }
      setReservations((current) => current.map((item) => item.recordId === reservation.recordId
        ? { ...item, status: action === 'check-in' ? 'Checked in' : 'Checked out' }
        : item))
    } catch (error) {
      setReservationActionError(error instanceof Error ? error.message : 'The reservation status could not be updated.')
    } finally {
      setReservationActionId('')
    }
  }

  if (publicSite) {
    return <PublicSite
      onStaffLogin={() => { setAuthPortal('staff'); setPublicSite(false) }}
      onGuestLogin={() => { setAuthPortal('guest'); setPublicSite(false) }}
    />
  }
  if (authTransition) return <AuthSuccessScreen audience={authPortal === 'guest' ? 'guest' : 'employee'} />
  if (isSupabaseConfigured && !authReady) return <LoadingScreen label="Restoring your secure session…" />
  if (demoMode && authPortal === 'guest') return <GuestPortal reservations={guestReservations} session={null} demoMode onBack={() => { window.history.pushState({}, '', '/'); setDemoProfile(null); setGuestMode(false); setAuthPortal(null); setPublicSite(true) }} />
  if (!session && !demoMode) return <AuthScreen portal={authPortal ?? 'staff'} onSignedIn={setSession} onDemoAccess={enterDemoProfile} onBack={() => { window.history.pushState({}, '', '/'); setAuthPortal(null); setPublicSite(true) }} />
  if (isSupabaseConfigured && session && workspaceLoading) return <LoadingScreen label="Opening your hotel workspace…" />
  if (isSupabaseConfigured && session && authPortal === 'guest' && guestMode) return <GuestPortal reservations={guestReservations} session={session} demoMode={false} onBack={() => { window.history.pushState({}, '', '/'); setGuestMode(false); setAuthPortal(null); setPublicSite(true); void supabase?.auth.signOut() }} />
  if (isSupabaseConfigured && session && authPortal === 'guest' && !guestMode) return <AccessPendingScreen email={session.user.email ?? ''} message="Your guest account is signed in, but no reservation is linked to it yet. Contact the hotel and ask them to associate your booking with this email." onSignOut={() => { setAuthPortal(null); void supabase?.auth.signOut(); setPublicSite(true) }} />
  if (isSupabaseConfigured && session && authPortal === 'staff' && activeHotelId && staffOnboardingStatus !== 'complete') return <EmployeeOnboardingScreen hotelId={activeHotelId} session={session} status={staffOnboardingStatus ?? 'required'} onStatusChange={setStaffOnboardingStatus} onSignOut={() => { void supabase?.auth.signOut(); setAuthPortal('staff'); setPublicSite(false) }} />
  if (isSupabaseConfigured && session && !activeHotelId) return <AccessPendingScreen email={session.user.email ?? ''} message={dataError} onSignOut={() => { void supabase?.auth.signOut() }} />

  return (
    <div className="app-shell">
      {mobileMenu && <button className="mobile-backdrop" aria-label="Close navigation" onClick={() => setMobileMenu(false)} />}
      <aside className={`sidebar ${mobileMenu ? 'sidebar-open' : ''}`}>
        <div className="brand-lockup">
          <img src="/brand/velvet-compass-dark.svg" alt="Velvet Compass" />
          <button className="icon-button sidebar-close" aria-label="Close navigation" onClick={() => setMobileMenu(false)}><X size={18} /></button>
        </div>
        <button className="property-switcher" onClick={() => isWorkspaceAdmin && setActivePage('Settings')} disabled={!isWorkspaceAdmin}>
          <span className="property-monogram">{isSpaWellnessMember ? 'S' : 'V'}</span>
          <span className="property-meta"><strong>{isWorkspaceAdmin ? hotelName : activeDepartmentName}</strong><small>{isWorkspaceAdmin ? 'Hotel workspace' : 'Department workspace'}</small></span>
          {isWorkspaceAdmin && <ChevronDown size={15} />}
        </button>
        <div className="nav-caption">WORKSPACE</div>
        <nav className="main-nav" aria-label="Main navigation">
          {visibleNavigation.map((item) => {
            const Icon = iconMap[item.icon as keyof typeof iconMap]
            return (
              <button
                className={`nav-item ${activePage === item.label ? 'nav-item-active' : ''}`}
                key={item.label}
                onClick={() => { setActivePage(item.label); setMobileMenu(false) }}
              >
                <Icon size={17} strokeWidth={1.8} />
                <span>{item.label}</span>
                {item.label === 'Guest experience' && <span className="nav-count">4</span>}
              </button>
            )
          })}
        </nav>
        {(!isSpaWellnessMember || isWorkspaceAdmin || canManageSpa) && <>
          <div className="nav-caption tools-caption">{isWorkspaceAdmin || canManageSpa || canManageGallery || canManageServices ? 'MANAGE' : 'SUPPORT'}</div>
          <nav className="main-nav" aria-label="Management navigation">
            {isWorkspaceAdmin && <button className={`nav-item ${activePage === 'Settings' ? 'nav-item-active' : ''}`} onClick={() => setActivePage('Settings')}><Settings2 size={17} /><span>Settings</span></button>}
            {canManageHotelJournal && <button className="nav-item" onClick={() => setNewsSetupOpen(true)}><Newspaper size={17} /><span>Hotel journal</span></button>}
            {canManageServices && <button className="nav-item" onClick={() => setServicesSetupOpen(true)}><Headphones size={17} /><span>Hotel services content</span></button>}
            {canManagePublicContent && <button className="nav-item" onClick={() => setFaqSetupOpen(true)}><CircleHelp size={17} /><span>FAQs content</span></button>}
            {canManageDining && <button className="nav-item" onClick={() => setRestaurantSetupOpen(true)}><Coffee size={17} /><span>Restaurant & Bar content</span></button>}
            {canManageSpa && <button className="nav-item" onClick={() => setSpaSetupOpen(true)}><Sparkles size={17} /><span>Spa & Wellness content</span></button>}
            {canManageGallery && <>
              <button className="nav-item" onClick={() => { setGallerySetupSection('image'); setGallerySetupOpen(true) }}><Images size={17} /><span>Gallery images</span></button>
              <button className="nav-item" onClick={() => { setGallerySetupSection('video'); setGallerySetupOpen(true) }}><Play size={17} /><span>Gallery videos</span></button>
            </>}
            <button className="nav-item" onClick={() => setModal('help')}><CircleHelp size={17} /><span>Help & support</span></button>
          </nav>
        </>}
        <div className="sidebar-bottom">
          {isWorkspaceAdmin && <div className="plan-card">
            <div className="plan-icon"><Sparkles size={16} /></div>
            <strong>A more thoughtful stay</strong>
            <p>One calm place to run every part of hospitality.</p>
            <button onClick={() => setActivePage('Settings')}>Explore the platform <ArrowRight size={14} /></button>
          </div>}
          <button className={`profile-switcher ${isWorkspaceAdmin ? 'profile-switcher-button' : 'profile-switcher-department'}`} onClick={() => isWorkspaceAdmin && setActivePage('Settings')} disabled={!isWorkspaceAdmin}>
            <span className="profile-avatar">{isWorkspaceAdmin ? 'GP' : staffInitials}</span>
            <span className="profile-meta"><strong>{demoProfile?.email.split('@')[0] ?? session?.user.email?.split('@')[0] ?? 'Graham Paul'}</strong><small>{isGeneralManager ? 'General Manager' : isManagingDirector ? 'Managing Director' : departmentAccess?.subsection?.replaceAll('_', ' ') ?? 'Department staff'}</small></span>
            {isWorkspaceAdmin && <Ellipsis size={18} />}
          </button>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <button className="icon-button mobile-menu-button" aria-label="Open navigation" onClick={() => setMobileMenu(true)}><Menu size={20} /></button>
          <div className="breadcrumb"><span>Workspace</span><span className="crumb-slash">/</span><strong>{activePage}</strong></div>
          <div className="topbar-actions">
            {demoMode && <button className="site-preview-button" aria-label="Switch demo profile" title="Switch demo profile" onClick={exitDemoProfile}><Users size={15} /><span>Switch demo profile</span></button>}
            {isWorkspaceAdmin ? <>
              <div className="workspace-live"><span className="live-dot" /> {session ? 'Live workspace' : 'Demo workspace'}</div>
              <button className="site-preview-button" aria-label="View hotel site" title="View hotel site" onClick={() => { if (demoMode) exitDemoProfile(); setPublicSite(true) }}><Globe2 size={15} /><span>View hotel site</span><ExternalLink size={13} /></button>
              <button className="icon-button notification-trigger" aria-label="Notifications" onClick={() => setNotificationOpen(!notificationOpen)}><Bell size={18} /><span className="notification-dot" /></button>
              <button className="top-avatar" aria-label="Account settings" onClick={() => setActivePage('Settings')}>GP</button>
              {notificationOpen && <div className="notification-popover"><strong>You're all caught up</strong><p>New booking and service updates will appear here.</p><button onClick={() => setNotificationOpen(false)}>Dismiss</button></div>}
            </> : <>
              <div className={`workspace-live ${isSpaWellnessMember ? 'spa-workspace-label' : ''}`}><span className="live-dot" />{activeDepartmentName} workspace</div>
              <button className="icon-button department-sign-out" aria-label="Sign out" title="Sign out" onClick={() => { void supabase?.auth.signOut() }}><LogOut size={17} /></button>
            </>}
          </div>
        </header>
        {isWorkspaceAdmin
          ? <div className="demo-banner"><ShieldCheck size={15} /><span>{demoMode ? 'Local demo profile' : session ? 'Live reservations' : 'Preview mode'}</span><span className="banner-divider">·</span><span>{demoMode ? `${demoProfile.name} · Preview only; changes are not sent to hotel systems.` : session ? 'Reservation records are securely loaded from your hotel database; other dashboard insights are illustrative.' : 'Sample hotel data stays in this browser. Add Supabase keys to enable secure sign-in and live reservations.'}</span></div>
          : <div className={`demo-banner ${isSpaWellnessMember ? 'spa-private-banner' : ''}`}><ShieldCheck size={15} /><span>{demoMode ? 'Local demo profile' : isSpaWellnessMember ? 'Spa & Wellness private workspace' : 'Department-only workspace'}</span><span className="banner-divider">·</span><span>{demoMode ? `${demoProfile.name} · Preview only; changes are not sent to hotel systems.` : isSpaWellnessMember ? 'Only Spa & Wellness treatments and appointments are loaded for this account.' : 'Operational access and displayed records are limited to your assigned department.'}</span></div>}
        {dataError && !isSpaWellnessMember && <div className="inline-error" role="alert">{dataError}<button onClick={() => setDataError('')} aria-label="Dismiss error"><X size={14} /></button></div>}
        <div className="page-content">
          {activePage === 'Overview' && canAccessPage('Overview') && <Overview reservations={filteredReservations} onCreate={() => setModal('reservation')} onViewAll={() => setActivePage('Reservations')} />}
          {activePage === 'Department dashboard' && departmentAccess?.department && !isGeneralManager && !isManagingDirector && <>
            {isSpaWellnessMember
              ? <SpaWellnessDashboard treatments={spaTreatments} appointments={spaAppointments} loading={spaDashboardLoading} canView={departmentAccess.access_level === 'department_manager' || departmentAccess.permissions.includes('spa.dashboard.view')} error={spaDashboardError} />
              : departmentAccess.department === 'guest_services' && canAccessPage('Reservations')
                ? <FrontDeskDashboard reservations={reservations} pendingBookings={bookingEnquiries.length + reservations.filter((reservation) => reservation.status === 'Pending' && !reservation.publicEnquiryId).length} canCreateReservation={canCreateFrontDeskReservation} onOpenReservations={() => setActivePage('Reservations')} onNewReservation={() => setModal('reservation')} />
              : <DepartmentDashboard department={departmentAccess.department} />}
            {canViewDepartmentEnquiryQueue && <DepartmentEnquiriesPanel enquiries={departmentEnquiries} departmentName={activeDepartmentName} />}
          </>}
          {activePage === 'Tasks' && !demoMode && canAccessPage('Tasks') && activeHotelId && departmentAccess && <TasksPage hotelId={activeHotelId} access={departmentAccess} session={session} />}
          {activePage === 'Departments' && canAccessPage('Departments') && activeHotelId && departmentAccess && <DepartmentsPage hotelId={activeHotelId} access={departmentAccess} />}
          {activePage === 'Reservations' && canAccessPage('Reservations') && <ReservationsPage reservations={filteredReservations} query={query} setQuery={setQuery} onCreate={() => setModal('reservation')} canCreate={canManageReservations} onUpdate={updateReservations} onEnquiryRejected={(enquiryId) => setReservations((current) => current.map((reservation) => reservation.publicEnquiryId === enquiryId ? { ...reservation, status: 'Cancelled' } : reservation))} liveMode={Boolean(session)} enquiries={bookingEnquiries} contactEnquiries={contactEnquiries} guestIdentitySummaries={guestIdentitySummaries} rooms={roomOptions} hotelName={hotelName} hotelTimezone={hotelTimezone} canAccept={Boolean(session && canManageReservations)} onAcceptReservation={(booking) => void acceptReservation(booking)} onAcceptEnquiry={(enquiry) => void acceptBookingEnquiry(enquiry)} onRetryConfirmation={(booking) => void retryBookingConfirmation(booking)} onCheckIn={(booking) => void updateReservationStayStatus(booking, 'check-in')} onCheckOut={(booking) => void updateReservationStayStatus(booking, 'check-out')} emailStatuses={confirmationEmailStatuses} actionId={reservationActionId} actionError={reservationActionError} />}
          {activePage === 'Rooms & rates' && canAccessPage('Rooms & rates') && <RoomsPage roomCategories={roomCategories} canCreate={canManagePublicContent} onCreateRoom={createRoomInventory} onUpdateRoom={updateRoomListing} onPublishRoom={publishRoomListing} saving={savingRoomInventory} error={roomInventoryError} />}
          {activePage === 'Guest experience' && canAccessPage('Guest experience') && <GuestExperiencePage canManage={isGeneralManager || isManagingDirector || departmentAccess?.access_level === 'department_manager' || (departmentAccess?.permissions ?? []).includes('requests.manage') || (departmentAccess?.permissions ?? []).includes('requests.manage_all')} hotelId={activeHotelId} session={session} department={departmentAccess?.department ?? null} canOverseeAll={isGeneralManager || isManagingDirector || (departmentAccess?.permissions ?? []).includes('requests.view_all') || (departmentAccess?.permissions ?? []).includes('requests.manage_all')} canViewReviews={canViewGuestReviews} canModerateReviews={canModerateGuestReviews} />}
          {activePage === 'Guest messages' && canAccessPage('Guest messages') && <GuestChat audience="staff" session={session} demoMode={demoMode} hotelId={activeHotelId} departmentName={activeDepartmentName} />}
          {activePage === 'CRM & pipeline' && canAccessPage('CRM & pipeline') && <CrmPage />}
          {activePage === 'People & HR' && canAccessPage('People & HR') && activeHotelId && <PeoplePage hotelId={activeHotelId} access={departmentAccess!} session={session} />}
          {activePage === 'Finance' && canAccessPage('Finance') && <FinancePage />}
          {activePage === 'Channels' && canAccessPage('Channels') && <ChannelsPage />}
          {activePage === 'Reports' && canAccessPage('Reports') && <ReportsPage />}
          {activePage === 'Settings' && canAccessPage('Settings') && <SettingsPage onSignOut={session ? () => { void supabase?.auth.signOut() } : undefined} hotelId={activeHotelId} session={session} />}
          {activePage === 'Tasks' && demoMode && canAccessPage('Tasks') && <DemoTasksPreview department={departmentAccess?.department ? departmentDashboardProfiles[departmentAccess.department]?.department ?? 'Spa & Wellness' : 'Hotel leadership'} />}
        </div>
      </main>
      {modal === 'reservation' && <ReservationModal onClose={() => setModal(null)} onSubmit={createReservation} rooms={session ? roomOptions : undefined} isSaving={savingReservation} serverError={dataError} />}
      {modal === 'help' && <InfoModal onClose={() => setModal(null)} />}
      {restaurantSetupOpen && activeHotelId && <RestaurantSetupModal
        hotelId={activeHotelId}
        session={session}
        access={{ restaurant: canEditDiningRestaurant, bar: canEditDiningBar, canPublish: canManagePublicContent }}
        onClose={() => setRestaurantSetupOpen(false)}
      />}
      {spaSetupOpen && activeHotelId && <SpaSetupModal
        hotelId={activeHotelId}
        session={session}
        access={spaEditorAccess}
        onClose={() => setSpaSetupOpen(false)}
      />}
      {servicesSetupOpen && activeHotelId && <ServicesSetupModal
        hotelId={activeHotelId}
        session={session}
        canManage={canManageServices}
        canPublish={canManagePublicContent}
        onClose={() => setServicesSetupOpen(false)}
      />}
      {faqSetupOpen && activeHotelId && <FaqSetupModal
        hotelId={activeHotelId}
        session={session}
        canManage={canManagePublicContent}
        canPublish={canManagePublicContent}
        onClose={() => setFaqSetupOpen(false)}
      />}
      {newsSetupOpen && activeHotelId && session && <HotelNewsSetupModal
        hotelId={activeHotelId}
        session={session}
        canManage={canManageHotelJournal}
        canApprove={isGeneralManager}
        onClose={() => setNewsSetupOpen(false)}
      />}
      {gallerySetupOpen && activeHotelId && <GallerySetupModal
        hotelId={activeHotelId}
        session={session}
        canManage={canManageGallery}
        canPublish={canManagePublicContent}
        initialSection={gallerySetupSection}
        onClose={() => setGallerySetupOpen(false)}
      />}
      {actionRequest && <ActionModal action={actionRequest} onClose={() => setActionRequest(null)} />}
    </div>
  )
}

function LoadingScreen({ label }: { label: string }) {
  return <main className="auth-page"><div className="auth-card"><img src="/brand/velvet-compass-light.svg" alt="Velvet Compass" /><div className="loading-mark"><span /></div><p>{label}</p></div></main>
}

function DemoTasksPreview({ department }: { department: string }) {
  const [tasks, setTasks] = useState([
    { id: 'arrival', title: `Review today's ${department.toLowerCase()} priorities`, done: false },
    { id: 'handover', title: 'Prepare notes for the next shift handover', done: false },
    { id: 'follow-up', title: 'Follow up on one outstanding guest request', done: true },
  ])
  const [newTask, setNewTask] = useState('')

  function addTask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const title = newTask.trim()
    if (!title) return
    setTasks((current) => [...current, { id: `demo-${Date.now()}`, title, done: false }])
    setNewTask('')
  }

  return <section className="demo-task-preview">
    <PageHeading eyebrow={`${department.toUpperCase()} · LOCAL DEMO`} title="A clear shift starts here." description="Try the task controls with sample work. Changes stay in this browser preview." />
    <div className="panel demo-task-panel">
      <div className="panel-heading"><div><span className="panel-kicker">SAMPLE WORKFLOW</span><h2>{department} tasks</h2></div><span className="soft-count">{tasks.filter((task) => !task.done).length} open</span></div>
      <form className="demo-task-add" onSubmit={addTask}><label htmlFor="demo-task-title">Add a preview task</label><div><input id="demo-task-title" value={newTask} onChange={(event) => setNewTask(event.currentTarget.value)} maxLength={120} placeholder="Write a task for this demo…" required /><button className="button button-primary" type="submit"><Plus size={15} /> Add task</button></div></form>
      <div className="demo-task-list">{tasks.map((task) => <article key={task.id}><label><input type="checkbox" checked={task.done} onChange={(event) => {
        const checked = event.currentTarget.checked
        setTasks((current) => current.map((item) => item.id === task.id ? { ...item, done: checked } : item))
      }} /><span className={task.done ? 'demo-task-done' : ''}>{task.title}</span></label><button type="button" aria-label={`Remove ${task.title}`} onClick={() => setTasks((current) => current.filter((item) => item.id !== task.id))}><X size={15} /></button></article>)}</div>
    </div>
  </section>
}

const guestChatDepartments = [
  'guest_services', 'housekeeping', 'event_planning', 'food_preparation',
  'food_beverage', 'accounts', 'security', 'information_technology',
  'maintenance', 'spa_wellness',
]
const guestDashboardPages = guestPortalModules.map((module) => module.page)
type GuestDashboardPage = GuestPortalPage

function readGuestDashboardPage(): GuestDashboardPage {
  const page = window.location.pathname.replace(/^\/guest\/?/, '')
  return guestDashboardPages.includes(page as GuestDashboardPage) ? page as GuestDashboardPage : 'overview'
}

function GuestPortal({ reservations, session, demoMode, onBack }: { reservations: Reservation[]; session: Session | null; demoMode: boolean; onBack: () => void }) {
  const [guestPage, setGuestPage] = useState<GuestDashboardPage>(readGuestDashboardPage)
  const [requests, setRequests] = useState<GuestRequest[]>([])
  const [unreadNotificationCount, setUnreadNotificationCount] = useState(0)
  const [requestsLoading, setRequestsLoading] = useState(false)
  const [guestReviews, setGuestReviews] = useState<GuestReviewReceipt[]>([])
  const [requestError, setRequestError] = useState('')
  const [reviewModalStay, setReviewModalStay] = useState<Reservation | null>(null)
  const [reviewRating, setReviewRating] = useState(5)
  const [reviewSubmitting, setReviewSubmitting] = useState(false)
  const [reviewError, setReviewError] = useState('')
  const [reviewNotice, setReviewNotice] = useState('')
  const [reviewLoadError, setReviewLoadError] = useState('')
  const [guestMenuOpen, setGuestMenuOpen] = useState(false)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [guestSearch, setGuestSearch] = useState('')
  const [bookingFilter, setBookingFilter] = useState<'all' | 'active' | 'past'>('all')
  const [bookingDetailsStay, setBookingDetailsStay] = useState<Reservation | null>(null)
  const [guestClock, setGuestClock] = useState(Date.now())
  const [requestsRefresh, setRequestsRefresh] = useState(0)
  useEffect(() => {
    function syncRoute() {
      setGuestPage(readGuestDashboardPage())
    }
    window.addEventListener('popstate', syncRoute)
    return () => window.removeEventListener('popstate', syncRoute)
  }, [])
  useEffect(() => {
    const timer = window.setInterval(() => setGuestClock(Date.now()), 15_000)
    return () => window.clearInterval(timer)
  }, [])
  const activeStays = reservations.filter((stay) => guestServiceWindowOpen(
    stay.status,
    stay.arrival,
    stay.departure,
    stay.checkoutTime ?? '11:00:00',
    stay.hotelTimezone ?? Intl.DateTimeFormat().resolvedOptions().timeZone,
    new Date(guestClock),
  ))
  const [selectedStayId, setSelectedStayId] = useState('')
  const activeStay = activeStays.find((stay) => stay.recordId === selectedStayId) ?? activeStays[0]
  const guestName = session?.user.user_metadata?.full_name
    || session?.user.email?.split('@')[0]
    || reservations[0]?.guest
    || 'Guest'
  const openRequestCount = requests.filter((request) => !['completed', 'cancelled', 'closed'].includes(request.status.toLowerCase())).length
  const pageTitles = Object.fromEntries(guestPortalModules.map((module) => [module.page, module.label])) as Record<GuestDashboardPage, string>
  function navigateGuestPage(page: GuestDashboardPage) {
    const path = `/guest/${page}`
    if (window.location.pathname !== path) window.history.pushState({}, '', path)
    setGuestPage(page)
    setGuestMenuOpen(false)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
  function bookAgain() {
    onBack()
    window.history.pushState({}, '', '/booking')
  }
  const expiredStay = reservations.some((stay) => stay.status === 'Checked in'
    && guestCheckoutPassed(stay.departure, stay.checkoutTime ?? '11:00:00', stay.hotelTimezone ?? Intl.DateTimeFormat().resolvedOptions().timeZone, new Date(guestClock)))

  useEffect(() => {
    setRequestError('')
    setRequestsLoading(false)
    if (demoMode || !session) {
      setRequests([])
      return
    }
    let active = true
    setRequestsLoading(true)
    fetch('/api/guest/requests', {
      headers: { Authorization: `Bearer ${session.access_token}` },
    })
      .then(async (response) => {
        const result = await response.json() as { requests?: GuestRequest[]; error?: string }
        if (!response.ok) throw new Error(result.error || 'Could not load your stay requests.')
        if (active) setRequests(result.requests ?? [])
      })
      .catch((error: unknown) => {
        if (active) setRequestError(error instanceof Error ? error.message : 'Could not load your stay requests.')
      })
      .finally(() => { if (active) setRequestsLoading(false) })
    return () => { active = false }
  }, [demoMode, requestsRefresh, session?.access_token])

  useEffect(() => {
    if (demoMode || !session?.access_token) return
    const timer = window.setInterval(() => setRequestsRefresh((current) => current + 1), 20_000)
    return () => window.clearInterval(timer)
  }, [demoMode, session?.access_token])

  useEffect(() => {
    if (activeStay?.recordId && activeStay.recordId !== selectedStayId) setSelectedStayId(activeStay.recordId)
  }, [activeStay?.recordId, selectedStayId])

  useEffect(() => {
    if (demoMode || !session) return
    let active = true
    fetch('/api/guest/reviews', { headers: { Authorization: `Bearer ${session.access_token}` } })
      .then(async (response) => {
        const result = await response.json() as { reviews?: GuestReviewReceipt[]; error?: string }
        if (!response.ok) throw new Error(result.error || 'Could not load your guest reviews.')
        if (active) {
          setGuestReviews(result.reviews ?? [])
          setReviewLoadError('')
        }
      })
      .catch((error: unknown) => {
        if (active) setReviewLoadError(error instanceof Error ? error.message : 'Could not load your guest reviews.')
      })
    return () => { active = false }
  }, [demoMode, session?.access_token])

  async function submitGuestReview(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!reviewModalStay?.recordId || reviewSubmitting) return
    if (demoMode) {
      const previewReview: GuestReviewReceipt = {
        id: `demo-${Date.now()}`,
        reservation_id: reviewModalStay.recordId,
        status: 'pending',
      }
      setGuestReviews((current) => [previewReview, ...current.filter((item) => item.reservation_id !== previewReview.reservation_id)])
      setReviewModalStay(null)
      setReviewNotice('Preview only: this review was shown as awaiting approval in the demo; it was not sent to hotel staff.')
      setReviewRating(5)
      return
    }
    if (!session) return
    const form = event.currentTarget
    const formData = new FormData(form)
    setReviewSubmitting(true)
    setReviewError('')
    try {
      const response = await fetch('/api/guest/reviews', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${session.access_token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          reservationId: reviewModalStay.recordId,
          rating: reviewRating,
          title: String(formData.get('reviewTitle') ?? ''),
          body: String(formData.get('reviewBody') ?? ''),
          displayName: String(formData.get('displayName') ?? ''),
          publicationConsent: formData.get('publicationConsent') === 'on',
        }),
      })
      const result = await response.json() as { review?: GuestReviewReceipt; acknowledgementStatus?: 'sent' | 'failed' | 'unknown'; error?: string }
      if (!response.ok || !result.review) throw new Error(result.error || 'Your review could not be submitted.')
      setGuestReviews((current) => [result.review!, ...current.filter((item) => item.reservation_id !== result.review!.reservation_id)])
      setReviewModalStay(null)
      setReviewNotice(`Thank you. Your review is awaiting Guest Services approval before it appears on Guest Stories.${result.acknowledgementStatus === 'sent' ? ' A receipt was sent to your email address.' : result.acknowledgementStatus === 'failed' ? ' We could not send the email receipt; please keep this on-screen confirmation.' : ' Email receipt delivery could not be confirmed; please keep this on-screen confirmation.'}`)
      form.reset()
      setReviewRating(5)
    } catch (error) {
      setReviewError(error instanceof Error ? error.message : 'Your review could not be submitted.')
    } finally {
      setReviewSubmitting(false)
    }
  }

  const stayPanel = <div id="guest-stay">
    {activeStay ? <section className="guest-stay-card">
      {activeStay.roomImage ? <img className="guest-stay-photo" src={activeStay.roomImage} alt={`${activeStay.hotelName} · ${activeStay.room}`} /> : <div className="guest-stay-photo" />}
      <div className="guest-stay-detail">
        <div className="guest-panel-title"><div><span className="eyebrow">CURRENT STAY</span><h2>{activeStay.hotelName}</h2></div><span className="stay-confirmation"><span className="live-dot" /> Checked in</span></div>
        {activeStays.length > 1 && <label className="guest-stay-selector">Choose a current stay<select value={activeStay.recordId} onChange={(event) => setSelectedStayId(event.currentTarget.value)}>{activeStays.map((stay) => <option key={stay.recordId} value={stay.recordId}>{stay.hotelName} · {stay.room} · {stay.id}</option>)}</select></label>}
        <p>{[activeStay.hotelCity, activeStay.hotelCountry].filter(Boolean).join(', ')}</p>
        <p>{activeStay.room} <span>·</span> {activeStay.dates} <span>·</span> {activeStay.id}</p>
        <div className="stay-timing"><div><small>CHECK-IN</small><strong>{new Date(`${activeStay.arrival}T12:00:00`).toLocaleDateString('en', { weekday: 'short', month: 'short', day: 'numeric' })}</strong></div><ArrowRight size={16} /><div><small>CHECK-OUT</small><strong>{new Date(`${activeStay.departure}T12:00:00`).toLocaleDateString('en', { weekday: 'short', month: 'short', day: 'numeric' })}</strong></div><a href="/guest/services" onClick={(event) => { event.preventDefault(); navigateGuestPage('services') }}>Request a service <ArrowRight size={13} /></a></div>
      </div>
    </section> : <section className="guest-empty-stay"><CalendarDays size={21} /><strong>{expiredStay ? 'Your stay service access has ended.' : 'No active stay right now.'}</strong><span>{expiredStay ? 'Your account and booking history remain available. Book again and check in to reopen stay services.' : 'Your confirmed bookings will be waiting here.'}</span></section>}
  </div>
  const reservationPanel = reservations.length
    ? <GuestReservationList reservations={reservations} reviews={guestReviews} search={guestSearch} filter={bookingFilter} onFilterChange={setBookingFilter} onViewDetails={setBookingDetailsStay} onWriteReview={(stay) => {
      setReviewRating(5)
      setReviewError('')
      setReviewModalStay(stay)
    }} />
    : <section className="guest-bookings guest-empty-bookings" id="guest-bookings"><div className="guest-bookings-heading"><div><span className="eyebrow">YOUR RESERVATIONS</span><h2>Every stay, all in one place.</h2></div></div><div className="guest-no-bookings"><p>Your reservations will appear here once they’re linked to this account.</p><button className="button button-outline" onClick={bookAgain}>Explore available stays <ArrowRight size={14} /></button></div></section>
  const renderGuestModule = (page: GuestDashboardPage) => <GuestModulePage
    page={page}
    activeStay={activeStay}
    reservations={reservations}
    session={session}
    demoMode={demoMode}
    requests={requests}
    requestsLoading={requestsLoading}
    requestsError={requestError}
    onRequestsChange={setRequests}
    onUnreadCountChange={setUnreadNotificationCount}
    onNavigate={navigateGuestPage}
  />

  return <main className="guest-portal guest-dashboard">
    <div className={`guest-dashboard-shell ${sidebarCollapsed ? 'guest-sidebar-collapsed' : ''}`}>
      {guestMenuOpen && <button className="guest-sidebar-backdrop" aria-label="Close guest navigation" onClick={() => setGuestMenuOpen(false)} />}
      <aside className={`guest-sidebar ${guestMenuOpen ? 'guest-sidebar-open' : ''}`}>
        <div className="guest-sidebar-header">
          <a className="guest-sidebar-brand" href="/guest/overview" onClick={(event) => { event.preventDefault(); navigateGuestPage('overview') }} aria-label="Velvet Compass guest dashboard home">
            <span className="guest-sidebar-logo-wrap"><img className="guest-sidebar-logo" src="/brand/velvet-compass-dark.svg" alt="" /></span>
            <small className="guest-sidebar-brand-label">GUEST PORTAL</small>
          </a>
          <button className="guest-sidebar-collapse-toggle" type="button" aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'} aria-expanded={!sidebarCollapsed} aria-controls="guest-sidebar-navigation" title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'} onClick={() => setSidebarCollapsed((collapsed) => !collapsed)}>
            {sidebarCollapsed ? <ChevronRight size={17} /> : <ChevronLeft size={17} />}
          </button>
        </div>
        <div className="guest-property-switcher" title={activeStay?.hotelName ?? reservations[0]?.hotelName ?? 'Guest account'}><span className="guest-property-icon"><Building2 size={17} /></span><span><small>YOUR HOTEL</small><strong>{activeStay?.hotelName ?? reservations[0]?.hotelName ?? 'Guest account'}</strong></span></div>
        <nav className="guest-sidebar-nav" id="guest-sidebar-navigation" aria-label="Guest dashboard navigation">
          {(['YOUR STAY', 'SERVICES', 'ACCOUNT'] as const).map((group) => <div className="guest-sidebar-group" key={group}>
            <span className="guest-sidebar-label">{group}</span>
            {guestPortalModules.filter((module) => module.group === group).map((module) => {
              const Icon = module.icon
              const count = module.page === 'requests'
                ? openRequestCount
                : module.page === 'notifications'
                  ? unreadNotificationCount
                : requests.filter((request) => request.category === module.page && !['completed', 'cancelled', 'closed'].includes(request.status.toLowerCase())).length
              return <a className={`guest-sidebar-link ${guestPage === module.page ? 'guest-sidebar-link-active' : ''}`} key={module.page} href={`/guest/${module.page}`} aria-current={guestPage === module.page ? 'page' : undefined} title={module.label} onClick={(event) => { event.preventDefault(); navigateGuestPage(module.page) }}><Icon size={17} /><span>{module.label}</span>{count > 0 && <span className="guest-sidebar-count">{count > 99 ? '99+' : count}</span>}</a>
            })}
          </div>)}
        </nav>
        <div className="guest-sidebar-bottom">
          <div className="guest-sidebar-help" title="Need a hand?"><span className="guest-help-icon"><Headphones size={17} /></span><strong>Need a hand?</strong><p>Our team is here to make your stay special.</p><a href="/guest/messages" onClick={(event) => { event.preventDefault(); navigateGuestPage('messages') }}>Chat with the hotel team <ArrowRight size={13} /></a></div>
          <div className="guest-account-card"><span className="guest-account-avatar">{guestName.slice(0, 1).toUpperCase()}</span><span><strong>{guestName}</strong><small>{demoMode ? 'Preview account' : 'Guest account'}</small></span><button type="button" aria-label={demoMode ? 'Return to hotel' : 'Sign out'} title={demoMode ? 'Return to hotel' : 'Sign out'} onClick={onBack}><LogOut size={16} /></button></div>
        </div>
      </aside>
      <section className="guest-dashboard-main">
        <header className="guest-dashboard-topbar">
          <button className="guest-menu-toggle" type="button" aria-label={guestMenuOpen ? 'Close guest menu' : 'Open guest menu'} aria-expanded={guestMenuOpen} aria-controls="guest-sidebar-navigation" onClick={() => setGuestMenuOpen(!guestMenuOpen)}>{guestMenuOpen ? <X size={19} /> : <Menu size={19} />}</button>
          <div className="guest-breadcrumb"><span>Guest portal</span><span>/</span><strong>{pageTitles[guestPage]}</strong></div>
          <label className="guest-dashboard-search"><Search size={16} /><input type="search" aria-label="Search reservations" aria-controls="guest-bookings" placeholder="Search hotel, room, dates or confirmation" value={guestSearch} onChange={(event) => { setGuestSearch(event.currentTarget.value); if (guestPage !== 'reservations') navigateGuestPage('reservations') }} />{guestSearch && <button type="button" aria-label="Clear reservation search" onClick={() => setGuestSearch('')}><X size={15} /></button>}</label>
          <a className="guest-topbar-help" href="/guest/help" onClick={(event) => { event.preventDefault(); navigateGuestPage('help') }}><CircleHelp size={17} /><span>Help</span></a>
          <button className="guest-topbar-signout" type="button" onClick={onBack}><LogOut size={16} /><span>{demoMode ? 'Back to hotel' : 'Sign out'}</span></button>
        </header>
        <div className="guest-dashboard-content" id={`guest-${guestPage}`}>
          <div className="guest-page-heading"><div><span className="guest-page-kicker">{guestPage === 'overview' ? 'WELCOME BACK' : 'YOUR STAY'}</span><h1>{guestPage === 'overview' ? 'Your stay, made simple' : pageTitles[guestPage]}</h1><p>{guestPage === 'overview' ? 'Your stays, reservations, and hotel services in one place.' : guestPage === 'messages' ? 'A private, direct line to the team at your hotel.' : `Manage your ${pageTitles[guestPage].toLowerCase()} and hotel services in one place.`}</p></div>{!activeStay && <button className="guest-book-stay-button" type="button" onClick={bookAgain}><Plus size={16} /> Explore stays</button>}</div>
          {guestPage === 'overview' && <>
            {renderGuestModule('overview')}
            {reviewLoadError && <p className="guest-review-error" role="alert">{reviewLoadError}</p>}
            {reviewNotice && <p className="guest-review-success" role="status"><Check size={15} />{reviewNotice}</p>}
          </>}
          {guestPage === 'stay' && <div className="guest-page-panels">{stayPanel}{renderGuestModule('stay')}</div>}
          {guestPage === 'services' && <div className="guest-page-panels">{renderGuestModule('services')}</div>}
          {guestPage === 'requests' && <div className="guest-page-panels">{renderGuestModule('requests')}</div>}
          {guestPage === 'messages' && <GuestChat audience="guest" session={session} demoMode={demoMode} reservationId={activeStay?.recordId} hotelName={activeStay?.hotelName} />}
          {guestPage === 'reservations' && <>{reviewLoadError && <p className="guest-review-error" role="alert">{reviewLoadError}</p>}{reviewNotice && <p className="guest-review-success" role="status"><Check size={15} />{reviewNotice}</p>}<div className="guest-page-panels">{reservationPanel}</div></>}
          {!['overview', 'stay', 'services', 'requests', 'messages', 'reservations'].includes(guestPage) && <div className="guest-page-panels">{renderGuestModule(guestPage)}</div>}
          <footer className="guest-dashboard-footer"><span>Velvet Compass · A thoughtful stay, beautifully run.</span><button type="button" onClick={onBack}>{demoMode ? 'Return to the hotel website' : 'Sign out securely'} <ArrowRight size={13} /></button></footer>
        </div>
      </section>
    </div>
    {reviewModalStay && <GuestReviewFormModal stay={reviewModalStay} demoMode={demoMode} rating={reviewRating} setRating={setReviewRating} submitting={reviewSubmitting} error={reviewError} onSubmit={submitGuestReview} onClose={() => { if (!reviewSubmitting) setReviewModalStay(null) }} />}
    {bookingDetailsStay && <GuestBookingDetailsModal stay={bookingDetailsStay} review={guestReviews.find((item) => item.reservation_id === bookingDetailsStay.recordId)} onClose={() => setBookingDetailsStay(null)} onWriteReview={() => { setReviewRating(5); setReviewError(''); setReviewModalStay(bookingDetailsStay); setBookingDetailsStay(null) }} />}
  </main>
}

function GuestReservationList({ reservations, reviews, search, filter, onFilterChange, onWriteReview, onViewDetails }: {
  reservations: Reservation[]
  reviews: GuestReviewReceipt[]
  search: string
  filter: 'all' | 'active' | 'past'
  onFilterChange: (filter: 'all' | 'active' | 'past') => void
  onWriteReview: (stay: Reservation) => void
  onViewDetails: (stay: Reservation) => void
}) {
  if (!reservations.length) return null
  const filteredReservations = reservations.filter((stay) => {
    const isPast = ['Checked out', 'Cancelled'].includes(stay.status)
    const matchesFilter = filter === 'all' || (filter === 'past' ? isPast : !isPast)
    const searchText = `${stay.hotelName} ${stay.hotelCity ?? ''} ${stay.hotelCountry ?? ''} ${stay.room} ${stay.id} ${stay.dates} ${stay.arrival} ${stay.departure} ${stay.status} ${stay.amount} ${stay.currency ?? ''}`.toLocaleLowerCase()
    const searchTerms = search.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean)
    return matchesFilter && searchTerms.every((term) => searchText.includes(term))
  })
  return <section className="guest-bookings" id="guest-bookings"><div className="guest-bookings-heading"><div><span className="eyebrow">YOUR RESERVATIONS</span><h2>Every stay, all in one place.</h2></div><span className="guest-booking-total">{reservations.length} {reservations.length === 1 ? 'reservation' : 'reservations'}</span></div><div className="guest-booking-filters" role="group" aria-label="Filter reservations">{([['all', 'All stays'], ['active', 'Active'], ['past', 'Past stays']] as const).map(([value, label]) => <button key={value} className={filter === value ? 'guest-filter-active' : ''} aria-pressed={filter === value} onClick={() => onFilterChange(value)}>{label}</button>)}</div><span className="sr-only" aria-live="polite">{filteredReservations.length} of {reservations.length} reservations match your search and filter.</span>{filteredReservations.length ? <div className="guest-booking-table-wrap"><table className="guest-booking-table"><thead><tr><th scope="col">HOTEL & ROOM</th><th scope="col">DATES</th><th scope="col">CONFIRMATION</th><th scope="col">TOTAL</th><th scope="col">STATUS</th><th scope="col"><span className="sr-only">Actions</span></th></tr></thead><tbody>{filteredReservations.map((stay) => {
    const review = reviews.find((item) => item.reservation_id === stay.recordId)
    return <tr key={stay.recordId ?? stay.id}><td><span className="guest-table-hotel"><span className="guest-booking-icon"><BedDouble size={17} /></span><span><strong>{stay.hotelName}</strong><small>{stay.room} · {[stay.hotelCity, stay.hotelCountry].filter(Boolean).join(', ') || 'Hotel location'}</small></span></span></td><td>{stay.dates}</td><td><span className="guest-confirmation-code">{stay.id}</span></td><td>{new Intl.NumberFormat('en', { style: 'currency', currency: stay.currency || 'NGN', maximumFractionDigits: 2 }).format(stay.amount)}</td><td><span className={`guest-booking-status status-${statusClass[stay.status]}`}>{stay.status}</span>{review && <small className={`guest-review-receipt receipt-${review.status}`}>{review.status === 'pending' ? 'Awaiting approval' : review.status === 'published' ? 'Published' : 'Not approved'}</small>}</td><td><span className="guest-table-actions"><button className="guest-table-action" onClick={() => onViewDetails(stay)}>Details</button>{stay.status === 'Checked out' && stay.recordId && !review && <button className="guest-table-action" onClick={() => onWriteReview(stay)}><Star size={13} /> Review</button>}</span></td></tr>
  })}</tbody></table></div> : <div className="guest-booking-empty"><Search size={18} /><strong>No reservations found</strong><span>Try a different search or filter.</span></div>}</section>
}

function GuestBookingDetailsModal({ stay, review, onClose, onWriteReview }: {
  stay: Reservation
  review?: GuestReviewReceipt
  onClose: () => void
  onWriteReview: () => void
}) {
  useEffect(() => {
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', closeOnEscape)
    return () => window.removeEventListener('keydown', closeOnEscape)
  }, [onClose])

  return <div className="guest-detail-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
    <section className="guest-detail-dialog" role="dialog" aria-modal="true" aria-labelledby="guest-detail-title">
      <header><span className="guest-booking-icon"><BedDouble size={18} /></span><button aria-label="Close reservation details" onClick={onClose}><X size={18} /></button></header>
      <span className="guest-page-kicker">RESERVATION DETAILS</span>
      <h2 id="guest-detail-title">{stay.hotelName}</h2>
      <p className="guest-detail-location">{stay.room} · {[stay.hotelCity, stay.hotelCountry].filter(Boolean).join(', ') || 'Hotel location'}</p>
      <div className="guest-detail-status"><span className={`guest-booking-status status-${statusClass[stay.status]}`}>{stay.status}</span><span>Confirmation {stay.id}</span></div>
      <dl>
        <div><dt>Stay dates</dt><dd>{stay.dates}</dd></div>
        <div><dt>Check-in</dt><dd>{new Date(`${stay.arrival}T12:00:00`).toLocaleDateString('en', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}</dd></div>
        <div><dt>Check-out</dt><dd>{new Date(`${stay.departure}T12:00:00`).toLocaleDateString('en', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}</dd></div>
        <div><dt>Total</dt><dd>{new Intl.NumberFormat('en', { style: 'currency', currency: stay.currency || 'NGN', maximumFractionDigits: 2 }).format(stay.amount)}</dd></div>
      </dl>
      {review && <p className="guest-detail-review">Review status: {review.status === 'pending' ? 'Awaiting approval' : review.status === 'published' ? 'Published on Guest Stories' : 'Not approved for publication'}</p>}
      <footer>{stay.status === 'Checked out' && !review && <button className="button button-outline" onClick={onWriteReview}><Star size={14} /> Share your stay</button>}<button className="button button-primary" onClick={onClose}>Done</button></footer>
    </section>
  </div>
}

function HotelNewsPage({ pathname, routeLink, propertySlug, hotelName, hotelLocationLabel }: {
  pathname: string
  routeLink: (path: string, label: ReactNode, className?: string) => ReactNode
  propertySlug: string
  hotelName: string
  hotelLocationLabel: string
}) {
  const [posts, setPosts] = useState<HotelNewsPost[]>([])
  const [post, setPost] = useState<HotelNewsPost | null>(null)
  const [edition, setEdition] = useState<'all' | HotelNewsPost['edition']>('all')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [retry, setRetry] = useState(0)
  const articleSlug = pathname.startsWith('/news/') ? pathname.slice('/news/'.length) : ''
  const editionNames = { weekly: 'Weekly notes', monthly: 'Monthly journal', yearly: 'Year in review' }

  useEffect(() => {
    let active = true
    async function loadJournal() {
      setLoading(true)
      setError('')
      setPost(null)
      try {
        const endpoint = new URL(articleSlug
          ? `/api/public/news/${encodeURIComponent(articleSlug)}`
          : `/api/public/news${edition === 'all' ? '' : `?edition=${edition}`}`, window.location.origin)
        if (propertySlug) endpoint.searchParams.set('property', propertySlug)
        const response = await fetch(`${endpoint.pathname}${endpoint.search}`)
        const result = await response.json() as { posts?: HotelNewsPost[]; post?: HotelNewsPost; error?: string }
        if (!response.ok) throw new Error(result.error || 'The hotel journal could not be loaded.')
        if (articleSlug) {
          if (!result.post) throw new Error('This journal article is not available.')
          if (active) setPost(result.post)
        } else {
          if (!Array.isArray(result.posts)) throw new Error('The hotel journal returned an invalid response.')
          if (active) setPosts(result.posts)
        }
      } catch (loadError) {
        if (active) setError(loadError instanceof Error ? loadError.message : 'The hotel journal could not be loaded.')
      } finally {
        if (active) setLoading(false)
      }
    }
    void loadJournal()
    return () => { active = false }
  }, [articleSlug, edition, propertySlug, retry])

  const banner = <section className="cappa-news-banner">
    <div className="cappa-news-banner-shade" />
    <div className="cappa-news-banner-inner"><span>THE VELVET JOURNAL</span><h1>{articleSlug ? 'The Journal' : <>News &amp; <em>stories.</em></>}</h1><p>Thoughtful notes on the people, places, and moments around a stay.</p></div>
    <div className="cappa-news-banner-caption"><span>{hotelName}{hotelLocationLabel && <> <i /> {hotelLocationLabel.toUpperCase()}</>}</span><span>STORIES, CONSIDERED</span></div>
  </section>

  if (articleSlug) return <main className="cappa-news-page">
    {banner}
    <div className="cappa-news-container cappa-news-article-page">
      {error ? <div className="cappa-news-state" role="alert"><p>{error}</p><button className="button button-outline" onClick={() => setRetry((value) => value + 1)}>Try again</button>{routeLink('/news', 'Back to the journal')}</div>
        : loading ? <div className="cappa-news-state" role="status">Loading this story…</div>
          : post && <article className="cappa-news-article">
            <div className="cappa-news-article-heading">{routeLink('/news', 'The Journal', 'cappa-news-back')}<span>{post.category} <i /> {editionNames[post.edition]}</span><h1>{post.title}</h1><p>{new Date(post.published_at ?? '').toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' })}</p></div>
            <img className="cappa-news-article-cover" src={post.cover_image} alt="" />
            <div className="cappa-news-article-layout"><div className="cappa-news-article-body">{post.body.split(/\n{2,}/).filter(Boolean).map((paragraph, index) => <p key={index}>{paragraph}</p>)}{routeLink('/booking', <>Plan a stay <ArrowRight size={14} /></>, 'cappa-news-article-cta')}</div>
              <aside className="cappa-news-article-aside"><span>FROM THE JOURNAL</span><p>Stories and notes from The Velvet House, gathered with care.</p>{routeLink('/news', <>More stories <ArrowRight size={14} /></>, 'cappa-news-aside-link')}</aside></div>
          </article>}
    </div>
  </main>

  const featured = posts[0]
  return <main className="cappa-news-page">
    {banner}
    <section className="cappa-news-section">
      <div className="cappa-news-container">
        <div className="cappa-news-heading"><div><span>THE JOURNAL</span><h2>News &amp; <em>stories.</em></h2></div><p>Seasonal notes, hotel news, and thoughtful discoveries from the people and places that shape each stay.</p></div>
        <div className="cappa-news-edition-tabs" role="group" aria-label="Filter journal by edition">
          {(['all', 'weekly', 'monthly', 'yearly'] as const).map((value) => <button type="button" className={edition === value ? 'is-active' : ''} aria-pressed={edition === value} onClick={() => setEdition(value)} key={value}>{value === 'all' ? 'All stories' : editionNames[value]}</button>)}
        </div>
        {error ? <div className="cappa-news-state" role="alert"><p>{error}</p><button className="button button-outline" onClick={() => setRetry((value) => value + 1)}>Try again</button></div>
          : loading ? <div className="cappa-news-state" role="status">Gathering the latest stories…</div>
            : posts.length ? <>
              {featured && <article className="cappa-news-featured">
                <img src={featured.cover_image} alt="" />
                <div className="cappa-news-featured-copy"><span>{featured.category} <i /> {editionNames[featured.edition]}</span><h3>{routeLink(`/news/${featured.slug}`, featured.title)}</h3><p>{featured.excerpt}</p><small>{new Date(featured.published_at ?? '').toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' })}</small>{routeLink(`/news/${featured.slug}`, <>Read the story <ArrowRight size={14} /></>, 'cappa-news-read-link')}</div>
              </article>}
              <div className="cappa-news-card-grid" aria-label="Hotel journal articles">{posts.slice(1).map((item) => <article className="cappa-news-card" key={item.id}>
                {routeLink(`/news/${item.slug}`, <img src={item.cover_image} alt="" loading="lazy" />, 'cappa-news-card-image')}
                <div className="cappa-news-card-copy"><span>{item.category} <i /> {editionNames[item.edition]}</span><h3>{routeLink(`/news/${item.slug}`, item.title)}</h3><p>{item.excerpt}</p><div>{new Date(item.published_at ?? '').toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' })}{routeLink(`/news/${item.slug}`, <>Read more <ArrowRight size={13} /></>, 'cappa-news-read-link')}</div></div>
              </article>)}</div>
            </> : <div className="cappa-news-state cappa-news-empty"><Newspaper size={23} /><span>THE NEXT EDITION IS IN THE MAKING</span><h2>Good stories take<br /><em>thoughtful time.</em></h2><p>New hotel news and journal articles will appear here after editorial review and publication.</p>{routeLink('/experience', <>Discover the hotel <ArrowRight size={14} /></>, 'cappa-news-read-link')}</div>}
        <aside className="cappa-news-edition-note"><span>OUR EDITIONS</span><p>Weekly notes, monthly stories, and an annual look back—each edition is reviewed by the hotel before it goes live.</p></aside>
      </div>
    </section>
  </main>
}

function GuestReviewFormModal({ stay, demoMode, rating, setRating, submitting, error, onSubmit, onClose }: {
  stay: Reservation
  demoMode: boolean
  rating: number
  setRating: (rating: number) => void
  submitting: boolean
  error: string
  onSubmit: (event: FormEvent<HTMLFormElement>) => void
  onClose: () => void
}) {
  return <div className="modal-backdrop guest-review-backdrop" role="presentation" onMouseDown={(event) => {
    if (event.target === event.currentTarget && !submitting) onClose()
  }}>
    <section className="modal-card guest-review-modal" role="dialog" aria-modal="true" aria-labelledby="guest-review-title">
      <div className="modal-header"><div><span className="eyebrow">YOUR STAY · {stay.id}</span><h2 id="guest-review-title">Share your story.</h2></div><button className="icon-button" aria-label="Close review form" onClick={onClose} disabled={submitting}><X size={18} /></button></div>
      <p className="modal-description">{demoMode ? 'Preview only: your review will appear in this demo but will not be sent to hotel staff.' : 'Your review will be checked by the Guest Services team before it appears on the public Guest Stories page.'}</p>
      <form className="guest-review-form" onSubmit={onSubmit}>
        <fieldset className="guest-review-rating"><legend>Your rating</legend><div role="group" aria-label="Choose a rating from one to five stars">{[1, 2, 3, 4, 5].map((value) => <button key={value} type="button" className={value <= rating ? 'guest-review-star is-selected' : 'guest-review-star'} aria-label={`${value} ${value === 1 ? 'star' : 'stars'}`} aria-pressed={rating === value} onClick={() => setRating(value)}><Star size={25} fill={value <= rating ? 'currentColor' : 'none'} /></button>)}</div></fieldset>
        <label>Review title <span className="booking-field-optional">Optional</span><input name="reviewTitle" maxLength={100} placeholder="A thoughtful stay" /></label>
        <label>Your review<textarea name="reviewBody" rows={5} minLength={20} maxLength={2000} placeholder="What made your stay memorable?" required /></label>
        <label>Display name <span className="booking-field-optional">Optional</span><input name="displayName" maxLength={80} placeholder="Shown publicly if you provide one" /></label>
        <label className="guest-review-consent"><input type="checkbox" name="publicationConsent" required={!demoMode} />{demoMode ? ' Preview only: this review will not be sent to hotel staff or published.' : ' I agree that the hotel may publish this review after approval. My name will be shown only if I provide a display name.'}</label>
        {error && <div className="form-error" role="alert">{error}</div>}
        <div className="modal-actions"><button type="button" className="button button-outline" onClick={onClose} disabled={submitting}>Cancel</button><button type="submit" className="button button-primary" disabled={submitting}>{submitting ? 'Sending for approval…' : demoMode ? 'Preview review' : 'Submit review'} <ArrowRight size={14} /></button></div>
      </form>
    </section>
  </div>
}

function GuestTestimonialsPage({ routeLink, propertySlug }: {
  routeLink: (path: string, label: ReactNode, className?: string) => ReactNode
  propertySlug: string
}) {
  const [testimonials, setTestimonials] = useState<PublicTestimonial[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [retry, setRetry] = useState(0)

  useEffect(() => {
    let active = true
    async function loadTestimonials() {
      setLoading(true)
      setError('')
      try {
        const response = await fetch(propertySlug
          ? `/api/public/testimonials?property=${encodeURIComponent(propertySlug)}`
          : '/api/public/testimonials')
        const result = await response.json() as { testimonials?: PublicTestimonial[]; error?: string }
        if (!response.ok) throw new Error(result.error || 'Guest stories could not be loaded.')
        if (active) setTestimonials(result.testimonials ?? [])
      } catch (loadError) {
        if (active) setError(loadError instanceof Error ? loadError.message : 'Guest stories could not be loaded.')
      } finally {
        if (active) setLoading(false)
      }
    }
    void loadTestimonials()
    return () => { active = false }
  }, [propertySlug, retry])

  return <main className="public-page editorial-page guest-stories-page">
    <div className="public-page-heading"><span className="public-eyebrow"><i /> GUEST STORIES</span><h1>Every stay has<br /><em>a story.</em></h1><p>Thoughtful words from guests who have stayed with us. Every story is reviewed by our Guest Services team and published only with the guest’s consent.</p></div>
    {loading ? <div className="guest-stories-state" role="status"><span className="loading-mark"><span /></span><p>Loading approved guest stories…</p></div>
      : error ? <div className="guest-stories-state guest-stories-error" role="alert"><p>{error}</p><button className="button button-outline" onClick={() => setRetry((value) => value + 1)}>Try again</button></div>
        : testimonials.length ? <section className="guest-testimonial-grid" aria-label="Approved guest stories">{testimonials.map((review) => <article className="guest-testimonial-card" key={review.id}>
          <div className="guest-testimonial-stars" aria-label={`${review.rating} out of 5 stars`}>{Array.from({ length: 5 }, (_, index) => <Star key={index} size={15} fill={index < review.rating ? 'currentColor' : 'none'} />)}</div>
          {review.title && <h2>{review.title}</h2>}<blockquote>{review.body}</blockquote>
          <div className="guest-testimonial-attribution"><span>{review.display_name || 'Verified guest'}</span><small>Verified stay · {new Date(review.created_at).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}</small></div>
        </article>)}</section>
          : <div className="guest-stories-state"><span className="guest-stories-mark"><Star size={19} /></span><h2>Our first guest stories are on their way.</h2><p>Approved reviews will appear here after a completed stay. We never publish sample or unverified testimonials.</p>{routeLink('/booking', <>Plan a stay <ArrowRight size={15} /></>, 'public-book-link')}</div>}
  </main>
}

function AuthScreen({ portal, onSignedIn, onDemoAccess, onBack }: { portal: AuthPortal; onSignedIn: (session: Session) => void; onDemoAccess: (profile: DemoAccessProfile) => void; onBack: () => void }) {
  return portal === 'guest'
    ? <GuestAuthScreen onSignedIn={onSignedIn} onDemoAccess={onDemoAccess} onBack={onBack} />
    : <EmployeeAuthScreen onSignedIn={onSignedIn} onDemoAccess={onDemoAccess} onBack={onBack} />
}

function DemoAccessPanel({ onSelect }: { onSelect: (profile: DemoAccessProfile) => void }) {
  const [selectedId, setSelectedId] = useState('')

  return <details className="demo-access-panel">
    <summary>Open a demo dashboard</summary>
    <p>Choose a sample role to preview its dashboard. These profiles are local only; they are not real accounts and never connect to hotel data.</p>
    <label htmlFor="demo-profile-select">Demo profile</label>
    <select id="demo-profile-select" value={selectedId} onChange={(event) => setSelectedId(event.currentTarget.value)}>
      <option value="">Select a dashboard</option>
      {demoAccessProfiles.map((profile) => <option value={profile.id} key={profile.id}>{profile.name} · {profile.email}</option>)}
    </select>
    <button className="button button-outline" type="button" disabled={!selectedId} onClick={() => {
      const profile = demoAccessProfiles.find((item) => item.id === selectedId)
      if (profile) onSelect(profile)
    }}>Open local preview <ArrowRight size={14} /></button>
  </details>
}

function getAuthFailureMessage(error: unknown, action: 'sign-in' | 'verification' | 'reset' | 'link') {
  const status = typeof error === 'object' && error !== null && 'status' in error && typeof error.status === 'number'
    ? error.status
    : null

  if (status === 429) return 'Too many attempts. Please wait a few minutes and try again.'
  if (action === 'sign-in' && (status === 400 || status === 401)) return 'We could not verify those details. Check your email and password, then try again.'
  if (action === 'verification') return 'We could not verify that code. Check it and try again.'
  if (action === 'reset') return 'We could not send a reset link right now. Please try again shortly.'
  if (action === 'link') return 'We could not send a sign-in link right now. Please try again shortly.'
  return 'Sign-in could not be completed securely. Check your connection and try again.'
}

function waitForAuthSuccessAnimation() {
  const duration = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 80 : 760
  return new Promise<void>((resolve) => window.setTimeout(resolve, duration))
}

function AuthSuccessOverlay({ audience }: { audience: 'guest' | 'employee' }) {
  return (
    <div className="auth-result-overlay" role="status" aria-live="polite">
      <div className="auth-success-mark"><Check size={27} aria-hidden="true" /></div>
      <strong>Identity verified</strong>
      <span>{audience === 'guest' ? 'Opening your guest account…' : 'Opening your team workspace…'}</span>
      <i className="auth-success-progress" aria-hidden="true" />
    </div>
  )
}

function AuthLoadingOverlay({ audience }: { audience: 'guest' | 'employee' }) {
  return (
    <div className="auth-result-overlay auth-loading-overlay" role="status" aria-live="polite">
      <div className="auth-loading-mark"><ShieldCheck size={25} aria-hidden="true" /></div>
      <strong>Verifying securely</strong>
      <span>{audience === 'guest' ? 'Confirming your guest account…' : 'Confirming your team access…'}</span>
      <i className="auth-success-progress" aria-hidden="true" />
    </div>
  )
}

function setInlineComputedStyles(source: Element, target: Element) {
  const computed = window.getComputedStyle(source)
  const fontFamily = /\bserif\b/i.test(computed.fontFamily)
    ? 'Georgia, "Times New Roman", serif'
    : 'Arial, Helvetica, sans-serif'
  let style = ''
  for (const property of computed) {
    style += `${property}:${computed.getPropertyValue(property)};`
  }
  style += `font-family:${fontFamily};`
  target.setAttribute('style', style)
}

function cloneAuthNode(source: Node): Node {
  if (!(source instanceof Element)) return source.cloneNode(true)

  const clone = source.cloneNode(false) as Element
  setInlineComputedStyles(source, clone)

  if (source.classList.contains('auth-page')) {
    const before = window.getComputedStyle(source, '::before')
    if (before.content !== 'none' && before.content !== 'normal') {
      const pseudo = document.createElement('span')
      const style = window.getComputedStyle(source, '::before')
      for (const property of style) pseudo.style.setProperty(property, style.getPropertyValue(property))
      pseudo.setAttribute('aria-hidden', 'true')
      clone.appendChild(pseudo)
    }
  }

  for (const child of Array.from(source.childNodes)) clone.appendChild(cloneAuthNode(child))

  if (source instanceof HTMLInputElement && clone instanceof HTMLInputElement) {
    const secretInput = source.type === 'password'
      || source.classList.contains('auth-password-input')
      || source.autocomplete === 'one-time-code'
    clone.value = secretInput ? '••••••••' : source.value
    clone.setAttribute('value', clone.value)
  } else if (source instanceof HTMLTextAreaElement && clone instanceof HTMLTextAreaElement) {
    clone.value = source.value
    clone.textContent = source.value
  } else if (source instanceof HTMLSelectElement && clone instanceof HTMLSelectElement) {
    clone.value = source.value
    for (const [index, option] of Array.from(clone.options).entries()) {
      if (source.options[index]?.selected) option.setAttribute('selected', '')
      else option.removeAttribute('selected')
    }
  }

  if (source.classList.contains('auth-page')) {
    const after = window.getComputedStyle(source, '::after')
    if (after.content !== 'none' && after.content !== 'normal') {
      const pseudo = document.createElement('span')
      for (const property of after) pseudo.style.setProperty(property, after.getPropertyValue(property))
      pseudo.setAttribute('aria-hidden', 'true')
      clone.appendChild(pseudo)
    }
  }

  return clone
}

async function captureAuthScreen(): Promise<Blob | null> {
  const authPage = document.querySelector<HTMLElement>('.auth-page')
  if (!authPage) return null

  const width = Math.max(1, Math.ceil(window.innerWidth))
  const height = Math.max(1, Math.ceil(window.innerHeight))
  const clone = cloneAuthNode(authPage) as HTMLElement
  clone.style.setProperty('position', 'fixed', 'important')
  clone.style.setProperty('inset', '0', 'important')
  clone.style.setProperty('width', `${width}px`, 'important')
  clone.style.setProperty('height', `${height}px`, 'important')
  clone.style.setProperty('min-height', `${height}px`, 'important')
  clone.style.setProperty('overflow', 'hidden', 'important')
  clone.style.setProperty('animation', 'none', 'important')
  clone.style.setProperty('transform', 'none', 'important')

  try {
    const sourceImages = Array.from(authPage.querySelectorAll('img'))
    const clonedImages = Array.from(clone.querySelectorAll('img'))
    await Promise.all(sourceImages.map(async (source, index) => {
      const sourceUrl = new URL(source.currentSrc || source.src, window.location.href)
      if (sourceUrl.origin !== window.location.origin) {
        throw new Error('The login screen contains an image from an unsupported origin.')
      }

      const response = await fetch(sourceUrl, { credentials: 'same-origin' })
      if (!response.ok) throw new Error(`Could not load a login screen image (${response.status}).`)
      const imageBlob = await response.blob()
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader()
        reader.onload = () => typeof reader.result === 'string'
          ? resolve(reader.result)
          : reject(new Error('Could not encode a login screen image.'))
        reader.onerror = () => reject(reader.error ?? new Error('Could not read a login screen image.'))
        reader.readAsDataURL(imageBlob)
      })
      if (!clonedImages[index]) throw new Error('A login screen image could not be matched to its snapshot.')
      clonedImages[index].src = dataUrl
    }))
  } catch (error) {
    console.error('Could not prepare login screen images for the failure animation.', error)
    return null
  }

  const wrapper = document.createElement('div')
  wrapper.setAttribute('xmlns', 'http://www.w3.org/1999/xhtml')
  wrapper.setAttribute('style', `width:${width}px;height:${height}px;overflow:hidden`)
  const pseudoStyles = document.createElement('style')
  pseudoStyles.textContent = '.auth-page::before,.auth-page::after{display:none!important}'
  wrapper.appendChild(pseudoStyles)
  clone.classList.remove('auth-page-failed')
  clone.querySelector('.auth-card-failed')?.classList.remove('auth-card-failed')
  clone.querySelectorAll('.auth-error').forEach((message) => message.remove())
  wrapper.appendChild(clone)

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><foreignObject width="100%" height="100%">${new XMLSerializer().serializeToString(wrapper)}</foreignObject></svg>`
  return new Blob([svg], { type: 'image/svg+xml;charset=utf-8' })
}

function clipVoronoiCell(polygon: Array<[number, number]>, point: [number, number], other: [number, number]) {
  const [x, y] = point
  const [otherX, otherY] = other
  const normalX = 2 * (otherX - x)
  const normalY = 2 * (otherY - y)
  const limit = otherX * otherX + otherY * otherY - x * x - y * y
  const clipped: Array<[number, number]> = []

  for (let index = 0; index < polygon.length; index += 1) {
    const start = polygon[index]
    const end = polygon[(index + 1) % polygon.length]
    const startDistance = normalX * start[0] + normalY * start[1] - limit
    const endDistance = normalX * end[0] + normalY * end[1] - limit
    const startInside = startDistance <= 0
    const endInside = endDistance <= 0

    if (startInside) clipped.push(start)
    if (startInside !== endInside) {
      const ratio = startDistance / (startDistance - endDistance)
      clipped.push([
        start[0] + (end[0] - start[0]) * ratio,
        start[1] + (end[1] - start[1]) * ratio,
      ])
    }
  }

  return clipped
}

function createGlassFragments(width: number, height: number, originX: number, originY: number) {
  const targetCount = Math.min(110, Math.max(36, Math.round(width * height / 22000)))
  const radialPoints: Array<[number, number]> = []
  for (const [count, radius] of [[8, 42], [14, 105]] as const) {
    for (let index = 0; index < count; index += 1) {
      const angle = (Math.PI * 2 * index) / count + (Math.random() - 0.5) * 0.18
      const distance = radius * (0.82 + Math.random() * 0.36)
      radialPoints.push([
        Math.max(1, Math.min(width - 1, originX + Math.cos(angle) * distance)),
        Math.max(1, Math.min(height - 1, originY + Math.sin(angle) * distance)),
      ])
    }
  }
  const gridCount = Math.max(24, targetCount - radialPoints.length)
  const columns = Math.max(5, Math.round(Math.sqrt(gridCount * width / height)))
  const rows = Math.max(6, Math.ceil(gridCount / columns))
  const cellWidth = width / columns
  const cellHeight = height / rows
  const points: Array<[number, number]> = [...radialPoints]

  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      points.push([
        (column + 0.5 + (Math.random() - 0.5) * 0.9) * cellWidth,
        (row + 0.5 + (Math.random() - 0.5) * 0.9) * cellHeight,
      ])
    }
  }

  return points.map((point) => {
    let polygon: Array<[number, number]> = [[0, 0], [width, 0], [width, height], [0, height]]
    for (const other of points) {
      if (other !== point) polygon = clipVoronoiCell(polygon, point, other)
      if (polygon.length === 0) break
    }

    const center = polygon.reduce<[number, number]>((total, vertex) => [
      total[0] + vertex[0] / polygon.length,
      total[1] + vertex[1] / polygon.length,
    ], [0, 0])
    return {
      polygon,
      center,
      speed: 250 + Math.random() * 260,
      drift: (Math.random() - 0.5) * 180,
      verticalKick: (Math.random() - 0.5) * 150,
      gravity: 420 + Math.random() * 380,
      spin: (Math.random() - 0.5) * 5.5,
      delay: Math.random() * 70,
    }
  }).filter((fragment) => fragment.polygon.length >= 3)
}

function createGlassCracks(width: number, height: number, originX: number, originY: number) {
  const paths: Array<{ points: Array<[number, number]>; delay: number; lengths: number[]; total: number }> = []

  for (let index = 0; index < 12; index += 1) {
    const angle = (Math.PI * 2 * index) / 12 + (Math.random() - 0.5) * 0.24
    const directionX = Math.cos(angle)
    const directionY = Math.sin(angle)
    const horizontalLimit = directionX > 0 ? (width - originX) / directionX : -originX / directionX
    const verticalLimit = directionY > 0 ? (height - originY) / directionY : -originY / directionY
    const reach = Math.min(horizontalLimit, verticalLimit)
    const points: Array<[number, number]> = [[originX, originY]]

    for (const fraction of [0.27, 0.54, 0.78, 1]) {
      const distance = reach * fraction
      const jitter = fraction === 1 ? 0 : (Math.random() - 0.5) * Math.min(26, reach * 0.04)
      points.push([
        originX + directionX * distance - directionY * jitter,
        originY + directionY * distance + directionX * jitter,
      ])
    }
    const addPath = (pathPoints: Array<[number, number]>, delay: number) => {
      const lengths = pathPoints.slice(1).map((point, index) => Math.hypot(point[0] - pathPoints[index][0], point[1] - pathPoints[index][1]))
      paths.push({ points: pathPoints, delay, lengths, total: lengths.reduce((sum, length) => sum + length, 0) })
    }
    addPath(points, 0)

    for (const fraction of [0.35, 0.58, 0.8]) {
      if (Math.random() < 0.4) continue
      const distance = reach * fraction
      const startX = originX + directionX * distance
      const startY = originY + directionY * distance
      const branchAngle = angle + (Math.random() < 0.5 ? -1 : 1) * (0.35 + Math.random() * 0.55)
      const branchLength = Math.min(75 + Math.random() * 105, reach * 0.2)
      addPath([
        [startX, startY],
        [startX + Math.cos(branchAngle) * branchLength * 0.55, startY + Math.sin(branchAngle) * branchLength * 0.55],
        [startX + Math.cos(branchAngle) * branchLength, startY + Math.sin(branchAngle) * branchLength],
      ], fraction * 150)
    }
  }

  return paths
}

function AuthShatterEffect({ snapshot, onStart, onComplete }: { snapshot: Blob | null; onStart: () => void; onComplete: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const onStartRef = useRef(onStart)
  const onCompleteRef = useRef(onComplete)
  onStartRef.current = onStart
  onCompleteRef.current = onComplete

  useEffect(() => {
    const canvas = canvasRef.current
    const context = canvas?.getContext('2d', { alpha: false, desynchronized: true })
    if (!canvas || !context || !snapshot) {
      if (!context) console.error('The sign-in failure animation could not initialize its canvas.')
      if (!snapshot) console.error('The sign-in failure animation could not capture the login screen.')
      onCompleteRef.current()
      return
    }

    const snapshotUrl = URL.createObjectURL(snapshot)
    let frame = 0
    let completed = false
    const width = Math.max(1, window.innerWidth)
    const height = Math.max(1, window.innerHeight)
    const scale = Math.min(window.devicePixelRatio || 1, 1.25, 2200 / width, 2200 / height)
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const duration = reducedMotion ? 420 : 1450
    const fadeStart = reducedMotion ? 180 : 930
    const fadeDuration = reducedMotion ? 180 : 400
    const launchDelay = reducedMotion ? 0 : 150
    const movementScale = reducedMotion ? 0.22 : 1
    const image = new Image()
    canvas.width = Math.round(width * scale)
    canvas.height = Math.round(height * scale)
    canvas.style.width = `${width}px`
    canvas.style.height = `${height}px`
    context.setTransform(scale, 0, 0, scale, 0, 0)

    const finish = () => {
      if (completed) return
      completed = true
      if (frame) window.cancelAnimationFrame(frame)
      URL.revokeObjectURL(snapshotUrl)
      onCompleteRef.current()
    }

    image.onerror = () => {
      console.error('The captured sign-in screen could not be decoded for the failure animation.')
      finish()
    }
    image.onload = () => {
      const card = document.querySelector<HTMLElement>('.auth-card')
      const cardBounds = card?.getBoundingClientRect()
      const originX = cardBounds ? cardBounds.left + cardBounds.width / 2 : width / 2
      const originY = cardBounds ? cardBounds.top + cardBounds.height / 2 : height / 2
      const fragments = createGlassFragments(width, height, originX, originY)
      const crackPaths = createGlassCracks(width, height, originX, originY)
      const atlasWidth = canvas.width
      const tiles = fragments.map((fragment) => {
        const xs = fragment.polygon.map(([x]) => x)
        const ys = fragment.polygon.map(([, y]) => y)
        const left = Math.max(0, Math.min(...xs) - 3)
        const top = Math.max(0, Math.min(...ys) - 3)
        const right = Math.min(width, Math.max(...xs) + 3)
        const bottom = Math.min(height, Math.max(...ys) + 3)
        return {
          fragment,
          left,
          top,
          width: right - left,
          height: bottom - top,
          pixelWidth: Math.ceil((right - left) * scale),
          pixelHeight: Math.ceil((bottom - top) * scale),
          sourceX: 0,
          sourceY: 0,
        }
      })

      let cursorX = 0
      let cursorY = 0
      let rowHeight = 0
      for (const tile of tiles) {
        if (cursorX + tile.pixelWidth > atlasWidth) {
          cursorX = 0
          cursorY += rowHeight
          rowHeight = 0
        }
        tile.sourceX = cursorX
        tile.sourceY = cursorY
        cursorX += tile.pixelWidth
        rowHeight = Math.max(rowHeight, tile.pixelHeight)
      }
      const atlas = document.createElement('canvas')
      atlas.width = atlasWidth
      atlas.height = cursorY + rowHeight
      const atlasContext = atlas.getContext('2d')
      if (!atlasContext) {
        console.error('The sign-in failure animation could not prepare its glass fragments.')
        finish()
        return
      }

      let cached = 0
      const draw = (now: number, start: number) => {
        const elapsed = now - start
        const progress = Math.min(1, elapsed / duration)
        context.fillStyle = '#f6f5ef'
        context.fillRect(0, 0, width, height)

        for (const tile of tiles) {
          const fragment = tile.fragment
          const [centerX, centerY] = fragment.center
          const directionX = centerX - originX
          const directionY = centerY - originY
          const distance = Math.hypot(directionX, directionY) || 1
          const age = Math.max(0, elapsed - launchDelay - distance / Math.max(width, height) * 135 - fragment.delay)
          const seconds = age / 1000
          const velocityX = (directionX / distance * fragment.speed + fragment.drift) * movementScale
          const velocityY = (directionY / distance * fragment.speed + fragment.verticalKick) * movementScale
          const translateX = velocityX * seconds
          const translateY = velocityY * seconds + 0.5 * fragment.gravity * movementScale * seconds * seconds
          const rotation = fragment.spin * seconds
          const fade = 1 - Math.max(0, Math.min(1, (age - fadeStart) / fadeDuration))

          if (fade <= 0) continue
          context.save()
          context.globalAlpha = fade
          context.translate(centerX + translateX, centerY + translateY)
          context.rotate(rotation)
          context.transform(1, Math.sin(rotation * 0.55) * 0.08, Math.sin(rotation * 0.8) * 0.08, 1, 0, 0)
          context.drawImage(
            atlas,
            tile.sourceX, tile.sourceY, tile.pixelWidth, tile.pixelHeight,
            tile.left - centerX, tile.top - centerY, tile.width, tile.height,
          )
          if (age > 90) {
            context.beginPath()
            fragment.polygon.forEach(([x, y], index) => {
              const localX = x - centerX
              const localY = y - centerY
              if (index === 0) context.moveTo(localX, localY)
              else context.lineTo(localX, localY)
            })
            context.closePath()
            context.strokeStyle = `rgba(27, 38, 33, ${0.38 * fade})`
            context.lineWidth = 2.2
            context.stroke()
            context.strokeStyle = `rgba(255, 255, 255, ${0.62 * fade})`
            context.lineWidth = 0.9
            context.stroke()
          }
          context.restore()
        }

        const crackProgress = Math.max(0, Math.min(1, elapsed / 430))
        if (crackProgress > 0 && elapsed < 760) {
          context.save()
          context.lineCap = 'round'
          context.lineJoin = 'round'
          for (const path of crackPaths) {
            const pathProgress = Math.max(0, Math.min(1, (elapsed - path.delay) / 430))
            if (pathProgress === 0) continue
            const target = path.total * pathProgress
            let remaining = target
            context.beginPath()
            context.moveTo(path.points[0][0], path.points[0][1])
            for (let index = 0; index < path.lengths.length && remaining > 0; index += 1) {
              const ratio = Math.min(1, remaining / path.lengths[index])
              const startPoint = path.points[index]
              const endPoint = path.points[index + 1]
              context.lineTo(
                startPoint[0] + (endPoint[0] - startPoint[0]) * ratio,
                startPoint[1] + (endPoint[1] - startPoint[1]) * ratio,
              )
              remaining -= path.lengths[index]
            }
            const fade = 1 - Math.max(0, Math.min(1, (elapsed - 300) / 460))
            context.strokeStyle = `rgba(25, 38, 32, ${0.44 * fade})`
            context.lineWidth = 2.4
            context.shadowColor = '#c39b61'
            context.shadowBlur = 5
            context.stroke()
            context.shadowBlur = 0
            context.strokeStyle = `rgba(255, 255, 255, ${0.9 * fade})`
            context.lineWidth = 0.9
            context.stroke()
          }
          const pulse = Math.min(1, elapsed / 230)
          context.beginPath()
          context.arc(originX, originY, 8 + pulse * 48, 0, Math.PI * 2)
          context.strokeStyle = `rgba(255, 255, 255, ${0.55 * (1 - pulse)})`
          context.lineWidth = 2.2 * (1 - pulse * 0.45)
          context.shadowColor = '#e5c992'
          context.shadowBlur = 12 * (1 - pulse)
          context.stroke()
          context.restore()
        }

        if (progress < 1) frame = window.requestAnimationFrame((next) => draw(next, start))
        else finish()
      }

      const cacheTiles = () => {
        const batchEnd = Math.min(cached + 10, tiles.length)
        for (; cached < batchEnd; cached += 1) {
          const tile = tiles[cached]
          atlasContext.save()
          atlasContext.setTransform(scale, 0, 0, scale, tile.sourceX - tile.left * scale, tile.sourceY - tile.top * scale)
          atlasContext.beginPath()
          tile.fragment.polygon.forEach(([x, y], index) => {
            if (index === 0) atlasContext.moveTo(x, y)
            else atlasContext.lineTo(x, y)
          })
          atlasContext.closePath()
          atlasContext.clip()
          atlasContext.drawImage(image, tile.left, tile.top, tile.width, tile.height, tile.left, tile.top, tile.width, tile.height)
          atlasContext.restore()
        }

        if (cached < tiles.length) {
          frame = window.requestAnimationFrame(cacheTiles)
          return
        }
        onStartRef.current()
        frame = window.requestAnimationFrame((start) => draw(start, start))
      }

      frame = window.requestAnimationFrame(cacheTiles)
    }
    image.src = snapshotUrl

    return () => {
      completed = true
      if (frame) window.cancelAnimationFrame(frame)
      image.onload = null
      image.onerror = null
      URL.revokeObjectURL(snapshotUrl)
    }
  }, [snapshot])

  return <canvas className="auth-shatter-canvas" ref={canvasRef} aria-hidden="true" />
}

function AuthSuccessScreen({ audience }: { audience: 'guest' | 'employee' }) {
  return (
    <main className="auth-page">
      <div className="auth-card auth-transition-card">
        <img src="/brand/velvet-compass-light.svg" alt="Velvet Compass" />
        <div className="auth-eyebrow">SECURE HOTEL ACCESS</div>
        <AuthSuccessOverlay audience={audience} />
      </div>
    </main>
  )
}

function PasswordField({ label, value, onChange, minLength, disabled = false }: {
  label: string
  value: string
  onChange: (value: string) => void
  minLength?: number
  disabled?: boolean
}) {
  const inputId = useId()
  const [visible, setVisible] = useState(false)

  return (
    <div className="auth-password-control">
      <label htmlFor={inputId}>{label}</label>
      <span className="auth-password-field">
        <input
          id={inputId}
          className="auth-password-input"
          type={visible ? 'text' : 'password'}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          autoComplete="current-password"
          minLength={minLength}
          required
          disabled={disabled}
        />
        <button
          className="auth-password-toggle"
          type="button"
          aria-label={visible ? 'Hide password' : 'Show password'}
          aria-pressed={visible}
          disabled={disabled}
          onClick={() => setVisible((current) => !current)}
        >
          {visible ? <EyeOff size={17} aria-hidden="true" /> : <Eye size={17} aria-hidden="true" />}
        </button>
      </span>
    </div>
  )
}

function GuestAuthScreen({ onSignedIn, onDemoAccess, onBack }: { onSignedIn: (session: Session) => void; onDemoAccess: (profile: DemoAccessProfile) => void; onBack: () => void }) {
  const authSnapshot = useRef<Blob | null>(null)
  const submitLock = useRef(false)
  const [resetMode, setResetMode] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const [feedback, setFeedback] = useState<'idle' | 'verifying' | 'shattering' | 'error' | 'success'>('idle')
  const [shatterReady, setShatterReady] = useState(false)

  useEffect(() => () => {
    authSnapshot.current = null
  }, [])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submitLock.current) return
    if (!supabase) {
      setError('Secure sign-in is unavailable because this hotel has not connected its authentication service yet.')
      return
    }
    submitLock.current = true
    authSnapshot.current = null
    setShatterReady(false)
    const snapshotPromise = resetMode ? Promise.resolve(null) : captureAuthScreen()
    setBusy(true)
    setFeedback(resetMode ? 'idle' : 'verifying')
    setError('')
    setNotice('')
    try {
      authSnapshot.current = await snapshotPromise
      if (resetMode) {
        const { error: resetError } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), { redirectTo: `${window.location.origin}/` })
        if (resetError) throw resetError
        setNotice('If a guest account exists for this email, a secure password-reset link is on its way.')
      } else {
        const { data, error: signInError } = await supabase.auth.signInWithPassword({ email: email.trim().toLowerCase(), password })
        if (signInError) throw signInError
        if (!data.session) {
          authSnapshot.current = null
          setFeedback('idle')
          setNotice('Your sign-in needs one more step. Confirm your email or use a secure sign-in link.')
          return
        }
        authSnapshot.current = null
        setPassword('')
        setFeedback('success')
        await waitForAuthSuccessAnimation()
        onSignedIn(data.session)
      }
    } catch (requestError) {
      if (!resetMode) setPassword('')
      setError(getAuthFailureMessage(requestError, resetMode ? 'reset' : 'sign-in'))
      if (!resetMode) setFeedback('shattering')
    } finally {
      submitLock.current = false
      setBusy(false)
    }
  }

  async function sendSignInLink() {
    setFeedback('idle')
    if (!supabase) {
      setError('Secure sign-in is unavailable because this hotel has not connected its authentication service.')
      return
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Enter a valid email address used for your confirmed hotel reservation.')
      return
    }
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const { error: linkError } = await supabase.auth.signInWithOtp({
        email: email.trim().toLowerCase(),
        options: {
          emailRedirectTo: `${window.location.origin}/`,
          shouldCreateUser: false,
        },
      })
      if (linkError) throw linkError
      setNotice('If a guest account exists for this email, a secure sign-in link is on its way. Use this same email for every hotel location.')
    } catch (requestError) {
      setError(getAuthFailureMessage(requestError, 'link'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className={`auth-page${feedback === 'error' ? ' auth-page-failed' : ''}${feedback === 'shattering' && shatterReady ? ' auth-page-shattering' : ''}`}>
      <div className="auth-card guest-auth-card">
        <img src="/brand/velvet-compass-light.svg" alt="Velvet Compass" />
        <div className="auth-eyebrow">YOUR STAY, THOUGHTFULLY CONNECTED</div>
        <h1>{resetMode ? 'Reset your password.' : 'Welcome back.'}</h1>
        <p className="auth-intro">{resetMode ? 'We’ll send a private reset link if a confirmed guest account matches your email.' : 'Use the same account at every hotel location to view your bookings and access stay services.'}</p>
        <div className="auth-notice" role="note">The hotel creates your guest account after your first reservation is confirmed. Rebook with the same email to keep using this account. Stay services unlock after front-desk check-in and close at scheduled checkout; your account and booking history remain available.</div>
        {!supabase && <div className="auth-notice" role="status">Guest access is unavailable until this hotel connects its secure account service.</div>}
        <form onSubmit={submit} aria-busy={busy}>
          <label>Email address<input type="email" value={email} onChange={(event) => { setEmail(event.target.value); setFeedback('idle'); setError('') }} autoComplete="email" maxLength={254} required disabled={busy} /></label>
          {!resetMode && <PasswordField label="Password" value={password} onChange={(value) => { setPassword(value); setFeedback('idle'); setError('') }} minLength={8} disabled={busy} />}
          {!resetMode && <button className="auth-inline-link" type="button" onClick={() => { setResetMode(true); setFeedback('idle'); setError(''); setNotice('') }}>Forgot your password?</button>}
          {error && <div className="auth-error" role="alert">{error}</div>}
          {notice && <div className="auth-notice" role="status">{notice}</div>}
          <button type="submit" className="button button-primary auth-submit" disabled={busy || !supabase} aria-busy={busy}>{busy && <span className="auth-button-spinner" aria-hidden="true" />}{busy ? resetMode ? 'Sending securely…' : 'Verifying securely…' : resetMode ? 'Send secure reset link' : 'Sign in to my stay'} {!busy && <ArrowRight size={15} />}</button>
        </form>
        {!resetMode && <button className="auth-inline-link" type="button" onClick={() => void sendSignInLink()} disabled={busy || !supabase}>Email me a secure sign-in link</button>}
        {resetMode && <div className="auth-switch">Remembered your password? <button onClick={() => { setResetMode(false); setFeedback('idle'); setError(''); setNotice('') }}>Return to sign in</button></div>}
        <DemoAccessPanel onSelect={onDemoAccess} />
        <div className="auth-security"><ShieldCheck size={14} /> Hotel-created accounts are linked to your confirmed reservation email.</div>
        <button className="auth-back" onClick={onBack}>Return to the hotel website</button>
        {feedback === 'verifying' && <AuthLoadingOverlay audience="guest" />}
        {feedback === 'success' && <AuthSuccessOverlay audience="guest" />}
      </div>
      {feedback === 'shattering' && <AuthShatterEffect snapshot={authSnapshot.current} onStart={() => setShatterReady(true)} onComplete={() => { authSnapshot.current = null; setShatterReady(false); setFeedback('error') }} />}
    </main>
  )
}

function EmployeeAuthScreen({ onSignedIn, onDemoAccess, onBack }: { onSignedIn: (session: Session) => void; onDemoAccess: (profile: DemoAccessProfile) => void; onBack: () => void }) {
  const authSnapshot = useRef<Blob | null>(null)
  const submitLock = useRef(false)
  const [mode, setMode] = useState<'password' | 'otp' | 'reset'>('password')
  const [applicationOpen, setApplicationOpen] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [otp, setOtp] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const [feedback, setFeedback] = useState<'idle' | 'verifying' | 'shattering' | 'error' | 'success'>('idle')
  const [shatterReady, setShatterReady] = useState(false)

  useEffect(() => () => {
    authSnapshot.current = null
  }, [])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submitLock.current) return
    if (!supabase) {
      setError('Secure employee sign-in is unavailable because this hotel has not connected its authentication service.')
      return
    }
    submitLock.current = true
    authSnapshot.current = null
    setShatterReady(false)
    const snapshotPromise = mode === 'reset' ? Promise.resolve(null) : captureAuthScreen()
    setBusy(true)
    setFeedback(mode === 'reset' ? 'idle' : 'verifying')
    setError('')
    setNotice('')
    try {
      authSnapshot.current = await snapshotPromise
      if (mode === 'reset') {
        const { error: resetError } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), { redirectTo: `${window.location.origin}/` })
        if (resetError) throw resetError
        setNotice('If an employee account exists for this email, a secure password-reset link is on its way.')
      } else if (mode === 'otp') {
        const { data, error: otpError } = await supabase.auth.verifyOtp({
          email: email.trim().toLowerCase(),
          token: otp.trim(),
          type: 'invite',
        })
        if (otpError) throw otpError
        if (!data.session) {
          authSnapshot.current = null
          setFeedback('idle')
          setNotice('Your code was accepted, but your sign-in could not be completed. Please request a new code.')
          return
        }
        authSnapshot.current = null
        setOtp('')
        setFeedback('success')
        await waitForAuthSuccessAnimation()
        onSignedIn(data.session)
      } else {
        const { data, error: signInError } = await supabase.auth.signInWithPassword({ email: email.trim().toLowerCase(), password })
        if (signInError) throw signInError
        if (!data.session) {
          authSnapshot.current = null
          setFeedback('idle')
          setNotice('Your employee account needs verification before you can access the workspace.')
          return
        }
        authSnapshot.current = null
        setPassword('')
        setFeedback('success')
        await waitForAuthSuccessAnimation()
        onSignedIn(data.session)
      }
    } catch (requestError) {
      if (mode === 'password') setPassword('')
      if (mode === 'otp') setOtp('')
      setError(getAuthFailureMessage(requestError, mode === 'reset' ? 'reset' : mode === 'otp' ? 'verification' : 'sign-in'))
      if (mode !== 'reset') setFeedback('shattering')
    } finally {
      submitLock.current = false
      setBusy(false)
    }
  }

  async function submitApplication(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const values = new FormData(form)
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const response = await fetch('/api/public/staff-account-requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          displayName: String(values.get('displayName') ?? '').trim(),
          email: String(values.get('applicationEmail') ?? '').trim().toLowerCase(),
          phone: String(values.get('phone') ?? '').trim(),
          department: String(values.get('department') ?? ''),
          preferredPosition: String(values.get('preferredPosition') ?? '').trim(),
          experienceSummary: String(values.get('experienceSummary') ?? '').trim(),
        }),
      })
      const result = await response.json() as { notification?: string; acknowledgement?: 'sent' | 'failed' | 'unknown'; message?: string; error?: string }
      if (!response.ok && response.status !== 202) throw new Error(result.error || 'Your application could not be submitted.')
      form.reset()
      setApplicationOpen(false)
      const receiptMessage = result.acknowledgement === 'sent'
        ? ' An acknowledgement email was sent to you.'
        : result.acknowledgement === 'failed'
          ? ' We could not deliver your acknowledgement email; please keep this on-screen confirmation.'
          : ' Acknowledgement email delivery could not be confirmed; please keep this on-screen confirmation.'
      setNotice(`${result.notification === 'sent'
        ? 'Your request was securely sent to the General Manager and Human Resources for review. No employee account exists until they approve it.'
        : result.message || 'Your request was saved, but the hotel could not confirm that its approvers were notified. Please contact the hotel.'}${receiptMessage}`)
    } catch (applicationError) {
      setError(applicationError instanceof Error ? applicationError.message : 'Your application could not be submitted.')
    } finally {
      setBusy(false)
    }
  }

  const departmentOptions = Object.entries(departmentDashboardProfiles)
    .map(([code, profile]) => ({ code, name: profile.department }))
    .sort((left, right) => left.name.localeCompare(right.name))

  return <main className={`auth-page${feedback === 'error' ? ' auth-page-failed' : ''}${feedback === 'shattering' && shatterReady ? ' auth-page-shattering' : ''}`}><div className="auth-card employee-auth-card"><img src="/brand/velvet-compass-light.svg" alt="Velvet Compass" /><div className="auth-eyebrow">PRIVATE HOTEL TEAM ACCESS</div><h1>{applicationOpen ? 'Request employee access.' : mode === 'reset' ? 'Recover your access.' : mode === 'otp' ? 'Verify your first sign-in.' : 'Employee sign-in.'}</h1><p className="auth-intro">{applicationOpen ? 'Submit your details for confidential review by the General Manager or Human Resources.' : mode === 'reset' ? 'Request a secure password-reset link for your employee account.' : mode === 'otp' ? 'Enter the one-time verification code sent after the hotel approved your employee account.' : 'Sign in to your assigned department workspace.'}</p><div className="auth-notice employee-invite-notice" role="note">Employee accounts are created only after authorization by the General Manager or Human Resources. An application is a request, not an account or a workspace invitation.</div>{!supabase && <div className="auth-notice" role="status">Employee access is unavailable until this hotel connects its secure account service.</div>}
    {applicationOpen ? <form className="employee-application-form" onSubmit={(event) => void submitApplication(event)}>
      <label>Full legal name<input name="displayName" autoComplete="name" minLength={2} maxLength={120} required /></label>
      <label>Email address<input name="applicationEmail" type="email" autoComplete="email" maxLength={254} required /></label>
      <label>Phone number<input name="phone" type="tel" autoComplete="tel" minLength={5} maxLength={40} required /></label>
      <label>Department of interest<select name="department" defaultValue="" required><option value="" disabled>Select a department</option>{departmentOptions.map((item) => <option value={item.code} key={item.code}>{item.name}</option>)}</select></label>
      <label>Position of interest<input name="preferredPosition" minLength={2} maxLength={120} required /></label>
      <label>Relevant experience and qualifications<textarea name="experienceSummary" rows={4} maxLength={2000} placeholder="Summarize relevant experience, training, and professional qualifications." /></label>
      <label className="employee-application-consent"><input type="checkbox" required /> I confirm these details are accurate and authorize the hotel’s GM/HR team to contact me about this application.</label>
      {error && <div className="auth-error" role="alert">{error}</div>}
      <button type="submit" className="button button-primary auth-submit" disabled={busy}>{busy ? 'Submitting securely…' : 'Submit for GM / HR review'} <ArrowRight size={15} /></button>
      <div className="auth-switch">Already authorized? <button type="button" onClick={() => { setApplicationOpen(false); setFeedback('idle'); setError(''); setNotice('') }}>Return to employee sign-in</button></div>
    </form> : <form onSubmit={submit} aria-busy={busy}>
      <label>Work email address<input type="email" value={email} onChange={(event) => { setEmail(event.target.value); setFeedback('idle'); setError('') }} autoComplete="username" maxLength={254} required disabled={busy} /></label>
      {mode === 'password' && <PasswordField label="Password" value={password} onChange={(value) => { setPassword(value); setFeedback('idle'); setError('') }} disabled={busy} />}
      {mode === 'otp' && <label>One-time verification code<input value={otp} onChange={(event) => { setOtp(event.target.value.replace(/\s/g, '')); setFeedback('idle'); setError('') }} inputMode="numeric" autoComplete="one-time-code" maxLength={12} required disabled={busy} /></label>}
      {mode === 'password' && <button className="auth-inline-link" type="button" onClick={() => { setMode('reset'); setFeedback('idle'); setError(''); setNotice('') }}>Forgot your password?</button>}
      {error && <div className="auth-error" role="alert">{error}</div>}{notice && <div className="auth-notice" role="status">{notice}</div>}
      <button type="submit" className="button button-primary auth-submit" disabled={busy || !supabase} aria-busy={busy}>{busy && <span className="auth-button-spinner" aria-hidden="true" />}{busy ? mode === 'reset' ? 'Sending securely…' : 'Verifying securely…' : mode === 'reset' ? 'Send secure reset link' : mode === 'otp' ? 'Verify code & continue' : 'Sign in to team workspace'} {!busy && <ArrowRight size={15} />}</button>
      <div className="auth-switch">{mode === 'reset' ? 'Remembered your password?' : mode === 'otp' ? 'Already completed first-time verification?' : 'Newly approved by the hotel?'} <button type="button" onClick={() => { setMode(mode === 'reset' || mode === 'otp' ? 'password' : 'otp'); setFeedback('idle'); setError(''); setNotice('') }}>{mode === 'reset' || mode === 'otp' ? 'Return to sign in' : 'Enter first-time OTP'}</button></div>
      {mode === 'password' && <div className="auth-switch employee-application-link">Applying to work here? <button type="button" onClick={() => { setApplicationOpen(true); setFeedback('idle'); setError(''); setNotice('') }}>Submit an access request</button></div>}
    </form>}
    <DemoAccessPanel onSelect={onDemoAccess} />
    <div className="auth-security"><ShieldCheck size={14} /> Staff access is role-limited; new accounts require GM/HR approval, first-login verification, and verified onboarding.</div><button className="auth-back" onClick={onBack}>Return to the hotel website</button>{feedback === 'verifying' && <AuthLoadingOverlay audience="employee" />}{feedback === 'success' && <AuthSuccessOverlay audience="employee" />}</div>{feedback === 'shattering' && <AuthShatterEffect snapshot={authSnapshot.current} onStart={() => setShatterReady(true)} onComplete={() => { authSnapshot.current = null; setShatterReady(false); setFeedback('error') }} />}</main>
}

function EmployeeOnboardingScreen({ hotelId, session, status, onStatusChange, onSignOut }: {
  hotelId: string
  session: Session
  status: 'required' | 'awaiting_referee'
  onStatusChange: (status: 'required' | 'awaiting_referee' | 'complete') => void
  onSignOut: () => void
}) {
  const [saving, setSaving] = useState(false)
  const [checking, setChecking] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  async function checkRefereeStatus() {
    if (!supabase) return
    setChecking(true)
    setError('')
    try {
      const { data, error: statusError } = await supabase.from('employee_onboarding')
        .select('status')
        .eq('hotel_id', hotelId)
        .eq('employee_id', session.user.id)
        .maybeSingle()
      if (statusError) throw statusError
      if (data?.status === 'complete') onStatusChange('complete')
      else setNotice('Your referee has not confirmed yet. Your employee workspace stays locked until verification is complete.')
    } catch (statusError) {
      setError(statusError instanceof Error ? statusError.message : 'Verification status could not be checked.')
    } finally {
      setChecking(false)
    }
  }

  async function submitOnboarding(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!supabase) return
    const form = event.currentTarget
    const values = new FormData(form)
    const photo = values.get('profilePhoto')
    const password = String(values.get('newPassword') ?? '')
    const passwordConfirmation = String(values.get('passwordConfirmation') ?? '')
    if (!(photo instanceof File) || !photo.size) {
      setError('Choose a recent profile photo to continue.')
      return
    }
    if (photo.size > 5 * 1024 * 1024 || !['image/jpeg', 'image/png', 'image/webp'].includes(photo.type)) {
      setError('Upload a JPEG, PNG, or WebP profile photo no larger than 5 MB.')
      return
    }
    if (password.length < 10 || password !== passwordConfirmation) {
      setError('Choose a password with at least 10 characters and enter it the same way twice.')
      return
    }
    setSaving(true)
    setError('')
    setNotice('')
    let uploadedPath = ''
    try {
      const extension = photo.type === 'image/jpeg' ? 'jpg' : photo.type === 'image/png' ? 'png' : 'webp'
      uploadedPath = `${hotelId}/${session.user.id}/${crypto.randomUUID()}.${extension}`
      const { error: uploadError } = await supabase.storage.from('staff-onboarding')
        .upload(uploadedPath, photo, { contentType: photo.type, upsert: false })
      if (uploadError) throw uploadError
      const { error: passwordError } = await supabase.auth.updateUser({ password })
      if (passwordError) throw passwordError
      const response = await fetch('/api/staff/onboarding', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${session.access_token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          hotelId,
          legalName: String(values.get('legalName') ?? '').trim(),
          dateOfBirth: String(values.get('dateOfBirth') ?? ''),
          homeAddress: String(values.get('homeAddress') ?? '').trim(),
          personalPhone: String(values.get('personalPhone') ?? '').trim(),
          credentialsSummary: String(values.get('credentialsSummary') ?? '').trim(),
          nextOfKinName: String(values.get('nextOfKinName') ?? '').trim(),
          nextOfKinRelationship: String(values.get('nextOfKinRelationship') ?? '').trim(),
          nextOfKinPhone: String(values.get('nextOfKinPhone') ?? '').trim(),
          nextOfKinEmail: String(values.get('nextOfKinEmail') ?? '').trim().toLowerCase(),
          refereeName: String(values.get('refereeName') ?? '').trim(),
          refereeRelationship: String(values.get('refereeRelationship') ?? '').trim(),
          refereeEmail: String(values.get('refereeEmail') ?? '').trim().toLowerCase(),
          profilePhotoPath: uploadedPath,
        }),
      })
      const result = await response.json() as { status?: string; message?: string; error?: string }
      if (!response.ok) throw new Error(result.error || 'Your onboarding details could not be saved.')
      onStatusChange(result.status === 'complete' ? 'complete' : 'awaiting_referee')
      setNotice(result.message || 'Your details have been submitted for verification.')
    } catch (submitError) {
      if (uploadedPath) {
        const { error: cleanupError } = await supabase.storage.from('staff-onboarding').remove([uploadedPath])
        if (cleanupError) console.error('Could not remove an incomplete employee profile photo upload.')
      }
      setError(submitError instanceof Error ? submitError.message : 'Your onboarding details could not be saved.')
    } finally {
      setSaving(false)
    }
  }

  return <main className="auth-page onboarding-page"><div className="auth-card employee-onboarding-card"><img src="/brand/velvet-compass-light.svg" alt="Velvet Compass" /><div className="auth-eyebrow">SECURE EMPLOYEE ONBOARDING</div>
    {status === 'awaiting_referee' ? <>
      <div className="access-icon"><ShieldCheck size={23} /></div><h1>Reference verification pending.</h1><p className="auth-intro">Your profile is saved. The hotel will unlock your employee workspace after your named referee confirms their identity and consent using the private email link.</p>
      {error && <div className="auth-error" role="alert">{error}</div>}{notice && <div className="auth-notice" role="status">{notice}</div>}
      <button className="button button-primary auth-submit" onClick={() => void checkRefereeStatus()} disabled={checking}>{checking ? 'Checking verification…' : 'Check verification status'} <ArrowRight size={15} /></button>
      <div className="auth-security"><ShieldCheck size={14} /> The referee email confirms willingness to be contacted; it is not an employment decision.</div>
    </> : <>
      <h1>Complete your employee profile.</h1><p className="auth-intro">Your first-time code is verified. Complete the private profile and set a password before your hotel workspace can be activated.</p>
      <div className="auth-notice employee-invite-notice" role="note">Your details are visible only to you and authorized hotel leadership / Human Resources. Your referee receives a secure confirmation link, not your personal profile.</div>
      {error && <div className="auth-error" role="alert">{error}</div>}{notice && <div className="auth-notice" role="status">{notice}</div>}
      <form className="employee-onboarding-form" onSubmit={(event) => void submitOnboarding(event)}>
        <label>Recent profile photo<input type="file" name="profilePhoto" accept="image/jpeg,image/png,image/webp" required /></label>
        <label>Full legal name<input name="legalName" autoComplete="name" minLength={2} maxLength={160} required /></label>
        <label>Date of birth<input name="dateOfBirth" type="date" autoComplete="bday" max={dateInputValue(-1)} required /></label>
        <label>Residential address<textarea name="homeAddress" autoComplete="street-address" rows={3} minLength={8} maxLength={500} required /></label>
        <label>Personal phone number<input name="personalPhone" type="tel" autoComplete="tel" minLength={5} maxLength={40} required /></label>
        <label>Professional credentials, education & relevant experience<textarea name="credentialsSummary" rows={4} minLength={2} maxLength={5000} placeholder="List relevant qualifications, certificates, training, and work experience. Enter “None” if you have no formal credentials." required /></label>
        <fieldset><legend>Next of kin</legend><label>Full name<input name="nextOfKinName" autoComplete="off" maxLength={120} required /></label><label>Relationship<input name="nextOfKinRelationship" maxLength={80} required /></label><label>Phone<input name="nextOfKinPhone" type="tel" autoComplete="off" maxLength={40} required /></label><label>Email<input name="nextOfKinEmail" type="email" autoComplete="off" maxLength={254} required /></label></fieldset>
        <fieldset><legend>Professional referee</legend><p className="field-note">Your referee will receive a confirmation email. Their confirmation verifies their identity and consent to be contacted.</p><label>Full name<input name="refereeName" autoComplete="off" maxLength={120} required /></label><label>Relationship<input name="refereeRelationship" maxLength={80} placeholder="Former manager, colleague, instructor…" required /></label><label>Email<input name="refereeEmail" type="email" autoComplete="off" maxLength={254} required /></label></fieldset>
        <label>Set a new password<input name="newPassword" type="password" autoComplete="new-password" minLength={10} required /></label>
        <label>Confirm password<input name="passwordConfirmation" type="password" autoComplete="new-password" minLength={10} required /></label>
        <label className="employee-application-consent"><input type="checkbox" required /> I confirm these details are accurate and authorize the hotel to contact my next of kin and referee for the purposes described.</label>
        <button type="submit" className="button button-primary auth-submit" disabled={saving}>{saving ? 'Saving private profile…' : 'Submit profile & verify referee'} <ArrowRight size={15} /></button>
      </form>
    </>}
    <button className="button button-outline auth-submit" onClick={onSignOut}>Sign out securely</button>
  </div></main>
}

function AccessPendingScreen({ email, message, onSignOut }: { email: string; message: string; onSignOut: () => void }) {
  return <main className="auth-page"><div className="auth-card access-card"><img src="/brand/velvet-compass-light.svg" alt="Velvet Compass" /><div className="access-icon"><ShieldCheck size={23} /></div><h1>Almost there.</h1><p className="auth-intro">{message || `Signed in as ${email}. Your hotel manager needs to add you to a workspace before you can continue.`}</p><div className="auth-security"><ShieldCheck size={14} /> Hotel data stays private until access is assigned.</div><button className="button button-outline auth-submit" onClick={onSignOut}>Sign out</button></div></main>
}

function PageHeading({ eyebrow, title, description, action }: { eyebrow?: string; title: string; description: string; action?: ReactNode }) {
  return <div className="page-heading"><div>{eyebrow && <div className="eyebrow">{eyebrow}</div>}<h1>{title}</h1><p>{description}</p></div>{action}</div>
}

function Overview({ reservations, onCreate, onViewAll }: { reservations: Reservation[]; onCreate: () => void; onViewAll: () => void }) {
  return (
    <>
      <PageHeading eyebrow={new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }).toUpperCase()} title="A good day to make it count." description="Here’s the rhythm of your hotel today." action={<button className="button button-primary" onClick={onCreate}><Plus size={16} /> New reservation</button>} />
      <div className="metrics-grid">
        <MetricCard title="Occupancy" value="78.4%" change="+6.2%" icon={<BedDouble size={17} />} detail="vs. last week" />
        <MetricCard title="Today’s revenue" value="₦2.84m" change="+12.8%" icon={<WalletCards size={17} />} detail="vs. last week" />
        <MetricCard title="Arrivals today" value="12" change="4 pending" icon={<ArrowDownLeft size={17} />} detail="8 confirmed" calm />
        <MetricCard title="Guest happiness" value="4.92" change="+0.18" icon={<Sparkles size={17} />} detail="from 128 reviews" />
      </div>
      <div className="dashboard-grid">
        <section className="panel revenue-panel">
          <div className="panel-heading"><div><div className="panel-kicker">REVENUE OVERVIEW</div><h2>Room revenue <span className="muted-range">· This week</span></h2></div><button className="select-button" onClick={() => requestAction('Revenue chart range', 'The chart currently shows its sample weekly view.', 'Connect live analytics to enable date-range comparisons.')}>This week <ChevronDown size={14} /></button></div>
          <div className="chart-summary"><strong>₦18,460,000</strong><span className="positive-change"><ArrowUpRight size={15} /> 8.6%</span><small>compared to last week</small></div>
          <div className="revenue-chart"><ResponsiveContainer width="100%" height="100%"><AreaChart data={revenueData} margin={{ top: 8, right: 4, left: -20, bottom: 0 }}><defs><linearGradient id="revenueGradient" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#285c4d" stopOpacity={0.19} /><stop offset="100%" stopColor="#285c4d" stopOpacity={0} /></linearGradient></defs><CartesianGrid vertical={false} stroke="#eeeae2" strokeDasharray="3 5" /><XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fill: '#8b8b82', fontSize: 11 }} dy={10} /><YAxis axisLine={false} tickLine={false} tick={{ fill: '#8b8b82', fontSize: 10 }} tickFormatter={(value: number) => `₦${value / 1000}k`} /><Tooltip formatter={(value) => [`₦${(Number(value) * 1000).toLocaleString()}`, '']} contentStyle={{ border: '1px solid #eae6dd', borderRadius: 10, fontSize: 12, boxShadow: '0 8px 24px #17231b12' }} /><Area type="monotone" dataKey="previous" stroke="#cbc6ba" strokeWidth={1.5} fill="transparent" strokeDasharray="4 5" /><Area type="monotone" dataKey="current" stroke="#285c4d" strokeWidth={2.5} fill="url(#revenueGradient)" activeDot={{ r: 4, strokeWidth: 0, fill: '#285c4d' }} /></AreaChart></ResponsiveContainer></div>
          <div className="chart-legend"><span><i className="legend-current" /> This week</span><span><i className="legend-previous" /> Last week</span><span className="chart-annotation">Values shown in ₦ thousands</span></div>
        </section>
        <section className="panel channel-panel">
          <div className="panel-heading"><div><div className="panel-kicker">BOOKING MIX</div><h2>Where guests find you</h2></div><button className="subtle-icon" aria-label="Booking mix details" onClick={() => requestAction('Booking mix details', 'This chart is illustrative sample data, not a live channel report.', 'Connect booking channels and reporting before using this breakdown operationally.') }><Ellipsis size={19} /></button></div>
          <div className="channel-chart-wrap"><ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={channelData} dataKey="value" nameKey="name" innerRadius={66} outerRadius={88} paddingAngle={3} stroke="none">{channelData.map((item) => <Cell key={item.name} fill={item.fill} />)}</Pie><Tooltip formatter={(value) => [`${value}%`, 'Share']} contentStyle={{ border: '1px solid #eae6dd', borderRadius: 10, fontSize: 12 }} /></PieChart></ResponsiveContainer><div className="donut-label"><strong>128</strong><span>bookings</span></div></div>
          <div className="channel-legend">{channelData.map((channel) => <div key={channel.name}><span><i style={{ background: channel.fill }} />{channel.name}</span><strong>{channel.value}%</strong></div>)}</div>
          <button className="text-link" onClick={() => document.dispatchEvent(new CustomEvent('navigate', { detail: 'Channels' }))}>Manage booking channels <ArrowRight size={14} /></button>
        </section>
      </div>
      <section className="panel bookings-panel">
        <div className="panel-heading"><div><div className="panel-kicker">THE FRONT DESK</div><h2>Latest reservations</h2></div><button className="text-link" onClick={onViewAll}>All reservations <ArrowRight size={14} /></button></div>
        <ReservationTable reservations={reservations.slice(0, 5)} />
        <div className="table-footnote"><span><span className="live-dot" /> Synced just now</span><button onClick={onViewAll}>View booking calendar <ArrowRight size={14} /></button></div>
      </section>
      <div className="lower-grid">
        <section className="panel activity-panel"><div className="panel-heading"><div><div className="panel-kicker">GUEST EXPERIENCE</div><h2>Needs a little attention</h2></div><span className="soft-count">4 open</span></div><ActivityItem icon={<MessageCircle size={16} />} tone="sand" title="Late checkout request" subtitle="Amara Okafor · Suite 204" time="8 min ago" /><ActivityItem icon={<Sparkles size={16} />} tone="sage" title="Room service · Breakfast" subtitle="Zainab Bello · Terrace 301" time="14 min ago" /><ActivityItem icon={<Headphones size={16} />} tone="rose" title="Airport transfer inquiry" subtitle="Oliver James · Garden 108" time="32 min ago" /><button className="text-link activity-link" onClick={() => document.dispatchEvent(new CustomEvent('navigate', { detail: 'Guest experience' }))}>Open guest requests <ArrowRight size={14} /></button></section>
        <section className="shift-card"><div className="shift-orb orb-one" /><div className="shift-orb orb-two" /><div className="shift-card-content"><span className="shift-label"><span className="live-dot light-dot" /> ON PROPERTY NOW</span><h2>Good service<br />is a team sport.</h2><p>Seven thoughtful people are making stays special today.</p><div className="avatar-stack"><span>AO</span><span>MK</span><span>KN</span><span>+4</span></div><button onClick={() => document.dispatchEvent(new CustomEvent('navigate', { detail: 'People & HR' }))}>View today’s team <ArrowRight size={15} /></button></div></section>
      </div>
    </>
  )
}

function MetricCard({ title, value, change, icon, detail, calm = false }: { title: string; value: string; change: string; icon: ReactNode; detail: string; calm?: boolean }) {
  return <article className="metric-card"><div className="metric-top"><span>{title}</span><span className="metric-icon">{icon}</span></div><div className="metric-value">{value}</div><div className="metric-bottom"><span className={calm ? 'metric-note' : 'metric-change'}>{change}</span><span>{detail}</span></div></article>
}

function ReservationTable({ reservations, onAccept, onRetryConfirmation, onCheckIn, onCheckOut, emailStatuses = {}, guestIdentitySummaries = [], actionId = '' }: {
  reservations: Reservation[]
  onAccept?: (reservation: Reservation) => void
  onRetryConfirmation?: (reservation: Reservation) => void
  onCheckIn?: (reservation: Reservation) => void
  onCheckOut?: (reservation: Reservation) => void
  emailStatuses?: Record<string, 'sent' | 'failed' | 'pending'>
  guestIdentitySummaries?: GuestIdentitySummary[]
  actionId?: string
}) {
  const hasActions = Boolean(onAccept || onRetryConfirmation || onCheckIn || onCheckOut)
  return <div className="table-scroll"><table className="data-table"><thead><tr><th>GUEST</th><th>ROOM</th><th>STAY</th><th>BOOKED VIA</th><th>AMOUNT</th><th>STATUS</th>{hasActions && <th>BOOKING ACTION</th>}</tr></thead><tbody>{reservations.length ? reservations.map((booking) => {
    const emailStatus = booking.recordId ? emailStatuses[booking.recordId] : undefined
    const identity = guestIdentitySummaries.find((item) => item.reservation_id === booking.recordId)
    return <tr key={booking.id}><td><div className="guest-cell"><span className={`guest-avatar avatar-${booking.color}`}>{booking.initials}</span><span><strong>{booking.guest}</strong><small>{booking.id}</small>{identity && <details className="reservation-identity-details"><summary>Guest details & emergency contact</summary><dl><div><dt>Nationality / language</dt><dd>{countryNameForCode(identity.guest_nationality) || 'Not provided'} · {identity.preferred_language || 'Not provided'}</dd></div><div><dt>Arrival time</dt><dd>{identity.arrival_time?.slice(0, 5) || 'Not provided'}</dd></div><div><dt>Accessibility needs</dt><dd>{identity.accessibility_needs || 'None provided'}</dd></div><div><dt>Dietary requirements</dt><dd>{identity.dietary_requirements || 'None provided'}</dd></div><div><dt>Document</dt><dd>{identity.document_type?.replaceAll('_', ' ') || 'Not provided'} · {identity.document_number_masked || 'Not provided'}</dd></div><div><dt>Issued / expires</dt><dd>{countryNameForCode(identity.document_country) || 'Not provided'} · {identity.document_expiry || 'Not provided'}</dd></div><div><dt>Home address</dt><dd>{formatGuestAddress([identity.guest_address_line1, identity.guest_address_line2, identity.guest_address_city, identity.guest_address_region, identity.guest_address_postal_code, identity.guest_address_country])}</dd></div><div><dt>Next of kin</dt><dd>{identity.next_of_kin_name || 'Not provided'}{identity.next_of_kin_relationship ? ` · ${identity.next_of_kin_relationship}` : ''}</dd></div><div><dt>Emergency contact</dt><dd>{identity.next_of_kin_phone || 'Not provided'}{identity.next_of_kin_email ? ` · ${identity.next_of_kin_email}` : ''}</dd></div><div><dt>Emergency contact address</dt><dd>{formatGuestAddress([identity.next_of_kin_address_line1, identity.next_of_kin_address_line2, identity.next_of_kin_address_city, identity.next_of_kin_address_region, identity.next_of_kin_address_postal_code, identity.next_of_kin_address_country])}</dd></div></dl></details>}</span></div></td><td>{booking.room}</td><td>{booking.dates}</td><td><span className="source-label">{booking.source}</span></td><td className="amount-cell">{booking.amount ? `₦${booking.amount.toLocaleString()}` : '—'}</td><td><span className={`status-pill status-${statusClass[booking.status]}`}><i />{booking.status}</span></td>{hasActions && <td>{booking.status === 'Pending' && onAccept
      ? <button className="text-link booking-row-action" disabled={actionId === booking.recordId || !booking.recordId} onClick={() => onAccept(booking)}>{actionId === booking.recordId ? 'Accepting…' : 'Accept & confirm'} <ArrowRight size={13} /></button>
      : booking.status === 'Confirmed' && onCheckIn
        ? <button className="text-link booking-row-action" disabled={actionId === booking.recordId || !booking.recordId} onClick={() => onCheckIn(booking)}>{actionId === booking.recordId ? 'Checking in…' : 'Check in guest'} <ArrowRight size={13} /></button>
        : booking.status === 'Checked in' && onCheckOut
          ? <button className="text-link booking-row-action" disabled={actionId === booking.recordId || !booking.recordId} onClick={() => onCheckOut(booking)}>{actionId === booking.recordId ? 'Checking out…' : 'Check out guest'} <ArrowRight size={13} /></button>
          : emailStatus === 'failed' && onRetryConfirmation
        ? <button className="text-link booking-row-action" disabled={actionId === booking.recordId} onClick={() => onRetryConfirmation(booking)}>{actionId === booking.recordId ? 'Sending…' : 'Retry guest email'} <ArrowRight size={13} /></button>
        : emailStatus === 'sent' ? <span className="booking-email-sent"><Check size={13} /> Email sent</span> : <span className="muted-cell">{emailStatus === 'pending' ? 'Email pending' : '—'}</span>}</td>}</tr>
  }) : <tr><td colSpan={hasActions ? 7 : 6} className="empty-table">No reservations match your search.</td></tr>}</tbody></table></div>
}

function DepartmentEnquiriesPanel({ enquiries, departmentName }: { enquiries: DepartmentPublicEnquiry[]; departmentName: string }) {
  return <section className="panel department-public-enquiries">
    <div className="section-title-row"><div><span className="eyebrow">{departmentName.toUpperCase()} · PUBLIC INBOX</span><h2>Website enquiries for your team</h2><p>Messages selected for your department. Contact the guest directly to follow up.</p></div><span className="soft-count">{enquiries.length} to review</span></div>
    {enquiries.length
      ? <div className="department-public-enquiry-list">{enquiries.map((enquiry) => <article className="department-public-enquiry-card" key={enquiry.id}>
        <div className="department-public-enquiry-heading"><span className="department-public-enquiry-category">{enquiry.category}</span><span className="public-contact-enquiry-status">{enquiry.status === 'new' ? 'New' : 'In review'}</span><time dateTime={enquiry.created_at}>{new Date(enquiry.created_at).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}</time></div>
        <div className="department-public-enquiry-body"><strong>{enquiry.guest_name}</strong><p>{enquiry.message}</p><div className="department-public-enquiry-actions"><a href={`mailto:${encodeURIComponent(enquiry.guest_email)}?subject=${encodeURIComponent(`Re: ${enquiry.category} · Velvet House enquiry ${enquiry.id}`)}`}><Mail size={14} />Reply by email</a>{enquiry.guest_phone && <a href={`tel:${encodeURIComponent(enquiry.guest_phone)}`}><PhoneCall size={14} />{enquiry.guest_phone}</a>}</div></div>
      </article>)}</div>
      : <div className="department-public-enquiry-empty"><Mail size={19} /><strong>No website enquiries need a reply</strong><span>New messages routed to {departmentName} will appear here.</span></div>}
  </section>
}

function ReservationsPage({ reservations, query, setQuery, onCreate, canCreate, onUpdate, onEnquiryRejected, liveMode, enquiries, contactEnquiries, guestIdentitySummaries, rooms, hotelName, hotelTimezone, canAccept, onAcceptReservation, onAcceptEnquiry, onRetryConfirmation, onCheckIn, onCheckOut, emailStatuses, actionId, actionError }: {
  reservations: Reservation[]
  query: string
  setQuery: (value: string) => void
  onCreate: () => void
  canCreate: boolean
  onUpdate: (next: Reservation[]) => void
  onEnquiryRejected: (enquiryId: string) => void
  liveMode: boolean
  enquiries: BookingEnquiry[]
  contactEnquiries: GeneralContactEnquiry[]
  guestIdentitySummaries: GuestIdentitySummary[]
  rooms: RoomOption[]
  hotelName: string
  hotelTimezone: string
  canAccept: boolean
  onAcceptReservation: (booking: Reservation) => void
  onAcceptEnquiry: (enquiry: BookingEnquiry) => void
  onRetryConfirmation: (booking: Reservation) => void
  onCheckIn: (booking: Reservation) => void
  onCheckOut: (booking: Reservation) => void
  emailStatuses: Record<string, 'sent' | 'failed' | 'pending'>
  actionId: string
  actionError: string
}) {
  const [reservationView, setReservationView] = useState<'calendar' | 'list'>('calendar')
  const [rejectedEnquiryIds, setRejectedEnquiryIds] = useState<string[]>([])
  const [rejectingEnquiryId, setRejectingEnquiryId] = useState('')
  const [rejectError, setRejectError] = useState('')

  async function rejectBookingEnquiry(enquiry: BookingEnquiry) {
    if (!supabase || !canAccept) {
      setRejectError('You do not have permission to reject this booking enquiry.')
      return
    }
    setRejectingEnquiryId(enquiry.id)
    setRejectError('')
    try {
      const { data: sessionData, error: sessionError } = await supabase.auth.getSession()
      if (sessionError || !sessionData.session) throw new Error('Your staff session has expired. Sign in again to continue.')
      const response = await fetch(`/api/staff/enquiries/${encodeURIComponent(enquiry.id)}/reject`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${sessionData.session.access_token}` },
      })
      const result = await response.json() as { rejected?: boolean; error?: string }
      if (!response.ok || !result.rejected) throw new Error(result.error || 'The booking enquiry could not be rejected.')
      setRejectedEnquiryIds((current) => [...current, enquiry.id])
      onEnquiryRejected(enquiry.id)
    } catch (error) {
      setRejectError(error instanceof Error ? error.message : 'The booking enquiry could not be rejected.')
    } finally {
      setRejectingEnquiryId('')
    }
  }

  function nextStatus(status: ReservationStatus): ReservationStatus {
    if (status === 'Pending') return 'Confirmed'
    if (status === 'Confirmed') return 'Checked in'
    if (status === 'Checked in') return 'Checked out'
    return 'Confirmed'
  }
  const activeEnquiries = enquiries.filter((enquiry) => !rejectedEnquiryIds.includes(enquiry.id))
  const listedReservations = reservations.filter((reservation) => !reservation.publicEnquiryId)
  return <><PageHeading eyebrow="THE FRONT DESK" title="Reservations" description="Review online booking requests, accept hotel reservations, and send each guest a secure confirmation." action={canCreate ? <button className="button button-primary" onClick={onCreate}><Plus size={16} /> New reservation</button> : undefined} /><div className="summary-strip"><span><strong>{listedReservations.length}</strong> visible bookings</span><span><i className="summary-dot green-dot" />{listedReservations.filter((item) => item.status === 'Confirmed').length} confirmed</span><span><i className="summary-dot amber-dot" />{listedReservations.filter((item) => item.status === 'Pending').length + activeEnquiries.length + contactEnquiries.length} need attention</span></div>
    {(actionError || rejectError) && <div className="inline-error" role="alert">{actionError || rejectError}</div>}
    {activeEnquiries.length > 0 && <section className="panel booking-enquiries-panel">
      <div className="section-title-row"><div><h2>Online booking enquiries</h2><p>Rooms are held for the requested dates until this request is accepted or declined.</p></div><span className="soft-count">{activeEnquiries.length} awaiting review</span></div>
      <div className="booking-enquiry-list">{activeEnquiries.map((enquiry) => <article className="booking-enquiry-card" key={enquiry.id}>
        <div className="booking-enquiry-main"><span className="guest-avatar avatar-blue">{enquiry.guest_name.split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase() ?? '').join('')}</span><div><strong>{enquiry.guest_name}</strong><small>{enquiry.guest_email}{enquiry.guest_phone ? ` · ${enquiry.guest_phone}` : ''}</small><p>{enquiry.requested_room_type || 'Room request'} · {enquiry.check_in} to {enquiry.check_out} · {enquiry.requested_rooms} {enquiry.requested_rooms === 1 ? 'room' : 'rooms'} · {enquiry.adults} adults{enquiry.children ? `, ${enquiry.children} children` : ''}</p>{enquiry.message && <small className="booking-enquiry-message">{enquiry.message}</small>}</div></div>
        <div className="booking-enquiry-actions">
          <button className="button button-primary" disabled={!canAccept || actionId === enquiry.id || rejectingEnquiryId === enquiry.id} onClick={() => onAcceptEnquiry(enquiry)}>{actionId === enquiry.id ? 'Accepting & emailing…' : 'Accept booking'} <ArrowRight size={14} /></button>
          <button className="button button-outline" disabled={!canAccept || actionId === enquiry.id || rejectingEnquiryId === enquiry.id} onClick={() => void rejectBookingEnquiry(enquiry)}>{rejectingEnquiryId === enquiry.id ? 'Declining…' : 'Decline & release rooms'}</button>
        </div>
        <details className="booking-enquiry-private"><summary>Guest details & emergency contact</summary><dl>
          <div><dt>Nationality / language</dt><dd>{countryNameForCode(enquiry.guest_nationality) || 'Not provided'} · {enquiry.preferred_language || 'Not provided'}</dd></div>
          <div><dt>Arrival time</dt><dd>{enquiry.arrival_time?.slice(0, 5) || 'Not provided'}</dd></div>
          <div><dt>Accessibility needs</dt><dd>{enquiry.accessibility_needs || 'None provided'}</dd></div>
          <div><dt>Dietary requirements</dt><dd>{enquiry.dietary_requirements || 'None provided'}</dd></div>
          <div><dt>Home address</dt><dd>{formatGuestAddress([enquiry.guest_address_line1, enquiry.guest_address_line2, enquiry.guest_address_city, enquiry.guest_address_region, enquiry.guest_address_postal_code, enquiry.guest_address_country])}</dd></div>
          <div><dt>Document type</dt><dd>{enquiry.identity_document_type?.replaceAll('_', ' ') || 'Not provided'}</dd></div>
          <div><dt>Document number</dt><dd>{enquiry.identity_document_number_masked || 'Not provided'}</dd></div>
          <div><dt>Issuing country</dt><dd>{countryNameForCode(enquiry.identity_document_country) || 'Not provided'}</dd></div>
          <div><dt>Expiry date</dt><dd>{enquiry.identity_document_expiry || 'Not provided'}</dd></div>
          <div><dt>Next of kin</dt><dd>{enquiry.next_of_kin_name || 'Not provided'}{enquiry.next_of_kin_relationship ? ` · ${enquiry.next_of_kin_relationship}` : ''}</dd></div>
          <div><dt>Emergency contact</dt><dd>{enquiry.next_of_kin_phone || 'Not provided'}{enquiry.next_of_kin_email ? ` · ${enquiry.next_of_kin_email}` : ''}</dd></div>
          <div><dt>Emergency contact address</dt><dd>{formatGuestAddress([enquiry.next_of_kin_address_line1, enquiry.next_of_kin_address_line2, enquiry.next_of_kin_address_city, enquiry.next_of_kin_address_region, enquiry.next_of_kin_address_postal_code, enquiry.next_of_kin_address_country])}</dd></div>
        </dl></details>
      </article>)}</div>
    </section>}

    {contactEnquiries.length > 0 && <section className="panel public-contact-enquiries-panel"><div className="section-title-row"><div><h2>Website contact enquiries</h2><p>General messages from the public Contact page, routed to Guest Services and hotel leadership.</p></div><span className="soft-count">{contactEnquiries.length} to review</span></div><div className="public-contact-enquiry-list">{contactEnquiries.map((enquiry) => <article className="public-contact-enquiry-card" key={enquiry.id}><div><span className="public-contact-enquiry-status">{enquiry.status === 'new' ? 'New' : 'In review'}</span><h3>{enquiry.guest_name}</h3><time dateTime={enquiry.created_at}>{new Date(enquiry.created_at).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}</time></div><div className="public-contact-enquiry-details"><a href={`mailto:${encodeURIComponent(enquiry.guest_email)}?subject=${encodeURIComponent(`Re: Velvet House enquiry ${enquiry.id}`)}`}><Mail size={14} />{enquiry.guest_email}</a>{enquiry.guest_phone && <a href={`tel:${encodeURIComponent(enquiry.guest_phone)}`}><PhoneCall size={14} />{enquiry.guest_phone}</a>}<p>{enquiry.message.replace(/^General hotel enquiry\s*/i, '')}</p></div></article>)}</div></section>}
    <section className="panel bookings-panel full-panel">
      <div className="toolbar">
        <div className="search-field"><Search size={16} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search guests, rooms or booking ID" aria-label="Search reservations" />{query && <button onClick={() => setQuery('')} aria-label="Clear search"><X size={14} /></button>}</div>
        <button className="button button-outline" onClick={() => requestAction('Reservation filters', 'Search by guest, room or booking ID using the search field. Advanced status and channel filters are not connected in this preview.', 'Connect the reservations API before relying on advanced operational filters.') }><Filter size={15} /> Filters</button>
        <div className="reservation-view-toggle" role="group" aria-label="Reservation view">
          <button type="button" className={`button ${reservationView === 'calendar' ? 'button-primary' : 'button-outline'}`} aria-pressed={reservationView === 'calendar'} onClick={() => setReservationView('calendar')}><CalendarDays size={15} /> Calendar</button>
          <button type="button" className={`button ${reservationView === 'list' ? 'button-primary' : 'button-outline'}`} aria-pressed={reservationView === 'list'} onClick={() => setReservationView('list')}>List</button>
        </div>
      </div>
      {reservationView === 'calendar'
        ? <ReservationCalendar reservations={reservations} rooms={rooms} hotelName={hotelName} hotelTimezone={hotelTimezone} />
        : <><ReservationTable reservations={listedReservations} onAccept={liveMode && canAccept ? onAcceptReservation : undefined} onRetryConfirmation={liveMode && canAccept ? onRetryConfirmation : undefined} onCheckIn={liveMode && canAccept ? onCheckIn : undefined} onCheckOut={liveMode && canAccept ? onCheckOut : undefined} emailStatuses={emailStatuses} guestIdentitySummaries={guestIdentitySummaries} actionId={actionId} />{!liveMode && <div className="reservation-actions"><span>Demo actions update this browser’s sample records.</span>{listedReservations.slice(0, 3).map((booking) => <button key={booking.id} className="text-link" onClick={() => onUpdate(reservations.map((item) => item.id === booking.id ? { ...item, status: nextStatus(item.status) } : item))}>Advance {booking.id} <ArrowRight size={13} /></button>)}</div>}</>}
    </section>
  </>
}

function RoomsPage({ roomCategories, canCreate, onCreateRoom, onUpdateRoom, onPublishRoom, saving, error }: {
  roomCategories: RoomCategory[]
  canCreate: boolean
  onCreateRoom: (input: NewRoomInventory) => Promise<void>
  onUpdateRoom: (roomId: string, input: NewRoomInventory) => Promise<void>
  onPublishRoom: (roomId: string) => Promise<void>
  saving: boolean
  error: string
}) {
  const [formOpen, setFormOpen] = useState(false)
  const [formError, setFormError] = useState('')
  const [editingRoom, setEditingRoom] = useState<RoomCategory | null>(null)

  async function submitRoomType(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const formData = new FormData(event.currentTarget)
    const roomNumbers = String(formData.get('roomNumbers') ?? '').split(/[\n,]+/).map((value) => value.trim()).filter(Boolean)
    const name = String(formData.get('name') ?? '').trim()
    const description = String(formData.get('description') ?? '').trim()
    const baseRate = Number(formData.get('baseRate'))
    const maxGuests = Number(formData.get('maxGuests'))
    const imagePaths = String(formData.get('imagePaths') ?? '').split(/\r?\n/).map((value) => value.trim()).filter(Boolean)
    const checkInDetails = String(formData.get('checkInDetails') ?? '').trim()
    const checkOutDetails = String(formData.get('checkOutDetails') ?? '').trim()
    const arrivalInstructions = String(formData.get('arrivalInstructions') ?? '').trim()
    const petPolicy = String(formData.get('petPolicy') ?? '').trim()
    const childrenPolicy = String(formData.get('childrenPolicy') ?? '').trim()
    const amenities = String(formData.get('amenities') ?? '').split(',').map((value) => value.trim()).filter(Boolean)
    const validImagePaths = imagePaths.every((path) => /^https:\/\/[^\s]+$/i.test(path) || /^\/(?!\/)[^\s]+$/.test(path))
    if (!name || !Number.isFinite(baseRate) || baseRate < 0 || !Number.isInteger(maxGuests) || maxGuests < 1
      || (editingRoom === null && roomNumbers.length === 0)) {
      setFormError('Enter a category, valid guest capacity and nightly rate, and room numbers for new inventory.')
      return
    }
    if (description.length < 40) {
      setFormError('Add a room description of at least 40 characters.')
      return
    }
    if (imagePaths.length < 6 || new Set(imagePaths.map((path) => path.toLocaleLowerCase())).size !== imagePaths.length || !validImagePaths) {
      setFormError('Add at least six unique public image URLs or site-root image paths, one per line.')
      return
    }
    if (amenities.length === 0) {
      setFormError('Add at least one amenity.')
      return
    }
    if (!checkInDetails || !checkOutDetails || !arrivalInstructions || !petPolicy || !childrenPolicy) {
      setFormError('Complete check-in, check-out, arrival, pet, and child information before saving the room setup.')
      return
    }
    setFormError('')
    try {
      const input: NewRoomInventory = {
        name,
        description,
        maxGuests,
        baseRate,
        currency: String(formData.get('currency') ?? 'NGN'),
        amenities,
        imagePaths,
        checkInDetails,
        checkOutDetails,
        arrivalInstructions,
        petPolicy,
        childrenPolicy,
        ...(editingRoom ? {} : { roomNumbers }),
      }
      if (editingRoom) await onUpdateRoom(editingRoom.id, input)
      else await onCreateRoom(input)
      event.currentTarget.reset()
      setFormOpen(false)
      setEditingRoom(null)
    } catch (submitError) {
      setFormError(submitError instanceof Error ? submitError.message : 'Room inventory could not be saved.')
    }
  }

  async function publishRoom(room: RoomCategory) {
    try {
      setFormError('')
      await onPublishRoom(room.id)
    } catch (publishError) {
      setFormError(publishError instanceof Error ? publishError.message : 'Room listing could not be published.')
    }
  }

  const totalRooms = roomCategories.reduce((total, category) => total + category.units, 0)
  const availableRooms = roomCategories.reduce((total, category) => total + category.available, 0)

  return <>
    <PageHeading eyebrow="ROOMS & REVENUE" title="Make every room count." description="Configure room content and inventory in the General Manager or hotel IT setup workspace. Public listings remain hidden until all details are complete and an authorized editor publishes them." action={canCreate ? <button className="button button-primary" onClick={() => { setFormError(''); setEditingRoom(null); setFormOpen(true) }}><Plus size={16} /> Add room inventory</button> : undefined} />
    {!canCreate && <div className="privacy-note"><ShieldCheck size={17} /><p><strong>Room inventory is restricted.</strong> You can view the room information your department needs; only the General Manager or hotel IT staff can change public room listings.</p></div>}
    {error && <div className="inline-error" role="alert">{error}</div>}
    <div className="metrics-grid compact-metrics">
      <MetricCard title="Physical rooms" value={String(totalRooms)} change={`${roomCategories.length} categories`} icon={<BedDouble size={17} />} detail="in hotel inventory" />
      <MetricCard title="Available now" value={String(availableRooms)} change={totalRooms ? `${Math.round(availableRooms / totalRooms * 100)}% of inventory` : 'No rooms recorded'} icon={<Check size={17} />} detail="room status from the hotel" />
      <MetricCard title="Room categories" value={String(roomCategories.filter((room) => room.active).length)} change={`${roomCategories.filter((room) => !room.active).length} drafts`} icon={<House size={17} />} detail="published by the GM" />
    </div>
    <div className="section-title-row"><div><h2>Inventory overview</h2><p>As recorded in the hotel management system</p></div><span className="soft-count">{totalRooms} physical rooms</span></div>
    {roomCategories.length ? <div className="room-grid">{roomCategories.map((room, index) => <article className="room-card" key={room.id}>
      <div className={`room-image room-image-${index % 4 + 1}`} style={room.imagePaths[0] ? { backgroundImage: `linear-gradient(180deg, #17241b12, #17241b30), url("${room.imagePaths[0].replaceAll('"', '%22')}")` } : undefined}><span className="room-type-tag">{room.maxGuests} {room.maxGuests === 1 ? 'guest' : 'guests'}</span><span className="room-image-count">{room.units} {room.units === 1 ? 'room' : 'rooms'}</span></div>
      <div className="room-info"><div className="room-title-line"><h3>{room.name}</h3><span className="room-rate">{new Intl.NumberFormat('en-NG', { style: 'currency', currency: room.currency, maximumFractionDigits: 0 }).format(room.baseRate)}<small> / night</small></span></div>
        <p>{room.description || 'No description has been added.'}</p>{room.amenities.length > 0 && <p className="room-amenities-list">{room.amenities.join(' · ')}</p>}
        <div className="room-inventory"><span><strong>{room.available}</strong> available</span><span><strong>{room.occupied}</strong> occupied</span></div>
        <div className="inventory-track"><i style={{ width: `${room.units ? room.occupied / room.units * 100 : 0}%` }} /></div>
        <div className="room-foot"><span className="room-note">{room.units} physical {room.units === 1 ? 'room' : 'rooms'} · {room.active ? 'Published' : 'Draft · hidden from guests'}</span></div>
        {canCreate && <div className="room-listing-actions">{!room.active && <button className="button button-outline" disabled={saving} onClick={() => { setFormError(''); setEditingRoom(room); setFormOpen(true) }}>Complete setup</button>}{!room.active && <button className="button button-primary" disabled={saving} onClick={() => void publishRoom(room)}>{saving ? 'Publishing…' : 'Publish room'}</button>}</div>}
      </div>
    </article>)}</div> : <div className="page-empty-state"><BedDouble size={25} /><h2>No hotel rooms have been added</h2><p>{canCreate ? 'Create a room category and add the physical room numbers in one step.' : 'The general manager has not added room inventory yet.'}</p>{canCreate && <button className="button button-primary" onClick={() => setFormOpen(true)}><Plus size={15} /> Add the first rooms</button>}</div>}
    {formOpen && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !saving) { setFormOpen(false); setEditingRoom(null) } }}>
      <section className="modal-card" role="dialog" aria-modal="true" aria-labelledby="room-inventory-title">
        <div className="modal-header"><div><span className="eyebrow">GENERAL MANAGER · ROOM SETUP</span><h2 id="room-inventory-title">{editingRoom ? 'Complete room listing' : 'Add room inventory'}</h2><p>{editingRoom ? 'Add verified room details and photography. This draft stays private until you publish it.' : 'Create the inventory and complete its guest-facing details. The new listing remains a draft until published.'}</p></div><button className="icon-button" aria-label="Close dialog" disabled={saving} onClick={() => { setFormOpen(false); setEditingRoom(null) }}><X size={18} /></button></div>
        <form onSubmit={(event) => void submitRoomType(event)}>
          <label>Room category<input name="name" maxLength={100} defaultValue={editingRoom?.name ?? ''} placeholder="e.g. Garden Room" required /></label>
          <label>Guest-facing description<textarea name="description" rows={3} minLength={40} maxLength={2000} defaultValue={editingRoom?.description ?? ''} placeholder="Describe the verified room features, layout, and guest experience (at least 40 characters)." required /></label>
          <div className="form-two"><label>Maximum guests<input name="maxGuests" type="number" min="1" max="20" defaultValue={editingRoom?.maxGuests ?? 2} required /></label><label>Nightly base rate<input name="baseRate" type="number" min="0" step="0.01" defaultValue={editingRoom?.baseRate ?? ''} required /></label></div>
          <label>Currency<select name="currency" defaultValue={editingRoom?.currency ?? 'NGN'}><option value="NGN">NGN · Nigerian naira</option><option value="USD">USD · US dollar</option><option value="GBP">GBP · British pound</option><option value="EUR">EUR · Euro</option></select></label>
          <label>Amenities<input name="amenities" maxLength={500} defaultValue={editingRoom?.amenities.join(', ') ?? ''} placeholder="King bed, garden view, Wi-Fi" required /></label>
          <label>Room photos · at least 6 public HTTPS URLs or site paths, one per line<textarea name="imagePaths" rows={5} maxLength={12000} defaultValue={editingRoom?.imagePaths.join('\n') ?? ''} placeholder={'https://…\nhttps://…\n/images/rooms/…'} required /></label>
          <div className="form-two"><label>Check-in details<textarea name="checkInDetails" rows={2} maxLength={500} defaultValue={editingRoom?.checkInDetails ?? ''} placeholder="Verified check-in time and arrival arrangements" required /></label><label>Check-out details<textarea name="checkOutDetails" rows={2} maxLength={500} defaultValue={editingRoom?.checkOutDetails ?? ''} placeholder="Verified check-out time and process" required /></label></div>
          <label>Arrival instructions<textarea name="arrivalInstructions" rows={2} maxLength={1000} defaultValue={editingRoom?.arrivalInstructions ?? ''} placeholder="What should guests know before arrival?" required /></label>
          <div className="form-two"><label>Pet policy<textarea name="petPolicy" rows={2} maxLength={500} defaultValue={editingRoom?.petPolicy ?? ''} placeholder="Verified pet policy" required /></label><label>Children & extra-bed policy<textarea name="childrenPolicy" rows={2} maxLength={500} defaultValue={editingRoom?.childrenPolicy ?? ''} placeholder="Verified child occupancy and extra-bed details" required /></label></div>
          {!editingRoom && <label>Physical room numbers<textarea name="roomNumbers" rows={3} placeholder={'One per line or comma-separated, e.g.\n101, 102, 103'} required /></label>}
          <div className="modal-note"><ShieldCheck size={15} /> Only the General Manager or hotel IT staff can configure and publish listings. Drafts are excluded from the public rooms API and booking availability. Publication is blocked until all required setup is complete.</div>
          {(formError || error) && <div className="form-error" role="alert">{formError || error}</div>}
          <div className="modal-actions"><button type="button" className="button button-outline" disabled={saving} onClick={() => { setFormOpen(false); setEditingRoom(null) }}>Cancel</button><button type="submit" className="button button-primary" disabled={saving}>{saving ? 'Saving setup…' : editingRoom ? <><Check size={15} /> Save draft setup</> : <><Plus size={15} /> Create room draft</>}</button></div>
        </form>
      </section>
    </div>}
  </>
}

function DepartmentsPage({ hotelId, access }: { hotelId: string; access: DepartmentAccess }) {
  const [departments, setDepartments] = useState<HotelDepartment[]>([])
  const [sections, setSections] = useState<HotelDepartmentSection[]>([])
  const [members, setMembers] = useState<ManagedMember[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [editingMember, setEditingMember] = useState<ManagedMember | null>(null)
  const [selectedDepartment, setSelectedDepartment] = useState('')
  const [selectedSubsection, setSelectedSubsection] = useState('')
  const [selectedAccessLevel, setSelectedAccessLevel] = useState<DepartmentAccess['access_level']>('department_staff')

  async function loadDepartments() {
    if (!supabase) return
    setLoading(true)
    setError('')
    try {
      const [{ data: departmentRows, error: departmentError }, { data: sectionRows, error: sectionError }] = await Promise.all([
        supabase.from('hotel_departments').select('code, name, description, sort_order').eq('hotel_id', hotelId).order('sort_order'),
        supabase.from('hotel_department_sections').select('department_code, code, name').eq('hotel_id', hotelId),
      ])
      if (departmentError) throw departmentError
      if (sectionError) throw sectionError
      setDepartments(departmentRows ?? [])
      setSections(sectionRows ?? [])
      if (access.access_level === 'general_manager') {
        const { data: memberRows, error: memberError } = await supabase.from('hotel_members')
          .select('user_id, department, subsection, access_level, permissions')
          .eq('hotel_id', hotelId)
          .neq('access_level', 'general_manager')
        if (memberError) throw memberError
        const ids = (memberRows ?? []).map((member) => member.user_id)
        const { data: profiles, error: profileError } = ids.length
          ? await supabase.from('profiles').select('id, display_name').in('id', ids)
          : { data: [], error: null }
        if (profileError) throw profileError
        const profileNames = new Map((profiles ?? []).map((profile) => [profile.id, profile.display_name]))
        setMembers((memberRows ?? []).map((member) => ({
          ...member,
          display_name: profileNames.get(member.user_id) ?? member.user_id,
        })))
      }
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Department information could not be loaded.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { void loadDepartments() }, [hotelId, access.access_level])
  useEffect(() => {
    setSelectedDepartment(editingMember?.department ?? departments[0]?.code ?? '')
    setSelectedSubsection(editingMember?.subsection ?? '')
    setSelectedAccessLevel(editingMember?.access_level ?? 'department_staff')
  }, [editingMember, departments])

  async function saveMembership(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!supabase || access.access_level !== 'general_manager') return
    const formData = new FormData(event.currentTarget)
    const userId = String(formData.get('userId') ?? '').trim()
    const department = String(formData.get('department') ?? '')
    const accessLevel = String(formData.get('accessLevel')) as DepartmentAccess['access_level']
    const subsection = accessLevel === 'department_manager' ? null : String(formData.get('subsection') ?? '')
    const permissions = String(formData.get('permissions') ?? '').split(/[\n,]+/).map((permission) => permission.trim()).filter(Boolean)
    const legacyRoles: Record<string, string> = {
      guest_services: 'front_desk',
      housekeeping: 'housekeeping',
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
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(userId)) {
      setError('Enter the existing staff account UUID from the trusted identity directory.')
      return
    }
    setSaving(true)
    setError('')
    setSuccess('')
    try {
      if (editingMember) {
        const { error: updateError } = await supabase.from('hotel_members').update({
          role: legacyRoles[department],
          department,
          subsection,
          access_level: accessLevel,
          permissions,
        }).eq('hotel_id', hotelId).eq('user_id', userId)
        if (updateError) throw updateError
      } else {
        const { error: insertError } = await supabase.from('hotel_members').insert({
          hotel_id: hotelId,
          user_id: userId,
          role: legacyRoles[department],
          department,
          subsection,
          access_level: accessLevel,
          permissions,
        })
        if (insertError) throw insertError
      }
      setSuccess(editingMember ? 'Department access updated.' : 'Staff member added to the hotel department.')
      setEditingMember(null)
      await loadDepartments()
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Department access could not be saved.')
    } finally {
      setSaving(false)
    }
  }

  const currentDepartment = departments.find((department) => department.code === access.department)

  return <>
    <PageHeading eyebrow="THE PEOPLE WHO MAKE THE PLACE" title="Hotel departments" description="A clear department structure, with access limited to each team’s responsibilities and the general manager’s hotel-wide authority." />
    <div className="department-access-banner"><Building2 size={18} /><div><strong>{access.access_level === 'general_manager' ? 'General Manager · Hotel-wide access' : `${currentDepartment?.name ?? 'Department'} · ${access.access_level.replaceAll('_', ' ')}`}</strong><span>{access.access_level === 'general_manager' ? 'You can manage all hotel departments and their access.' : `Your account is scoped to ${currentDepartment?.name ?? 'your assigned department'}${access.subsection ? ` · ${sections.find((section) => section.code === access.subsection)?.name ?? access.subsection.replaceAll('_', ' ')}` : ''}.`}</span></div><ShieldCheck size={18} /></div>
    {loading && <div className="page-empty-state" role="status"><p>Loading hotel department structure…</p></div>}
    {error && <div className="inline-error" role="alert">{error}<button onClick={() => setError('')} aria-label="Dismiss error"><X size={14} /></button></div>}
    {success && <div className="department-success" role="status"><Check size={15} />{success}</div>}
    {!loading && departments.length === 0 && <div className="page-empty-state"><Building2 size={25} /><h2>Department structure is unavailable</h2><p>Apply the hotel departments migration to provision this hotel's department and subsection catalog.</p><button className="button button-outline" onClick={() => void loadDepartments()}>Reload departments</button></div>}
    {!loading && departments.length > 0 && <div className="department-grid">{departments.map((department) => {
      const departmentSections = sections.filter((section) => section.department_code === department.code)
      const assigned = access.access_level === 'general_manager' || (access.department === department.code)
      return <article className={`department-card ${assigned ? 'department-card-active' : ''}`} key={department.code}>
        <div className="department-card-head"><span className="department-order">{String(department.sort_order).padStart(2, '0')}</span><h2>{department.name}</h2>{assigned && <span className="department-you-label">YOUR ACCESS</span>}</div>
        <p>{department.description}</p>
        <div className="department-sections"><span>SUBSECTIONS</span><div>{departmentSections.map((section) => <i key={section.code}>{section.name}</i>)}</div></div>
      </article>
    })}</div>}
    {access.access_level === 'general_manager' && <section className="panel department-admin-panel">
      <div className="section-title-row"><div><h2>Department access</h2><p>Assign existing staff accounts to a department and grant only the required permissions.</p></div><span className="soft-count">{members.length} team members</span></div>
      <form className="department-access-form" key={editingMember?.user_id ?? 'new-member'} onSubmit={(event) => void saveMembership(event)}>
        <label>Staff account UUID<input name="userId" defaultValue={editingMember?.user_id ?? ''} readOnly={Boolean(editingMember)} placeholder="Paste an existing profile UUID" required /></label>
        <label>Department<select name="department" value={selectedDepartment} onChange={(event) => { setSelectedDepartment(event.target.value); setSelectedSubsection('') }} required>{departments.map((department) => <option value={department.code} key={department.code}>{department.name}</option>)}</select></label>
        <label>Access level<select name="accessLevel" value={selectedAccessLevel} onChange={(event) => setSelectedAccessLevel(event.target.value as DepartmentAccess['access_level'])}><option value="department_manager">Department manager</option><option value="subsection_manager">Subsection manager</option><option value="department_staff">Department staff</option></select></label>
        <label>Department subsection<select name="subsection" value={selectedAccessLevel === 'department_manager' ? '' : selectedSubsection} onChange={(event) => setSelectedSubsection(event.target.value)} required={selectedAccessLevel !== 'department_manager'} disabled={selectedAccessLevel === 'department_manager'}><option value="">Select a subsection</option>{sections.filter((section) => section.department_code === selectedDepartment).map((section) => <option value={section.code} key={section.code}>{section.name}</option>)}</select></label>
        <label className="department-permissions-field">Additional permissions<textarea name="permissions" rows={2} defaultValue={editingMember?.permissions.join('\n') ?? ''} placeholder={'One permission per line, e.g.\ncontent.manage'} /></label>
        <div className="field-note department-permissions-note">Department managers receive access to their department. For subsection editors, grant <strong>content.manage</strong> to a restaurant or bar editor, or <strong>spa.content.manage</strong> to a Spa & Wellness editor; access remains limited to the assigned subsection. General manager access must be provisioned through a trusted administrator.</div>
        <div className="department-form-actions">{editingMember && <button type="button" className="button button-outline" onClick={() => setEditingMember(null)}>Cancel edit</button>}<button type="submit" className="button button-primary" disabled={saving || !departments.length}>{saving ? 'Saving access…' : editingMember ? 'Update department access' : 'Assign staff account'} <ArrowRight size={14} /></button></div>
      </form>
      <div className="department-member-list">{members.map((member) => <button type="button" className="department-member-row" key={member.user_id} onClick={() => setEditingMember(member)}><span className="department-member-avatar">{member.display_name.split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase() ?? '').join('')}</span><span><strong>{member.display_name}</strong><small>{departments.find((department) => department.code === member.department)?.name ?? member.department} · {member.access_level.replaceAll('_', ' ')}</small></span><ArrowRight size={15} /></button>)}</div>
    </section>}
  </>
}

function TasksPage({ hotelId, access, session }: { hotelId: string; access: DepartmentAccess; session: Session | null }) {
  const [tasks, setTasks] = useState<StaffTask[]>([])
  const [assignees, setAssignees] = useState<TaskAssignee[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [updatingId, setUpdatingId] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const canCreateTasks = access.access_level === 'general_manager'
    || access.access_level === 'managing_director'
    || access.access_level === 'department_manager'
    || access.access_level === 'subsection_manager'
    || (access.department === 'human_resources' && access.permissions.includes('staff.tasks.manage'))
  const canManageTeamTasks = access.access_level === 'general_manager'
    || access.access_level === 'managing_director'
    || access.access_level === 'department_manager'
    || access.access_level === 'subsection_manager'
    || (access.department === 'human_resources' && access.permissions.includes('staff.tasks.manage'))

  async function loadTasks() {
    if (!supabase || !session) {
      setLoading(false)
      return
    }
    setError('')
    const { data, error: taskError } = await supabase.from('staff_tasks')
      .select('*')
      .eq('hotel_id', hotelId)
      .order('created_at', { ascending: false })
    if (taskError) throw taskError
    setTasks(data ?? [])
  }

  useEffect(() => {
    let active = true
    async function load() {
      try {
        await loadTasks()
        if (canCreateTasks && session) {
          const response = await fetch(`/api/staff/tasks/assignees?hotelId=${encodeURIComponent(hotelId)}`, {
            headers: { Authorization: `Bearer ${session.access_token}` },
          })
          const result = await response.json() as { assignees?: TaskAssignee[]; error?: string }
          if (!response.ok) throw new Error(result.error || 'Could not load eligible task assignees.')
          if (active) setAssignees(result.assignees ?? [])
        }
      } catch (loadError) {
        if (active) setError(loadError instanceof Error ? loadError.message : 'Tasks could not be loaded.')
      } finally {
        if (active) setLoading(false)
      }
    }
    void load()
    return () => { active = false }
  }, [hotelId, session, access.access_level, access.department, access.subsection, canCreateTasks])

  async function createTask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!supabase || !session || !canCreateTasks) return
    const formData = new FormData(event.currentTarget)
    const assignee = assignees.find((person) => person.userId === String(formData.get('assignedTo')))
    if (!assignee) {
      setError('Choose an eligible employee for this assignment.')
      return
    }
    setSaving(true)
    setError('')
    setNotice('')
    try {
      const dueValue = String(formData.get('dueAt') ?? '')
      const { error: insertError } = await supabase.from('staff_tasks').insert({
        hotel_id: hotelId,
        department: assignee.department,
        subsection: assignee.subsection,
        title: String(formData.get('title') ?? '').trim(),
        description: String(formData.get('description') ?? '').trim(),
        assigned_to: assignee.userId,
        assigned_by: session.user.id,
        due_at: dueValue ? new Date(dueValue).toISOString() : null,
        priority: String(formData.get('priority') ?? 'normal'),
      })
      if (insertError) throw insertError
      event.currentTarget.reset()
      setNotice(`Task assigned to ${assignee.displayName}.`)
      await loadTasks()
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'The task could not be assigned.')
    } finally {
      setSaving(false)
    }
  }

  async function updateTaskStatus(task: StaffTask, status: StaffTask['status']) {
    if (!supabase) return
    setUpdatingId(task.id)
    setError('')
    setNotice('')
    try {
      const { error: updateError } = await supabase.from('staff_tasks')
        .update({ status })
        .eq('hotel_id', hotelId)
        .eq('id', task.id)
      if (updateError) throw updateError
      setNotice(status === 'verified' ? 'Task completion confirmed.' : status === 'completed' ? 'Task marked complete and sent for confirmation.' : 'Task acknowledged.')
      await loadTasks()
    } catch (updateError) {
      setError(updateError instanceof Error ? updateError.message : 'Task status could not be updated.')
    } finally {
      setUpdatingId('')
    }
  }

  const visibleTasks = tasks.filter((task) => task.status !== 'cancelled')
  const taskStatusLabel: Record<StaffTask['status'], string> = {
    assigned: 'Assigned',
    acknowledged: 'Acknowledged',
    completed: 'Awaiting confirmation',
    verified: 'Confirmed complete',
    cancelled: 'Cancelled',
  }

  return <>
    <PageHeading eyebrow="CLEAR WORK, CLEAR OWNERSHIP" title="Team tasks" description="Assign work to the right people and track acknowledgement through completion and manager confirmation." />
    <div className="task-access-banner"><ShieldCheck size={17} /><span>{access.access_level === 'general_manager' || access.access_level === 'managing_director' || access.department === 'human_resources' ? 'Hotel leadership and Human Resources may assign work to department managers and supervisors.' : 'Department managers and supervisors may assign tasks to employees in their own team or subsection.'} Employees can acknowledge and complete their own tasks; authorized leaders confirm completed work.</span></div>
    {error && <div className="inline-error" role="alert">{error}</div>}
    {notice && <div className="department-success" role="status"><Check size={15} />{notice}</div>}
    {canCreateTasks && <section className="panel department-admin-panel task-create-panel"><div className="section-title-row"><div><h2>Assign a task</h2><p>Eligible assignees are filtered by your hotel role and department authority.</p></div><span className="soft-count">{assignees.length} eligible team members</span></div>
      {assignees.length === 0 ? <div className="empty-state"><Users size={20} /><strong>No eligible employees found</strong><span>Ask Human Resources or the General Manager to create department accounts before assigning work.</span></div> : <form className="department-access-form task-create-form" onSubmit={(event) => void createTask(event)}>
        <label>Task title<input name="title" minLength={2} maxLength={160} required /></label>
        <label>Assign to<select name="assignedTo" required defaultValue=""><option value="" disabled>Select an employee</option>{assignees.map((person) => <option value={person.userId} key={person.userId}>{person.displayName} · {departmentDashboardProfiles[person.department]?.department ?? person.department} · {person.accessLevel.replaceAll('_', ' ')}</option>)}</select></label>
        <label>Priority<select name="priority" defaultValue="normal"><option value="low">Low</option><option value="normal">Normal</option><option value="high">High</option><option value="urgent">Urgent</option></select></label>
        <label>Due date<input name="dueAt" type="datetime-local" /></label>
        <label className="department-permissions-field">Task details<textarea name="description" rows={3} maxLength={2000} placeholder="Add clear instructions and expected outcomes." /></label>
        <div className="department-form-actions"><button type="submit" className="button button-primary" disabled={saving}>{saving ? 'Assigning task…' : 'Assign task'} <ArrowRight size={14} /></button></div>
      </form>}
    </section>}
    <section className="panel staff-task-list-panel"><div className="section-title-row"><div><h2>{access.department ? `${departmentDashboardProfiles[access.department]?.department ?? 'Department'} tasks` : 'Hotel task register'}</h2><p>Task details and actions are limited by your hotel membership.</p></div><span className="soft-count">{visibleTasks.length} active tasks</span></div>
      {loading ? <div className="page-empty-state" role="status"><p>Loading assigned tasks…</p></div> : visibleTasks.length === 0 ? <div className="empty-state"><ClipboardList size={21} /><strong>No tasks need attention</strong><span>Tasks assigned to you or your authorized team will appear here.</span></div> : <div className="staff-task-list">{visibleTasks.map((task) => {
        const isAssignee = task.assigned_to === session?.user.id
        const canConfirm = canManageTeamTasks && task.status === 'completed'
          && (access.access_level === 'general_manager' || access.access_level === 'managing_director'
            || (access.department === 'human_resources' && access.access_level === 'department_manager')
            || task.department === access.department)
          && (access.access_level !== 'subsection_manager' || task.subsection === access.subsection)
        const nextEmployeeStatus = isAssignee && task.status === 'assigned'
          ? 'acknowledged'
          : isAssignee && task.status === 'acknowledged' ? 'completed' : null
        return <article className="staff-task-card" key={task.id}>
          <div className={`staff-task-priority priority-${task.priority}`} />
          <div className="staff-task-main"><div className="staff-task-heading"><h3>{task.title}</h3><span className={`staff-task-status task-status-${task.status}`}>{taskStatusLabel[task.status]}</span></div>
            <p>{task.description || 'No additional instructions.'}</p>
            <div className="staff-task-meta"><span>{departmentDashboardProfiles[task.department]?.department ?? task.department}{task.subsection ? ` · ${task.subsection.replaceAll('_', ' ')}` : ''}</span><span>{task.due_at ? `Due ${new Date(task.due_at).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}` : 'No due date'}</span><span>{isAssignee ? 'Assigned to you' : assignees.find((person) => person.userId === task.assigned_to)?.displayName || 'Assigned team member'}</span></div>
          </div>
          {nextEmployeeStatus && <button className="button button-outline" disabled={updatingId === task.id} onClick={() => void updateTaskStatus(task, nextEmployeeStatus)}>{updatingId === task.id ? 'Updating…' : nextEmployeeStatus === 'acknowledged' ? 'Acknowledge' : 'Mark complete'} <Check size={14} /></button>}
          {canConfirm && <button className="button button-primary" disabled={updatingId === task.id} onClick={() => void updateTaskStatus(task, 'verified')}>{updatingId === task.id ? 'Confirming…' : 'Confirm task'} <Check size={14} /></button>}
        </article>
      })}</div>}
    </section>
  </>
}

function RestaurantSetupModal({ hotelId, session, access, onClose }: {
  hotelId: string
  session: Session | null
  access: DiningEditorAccess
  onClose: () => void
}) {
  const [profile, setProfile] = useState({
    id: '',
    restaurantName: 'The Restaurant',
    restaurantDescription: '',
    restaurantHours: '',
    dressCode: '',
    terraceDetails: '',
    barName: 'The Bar',
    barDescription: '',
    barHours: '',
    barHighlights: '',
    imagePaths: '',
    published: false,
  })
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [publishing, setPublishing] = useState(false)
  const [dirty, setDirty] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    let active = true
    async function loadProfile() {
      try {
        if (!supabase || !session) {
          setError('Sign in to the hotel workspace to configure dining content.')
          return
        }
        const { data, error: loadError } = await supabase
          .from('hotel_dining_profiles')
          .select('*')
          .eq('hotel_id', hotelId)
          .maybeSingle()
        if (!active) return
        if (loadError) {
          setError(`Could not load restaurant and bar details: ${loadError.message}`)
        } else if (data) {
          setProfile({
            id: data.id,
            restaurantName: data.restaurant_name,
            restaurantDescription: data.restaurant_description,
            restaurantHours: (data.restaurant_hours ?? []).join('\n'),
            dressCode: data.restaurant_dress_code ?? '',
            terraceDetails: data.restaurant_terrace ?? '',
            barName: data.bar_name,
            barDescription: data.bar_description,
            barHours: (data.bar_hours ?? []).join('\n'),
            barHighlights: (data.bar_highlights ?? []).join('\n'),
            imagePaths: (data.image_paths ?? []).join('\n'),
            published: data.active,
          })
        }
      } catch (loadError) {
        if (active) setError(`Could not load restaurant and bar details: ${loadError instanceof Error ? loadError.message : 'Unexpected error'}`)
      } finally {
        if (active) setLoading(false)
      }
    }
    void loadProfile()
    return () => { active = false }
  }, [hotelId, session])

  function updateField(field: keyof typeof profile, value: string) {
    setDirty(true)
    setProfile((current) => ({ ...current, [field]: value }))
  }

  async function saveDraft(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!supabase || !session) {
      setError('Sign in to the hotel workspace before saving dining content.')
      return
    }
    if ((!access.restaurant && !access.bar) || (profile.published && !access.canPublish)) {
      setError('You do not have permission to edit this dining profile.')
      return
    }
    setSaving(true)
    setError('')
    setNotice('')
    const payload = {
      hotel_id: hotelId,
      restaurant_name: profile.restaurantName.trim(),
      restaurant_description: profile.restaurantDescription.trim(),
      restaurant_hours: profile.restaurantHours.split(/\r?\n/).map((value) => value.trim()).filter(Boolean),
      restaurant_dress_code: profile.dressCode.trim(),
      restaurant_terrace: profile.terraceDetails.trim(),
      bar_name: profile.barName.trim(),
      bar_description: profile.barDescription.trim(),
      bar_hours: profile.barHours.split(/\r?\n/).map((value) => value.trim()).filter(Boolean),
      bar_highlights: profile.barHighlights.split(/\r?\n/).map((value) => value.trim()).filter(Boolean),
      image_paths: profile.imagePaths.split(/\r?\n/).map((value) => value.trim()).filter(Boolean),
      active: profile.published && access.canPublish,
      updated_by: session.user.id,
    }
    try {
      const result = profile.id
        ? await supabase.from('hotel_dining_profiles').update(payload).eq('id', profile.id).select('id, active').single()
        : await supabase.from('hotel_dining_profiles').insert({ ...payload, created_by: session.user.id }).select('id, active').single()
      if (result.error) {
        setError(`Could not save dining content: ${result.error.message}`)
      } else {
        setProfile((current) => ({ ...current, id: result.data.id, published: result.data.active }))
        setDirty(false)
        setNotice(result.data.active ? 'Published content updated.' : 'Draft saved. It will remain private until an authorized editor publishes it.')
      }
    } catch (saveError) {
      setError(`Could not save dining content: ${saveError instanceof Error ? saveError.message : 'Unexpected error'}`)
    } finally {
      setSaving(false)
    }
  }

  async function publishProfile() {
    if (!supabase || !access.canPublish) return
    if (dirty) {
      setError('Save your latest edits before publishing them.')
      return
    }
    setPublishing(true)
    setError('')
    setNotice('')
    try {
      const { error: publishError } = await supabase.rpc('publish_hotel_dining_profile', { target_hotel_id: hotelId })
      if (publishError) {
        setError(`Could not publish restaurant and bar content: ${publishError.message}`)
      } else {
        setProfile((current) => ({ ...current, published: true }))
        setNotice('Restaurant & Bar content is now published on the hotel website.')
      }
    } catch (publishError) {
      setError(`Could not publish restaurant and bar content: ${publishError instanceof Error ? publishError.message : 'Unexpected error'}`)
    } finally {
      setPublishing(false)
    }
  }

  const locked = profile.published && !access.canPublish
  return <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
    <section className="modal-card dining-setup-modal" role="dialog" aria-modal="true" aria-labelledby="dining-setup-title">
      <div className="modal-header"><div><span className="eyebrow">FOOD & BEVERAGE · WEBSITE CONTENT</span><h2 id="dining-setup-title">Restaurant & Bar setup</h2></div><button className="icon-button" aria-label="Close dialog" onClick={onClose}><X size={18} /></button></div>
      <p className="modal-description">Prepare verified descriptions, hours, guest guidance, highlights, and photography. Only the General Manager or hotel IT staff can edit or publish this page.</p>
      {loading ? <div className="page-empty-state" role="status"><p>Loading dining profile…</p></div> : <form className="dining-setup-form" onSubmit={(event) => void saveDraft(event)}>
        {error && <div className="inline-error" role="alert">{error}</div>}
        {notice && <div className="department-success" role="status"><Check size={15} />{notice}</div>}
        {profile.published && <div className="employee-account-security"><ShieldCheck size={16} /><span>This profile is live. Only the General Manager or hotel IT staff can change published copy or images.</span></div>}
        <fieldset disabled={locked || saving || publishing}>
          <legend>Restaurant</legend>
          <label>Restaurant name<input value={profile.restaurantName} onChange={(event) => updateField('restaurantName', event.target.value)} required maxLength={100} disabled={!access.restaurant && !access.canPublish} /></label>
          <label>Restaurant story<textarea value={profile.restaurantDescription} onChange={(event) => updateField('restaurantDescription', event.target.value)} rows={4} maxLength={3000} placeholder="Describe the verified restaurant concept, service, and guest experience." disabled={!access.restaurant && !access.canPublish} /></label>
          <label>Opening hours <small>Enter one confirmed schedule per line.</small><textarea value={profile.restaurantHours} onChange={(event) => updateField('restaurantHours', event.target.value)} rows={3} placeholder="Enter confirmed restaurant hours." disabled={!access.restaurant && !access.canPublish} /></label>
          <label>Dress code<textarea value={profile.dressCode} onChange={(event) => updateField('dressCode', event.target.value)} rows={2} placeholder="Add confirmed guest guidance." disabled={!access.restaurant && !access.canPublish} /></label>
          <label>Terrace details<textarea value={profile.terraceDetails} onChange={(event) => updateField('terraceDetails', event.target.value)} rows={2} placeholder="Describe verified terrace access and service." disabled={!access.restaurant && !access.canPublish} /></label>
        </fieldset>
        <fieldset disabled={locked || saving || publishing}>
          <legend>Bar</legend>
          <label>Bar name<input value={profile.barName} onChange={(event) => updateField('barName', event.target.value)} required maxLength={100} disabled={!access.bar && !access.canPublish} /></label>
          <label>Bar story<textarea value={profile.barDescription} onChange={(event) => updateField('barDescription', event.target.value)} rows={4} maxLength={3000} placeholder="Describe verified bar service and atmosphere." disabled={!access.bar && !access.canPublish} /></label>
          <label>Opening hours <small>Enter one confirmed schedule per line.</small><textarea value={profile.barHours} onChange={(event) => updateField('barHours', event.target.value)} rows={3} placeholder="Enter confirmed bar hours." disabled={!access.bar && !access.canPublish} /></label>
          <label>Highlights <small>Enter one verified offering per line.</small><textarea value={profile.barHighlights} onChange={(event) => updateField('barHighlights', event.target.value)} rows={3} placeholder="Enter one confirmed offering per line." disabled={!access.bar && !access.canPublish} /></label>
        </fieldset>
        <label className="dining-image-field">Dining image URLs or site paths <small>Use one image per line; at least three are required to publish.</small><textarea value={profile.imagePaths} onChange={(event) => updateField('imagePaths', event.target.value)} rows={4} placeholder={'/images/dining-room.jpg\\nhttps://example.com/bar.jpg'} disabled={locked || saving || publishing || (!access.restaurant && !access.bar && !access.canPublish)} /></label>
        <div className="dining-publish-note"><ShieldCheck size={15} /> Publishing requires complete descriptions, service information, and at least three images.</div>
        <div className="modal-actions"><button type="button" className="button button-outline" onClick={onClose} disabled={saving || publishing}>Close</button>{!locked && <button type="submit" className="button button-primary" disabled={saving || publishing}>{saving ? 'Saving…' : profile.published ? 'Save changes' : 'Save draft'} <Check size={15} /></button>}{access.canPublish && !profile.published && <button type="button" className="button button-primary" onClick={() => void publishProfile()} disabled={saving || publishing || !profile.id || dirty}>{publishing ? 'Publishing…' : 'Publish profile'} <ArrowRight size={15} /></button>}</div>
      </form>}
    </section>
  </div>
}

function SpaSetupModal({ hotelId, session, access, onClose }: {
  hotelId: string
  session: Session | null
  access: SpaEditorAccess
  onClose: () => void
}) {
  const [profile, setProfile] = useState({
    id: '',
    spaDescription: '',
    spaHours: '',
    beautyDescription: '',
    beautyHours: '',
    fitnessDescription: '',
    fitnessHours: '',
    wellnessDescription: '',
    wellnessHours: '',
    poolDescription: '',
    poolHours: '',
    etiquette: '',
    imagePaths: '',
    published: false,
  })
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [publishing, setPublishing] = useState(false)
  const [dirty, setDirty] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    let active = true
    async function loadProfile() {
      try {
        if (!supabase || !session) {
          setError('Sign in to the hotel workspace to configure Spa & Wellness content.')
          return
        }
        const { data, error: loadError } = await supabase
          .from('hotel_spa_profiles')
          .select('*')
          .eq('hotel_id', hotelId)
          .maybeSingle()
        if (!active) return
        if (loadError) {
          setError(`Could not load Spa & Wellness details: ${loadError.message}`)
        } else if (data) {
          setProfile({
            id: data.id,
            spaDescription: data.spa_description,
            spaHours: (data.spa_hours ?? []).join('\n'),
            beautyDescription: data.beauty_description,
            beautyHours: (data.beauty_hours ?? []).join('\n'),
            fitnessDescription: data.fitness_description,
            fitnessHours: (data.fitness_hours ?? []).join('\n'),
            wellnessDescription: data.wellness_description,
            wellnessHours: (data.wellness_hours ?? []).join('\n'),
            poolDescription: data.pool_description,
            poolHours: (data.pool_hours ?? []).join('\n'),
            etiquette: (data.spa_etiquette ?? []).join('\n'),
            imagePaths: (data.image_paths ?? []).join('\n'),
            published: data.active,
          })
        }
      } catch (loadError) {
        if (active) setError(`Could not load Spa & Wellness details: ${loadError instanceof Error ? loadError.message : 'Unexpected error'}`)
      } finally {
        if (active) setLoading(false)
      }
    }
    void loadProfile()
    return () => { active = false }
  }, [hotelId, session])

  function updateField(field: keyof typeof profile, value: string) {
    setDirty(true)
    setProfile((current) => ({ ...current, [field]: value }))
  }

  function lines(value: string) {
    return value.split(/\r?\n/).map((line) => line.trim()).filter(Boolean)
  }

  async function saveDraft(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!supabase || !session) {
      setError('Sign in to the hotel workspace before saving Spa & Wellness content.')
      return
    }
    if (profile.published && !access.canPublish) {
      setError('Only the General Manager or hotel IT staff can change published Spa & Wellness content.')
      return
    }
    setSaving(true)
    setError('')
    setNotice('')
    const payload = {
      hotel_id: hotelId,
      spa_description: profile.spaDescription.trim(),
      spa_hours: lines(profile.spaHours),
      beauty_description: profile.beautyDescription.trim(),
      beauty_hours: lines(profile.beautyHours),
      fitness_description: profile.fitnessDescription.trim(),
      fitness_hours: lines(profile.fitnessHours),
      wellness_description: profile.wellnessDescription.trim(),
      wellness_hours: lines(profile.wellnessHours),
      pool_description: profile.poolDescription.trim(),
      pool_hours: lines(profile.poolHours),
      spa_etiquette: lines(profile.etiquette),
      image_paths: lines(profile.imagePaths),
      active: profile.published && access.canPublish,
      updated_by: session.user.id,
    }
    try {
      const result = profile.id
        ? await supabase.from('hotel_spa_profiles').update(payload).eq('id', profile.id).select('id, active').single()
        : await supabase.from('hotel_spa_profiles').insert({ ...payload, created_by: session.user.id }).select('id, active').single()
      if (result.error) {
        setError(`Could not save Spa & Wellness content: ${result.error.message}`)
      } else {
        setProfile((current) => ({ ...current, id: result.data.id, published: result.data.active }))
        setDirty(false)
        setNotice(result.data.active ? 'Published Spa & Wellness content updated.' : 'Draft saved privately for an authorized editor to publish.')
      }
    } catch (saveError) {
      setError(`Could not save Spa & Wellness content: ${saveError instanceof Error ? saveError.message : 'Unexpected error'}`)
    } finally {
      setSaving(false)
    }
  }

  async function publishProfile() {
    if (!supabase || !access.canPublish) return
    if (dirty || !profile.id) {
      setError(dirty ? 'Save your latest edits before publishing them.' : 'Save the draft before publishing it.')
      return
    }
    setPublishing(true)
    setError('')
    setNotice('')
    try {
      const { error: publishError } = await supabase.rpc('publish_hotel_spa_profile', { target_hotel_id: hotelId })
      if (publishError) {
        setError(`Could not publish Spa & Wellness content: ${publishError.message}`)
      } else {
        setProfile((current) => ({ ...current, published: true }))
        setNotice('Spa & Wellness content is now published on the hotel website.')
      }
    } catch (publishError) {
      setError(`Could not publish Spa & Wellness content: ${publishError instanceof Error ? publishError.message : 'Unexpected error'}`)
    } finally {
      setPublishing(false)
    }
  }

  const locked = profile.published && !access.canPublish
  return <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
    <section className="modal-card spa-setup-modal" role="dialog" aria-modal="true" aria-labelledby="spa-setup-title">
      <div className="modal-header"><div><span className="eyebrow">SPA & WELLNESS · WEBSITE CONTENT</span><h2 id="spa-setup-title">Experiences & guest guidance</h2></div><button className="icon-button" aria-label="Close dialog" onClick={onClose}><X size={18} /></button></div>
      <p className="modal-description">Prepare verified service descriptions, hours, guest etiquette, and photography. Only the General Manager or hotel IT staff can edit or publish this page.</p>
      {loading ? <div className="page-empty-state" role="status"><p>Loading Spa & Wellness profile…</p></div> : <form className="spa-setup-form" onSubmit={(event) => void saveDraft(event)}>
        {error && <div className="inline-error" role="alert">{error}</div>}
        {notice && <div className="department-success" role="status"><Check size={15} />{notice}</div>}
        {profile.published && <div className="employee-account-security"><ShieldCheck size={16} /><span>This profile is live. Only the General Manager or hotel IT staff can change published details.</span></div>}
        <fieldset disabled={locked || saving || publishing || !access.spa}>
          <legend>Spa treatments</legend>
          <label>Service description<textarea value={profile.spaDescription} onChange={(event) => updateField('spaDescription', event.target.value)} rows={3} maxLength={3000} placeholder="Describe confirmed spa treatments and the guest experience." /></label>
          <label>Opening hours <small>Enter one confirmed schedule per line.</small><textarea value={profile.spaHours} onChange={(event) => updateField('spaHours', event.target.value)} rows={2} placeholder="Enter confirmed spa hours." /></label>
        </fieldset>
        <fieldset disabled={locked || saving || publishing || !access.beauty}>
          <legend>Beauty treatments</legend>
          <label>Service description<textarea value={profile.beautyDescription} onChange={(event) => updateField('beautyDescription', event.target.value)} rows={3} maxLength={3000} placeholder="List only confirmed beauty services." /></label>
          <label>Opening hours <small>Enter one confirmed schedule per line.</small><textarea value={profile.beautyHours} onChange={(event) => updateField('beautyHours', event.target.value)} rows={2} placeholder="Enter confirmed hours." /></label>
        </fieldset>
        <fieldset disabled={locked || saving || publishing || !access.fitness}>
          <legend>Fitness & movement</legend>
          <label>Service description<textarea value={profile.fitnessDescription} onChange={(event) => updateField('fitnessDescription', event.target.value)} rows={3} maxLength={3000} placeholder="Describe confirmed fitness facilities and access." /></label>
          <label>Opening hours <small>Enter one confirmed schedule per line.</small><textarea value={profile.fitnessHours} onChange={(event) => updateField('fitnessHours', event.target.value)} rows={2} placeholder="Enter confirmed hours." /></label>
        </fieldset>
        <fieldset disabled={locked || saving || publishing || !access.wellness}>
          <legend>Wellness experiences</legend>
          <label>Service description<textarea value={profile.wellnessDescription} onChange={(event) => updateField('wellnessDescription', event.target.value)} rows={3} maxLength={3000} placeholder="Describe confirmed wellness experiences." /></label>
          <label>Opening hours <small>Enter one confirmed schedule per line.</small><textarea value={profile.wellnessHours} onChange={(event) => updateField('wellnessHours', event.target.value)} rows={2} placeholder="Enter confirmed hours." /></label>
        </fieldset>
        <fieldset disabled={locked || saving || publishing || !access.fitness}>
          <legend>Health club & pool</legend>
          <label>Facility description<textarea value={profile.poolDescription} onChange={(event) => updateField('poolDescription', event.target.value)} rows={3} maxLength={3000} placeholder="Describe confirmed health club or pool access and safety details." /></label>
          <label>Opening hours <small>Enter one confirmed schedule per line.</small><textarea value={profile.poolHours} onChange={(event) => updateField('poolHours', event.target.value)} rows={2} placeholder="Enter confirmed hours." /></label>
        </fieldset>
        <label className="spa-editor-wide">Spa etiquette <small>Enter one guest guideline per line as “Heading | Guidance”. Only confirmed policies should be published.</small><textarea value={profile.etiquette} onChange={(event) => updateField('etiquette', event.target.value)} rows={5} maxLength={6000} placeholder={'Arriving at the spa | Share confirmed arrival guidance.\\nMobile phones | Add the hotel’s confirmed policy.'} disabled={locked || saving || publishing || !access.etiquette} /></label>
        <label className="spa-editor-wide">Spa & Wellness image URLs or site paths <small>Use one image per line; at least three unique images are required to publish.</small><textarea value={profile.imagePaths} onChange={(event) => updateField('imagePaths', event.target.value)} rows={4} placeholder={'/images/spa/spa-center.jpg\\nhttps://example.com/wellness.jpg'} disabled={locked || saving || publishing || !access.images} /></label>
        <div className="dining-publish-note"><ShieldCheck size={15} /> Publishing requires complete descriptions and hours for each experience, three images, and at least three guest etiquette entries.</div>
        <div className="modal-actions"><button type="button" className="button button-outline" onClick={onClose} disabled={saving || publishing}>Close</button>{!locked && <button type="submit" className="button button-primary" disabled={saving || publishing}>{saving ? 'Saving…' : profile.published ? 'Save changes' : 'Save draft'} <Check size={15} /></button>}{access.canPublish && !profile.published && <button type="button" className="button button-primary" onClick={() => void publishProfile()} disabled={saving || publishing || !profile.id || dirty}>{publishing ? 'Publishing…' : 'Publish profile'} <ArrowRight size={15} /></button>}</div>
      </form>}
    </section>
  </div>
}

function GuestExperiencePage({ canManage, hotelId, session, department, canOverseeAll, canViewReviews, canModerateReviews }: {
  canManage: boolean
  hotelId: string | null
  session: Session | null
  department: string | null
  canOverseeAll: boolean
  canViewReviews: boolean
  canModerateReviews: boolean
}) {
  const [reviewQueueOpen, setReviewQueueOpen] = useState(false)
  return <>
    <PageHeading eyebrow="A STAY THAT FEELS THOUGHTFUL" title="Guest experience" description="Department request boards, service coordination, and guest follow-up." />
    {hotelId && session
      ? <StaffRequestBoard hotelId={hotelId} session={session} department={department} canManage={canManage} canOverseeAll={canOverseeAll} />
      : <div className="demo-banner"><ShieldCheck size={15} /><span>Preview requests</span><span className="banner-divider">·</span><span>Connect and sign in to a hotel staff workspace to manage live guest requests.</span></div>}
    {canViewReviews && hotelId && session && <div className="section-title-row guest-review-queue-launch"><div><h2>Guest stories</h2><p>Read and moderate verified reviews from completed stays before publication.</p></div><button className="button button-outline" onClick={() => setReviewQueueOpen(true)}><Star size={15} /> Review submissions</button></div>}
    <div className="access-note"><ShieldCheck size={17} /><p><strong>Department-scoped access.</strong> Your team can access requests only for its department. Guest access to stay services expires automatically at checkout.</p></div>
    {reviewQueueOpen && hotelId && session && <GuestReviewQueueModal hotelId={hotelId} session={session} canModerate={canModerateReviews} onClose={() => setReviewQueueOpen(false)} />}
  </>
}

function GuestReviewQueueModal({ hotelId, session, canModerate, onClose }: {
  hotelId: string
  session: Session
  canModerate: boolean
  onClose: () => void
}) {
  const [reviews, setReviews] = useState<GuestReview[]>([])
  const [loading, setLoading] = useState(true)
  const [actingId, setActingId] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const pendingReviews = reviews.filter((review) => review.status === 'pending')

  useEffect(() => {
    let active = true
    async function loadReviews() {
      try {
        const response = await fetch(`/api/staff/reviews?hotelId=${encodeURIComponent(hotelId)}`, {
          headers: { Authorization: `Bearer ${session.access_token}` },
        })
        const result = await response.json() as { reviews?: GuestReview[]; error?: string }
        if (!response.ok) throw new Error(result.error || 'Could not load guest reviews.')
        if (active) setReviews(result.reviews ?? [])
      } catch (loadError) {
        if (active) setError(loadError instanceof Error ? loadError.message : 'Could not load guest reviews.')
      } finally {
        if (active) setLoading(false)
      }
    }
    void loadReviews()
    return () => { active = false }
  }, [hotelId, session.access_token])

  async function moderateReview(review: GuestReview, status: 'published' | 'rejected') {
    if (!canModerate || actingId) return
    setActingId(review.id)
    setError('')
    setNotice('')
    try {
      const response = await fetch(`/api/staff/reviews/${encodeURIComponent(review.id)}`, {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${session.access_token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ hotelId, status }),
      })
      const result = await response.json() as { review?: { status: GuestReview['status'] }; error?: string }
      if (!response.ok) throw new Error(result.error || 'Could not update this review.')
      setReviews((current) => current.map((item) => item.id === review.id
        ? { ...item, status: result.review?.status ?? status }
        : item))
      setNotice(status === 'published' ? 'Review approved and published on Guest Stories.' : 'Review declined and kept private.')
    } catch (moderationError) {
      setError(moderationError instanceof Error ? moderationError.message : 'Could not update this review.')
    } finally {
      setActingId('')
    }
  }

  return <div className="modal-backdrop guest-review-backdrop" role="presentation" onMouseDown={(event) => {
    if (event.target === event.currentTarget && !actingId) onClose()
  }}>
    <section className="modal-card guest-review-queue-modal" role="dialog" aria-modal="true" aria-labelledby="guest-review-queue-title">
      <div className="modal-header"><div><span className="eyebrow">GUEST SERVICES · APPROVAL QUEUE</span><h2 id="guest-review-queue-title">Guest story reviews</h2></div><button className="icon-button" aria-label="Close review queue" onClick={onClose} disabled={Boolean(actingId)}><X size={18} /></button></div>
      <p className="modal-description">Only approved reviews with publication consent appear on the public Guest Stories page. Guest identity and contact details are not shown here.</p>
      {error && <div className="inline-error" role="alert">{error}</div>}
      {notice && <div className="department-success" role="status"><Check size={15} />{notice}</div>}
      {loading ? <div className="page-empty-state" role="status"><p>Loading review submissions…</p></div> : reviews.length === 0 ? <div className="page-empty-state"><Star size={21} /><h3>No reviews yet</h3><p>Reviews from checked-out guests will appear here for approval.</p></div> : <div className="guest-review-queue-list">
        <div className="guest-review-queue-summary"><strong>{pendingReviews.length} awaiting approval</strong><span>{reviews.length} recent submissions</span></div>
        {reviews.map((review) => <article className="guest-review-queue-card" key={review.id}>
          <div className="guest-review-card-heading"><span className="guest-review-stars" aria-label={`${review.rating} out of 5 stars`}>{Array.from({ length: 5 }, (_, index) => <Star key={index} size={14} fill={index < review.rating ? 'currentColor' : 'none'} />)}</span><span className={`guest-review-status status-${review.status}`}>{review.status === 'published' ? 'Published' : review.status === 'rejected' ? 'Declined' : 'Awaiting approval'}</span></div>
          <span className="guest-review-author">{review.display_name || 'Verified guest'} · {new Date(review.created_at).toLocaleDateString(undefined, { dateStyle: 'medium' })}</span>
          {review.title && <h3>{review.title}</h3>}<p>{review.body}</p>
          {canModerate && review.status === 'pending' && <div className="guest-review-moderation-actions"><button className="button button-outline" disabled={Boolean(actingId)} onClick={() => void moderateReview(review, 'rejected')}>{actingId === review.id ? 'Saving…' : 'Decline'}</button><button className="button button-primary" disabled={Boolean(actingId)} onClick={() => void moderateReview(review, 'published')}>{actingId === review.id ? 'Saving…' : 'Approve & publish'} <ArrowRight size={14} /></button></div>}
        </article>)}
      </div>}
      {!canModerate && <div className="modal-note"><ShieldCheck size={15} /> You have read-only access. Guest Services management or an authorized reviewer must approve submissions.</div>}
    </section>
  </div>
}

const leads = [
  { name: 'Adewale & Co. Retreat', initials: 'AC', interest: '12-room offsite · Feb 2027', source: 'Website enquiry', value: '₦4.8m', stage: 'New lead', tone: 'lead-new' },
  { name: 'Mariam Adeyemi', initials: 'MA', interest: 'Anniversary suite · Jan 2027', source: 'Instagram', value: '₦840k', stage: 'Contacted', tone: 'lead-contacted' },
  { name: 'Northstar Creative', initials: 'NC', interest: 'Brand shoot · 3 nights', source: 'Referral', value: '₦1.2m', stage: 'Proposal sent', tone: 'lead-proposal' },
]

function CrmPage() {
  return <><PageHeading eyebrow="RELATIONSHIPS, NOT JUST RESERVATIONS" title="CRM & pipeline" description="Turn a first hello into a stay worth remembering." action={<button className="button button-primary" onClick={() => requestAction('Add a lead', 'Lead capture and CRM records are not connected in this preview.', 'Connect a secure CRM data source and configure consent before importing or contacting leads.') }><Plus size={16} /> Add a lead</button>} /><div className="metrics-grid compact-metrics"><MetricCard title="Open opportunities" value="24" change="+5 this week" icon={<Users size={17} />} detail="across all stages" /><MetricCard title="Pipeline value" value="₦18.6m" change="+14.2%" icon={<WalletCards size={17} />} detail="weighted opportunity" /><MetricCard title="Conversion rate" value="32.8%" change="+4.6%" icon={<ArrowUpRight size={17} />} detail="lead to reservation" /></div><div className="section-title-row"><div><h2>Your sales pipeline</h2><p>Thoughtful follow-up, at just the right time.</p></div><button className="button button-outline" onClick={() => requestAction('Pipeline owners', 'Owner assignment is not enabled for these sample opportunities.', 'Invite staff and configure CRM permissions to assign live leads.') }><Filter size={15} /> All owners</button></div><div className="pipeline-grid">{['New lead', 'Contacted', 'Proposal sent', 'Won'].map((stage) => <div className="pipeline-column" key={stage}><div className="pipeline-heading"><span><i className={`pipeline-dot ${stage === 'New lead' ? 'dot-new' : stage === 'Contacted' ? 'dot-contacted' : stage === 'Proposal sent' ? 'dot-proposal' : 'dot-won'}`} />{stage}</span><span>{leads.filter((lead) => lead.stage === stage).length}</span></div>{leads.filter((lead) => lead.stage === stage).map((lead) => <article className="lead-card" key={lead.name}><div className="lead-card-top"><span className={`guest-avatar avatar-${lead.tone === 'lead-new' ? 'blue' : lead.tone === 'lead-contacted' ? 'plum' : 'green'}`}>{lead.initials}</span><button className="subtle-icon" aria-label={`${lead.name} actions`} onClick={() => requestAction(`${lead.name} actions`, 'Lead editing and communication history are not connected in this preview.', 'Connect CRM records and messaging providers to manage this relationship.') }><Ellipsis size={17} /></button></div><strong>{lead.name}</strong><p>{lead.interest}</p><div className="lead-source">{lead.source}</div><div className="lead-card-bottom"><span>{lead.value}</span><span className="lead-owner">GP</span></div></article>)}{stage === 'New lead' && <button className="add-lead-card" onClick={() => requestAction('Add opportunity', 'Opportunity creation is not connected to a live CRM in this preview.', 'Configure pipeline stages, owners and consent handling before creating live opportunities.') }><Plus size={15} /> Add opportunity</button>}</div>)}</div><div className="consent-note"><ShieldCheck size={17} /><span>Contact preferences and unsubscribe choices are respected across every communication channel.</span></div></>
}

function PeoplePage({ hotelId, access, session }: { hotelId: string; access: DepartmentAccess; session: Session | null }) {
  const [departments, setDepartments] = useState<HotelDepartment[]>([])
  const [sections, setSections] = useState<HotelDepartmentSection[]>([])
  const [requests, setRequests] = useState<StaffAccountRequest[]>([])
  const [careerOpenings, setCareerOpenings] = useState<CareerOpening[]>([])
  const [careerApplications, setCareerApplications] = useState<CareerApplication[]>([])
  const [careerMatchAlerts, setCareerMatchAlerts] = useState<CareerMatchAlert[]>([])
  const [loading, setLoading] = useState(true)
  const [actingId, setActingId] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const careerMatchSignature = useRef<Set<string> | null>(null)
  const [approvalLevels, setApprovalLevels] = useState<Record<string, 'department_staff' | 'subsection_manager' | 'department_manager'>>({})
  const [approvalSections, setApprovalSections] = useState<Record<string, string>>({})
  const canApproveAccounts = access.access_level === 'general_manager'
    || (access.department === 'human_resources' && (
      access.access_level === 'department_manager' || access.permissions.includes('hr.accounts.create')
    ))

  useEffect(() => {
    let active = true
    async function loadAccountRequests() {
      if (!session || !canApproveAccounts) {
        setLoading(false)
        return
      }
      try {
        const headers = { Authorization: `Bearer ${session.access_token}` }
        const [departmentResponse, requestsResponse, openingsResponse, applicationsResponse] = await Promise.all([
          fetch(`/api/staff/departments?hotelId=${encodeURIComponent(hotelId)}`, { headers }),
          fetch(`/api/staff/account-requests?hotelId=${encodeURIComponent(hotelId)}`, { headers }),
          fetch(`/api/staff/career-openings?hotelId=${encodeURIComponent(hotelId)}`, { headers }),
          fetch(`/api/staff/career-applications?hotelId=${encodeURIComponent(hotelId)}`, { headers }),
        ])
        const [departmentResult, requestResult, openingsResult, applicationsResult] = await Promise.all([
          departmentResponse.json() as Promise<{ departments?: HotelDepartment[]; sections?: HotelDepartmentSection[]; error?: string }>,
          requestsResponse.json() as Promise<{ requests?: StaffAccountRequest[]; error?: string }>,
          openingsResponse.json() as Promise<{ openings?: CareerOpening[]; error?: string }>,
          applicationsResponse.json() as Promise<{ applications?: CareerApplication[]; matchingAlerts?: CareerMatchAlert[]; error?: string }>,
        ])
        if (!departmentResponse.ok) throw new Error(departmentResult.error || 'Could not load hotel departments.')
        if (!requestsResponse.ok) throw new Error(requestResult.error || 'Could not load employee access requests.')
        if (!openingsResponse.ok) throw new Error(openingsResult.error || 'Could not load career openings.')
        if (!applicationsResponse.ok) throw new Error(applicationsResult.error || 'Could not load career applications.')
        if (!active) return
        setDepartments(departmentResult.departments ?? [])
        setSections(departmentResult.sections ?? [])
        setRequests(requestResult.requests ?? [])
        setCareerOpenings(openingsResult.openings ?? [])
        setCareerApplications(applicationsResult.applications ?? [])
        setCareerMatchAlerts(applicationsResult.matchingAlerts ?? [])
        careerMatchSignature.current = new Set((applicationsResult.matchingAlerts ?? []).flatMap((alert) => alert.candidates.map((candidate) => `${alert.openingId}:${candidate.id}`)))
      } catch (loadError) {
        if (active) setError(loadError instanceof Error ? loadError.message : 'Could not load employee access requests.')
      } finally {
        if (active) setLoading(false)
      }
    }
    void loadAccountRequests()
    return () => { active = false }
  }, [hotelId, session, canApproveAccounts])

  async function refreshCareerPool() {
    if (!session) return []
    const headers = { Authorization: `Bearer ${session.access_token}` }
    const [openingResponse, applicationResponse] = await Promise.all([
      fetch(`/api/staff/career-openings?hotelId=${encodeURIComponent(hotelId)}`, { headers }),
      fetch(`/api/staff/career-applications?hotelId=${encodeURIComponent(hotelId)}`, { headers }),
    ])
    const [openingResult, result] = await Promise.all([
      openingResponse.json() as Promise<{ openings?: CareerOpening[]; error?: string }>,
      applicationResponse.json() as Promise<{ applications?: CareerApplication[]; matchingAlerts?: CareerMatchAlert[]; error?: string }>,
    ])
    if (!openingResponse.ok) throw new Error(openingResult.error || 'Could not refresh career openings.')
    if (!applicationResponse.ok) throw new Error(result.error || 'Could not refresh the candidate talent pool.')
    const alerts = result.matchingAlerts ?? []
    const signature = new Set(alerts.flatMap((alert) => alert.candidates.map((candidate) => `${alert.openingId}:${candidate.id}`)))
    const previousSignature = careerMatchSignature.current
    if (previousSignature) {
      const newMatchCount = [...signature].filter((match) => !previousSignature.has(match)).length
      if (newMatchCount) setNotice(`${newMatchCount} new candidate-to-role match alert${newMatchCount === 1 ? '' : 's'} received.`)
    }
    careerMatchSignature.current = signature
    setCareerOpenings(openingResult.openings ?? [])
    setCareerApplications(result.applications ?? [])
    setCareerMatchAlerts(alerts)
    return alerts
  }

  async function createCareerOpening(form: HTMLFormElement) {
    if (!session || !canApproveAccounts) return
    const formData = new FormData(form)
    setActingId('career-opening')
    setError('')
    setNotice('')
    try {
      const response = await fetch('/api/staff/career-openings', {
        method: 'POST',
        headers: { Authorization: `Bearer ${session.access_token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          hotelId,
          title: String(formData.get('title') ?? ''),
          location: String(formData.get('location') ?? ''),
          employmentType: String(formData.get('employmentType') ?? ''),
          description: String(formData.get('description') ?? ''),
          requiredSkills: String(formData.get('requiredSkills') ?? '').split(',').map((skill) => skill.trim()).filter(Boolean),
          minimumExperienceYears: Number(formData.get('minimumExperienceYears') ?? 0),
          active: formData.get('active') === 'on',
        }),
      })
      const result = await response.json() as { opening?: CareerOpening; error?: string }
      if (!response.ok || !result.opening) throw new Error(result.error || 'Could not save this opening.')
      setCareerOpenings((current) => [result.opening!, ...current])
      let alerts: CareerMatchAlert[] = []
      let refreshFailed = false
      if (result.opening.active) {
        try {
          alerts = await refreshCareerPool()
        } catch (refreshError) {
          refreshFailed = true
          setError(refreshError instanceof Error ? `Opening published, but talent matches could not refresh: ${refreshError.message}` : 'Opening published, but talent matches could not refresh.')
        }
      }
      form.reset()
      const candidateCount = alerts.find((alert) => alert.openingId === result.opening!.id)?.candidates.length ?? 0
      setNotice(result.opening.active
        ? refreshFailed ? 'Career opening published; match alerts may be temporarily out of date.' : candidateCount ? `Career opening published. ${candidateCount} talent profile${candidateCount === 1 ? '' : 's'} matched or ranked as the closest fit; review the new alerts below.` : 'Career opening published. No prior talent profiles are available to match yet.'
        : 'Career opening saved as a draft.')
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'Could not save this opening.')
    } finally {
      setActingId('')
    }
  }

  async function updateCareerOpening(opening: CareerOpening) {
    if (!session || !canApproveAccounts) return
    setActingId(opening.id)
    setError('')
    try {
      const response = await fetch(`/api/staff/career-openings/${encodeURIComponent(opening.id)}`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${session.access_token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ hotelId, active: !opening.active }),
      })
      const result = await response.json() as { opening?: { id: string; active: boolean }; error?: string }
      if (!response.ok || !result.opening) throw new Error(result.error || 'Could not update this opening.')
      setCareerOpenings((current) => current.map((item) => item.id === opening.id ? { ...item, active: result.opening!.active } : item))
      let alerts: CareerMatchAlert[] = []
      let refreshFailed = false
      if (result.opening.active) {
        try {
          alerts = await refreshCareerPool()
        } catch (refreshError) {
          refreshFailed = true
          setError(refreshError instanceof Error ? `Opening published, but talent matches could not refresh: ${refreshError.message}` : 'Opening published, but talent matches could not refresh.')
        }
      }
      const candidateCount = alerts.find((alert) => alert.openingId === opening.id)?.candidates.length ?? 0
      setNotice(result.opening.active
        ? refreshFailed ? `${opening.title} is published; match alerts may be temporarily out of date.` : `${opening.title} is published. ${candidateCount} potential or closest talent profile${candidateCount === 1 ? '' : 's'} are now in the match alerts.`
        : `${opening.title} is no longer published.`)
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'Could not update this opening.')
    } finally {
      setActingId('')
    }
  }

  async function updateCareerApplication(application: CareerApplication, status: CareerApplication['status']) {
    if (!session || !canApproveAccounts) return
    setActingId(application.id)
    setError('')
    try {
      const response = await fetch(`/api/staff/career-applications/${encodeURIComponent(application.id)}`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${session.access_token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ hotelId, status }),
      })
      const result = await response.json() as { application?: { id: string; status: CareerApplication['status'] }; error?: string }
      if (!response.ok || !result.application) throw new Error(result.error || 'Could not update this application.')
      setCareerApplications((current) => current.map((item) => item.id === application.id ? { ...item, status: result.application!.status } : item))
      try {
        await refreshCareerPool()
      } catch (refreshError) {
        setError(refreshError instanceof Error ? `Application status was updated, but match alerts could not refresh: ${refreshError.message}` : 'Application status was updated, but match alerts could not refresh.')
      }
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'Could not update this application.')
    } finally {
      setActingId('')
    }
  }

  useEffect(() => {
    if (!session || !canApproveAccounts) return
    const timer = window.setInterval(() => {
      void refreshCareerPool().catch((refreshError) => {
        setError(refreshError instanceof Error ? refreshError.message : 'Could not refresh career match alerts.')
      })
    }, 30_000)
    return () => window.clearInterval(timer)
  }, [hotelId, session, canApproveAccounts])

  async function reviewRequest(form: HTMLFormElement, accountRequest: StaffAccountRequest, action: 'approve' | 'reject') {
    if (!session || !canApproveAccounts) return
    const formData = new FormData(form)
    const level = String(formData.get('accessLevel') ?? 'department_staff') as 'department_staff' | 'subsection_manager' | 'department_manager'
    const subsection = String(formData.get('subsection') ?? '')
    setActingId(accountRequest.id)
    setError('')
    setNotice('')
    try {
      const response = await fetch(`/api/staff/account-requests/${encodeURIComponent(accountRequest.id)}/${action}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${session.access_token}`, 'Content-Type': 'application/json' },
        body: action === 'approve' ? JSON.stringify({ accessLevel: level, subsection: level === 'department_manager' ? null : subsection }) : undefined,
      })
      const result = await response.json() as { error?: string }
      if (!response.ok) throw new Error(result.error || `The application could not be ${action === 'approve' ? 'approved' : 'declined'}.`)
      setRequests((current) => current.filter((item) => item.id !== accountRequest.id))
      setNotice(action === 'approve'
        ? `Approved ${accountRequest.display_name}. A one-time verification code was sent to ${accountRequest.email}.`
        : `The application from ${accountRequest.display_name} was declined.`)
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'The employee account request could not be reviewed.')
    } finally {
      setActingId('')
    }
  }

  return <>
    <PageHeading eyebrow="THE PEOPLE WHO MAKE THE PLACE" title="People & culture" description="Review employee applications, authorize access, and manage onboarding with the right approvals at every step." />
    {!canApproveAccounts ? <div className="privacy-note"><ShieldCheck size={17} /><p><strong>Account authorization is restricted.</strong> Only the General Manager or authorized Human Resources managers can review requests, approve employee access, or view onboarding records.</p></div> : <>
      <div className="employee-account-security"><ShieldCheck size={17} /><span>New employee accounts do not exist until an authorized General Manager or HR manager approves a request. Approval sends a one-time email code; access remains locked until the employee completes their profile and referee verification.</span></div>
      {error && <div className="inline-error" role="alert">{error}</div>}
      {notice && <div className="department-success" role="status"><Check size={15} />{notice}</div>}
      <section className="panel department-admin-panel employee-requests-panel">
        <div className="section-title-row"><div><h2>Employee access requests</h2><p>Each approval creates a department-scoped account and sends its one-time first-login code.</p></div><span className="soft-count">{requests.length} awaiting review</span></div>
        {loading ? <div className="page-empty-state" role="status"><p>Loading applications…</p></div>
          : requests.length === 0 ? <div className="empty-state"><BriefcaseBusiness size={22} /><strong>No applications are waiting</strong><span>New employee applications will appear here after the applicant submits the public access request form.</span></div>
            : <div className="employee-request-list">{requests.map((accountRequest) => {
              const departmentSections = sections.filter((section) => section.department_code === accountRequest.requested_department)
              const level = approvalLevels[accountRequest.id] ?? 'department_staff'
              return <article className="employee-request-card" key={accountRequest.id}>
                <div className="employee-request-heading"><div><span className="eyebrow">{departments.find((item) => item.code === accountRequest.requested_department)?.name ?? accountRequest.requested_department}</span><h3>{accountRequest.display_name}</h3></div><span className="request-state request-new">Awaiting authorization</span></div>
                <div className="employee-request-details"><span>{accountRequest.email}</span><span>{accountRequest.phone}</span><span>Position: {accountRequest.preferred_position}</span><span>Submitted {new Date(accountRequest.created_at).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}</span></div>
                {accountRequest.experience_summary && <p className="employee-request-experience">{accountRequest.experience_summary}</p>}
                <form className="employee-request-actions" onSubmit={(event) => { event.preventDefault(); void reviewRequest(event.currentTarget, accountRequest, 'approve') }}>
                  <label>Account level<select name="accessLevel" value={level} onChange={(event) => setApprovalLevels((current) => ({ ...current, [accountRequest.id]: event.target.value as typeof level }))}><option value="department_staff">Department employee</option><option value="subsection_manager">Subsection supervisor</option><option value="department_manager">Department manager</option></select></label>
                  <label>Department subsection<select name="subsection" value={level === 'department_manager' ? '' : approvalSections[accountRequest.id] ?? ''} disabled={level === 'department_manager'} required={level !== 'department_manager'} onChange={(event) => setApprovalSections((current) => ({ ...current, [accountRequest.id]: event.target.value }))}><option value="">Select subsection</option>{departmentSections.map((section) => <option value={section.code} key={section.code}>{section.name}</option>)}</select></label>
                  <button type="submit" className="button button-primary" disabled={actingId === accountRequest.id}>{actingId === accountRequest.id ? 'Authorizing…' : 'Authorize & send OTP'} <ArrowRight size={14} /></button>
                  <button type="button" className="button button-outline" disabled={actingId === accountRequest.id} onClick={(event) => {
                    const form = event.currentTarget.form
                    if (form) void reviewRequest(form, accountRequest, 'reject')
                  }}>Decline request</button>
                </form>
              </article>
            })}</div>}
      </section>
      <section className="panel department-admin-panel career-admin-panel">
            <div className="section-title-row"><div><h2>Career openings</h2><p>Publish current roles on the public Careers page. Drafts remain visible only to authorized HR staff.</p></div><span className="soft-count">{careerOpenings.filter((opening) => opening.active).length} published</span></div>
            <form className="career-opening-form" onSubmit={(event) => { event.preventDefault(); void createCareerOpening(event.currentTarget) }}>
              <label>Role title<input name="title" maxLength={120} required placeholder="e.g. Guest Experience Manager" /></label>
              <label>Location<input name="location" maxLength={120} placeholder="Lagos, Nigeria" /></label>
              <label>Employment type<select name="employmentType" defaultValue="Full-time"><option>Full-time</option><option>Part-time</option><option>Contract</option><option>Temporary</option><option>Internship</option></select></label>
              <label>Minimum relevant experience (years)<input name="minimumExperienceYears" type="number" min={0} max={50} defaultValue={0} required /></label>
              <label className="career-description-field">Required skills, comma separated<input name="requiredSkills" maxLength={1200} placeholder="e.g. guest relations, Opera PMS, team leadership" /></label>
              <label className="career-description-field">Role description<textarea name="description" rows={4} minLength={40} maxLength={3000} required placeholder="Describe the responsibilities, experience, and what the successful candidate can expect." /></label>
              <label className="career-publish-check"><input name="active" type="checkbox" /> Publish immediately</label>
              <button type="submit" className="button button-primary" disabled={actingId === 'career-opening'}>{actingId === 'career-opening' ? 'Saving…' : <>Add opening <Plus size={14} /></>}</button>
            </form>
            {careerOpenings.length ? <div className="career-opening-list">{careerOpenings.map((opening) => <article className="career-opening-row" key={opening.id}><div><strong>{opening.title}</strong><span>{opening.location || 'Location to be confirmed'} · {opening.employment_type}</span></div><span className={`request-state ${opening.active ? 'request-new' : ''}`}>{opening.active ? 'Published' : 'Draft'}</span><button type="button" className="button button-outline" disabled={actingId === opening.id} onClick={() => void updateCareerOpening(opening)}>{opening.active ? 'Unpublish' : 'Publish'}</button></article>)}</div>
              : <div className="empty-state"><BriefcaseBusiness size={22} /><strong>No career openings yet</strong><span>Add a role above to publish a position on the Careers page.</span></div>}
      </section>
      <section className="panel department-admin-panel career-match-alert-panel">
        <div className="section-title-row"><div><h2><Bell size={18} /> Talent match alerts</h2><p>When a role is published, existing introductions are ranked against its title and required skills. This is a review aid, not an automated hiring decision.</p></div><span className="soft-count">{careerMatchAlerts.reduce((count, alert) => count + alert.candidates.filter((candidate) => candidate.score >= 30 && candidate.meetsExperienceMinimum).length, 0)} strong matches</span></div>
        {careerMatchAlerts.length ? <div className="career-match-list">{careerMatchAlerts.map((alert) => <article className="career-match-opening" key={alert.openingId}>
          <div className="career-match-opening-heading"><strong>{alert.openingTitle}</strong><span>{alert.candidates.filter((candidate) => candidate.score >= 30 && candidate.meetsExperienceMinimum).length} strong · closest profile also shown</span></div>
          {alert.candidates.map((candidate, index) => <div className="career-match-candidate" key={candidate.id}>
            <div><strong>{candidate.name}</strong><span>{candidate.desiredRole} · {candidate.yearsExperience} yrs experience</span></div>
            <span className={`career-match-score ${candidate.score >= 30 && candidate.meetsExperienceMinimum ? 'career-match-strong' : ''}`}>{candidate.score}% {index === 0 && candidate.score < 30 ? 'closest' : 'match'}</span>
            {candidate.resumeUrl && <a className="career-resume-link" href={candidate.resumeUrl} target="_blank" rel="noopener noreferrer">Open résumé <ExternalLink size={13} /></a>}
            {!candidate.meetsExperienceMinimum && <small>Below minimum experience</small>}
            {candidate.matchedSkills.length > 0 && <small>Skills: {candidate.matchedSkills.join(', ')}</small>}
          </div>)}
        </article>)}</div>
          : <div className="empty-state"><Bell size={20} /><strong>No talent matches to alert</strong><span>Publish an opening to rank candidate introductions against the role requirements.</span></div>}
      </section>
      <section className="panel department-admin-panel career-applications-panel">
            <div className="section-title-row"><div><h2>Candidate applications</h2><p>Applications are separate from employee account requests and are visible only to authorized HR staff and the General Manager.</p></div><span className="soft-count">{careerApplications.length} received</span></div>
            {careerApplications.length ? <div className="career-application-list">{careerApplications.map((application) => <article className="employee-request-card career-application-card" key={application.id}>
              <div className="employee-request-heading"><div><span className="eyebrow">{application.candidate_type === 'introduction' ? 'Talent pool introduction' : application.hotel_career_openings?.title ?? 'Hotel career opening'}</span><h3>{application.applicant_name}</h3></div><span className="request-state request-new">{application.status === 'new' ? application.candidate_type === 'introduction' ? 'New profile' : 'New application' : application.status[0].toUpperCase() + application.status.slice(1)}</span></div>
              <div className="employee-request-details"><a href={`mailto:${encodeURIComponent(application.email)}`}>{application.email}</a><span>{application.phone}</span><span>{application.candidate_location || 'Location not provided'}</span><span>Interested in: {application.desired_role}</span><span>{application.years_experience} years relevant experience</span>{application.education && <span>Education: {application.education}</span>}{application.availability_date && <span>Available from {application.availability_date}</span>}<span>Submitted {new Date(application.created_at).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}</span></div>
              {application.skills.length > 0 && <p className="career-application-skills"><strong>Skills:</strong> {application.skills.join(', ')}</p>}
              <p className="employee-request-experience"><strong>Experience</strong><br />{application.experience_summary}</p>
              {application.cover_letter && <p className="employee-request-experience"><strong>{application.candidate_type === 'introduction' ? 'Introduction' : 'Cover letter'}</strong><br />{application.cover_letter}</p>}
              {application.resumeUrl && <a className="career-resume-link career-application-resume" href={application.resumeUrl} target="_blank" rel="noopener noreferrer">View private résumé (link expires in 5 minutes) <ExternalLink size={14} /></a>}
              {application.coverLetterDocumentUrl && <a className="career-resume-link career-application-resume" href={application.coverLetterDocumentUrl} target="_blank" rel="noopener noreferrer">View cover letter document (link expires in 5 minutes) <ExternalLink size={14} /></a>}
              {application.supportingDocumentUrls.map((documentUrl, index) => <a className="career-resume-link career-application-resume" href={documentUrl} target="_blank" rel="noopener noreferrer" key={documentUrl}>View supporting document {index + 1} (link expires in 5 minutes) <ExternalLink size={14} /></a>)}
              <label className="career-application-status">Update application status<select value={application.status} disabled={actingId === application.id} onChange={(event) => void updateCareerApplication(application, event.target.value as CareerApplication['status'])}><option value="new">New</option><option value="reviewing">Reviewing</option><option value="declined">Declined</option><option value="closed">Closed</option></select></label>
            </article>)}</div>
              : <div className="empty-state"><BriefcaseBusiness size={22} /><strong>No candidate applications yet</strong><span>Applications to published openings will appear here for private review.</span></div>}
      </section>
    </>}
    <div className="privacy-note"><ShieldCheck size={17} /><p><strong>People information is confidential.</strong> Employee identity and onboarding details, and candidate application details, are limited to authorized hotel personnel. Candidate submissions do not create staff accounts.</p></div>
  </>
}

function FinancePage() {
  const transactions = [{ label: 'Room charge · Amara Okafor', sub: 'Direct booking', id: 'VC-2841', date: 'Today, 10:42 AM', amount: '+₦1,240,000', state: 'Settled' }, { label: 'Room charge · Zainab Bello', sub: 'Airbnb', id: 'VC-2839', date: 'Today, 09:18 AM', amount: '+₦2,150,000', state: 'Settled' }, { label: 'Partial refund · Chiamaka Eze', sub: 'Guest cancellation', id: 'VC-2837', date: 'Yesterday, 04:32 PM', amount: '−₦120,000', state: 'Processing' }, { label: 'Room charge · Oliver James', sub: 'Booking.com', id: 'VC-2840', date: 'Yesterday, 02:08 PM', amount: '+₦680,000', state: 'Awaiting' }]
  return <><PageHeading eyebrow="CLARITY FOR EVERY NAIRA" title="Finance" description="A considered view of revenue, settlements and the numbers behind each stay." action={<button className="button button-outline" onClick={() => exportCsv('velvet-compass-finance-preview.csv', [['Transaction', 'Source', 'Reservation', 'Date', 'Amount', 'Status'], ...transactions.map((item) => [item.label, item.sub, item.id, item.date, item.amount, item.state])])}><ArrowDownLeft size={15} /> Export report</button>} /><div className="metrics-grid compact-metrics"><MetricCard title="Gross revenue" value="₦42.8m" change="+11.3%" icon={<WalletCards size={17} />} detail="this month" /><MetricCard title="Payments settled" value="₦38.2m" change="89.3% settled" icon={<CreditCard size={17} />} detail="of gross revenue" /><MetricCard title="Outstanding" value="₦4.6m" change="8 invoices" icon={<ArrowUpRight size={17} />} detail="awaiting settlement" /></div><div className="section-title-row"><div><h2>Recent transactions</h2><p>Every amount reconciled to its source.</p></div><button className="button button-outline" onClick={() => requestAction('Transaction activity', 'The ledger uses a fixed sample set. It cannot filter live payments.', 'Connect a payment provider and finance data source to reconcile actual transactions.') }><Filter size={15} /> All activity</button></div><section className="panel finance-panel"><div className="finance-row finance-heading"><span>TRANSACTION</span><span>RESERVATION</span><span>DATE</span><span>AMOUNT</span><span>STATUS</span></div>{transactions.map((item) => <div className="finance-row" key={item.id}><div className="finance-description"><span className="finance-icon"><CreditCard size={16} /></span><span><strong>{item.label}</strong><small>{item.sub}</small></span></div><span>{item.id}</span><span>{item.date}</span><strong className={item.amount.startsWith('−') ? 'negative-amount' : 'positive-amount'}>{item.amount}</strong><span className={`finance-state ${item.state.toLowerCase()}`}>{item.state}</span></div>)}</section><div className="finance-disclaimer"><ShieldCheck size={16} /> Demo ledger for illustration. Payment status must be confirmed by your configured payment provider.</div></>
}

function ChannelsPage() {
  return <><PageHeading eyebrow="ONE CALENDAR, EVERY CHANNEL" title="Distribution" description="Bring your direct site and booking partners into one operational rhythm." action={<button className="button button-primary" onClick={() => requestAction('Add a channel', 'Channel connections require provider credentials and an eligible partner account.', 'Choose a supported provider, verify property eligibility and configure secure credentials before enabling sync.') }><Plus size={16} /> Add a channel</button>} /><div className="channel-notice"><ShieldCheck size={18} /><div><strong>Partner access required</strong><span>Airbnb and OTA connections need valid partner/API access. No external channel is connected in this preview.</span></div></div><div className="integration-grid">{[{ name: 'Direct website', category: 'First-party bookings', symbol: 'V', tone: 'integration-direct', description: 'Your brand, your relationship. Receive direct booking enquiries and reservations.', state: 'Booking flow preview', button: 'Configure website' }, { name: 'Airbnb', category: 'Vacation rental marketplace', symbol: 'A', tone: 'integration-airbnb', description: 'Plan for reservation, rate and availability synchronization through supported partner APIs.', state: 'Partner access needed', button: 'Review requirements' }, { name: 'Booking.com', category: 'Online travel agency', symbol: 'B', tone: 'integration-booking', description: 'Connect an eligible property account to synchronize inventory and reservation updates.', state: 'Partner access needed', button: 'Review requirements' }, { name: 'Google Hotel Ads', category: 'Metasearch', symbol: 'G', tone: 'integration-google', description: 'Explore a direct-booking connection for hotel discovery and rate distribution.', state: 'Setup required', button: 'Review requirements' }].map((channel) => <article className="integration-card" key={channel.name}><div className="integration-top"><span className={`integration-symbol ${channel.tone}`}>{channel.symbol}</span><button className="subtle-icon" aria-label={`${channel.name} actions`} onClick={() => requestAction(`${channel.name} connection`, channel.description, 'This provider is not connected. Complete its partner authorization and credential setup before synchronization.') }><Ellipsis size={18} /></button></div><div className="integration-category">{channel.category}</div><h3>{channel.name}</h3><p>{channel.description}</p><div className="integration-state"><i />{channel.state}</div><button className="button button-outline integration-button" onClick={() => requestAction(`${channel.name} setup requirements`, channel.description, 'Provider synchronization is not active. Secure partner access and configure the integration before relying on imported bookings or rates.')}>{channel.button} <ArrowRight size={14} /></button></article>)}</div><div className="channel-footnote">Availability synchronization, commissions and booking imports are only live after each provider has been authorized and configured.</div></>
}

function ReportsPage() {
  const rows = [['Period', 'Room revenue (NGN)', 'Previous period (NGN)'], ...revenueData.map((item) => [item.day, String(item.current), String(item.previous)])]
  return <><PageHeading eyebrow="SEE THE WHOLE STORY" title="Reports & insights" description="Hotel performance, made clear enough to act on." action={<button className="button button-outline" onClick={() => exportCsv('velvet-compass-insights-preview.csv', rows)}><ArrowDownLeft size={15} /> Export insights</button>} /><div className="report-filter-row"><button className="button button-outline" onClick={() => requestAction('Report period', 'The report currently shows a fixed sample period.', 'Connect live analytics to choose a date range and compare hotel performance.') }><CalendarDays size={15} /> Last 30 days <ChevronDown size={14} /></button><button className="button button-outline" onClick={() => requestAction('Report property', 'Only sample data for The Velvet House is shown in this preview.', 'Add and connect hotel properties before selecting another property.') }><House size={15} /> The Velvet House <ChevronDown size={14} /></button></div><div className="metrics-grid compact-metrics"><MetricCard title="Occupancy" value="78.4%" change="+6.2%" icon={<BedDouble size={17} />} detail="compared to previous period" /><MetricCard title="Average daily rate" value="₦246k" change="+4.1%" icon={<WalletCards size={17} />} detail="compared to previous period" /><MetricCard title="Revenue per room" value="₦193k" change="+8.7%" icon={<ArrowUpRight size={17} />} detail="compared to previous period" /><MetricCard title="Average stay" value="3.2 nights" change="+0.4 nights" icon={<CalendarDays size={17} />} detail="compared to previous period" /></div><div className="dashboard-grid report-grid"><section className="panel revenue-panel"><div className="panel-heading"><div><div className="panel-kicker">ROOM REVENUE</div><h2>Revenue over time</h2></div><span className="soft-count">7 day view</span></div><div className="chart-summary"><strong>₦18,460,000</strong><span className="positive-change"><ArrowUpRight size={15} /> 8.6%</span></div><div className="revenue-chart report-chart"><ResponsiveContainer width="100%" height="100%"><AreaChart data={revenueData} margin={{ top: 8, right: 4, left: -20, bottom: 0 }}><defs><linearGradient id="reportGradient" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#285c4d" stopOpacity={0.19} /><stop offset="100%" stopColor="#285c4d" stopOpacity={0} /></linearGradient></defs><CartesianGrid vertical={false} stroke="#eeeae2" strokeDasharray="3 5" /><XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fill: '#8b8b82', fontSize: 11 }} dy={10} /><YAxis axisLine={false} tickLine={false} tick={{ fill: '#8b8b82', fontSize: 10 }} tickFormatter={(value: number) => `₦${value / 1000}k`} /><Tooltip /><Area type="monotone" dataKey="current" stroke="#285c4d" strokeWidth={2.5} fill="url(#reportGradient)" /></AreaChart></ResponsiveContainer></div></section><section className="panel report-insight"><div className="panel-kicker">A MOMENT OF CLARITY</div><Sparkles size={22} /><h2>Direct bookings are growing.</h2><p>Your direct channel contributed 42% of bookings this week, up 7 points from the previous period.</p><button className="text-link" onClick={() => document.dispatchEvent(new CustomEvent('navigate', { detail: 'Channels' }))}>Explore channel mix <ArrowRight size={14} /></button></section></div></>
}

function SettingsPage({ onSignOut, hotelId, session }: { onSignOut?: () => void; hotelId: string | null; session: Session | null }) {
  const [profileEditorOpen, setProfileEditorOpen] = useState(false)
  const settings = [{ icon: <House size={18} />, name: 'Hotel profile', desc: 'Brand, address, hotel details and guest-facing policies' }, { icon: <Users size={18} />, name: 'Team & permissions', desc: 'Roles and hotel-scoped access controls' }, { icon: <CreditCard size={18} />, name: 'Payments & billing', desc: 'Provider setup, deposits, taxes and payment terms' }, { icon: <Globe2 size={18} />, name: 'Website & booking engine', desc: 'Direct site, domain, rates and booking preferences' }, { icon: <Share2 size={18} />, name: 'Channel connections', desc: 'OTA credentials, sync health and conflict handling' }, { icon: <ShieldCheck size={18} />, name: 'Privacy & security', desc: 'Authentication, guest access, retention and audit logs' }]
  function openSetting(name: string) {
    if (name === 'Hotel profile') {
      setProfileEditorOpen(true)
      return
    }
    const destinations: Record<string, string> = { 'Team & permissions': 'People & HR', 'Payments & billing': 'Finance', 'Channel connections': 'Channels' }
    if (destinations[name]) {
      document.dispatchEvent(new CustomEvent('navigate', { detail: destinations[name] }))
      return
    }
    if (name === 'Website & booking engine') {
      document.dispatchEvent(new CustomEvent('open-public-site'))
      return
    }
    requestAction(name, `${name} controls are not yet connected in this preview.`, 'Configure the corresponding hotel settings in a secure, connected workspace before using this feature.')
  }
  return <>
    <PageHeading eyebrow="YOUR HOTEL, YOUR WAY" title="Settings & integrations" description="Keep the right details, people and connections in good order." action={onSignOut && <button className="button button-outline" onClick={onSignOut}><X size={14} /> Sign out</button>} />
    <div className="settings-grid">{settings.map((setting) => <button className="setting-card" key={setting.name} onClick={() => openSetting(setting.name)}><span className="setting-icon">{setting.icon}</span><span><strong>{setting.name}</strong><small>{setting.desc}</small></span><ArrowRight size={16} /></button>)}</div>
    {hotelId && session && <RequestRoutingSettings hotelId={hotelId} session={session} />}
    <div className="connection-card"><div><div className="panel-kicker">BACKEND CONNECTION</div><h2>{isSupabaseConfigured ? 'Supabase environment detected' : 'Your operations are ready to connect.'}</h2><p>{isSupabaseConfigured ? 'Environment keys are present. Deploy the migration before using production data. Reservation listing and front-desk creation are connected; dashboard analytics remain illustrative.' : 'Add Supabase project keys to your local environment to enable secure sign-in and live reservation management.'}</p></div><div className={`connection-indicator ${isSupabaseConfigured ? 'connection-ready' : ''}`}><span />{isSupabaseConfigured ? 'Configured' : 'Not connected'}</div></div>
    <div className="settings-tip"><ShieldCheck size={17} /><p><strong>Stay access and team roles are server-enforced.</strong> Configure and deploy the database policies before using real guest or employee information.</p></div>
    {profileEditorOpen && hotelId && session && <HotelProfileEditor hotelId={hotelId} onClose={() => setProfileEditorOpen(false)} />}
  </>
}

function HotelProfileEditor({ hotelId, onClose }: { hotelId: string; onClose: () => void }) {
  const [profile, setProfile] = useState<{ name: string; address: string; city: string; country: string; phone: string; email: string; website_url: string; latitude: string; longitude: string } | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    let active = true
    async function loadProfile() {
      if (!supabase) {
        setError('Hotel profile editing requires a configured database.')
        setLoading(false)
        return
      }
      const { data, error: loadError } = await supabase.from('hotels')
        .select('name, address, city, country, phone, email, website_url, latitude, longitude')
        .eq('id', hotelId)
        .single()
      if (!active) return
      if (loadError) {
        setError(`Could not load the hotel profile: ${loadError.message}`)
      } else {
        setProfile({
          name: data.name,
          address: data.address,
          city: data.city,
          country: data.country,
          phone: data.phone || '',
          email: data.email || '',
          website_url: data.website_url || '',
          latitude: data.latitude === null ? '' : String(data.latitude),
          longitude: data.longitude === null ? '' : String(data.longitude),
        })
      }
      setLoading(false)
    }
    void loadProfile()
    return () => { active = false }
  }, [hotelId])

  function updateField(field: keyof NonNullable<typeof profile>, value: string) {
    setProfile((current) => current ? { ...current, [field]: value } : current)
    setSaved(false)
    setError('')
  }

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!profile || !supabase || saving) return
    const latitude = profile.latitude.trim() ? Number(profile.latitude) : null
    const longitude = profile.longitude.trim() ? Number(profile.longitude) : null
    if ((latitude === null) !== (longitude === null)) {
      setError('Enter both coordinates, or leave both empty until the location is verified.')
      return
    }
    if (latitude !== null && (!Number.isFinite(latitude) || latitude < -90 || latitude > 90)) {
      setError('Latitude must be between -90 and 90.')
      return
    }
    if (longitude !== null && (!Number.isFinite(longitude) || longitude < -180 || longitude > 180)) {
      setError('Longitude must be between -180 and 180.')
      return
    }
    if (!profile.name.trim() || !profile.address.trim() || !profile.city.trim() || !profile.country.trim()) {
      setError('Hotel name, address, city, and country are required.')
      return
    }
    setSaving(true)
    setError('')
    const { error: saveError } = await supabase.from('hotels').update({
      name: profile.name.trim(),
      address: profile.address.trim(),
      city: profile.city.trim(),
      country: profile.country.trim(),
      phone: profile.phone.trim() || null,
      email: profile.email.trim() || null,
      website_url: profile.website_url.trim() || null,
      latitude,
      longitude,
    }).eq('id', hotelId)
    setSaving(false)
    if (saveError) {
      setError(`Could not save hotel details: ${saveError.message}`)
      return
    }
    setSaved(true)
  }

  return <div className="modal-backdrop hotel-profile-backdrop" role="presentation" onMouseDown={(event) => {
    if (event.target === event.currentTarget && !saving) onClose()
  }}>
    <section className="modal-card hotel-profile-modal" role="dialog" aria-modal="true" aria-labelledby="hotel-profile-editor-title">
      <div className="modal-header"><div><span className="eyebrow">HOTEL PROFILE</span><h2 id="hotel-profile-editor-title">Location & contact details</h2></div><button className="icon-button" aria-label="Close hotel profile editor" onClick={onClose} disabled={saving}><X size={18} /></button></div>
      <p className="modal-description">Published address and contact information appear on the public location and contact pages. Map pins require verified coordinates. Database permissions restrict profile changes to the General Manager.</p>
      {loading ? <p role="status">Loading hotel profile…</p> : profile && <form className="hotel-profile-form" onSubmit={(event) => void saveProfile(event)}>
        <label>Hotel name<input value={profile.name} onChange={(event) => updateField('name', event.currentTarget.value)} maxLength={160} required /></label>
        <label>Street address<input value={profile.address} onChange={(event) => updateField('address', event.currentTarget.value)} maxLength={300} required /></label>
        <label>City<input value={profile.city} onChange={(event) => updateField('city', event.currentTarget.value)} maxLength={120} required /></label>
        <label>Country<input value={profile.country} onChange={(event) => updateField('country', event.currentTarget.value)} maxLength={120} required /></label>
        <label>Phone<input type="tel" value={profile.phone} onChange={(event) => updateField('phone', event.currentTarget.value)} maxLength={40} /></label>
        <label>Email<input type="email" value={profile.email} onChange={(event) => updateField('email', event.currentTarget.value)} maxLength={254} /></label>
        <label className="hotel-profile-wide">Website URL<input type="url" value={profile.website_url} onChange={(event) => updateField('website_url', event.currentTarget.value)} maxLength={500} placeholder="https://" /></label>
        <div className="hotel-profile-coordinate-note">Coordinates must come from a verified address or a reliable map pin; no approximate locations are published.</div>
        <label>Latitude<input type="number" step="any" min="-90" max="90" value={profile.latitude} onChange={(event) => updateField('latitude', event.currentTarget.value)} placeholder="e.g. 6.4281" /></label>
        <label>Longitude<input type="number" step="any" min="-180" max="180" value={profile.longitude} onChange={(event) => updateField('longitude', event.currentTarget.value)} placeholder="e.g. 3.4219" /></label>
        {error && <div className="inline-error hotel-profile-wide" role="alert">{error}</div>}
        {saved && <p className="hotel-profile-saved hotel-profile-wide" role="status">Hotel profile updated. Public pages will show the saved details on their next load.</p>}
        <div className="modal-actions hotel-profile-wide"><button type="button" className="button button-outline" onClick={onClose} disabled={saving}>Close</button><button type="submit" className="button button-primary" disabled={saving || loading}>{saving ? 'Saving…' : 'Save hotel profile'} <ArrowRight size={14} /></button></div>
      </form>}
    </section>
  </div>
}

function ActivityItem({ icon, tone, title, subtitle, time }: { icon: ReactNode; tone: string; title: string; subtitle: string; time: string }) {
  return <div className="activity-item"><span className={`activity-icon ${tone}`}>{icon}</span><div><strong>{title}</strong><small>{subtitle}</small></div><span className="activity-time">{time}</span></div>
}

function FaqSetupModal({ hotelId, session, canManage, canPublish, onClose }: {
  hotelId: string
  session: Session | null
  canManage: boolean
  canPublish: boolean
  onClose: () => void
}) {
  const [content, setContent] = useState({
    eyebrow: 'YOUR STAY, CONSIDERED',
    title: 'Everything worth knowing.',
    accent: 'worth knowing.',
    intro: '',
    categories: [] as FaqCategory[],
    active: false,
  })
  const [loading, setLoading] = useState(true)
  const [loadFailed, setLoadFailed] = useState(false)
  const [saving, setSaving] = useState(false)
  const [dirty, setDirty] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const canEdit = canManage && (!content.active || canPublish)

  useEffect(() => {
    let active = true
    async function loadContent() {
      try {
        let savedContent: typeof content | null = null
        if (supabase && session) {
          const { data, error: loadError } = await supabase.from('hotel_faq_pages')
            .select('eyebrow, title, accent, intro, categories, active')
            .eq('hotel_id', hotelId)
            .maybeSingle()
          if (loadError) throw loadError
          if (data) {
            if (!Array.isArray(data.categories) || !data.categories.every(isFaqCategory)
              || typeof data.eyebrow !== 'string' || typeof data.title !== 'string'
              || typeof data.accent !== 'string' || typeof data.intro !== 'string') {
              throw new Error('The saved FAQ content has an invalid format. Contact hotel IT before editing it.')
            }
            savedContent = {
              eyebrow: data.eyebrow,
              title: data.title,
              accent: data.accent,
              intro: data.intro,
              categories: data.categories,
              active: data.active,
            }
          }
        }
        if (!savedContent) {
          const response = await fetch('/api/public/faqs')
          const result = await response.json() as { page?: PublicEditorialPage; error?: string }
          if (!response.ok || !result.page?.faqCategories || !result.page.faqCategories.every(isFaqCategory)) throw new Error(result.error || 'Could not load the FAQ starter content.')
          savedContent = {
            eyebrow: result.page.eyebrow,
            title: result.page.title,
            accent: result.page.accent,
            intro: result.page.intro,
            categories: result.page.faqCategories,
            active: false,
          }
        }
        if (active) {
          setContent(savedContent)
          setDirty(false)
          setError('')
        }
      } catch (loadError) {
        if (active) {
          setLoadFailed(true)
          setError(`Could not load FAQ content: ${loadError instanceof Error ? loadError.message : 'Unexpected network error.'}`)
        }
      } finally {
        if (active) setLoading(false)
      }
    }
    void loadContent()
    return () => { active = false }
  }, [hotelId, session])

  function updateCategory(index: number, patch: Partial<FaqCategory>) {
    setDirty(true)
    setContent((current) => ({
      ...current,
      categories: current.categories.map((category, categoryIndex) => categoryIndex === index
        ? { ...category, ...patch }
        : category),
    }))
  }

  function updateQuestion(categoryIndex: number, questionIndex: number, patch: Partial<FaqCategory['items'][number]>) {
    setDirty(true)
    setContent((current) => ({
      ...current,
      categories: current.categories.map((category, index) => index === categoryIndex
        ? { ...category, items: category.items.map((item, itemIndex) => itemIndex === questionIndex ? { ...item, ...patch } : item) }
        : category),
    }))
  }

  async function saveContent(publish: boolean) {
    if (!supabase || !session || !canEdit) {
      setError('You do not have permission to edit hotel FAQs.')
      return
    }
    if (publish && !canPublish) {
      setError('Only the General Manager or hotel IT staff can publish hotel FAQs.')
      return
    }
    const totalQuestions = content.categories.reduce((total, category) => total + category.items.length, 0)
    if (content.categories.length < 5 || content.categories.length > 12 || totalQuestions < 15 || totalQuestions > 80) {
      setError('Add 5–12 categories and 15–80 questions across the FAQs.')
      return
    }
    if (new Set(content.categories.map((category) => category.title.trim().toLowerCase())).size !== content.categories.length) {
      setError('Each FAQ category must have a unique title.')
      return
    }
    if (content.eyebrow.trim().length < 1 || content.eyebrow.trim().length > 70
      || content.title.trim().length < 1 || content.title.trim().length > 100
      || content.accent.trim().length < 1 || content.accent.trim().length > 60
      || content.intro.trim().length < 40 || content.intro.trim().length > 600) {
      setError('Complete the page heading and introduction within their displayed length limits.')
      return
    }
    if (!content.title.trim().endsWith(content.accent.trim())) {
      setError('The accent text must appear at the end of the page title.')
      return
    }
    if (content.categories.some((category) => category.title.trim().length < 2 || category.title.trim().length > 80
      || category.description.trim().length < 10 || category.description.trim().length > 180
      || category.items.length < 2 || category.items.length > 12
      || category.items.some((item) => item.question.trim().length < 8 || item.question.trim().length > 180
        || item.answer.trim().length < 20 || item.answer.trim().length > 1600))) {
      setError('Each category needs a valid title, description, and 2–12 complete questions within the displayed length limits.')
      return
    }
    setSaving(true)
    setError('')
    setNotice('')
    try {
      const { error: saveError } = await supabase.from('hotel_faq_pages').upsert({
        hotel_id: hotelId,
        eyebrow: content.eyebrow.trim(),
        title: content.title.trim(),
        accent: content.accent.trim(),
        intro: content.intro.trim(),
        categories: content.categories.map((category) => ({
          title: category.title.trim(),
          description: category.description.trim(),
          items: category.items.map((item) => ({ question: item.question.trim(), answer: item.answer.trim() })),
        })),
        active: publish || content.active,
        updated_by: session.user.id,
      }, { onConflict: 'hotel_id' })
      if (saveError) {
        setError(`Could not ${publish ? 'publish' : 'save'} FAQs: ${saveError.message}`)
        return
      }
      const isPublished = publish || content.active
      setContent((current) => ({ ...current, active: isPublished }))
      setDirty(false)
      setNotice(isPublished ? (publish ? 'FAQs published.' : 'Published FAQs updated.') : 'FAQs saved as a private draft.')
    } catch (saveError) {
      setError(`Could not ${publish ? 'publish' : 'save'} FAQs: ${saveError instanceof Error ? saveError.message : 'Unexpected network error.'}`)
    } finally {
      setSaving(false)
    }
  }

  return <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !saving) onClose() }}>
    <section className="modal-card service-content-modal faq-content-modal" role="dialog" aria-modal="true" aria-labelledby="faq-content-title">
      <div className="modal-header"><div><span className="eyebrow">HOTEL INFORMATION · PUBLIC CONTENT</span><h2 id="faq-content-title">Frequently asked questions</h2></div><button className="icon-button" aria-label="Close dialog" disabled={saving} onClick={onClose}><X size={18} /></button></div>
      <p className="modal-description">Manage clear, verified answers across reservations, rooms, dining, wellness, facilities, arrival, guest services, careers, and privacy. Only the General Manager or hotel IT staff can edit and publish this page.</p>
      {error && <div className="inline-error" role="alert">{error}</div>}
      {notice && <div className="department-success" role="status"><Check size={15} />{notice}</div>}
      {content.active && <div className="modal-note"><ShieldCheck size={15} /> This FAQ page is published. Saving changes updates the public page immediately.</div>}
      {loading ? <div className="page-empty-state" role="status"><p>Loading hotel FAQ content…</p></div> : loadFailed ? <div className="page-empty-state"><p>FAQ content could not be loaded. Close this dialog and retry after the issue is resolved.</p></div> : <form className="faq-content-form" onSubmit={(event) => { event.preventDefault(); void saveContent(false) }}>
        <div className="service-content-fields">
          <label>Eyebrow<input value={content.eyebrow} maxLength={70} onChange={(event) => { setDirty(true); setContent((current) => ({ ...current, eyebrow: event.target.value })) }} required disabled={!canEdit} /></label>
          <label>Page title<input value={content.title} maxLength={100} onChange={(event) => { setDirty(true); setContent((current) => ({ ...current, title: event.target.value })) }} required disabled={!canEdit} /></label>
          <label>Accent (must end the title)<input value={content.accent} maxLength={60} onChange={(event) => { setDirty(true); setContent((current) => ({ ...current, accent: event.target.value })) }} required disabled={!canEdit} /></label>
          <label className="service-content-full">Introduction<textarea value={content.intro} maxLength={600} minLength={40} rows={3} onChange={(event) => { setDirty(true); setContent((current) => ({ ...current, intro: event.target.value })) }} required disabled={!canEdit} /></label>
        </div>
        <div className="service-feature-editor-heading"><div><h3>Question categories</h3><p>Keep answers accurate and specific. Avoid promising services, times, or terms that the hotel has not confirmed.</p></div><button type="button" className="button button-outline" disabled={!canEdit || content.categories.length >= 12} onClick={() => {
          setDirty(true)
          setContent((current) => ({ ...current, categories: [...current.categories, { title: '', description: '', items: [{ question: '', answer: '' }, { question: '', answer: '' }] }] }))
        }}><Plus size={14} /> Add category</button></div>
        {content.categories.map((category, categoryIndex) => <details className="faq-editor-category" key={categoryIndex} open={categoryIndex === 0}>
          <summary><span>{String(categoryIndex + 1).padStart(2, '0')}</span>{category.title || 'New category'}<span>{category.items.length} questions</span></summary>
          <div className="faq-editor-category-fields">
            <label>Category title<input value={category.title} maxLength={80} onChange={(event) => updateCategory(categoryIndex, { title: event.target.value })} required disabled={!canEdit} /></label>
            <label>Short description<input value={category.description} maxLength={180} onChange={(event) => updateCategory(categoryIndex, { description: event.target.value })} required disabled={!canEdit} /></label>
            {category.items.map((item, questionIndex) => <fieldset className="faq-editor-question" key={questionIndex}>
              <legend>Question {questionIndex + 1}</legend>
              <label>Question<input value={item.question} maxLength={180} minLength={8} onChange={(event) => updateQuestion(categoryIndex, questionIndex, { question: event.target.value })} required disabled={!canEdit} /></label>
              <label>Answer<textarea value={item.answer} maxLength={1600} minLength={20} rows={3} onChange={(event) => updateQuestion(categoryIndex, questionIndex, { answer: event.target.value })} required disabled={!canEdit} /></label>
              <button type="button" className="button button-outline" disabled={!canEdit || category.items.length <= 2} onClick={() => {
                setDirty(true)
                updateCategory(categoryIndex, { items: category.items.filter((_, index) => index !== questionIndex) })
              }}>Remove question</button>
            </fieldset>)}
            <div className="faq-editor-category-actions">
              <button type="button" className="button button-outline" disabled={!canEdit || category.items.length >= 12} onClick={() => updateCategory(categoryIndex, { items: [...category.items, { question: '', answer: '' }] })}><Plus size={14} /> Add question</button>
              <button type="button" className="button button-outline" disabled={!canEdit || content.categories.length <= 5} onClick={() => {
                setDirty(true)
                setContent((current) => ({ ...current, categories: current.categories.filter((_, index) => index !== categoryIndex) }))
              }}>Remove category</button>
            </div>
          </div>
        </details>)}
        <div className="modal-note"><ShieldCheck size={15} /> {content.active ? 'Your saved answers are public. Only the General Manager or hotel IT staff can change them.' : 'Draft FAQs stay private until published.'}</div>
        <div className="modal-actions"><button type="submit" className="button button-outline" disabled={saving || !canEdit}>{saving ? 'Saving…' : content.active ? 'Save & keep published' : 'Save draft'}</button>{canPublish && <button type="button" className="button button-primary" disabled={saving || (!dirty && content.active)} onClick={() => void saveContent(true)}>{saving ? 'Saving…' : content.active ? 'Update & publish' : 'Publish FAQs'}</button>}</div>
      </form>}
    </section>
  </div>
}

function HotelNewsSetupModal({ hotelId, session, canManage, canApprove, onClose }: {
  hotelId: string
  session: Session
  canManage: boolean
  canApprove: boolean
  onClose: () => void
}) {
  const emptyArticle = {
    title: '',
    edition: 'weekly' as HotelNewsPost['edition'],
    category: '',
    excerpt: '',
    body: '',
    coverImage: '/images/services/services-hero.jpg',
    publishAt: '',
  }
  const [posts, setPosts] = useState<HotelNewsPost[]>([])
  const [article, setArticle] = useState(emptyArticle)
  const [editingId, setEditingId] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [actingId, setActingId] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [loadFailed, setLoadFailed] = useState(false)
  const [retry, setRetry] = useState(0)
  const [approvalTimes, setApprovalTimes] = useState<Record<string, string>>({})

  function localDateTime(value: string | null) {
    if (!value) return ''
    const date = new Date(value)
    if (Number.isNaN(date.getTime())) return ''
    date.setMinutes(date.getMinutes() - date.getTimezoneOffset())
    return date.toISOString().slice(0, 16)
  }

  async function loadPosts() {
    const response = await fetch(`/api/staff/news?hotelId=${encodeURIComponent(hotelId)}`, {
      headers: { Authorization: ['Bearer', session.access_token].join(' ') },
    })
    const result = await response.json() as { posts?: HotelNewsPost[]; error?: string; socialPublishing?: { enabled: boolean; reason?: string } }
    if (!response.ok) throw new Error(result.error || 'Could not load hotel journal articles.')
    setPosts(result.posts ?? [])
    setApprovalTimes(Object.fromEntries((result.posts ?? []).map((post) => [post.id, localDateTime(post.publish_at)])))
  }

  useEffect(() => {
    let active = true
    async function load() {
      try {
        await loadPosts()
      } catch (loadError) {
        if (active) {
          setError(loadError instanceof Error ? loadError.message : 'Could not load hotel journal articles.')
          setLoadFailed(true)
        }
      } finally {
        if (active) setLoading(false)
      }
    }
    void load()
    return () => { active = false }
  }, [hotelId, session.access_token, retry])

  function editPost(post: HotelNewsPost) {
    setEditingId(post.id)
    setArticle({
      title: post.title,
      edition: post.edition,
      category: post.category,
      excerpt: post.excerpt,
      body: post.body,
      coverImage: post.cover_image,
      publishAt: localDateTime(post.publish_at),
    })
    setError('')
    setNotice('')
  }

  async function saveDraft(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!canManage || saving) return
    setSaving(true)
    setError('')
    setNotice('')
    const payload = {
      hotelId,
      ...article,
      publishAt: article.publishAt ? new Date(article.publishAt).toISOString() : null,
    }
    try {
      const response = await fetch(editingId ? `/api/staff/news/${encodeURIComponent(editingId)}` : '/api/staff/news', {
        method: editingId ? 'PATCH' : 'POST',
        headers: { Authorization: ['Bearer', session.access_token].join(' '), 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const result = await response.json() as { post?: HotelNewsPost; error?: string }
      if (!response.ok || !result.post) throw new Error(result.error || 'Could not save this journal draft.')
      setEditingId(result.post.id)
      setPosts((current) => [result.post!, ...current.filter((post) => post.id !== result.post!.id)])
      setNotice('Draft saved. Submit it to the General Manager when it is ready for review.')
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Could not save this journal draft.')
    } finally {
      setSaving(false)
    }
  }

  async function changeStatus(post: HotelNewsPost, action: 'submit' | 'approve' | 'reject' | 'archive') {
    if (actingId) return
    setActingId(post.id)
    setError('')
    setNotice('')
    try {
      const publishAt = approvalTimes[post.id]
      const response = await fetch(`/api/staff/news/${encodeURIComponent(post.id)}/${action}`, {
        method: 'POST',
        headers: { Authorization: ['Bearer', session.access_token].join(' '), 'Content-Type': 'application/json' },
        body: JSON.stringify({
          hotelId,
          ...(action === 'approve' && publishAt ? { publishAt: new Date(publishAt).toISOString() } : {}),
        }),
      })
      const result = await response.json() as { post?: HotelNewsPost; error?: string }
      if (!response.ok || !result.post) throw new Error(result.error || 'Could not update this journal article.')
      setPosts((current) => current.map((item) => item.id === post.id ? result.post! : item))
      const statusMessage = action === 'submit' ? 'Article submitted to the General Manager for approval.'
        : action === 'approve' ? result.post.status === 'scheduled' ? 'Article approved and scheduled for publication.' : 'Article approved and published on the hotel journal.'
          : action === 'reject' ? 'Article returned to the author for revision.'
            : 'Article archived and removed from the public journal.'
      setNotice(statusMessage)
      if (editingId === post.id && action !== 'submit') {
        setEditingId('')
        setArticle(emptyArticle)
      }
    } catch (actionError) {
      setError(actionError instanceof Error ? actionError.message : 'Could not update this journal article.')
    } finally {
      setActingId('')
    }
  }

  return <div className="modal-backdrop" role="presentation" onMouseDown={(event) => {
    if (event.target === event.currentTarget && !saving && !actingId) onClose()
  }}>
    <section className="modal-card hotel-news-editor-modal" role="dialog" aria-modal="true" aria-labelledby="hotel-news-editor-title">
      <div className="modal-header"><div><span className="eyebrow">SALES &amp; MARKETING · HOTEL JOURNAL</span><h2 id="hotel-news-editor-title">News &amp; stories</h2></div><button className="icon-button" aria-label="Close journal editor" onClick={onClose} disabled={saving || Boolean(actingId)}><X size={18} /></button></div>
      <p className="modal-description">Create weekly, monthly, and annual editions. Sales &amp; Marketing authors submit drafts; only the General Manager can approve, schedule, or publish them.</p>
      <div className="hotel-news-social-note"><Share2 size={16} /><span><strong>Social auto-publishing is not connected.</strong> Articles will publish on the hotel journal only. Connect authorized hotel social accounts before enabling automatic posts.</span></div>
      {error && <div className="inline-error" role="alert">{error}</div>}
      {notice && <div className="department-success" role="status"><Check size={15} />{notice}</div>}
      {loading ? <div className="page-empty-state" role="status"><p>Loading hotel journal…</p></div> : loadFailed ? <div className="page-empty-state"><p>Journal content could not be loaded.</p><button className="button button-outline" onClick={() => { setLoadFailed(false); setLoading(true); setRetry((value) => value + 1) }}>Try again</button></div> : <>
        {canManage && <form className="hotel-news-editor-form" onSubmit={(event) => void saveDraft(event)}>
          <div className="hotel-news-editor-heading"><div><span>{editingId ? 'EDIT DRAFT' : 'NEW ARTICLE'}</span><h3>{editingId ? 'Shape the story.' : 'Write a new story.'}</h3></div>{editingId && <button className="button button-outline" type="button" disabled={saving} onClick={() => { setEditingId(''); setArticle(emptyArticle); setError(''); setNotice('') }}>New article</button>}</div>
          <label>Article title<input value={article.title} maxLength={140} minLength={5} required onChange={(event) => setArticle((current) => ({ ...current, title: event.target.value }))} /></label>
          <div className="hotel-news-editor-row">
            <label>Edition<select value={article.edition} onChange={(event) => setArticle((current) => ({ ...current, edition: event.target.value as HotelNewsPost['edition'] }))}><option value="weekly">Weekly notes</option><option value="monthly">Monthly journal</option><option value="yearly">Year in review</option></select></label>
            <label>Category<input value={article.category} maxLength={60} minLength={2} placeholder="Hotel news, food, people, Lagos…" required onChange={(event) => setArticle((current) => ({ ...current, category: event.target.value }))} /></label>
          </div>
          <label>Short introduction<textarea value={article.excerpt} minLength={30} maxLength={300} rows={3} required placeholder="A clear, inviting summary for the public journal." onChange={(event) => setArticle((current) => ({ ...current, excerpt: event.target.value }))} /></label>
          <label>Article body<textarea value={article.body} minLength={100} maxLength={20000} rows={8} required placeholder="Write the article in plain text. Separate paragraphs with a blank line." onChange={(event) => setArticle((current) => ({ ...current, body: event.target.value }))} /></label>
          <div className="hotel-news-editor-row">
            <label>Cover image URL or site path<input value={article.coverImage} maxLength={2048} required placeholder="/images/services/services-hero.jpg" onChange={(event) => setArticle((current) => ({ ...current, coverImage: event.target.value }))} /></label>
            <label>Suggested publish time<input type="datetime-local" value={article.publishAt} onChange={(event) => setArticle((current) => ({ ...current, publishAt: event.target.value }))} /><small>The General Manager confirms timing during approval.</small></label>
          </div>
          <div className="modal-actions"><button type="submit" className="button button-primary" disabled={saving}>{saving ? 'Saving draft…' : 'Save draft'} <Check size={14} /></button></div>
        </form>}
        <div className="hotel-news-queue-heading"><div><span>EDITORIAL WORKFLOW</span><h3>Article queue</h3></div><span className="soft-count">{posts.length} articles</span></div>
        {posts.length ? <div className="hotel-news-queue">{posts.map((post) => <article className="hotel-news-queue-card" key={post.id}>
          <img src={post.cover_image} alt="" />
          <div className="hotel-news-queue-copy"><span>{post.category} · {post.edition} edition</span><h4>{post.title}</h4><p>{post.excerpt}</p><small className={`hotel-news-status status-${post.status}`}>{post.status.replaceAll('_', ' ')}</small>
            {post.publish_at && <small>{post.status === 'scheduled' ? 'Scheduled' : 'Suggested'} · {new Date(post.publish_at).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}</small>}
            <div className="hotel-news-queue-actions">
              {canManage && ['draft', 'rejected'].includes(post.status) && <button className="button button-outline" type="button" disabled={Boolean(actingId) || saving} onClick={() => editPost(post)}>Edit</button>}
              {canManage && ['draft', 'rejected'].includes(post.status) && <button className="button button-outline" type="button" disabled={Boolean(actingId) || saving} onClick={() => void changeStatus(post, 'submit')}>{actingId === post.id ? 'Sending…' : 'Submit for approval'}</button>}
              {canApprove && post.status === 'pending_approval' && <label className="hotel-news-approval-time">Publish at<input type="datetime-local" value={approvalTimes[post.id] ?? ''} disabled={Boolean(actingId)} onChange={(event) => setApprovalTimes((current) => ({ ...current, [post.id]: event.target.value }))} /></label>}
              {canApprove && post.status === 'pending_approval' && <button className="button button-primary" type="button" disabled={Boolean(actingId)} onClick={() => void changeStatus(post, 'approve')}>{actingId === post.id ? 'Approving…' : 'Approve & publish'} <ArrowRight size={13} /></button>}
              {canApprove && post.status === 'pending_approval' && <button className="button button-outline" type="button" disabled={Boolean(actingId)} onClick={() => void changeStatus(post, 'reject')}>Return for revision</button>}
              {canApprove && ['published', 'scheduled'].includes(post.status) && <button className="button button-outline" type="button" disabled={Boolean(actingId)} onClick={() => void changeStatus(post, 'archive')}>Archive</button>}
            </div>
          </div>
        </article>)}</div> : <div className="empty-state"><Newspaper size={21} /><strong>No journal articles yet</strong><span>New drafts and articles awaiting approval will appear here.</span></div>}
      </>}
    </section>
  </div>
}

function ServicesSetupModal({ hotelId, session, canManage, canPublish, onClose }: {
  hotelId: string
  session: Session | null
  canManage: boolean
  canPublish: boolean
  onClose: () => void
}) {
  const [content, setContent] = useState<ServicePageContent>(() => ({
    ...previewServicePage,
    features: previewServicePage.features.map((feature) => ({ ...feature })),
  }))
  const [loading, setLoading] = useState(true)
  const [loadFailed, setLoadFailed] = useState(false)
  const [saving, setSaving] = useState(false)
  const [dirty, setDirty] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const canEdit = canManage && (!content.active || canPublish)

  useEffect(() => {
    let active = true
    async function loadContent() {
      if (!supabase || !session) {
        setError('Sign in to the hotel workspace to configure hotel services.')
        setLoadFailed(true)
        setLoading(false)
        return
      }
      const { data, error: loadError } = await supabase
        .from('hotel_service_pages')
        .select('eyebrow, title, accent, intro, hero_image, features, active')
        .eq('hotel_id', hotelId)
        .maybeSingle()
      if (!active) return
      if (loadError) {
        setError(`Could not load hotel services content: ${loadError.message}`)
        setLoadFailed(true)
      } else if (data) {
        if (typeof data.eyebrow !== 'string'
          || typeof data.title !== 'string'
          || typeof data.accent !== 'string'
          || typeof data.intro !== 'string'
          || typeof data.hero_image !== 'string'
          || typeof data.active !== 'boolean'
          || !Array.isArray(data.features)
          || !data.features.every(isServicePageFeature)) {
          setError('The saved hotel services content is incomplete or invalid. Contact the hotel administrator before editing it.')
          setLoadFailed(true)
        } else {
          const features = previewServicePage.features.map((defaultFeature, index) => {
            const storedFeature = data.features.find((feature: unknown) => isServicePageFeature(feature) && feature.title === defaultFeature.title)
            return isServicePageFeature(storedFeature)
              ? {
                ...defaultFeature,
                description: storedFeature.description,
                image: storedFeature.image === legacyServiceFeatureImages[index] ? defaultFeature.image : storedFeature.image,
              }
              : { ...defaultFeature }
          })
          setContent({
            eyebrow: data.eyebrow,
            title: data.title,
            accent: data.accent,
            intro: data.intro,
            heroImage: data.hero_image === '/images/rooms/rooms-banner.jpg' ? previewServicePage.heroImage : data.hero_image,
            features,
            active: data.active,
          })
        }
      }
      setLoading(false)
    }
    void loadContent().catch((loadError: unknown) => {
      if (active) {
        setError(`Could not load hotel services content: ${loadError instanceof Error ? loadError.message : 'Unexpected network error.'}`)
        setLoadFailed(true)
        setLoading(false)
      }
    })
    return () => { active = false }
  }, [hotelId, session])

  function updateFeature(index: number, field: keyof ServicePageFeature, value: string) {
    setDirty(true)
    setContent((current) => ({
      ...current,
      features: current.features.map((feature, featureIndex) => featureIndex === index
        ? { ...feature, [field]: value }
        : feature),
    }))
  }

  async function saveContent(publish: boolean) {
    if (!supabase || !session || !canEdit) {
      setError('You do not have permission to edit hotel services content.')
      return
    }
    if (publish && !canPublish) {
      setError('Only the General Manager or hotel IT staff can publish hotel services content.')
      return
    }
    if (content.features.length !== 8 || content.features.some((feature) => !feature.title.trim() || feature.description.trim().length < 40)) {
      setError('Complete all eight fixed service sections. Each description must be at least 40 characters.')
      return
    }
    if (!content.title.trim().endsWith(content.accent.trim())) {
      setError('The accent text must appear at the end of the page title.')
      return
    }
    const safeImagePath = (value: string) => value.startsWith('/') && !value.startsWith('//') && !value.includes('\\') && !/\s/.test(value)
    if (!safeImagePath(content.heroImage) && !/^https:\/\/[^\s\\]+$/.test(content.heroImage)) {
      setError('Use a site-root image path or HTTPS URL for the banner image.')
      return
    }
    if (content.features.some((feature) => (!safeImagePath(feature.image) && !/^https:\/\/[^\s\\]+$/.test(feature.image))
      || !feature.link.startsWith('/') || feature.link.startsWith('//') || feature.link.includes('\\') || /\s/.test(feature.link))) {
      setError('Use site-root image paths or HTTPS URLs, and local site routes, for service features.')
      return
    }
    setSaving(true)
    setError('')
    setNotice('')
    const client = supabase
    const shouldPublish = publish || (content.active && canPublish)
    try {
      const { error: saveError } = await client.from('hotel_service_pages').upsert({
        hotel_id: hotelId,
        eyebrow: content.eyebrow.trim(),
        title: content.title.trim(),
        accent: content.accent.trim(),
        intro: content.intro.trim(),
        hero_image: content.heroImage.trim(),
        features: content.features,
        active: shouldPublish,
        updated_by: session.user.id,
      }, { onConflict: 'hotel_id' })
      if (saveError) {
        setError(`Could not ${publish ? 'publish' : 'save'} hotel services content: ${saveError.message}`)
        return
      }
      setContent((current) => ({ ...current, active: shouldPublish }))
      setDirty(false)
      setNotice(shouldPublish ? (publish ? 'Hotel services page published.' : 'Published hotel services page updated.') : 'Hotel services saved as a private draft.')
    } catch (saveError) {
      setError(`Could not ${publish ? 'publish' : 'save'} hotel services content: ${saveError instanceof Error ? saveError.message : 'Unexpected network error.'}`)
    } finally {
      setSaving(false)
    }
  }

  return <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
    <section className="modal-card service-content-modal" role="dialog" aria-modal="true" aria-labelledby="services-content-title">
      <div className="modal-header"><div><span className="eyebrow">GUEST SERVICES · PUBLIC CONTENT</span><h2 id="services-content-title">Hotel services page</h2></div><button className="icon-button" aria-label="Close dialog" onClick={onClose}><X size={18} /></button></div>
      <p className="modal-description">Configure the public services banner and alternating service features. Only the General Manager or hotel IT staff can edit or publish this page.</p>
      {error && <div className="inline-error" role="alert">{error}</div>}
      {notice && <div className="department-success" role="status"><Check size={15} />{notice}</div>}
      {content.active && !canPublish && <div className="modal-note"><ShieldCheck size={15} /> This page is published. Only the General Manager or hotel IT staff can edit or publish updates.</div>}
      {loading ? <div className="page-empty-state" role="status"><p>Loading hotel services content…</p></div> : loadFailed ? <div className="page-empty-state" role="alert"><p>Content could not be loaded safely. Close this window and reopen it to try again.</p></div> : <form className="service-content-form" onSubmit={(event) => { event.preventDefault(); void saveContent(false) }}>
        <div className="service-content-fields">
          <label>Banner eyebrow<input value={content.eyebrow} maxLength={70} onChange={(event) => { setDirty(true); setContent((current) => ({ ...current, eyebrow: event.target.value })) }} required disabled={!canEdit} /></label>
          <label>Page title<input value={content.title} maxLength={100} onChange={(event) => { setDirty(true); setContent((current) => ({ ...current, title: event.target.value })) }} required disabled={!canEdit} /></label>
          <label className="service-content-full">Banner image path or HTTPS URL<input value={content.heroImage} maxLength={2048} onChange={(event) => { setDirty(true); setContent((current) => ({ ...current, heroImage: event.target.value })) }} required disabled={!canEdit} /></label>
        </div>
        <div className="service-feature-editor-heading"><div><h3>Services &amp; experiences</h3><p>These eight service destinations and their enquiry routes are fixed to keep guest navigation consistent.</p></div></div>
        {content.features.map((feature, index) => <fieldset className="service-feature-editor" key={index}>
          <legend>{String(index + 1).padStart(2, '0')} · {feature.title}</legend>
          <label className="service-content-full">Description<textarea value={feature.description} maxLength={800} minLength={40} rows={3} onChange={(event) => updateFeature(index, 'description', event.target.value)} required disabled={!canEdit} /></label>
          <label className="service-content-full">Image path or HTTPS URL<input value={feature.image} maxLength={2048} onChange={(event) => updateFeature(index, 'image', event.target.value)} required disabled={!canEdit} /></label>
          <p className="service-feature-route">Guest action: <strong>{feature.action}</strong> · <code>{feature.link}</code></p>
        </fieldset>)}
        <div className="modal-note"><ShieldCheck size={15} /> {content.active ? 'This page is live. Saving changes updates the public page immediately.' : 'Drafts stay private until an authorized editor publishes them.'}</div>
        <div className="modal-actions"><button type="submit" className="button button-outline" disabled={saving || !canEdit}>{saving ? 'Saving…' : content.active ? 'Save & keep published' : 'Save draft'}</button>{canPublish && <button type="button" className="button button-primary" disabled={saving || (!dirty && content.active)} onClick={() => void saveContent(true)}>{saving ? 'Saving…' : content.active ? 'Update & publish' : 'Publish page'}</button>}</div>
      </form>}
    </section>
  </div>
}

function GallerySetupModal({ hotelId, session, canManage, canPublish, initialSection, onClose }: {
  hotelId: string
  session: Session | null
  canManage: boolean
  canPublish: boolean
  initialSection: 'image' | 'video'
  onClose: () => void
}) {
  const [items, setItems] = useState<GalleryItem[]>([])
  const [loading, setLoading] = useState(true)
  const [uploading, setUploading] = useState(false)
  const [updatingId, setUpdatingId] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [publishImmediately, setPublishImmediately] = useState(false)
  const [activeSection, setActiveSection] = useState<'image' | 'video'>(initialSection)
  const sectionItems = items.filter((item) => item.mediaType === activeSection)
  const publishedCount = sectionItems.filter((item) => item.published).length
  const draftCount = sectionItems.length - publishedCount
  const categories = [
    ['architecture', 'Architecture & spaces'],
    ['rooms', 'Rooms & suites'],
    ['dining', 'Restaurant & bar'],
    ['spa', 'Spa & wellness'],
    ['experiences', 'Hotel experiences'],
    ['events', 'Events & gatherings'],
    ['destination', 'Destination'],
  ] as const

  async function loadItems() {
    if (!supabase || !session) {
      setError('Sign in to the hotel workspace to manage gallery media.')
      setLoading(false)
      return
    }
    const client = supabase
    setLoading(true)
    setError('')
    try {
      const { data, error: loadError } = await client
        .from('hotel_gallery_items')
        .select('id, storage_path, media_type, category, title, caption, alt_text, active')
        .eq('hotel_id', hotelId)
        .order('created_at', { ascending: false })
      if (loadError) {
        setError(`Could not load gallery media: ${loadError.message}`)
        return
      }
      setItems((data ?? []).map((item) => ({
        id: item.id,
        src: client.storage.from('hotel-public-media').getPublicUrl(item.storage_path).data.publicUrl,
        mediaType: item.media_type,
        category: item.category,
        title: item.title,
        caption: item.caption,
        altText: item.alt_text,
        published: item.active,
      })))
    } catch (loadError) {
      setError(`Could not load gallery media: ${loadError instanceof Error ? loadError.message : 'Unexpected network error.'}`)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { void loadItems() }, [hotelId, session])

  async function uploadMedia(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!supabase || !session || !canManage) {
      setError('You do not have permission to upload hotel gallery media.')
      return
    }
    const client = supabase
    const form = event.currentTarget
    const data = new FormData(form)
    const file = data.get('mediaFile')
    if (!(file instanceof File) || file.size === 0) {
      setError(`Choose a ${activeSection === 'image' ? 'supported image' : 'supported video'} to upload.`)
      return
    }
    const imageTypes = ['image/jpeg', 'image/png', 'image/webp']
    const videoTypes = ['video/mp4', 'video/webm']
    const acceptedTypes = activeSection === 'image' ? imageTypes : videoTypes
    if (!acceptedTypes.includes(file.type)) {
      setError(activeSection === 'image' ? 'Images must be JPG, PNG, or WebP files.' : 'Videos must be MP4 or WebM files.')
      return
    }
    const limit = activeSection === 'video' ? 100 * 1024 * 1024 : 15 * 1024 * 1024
    if (file.size > limit) {
      setError(activeSection === 'video' ? 'Videos must be 100 MB or smaller.' : 'Images must be 15 MB or smaller.')
      return
    }
    const extension = file.name.split('.').pop()?.toLowerCase() || ''
    const storagePath = `${hotelId}/gallery/${crypto.randomUUID()}.${extension}`
    setUploading(true)
    setError('')
    setNotice('')
    let uploaded = false
    try {
      const { error: uploadError } = await client.storage.from('hotel-public-media')
        .upload(storagePath, file, { contentType: file.type, upsert: false })
      if (uploadError) {
        setError(`Could not upload this ${activeSection}: ${uploadError.message}`)
        return
      }
      uploaded = true
      const { data: item, error: insertError } = await client.from('hotel_gallery_items').insert({
        hotel_id: hotelId,
        storage_path: storagePath,
        media_type: activeSection,
        category: String(data.get('category')),
        title: String(data.get('title')).trim(),
        caption: String(data.get('caption') ?? '').trim(),
        alt_text: String(data.get('altText')).trim(),
        active: canPublish && publishImmediately,
        uploaded_by: session.user.id,
      }).select('id, storage_path, media_type, category, title, caption, alt_text, active').single()
      if (insertError) {
        const { error: cleanupError } = await client.storage.from('hotel-public-media').remove([storagePath])
        setError(`The ${activeSection} uploaded but its gallery details could not be saved: ${insertError.message}${cleanupError ? ' The uploaded file could not be removed; contact the hotel administrator.' : ''}`)
        return
      }
      setItems((current) => [{
        id: item.id,
        src: client.storage.from('hotel-public-media').getPublicUrl(item.storage_path).data.publicUrl,
        mediaType: item.media_type,
        category: item.category,
        title: item.title,
        caption: item.caption,
        altText: item.alt_text,
        published: item.active,
      }, ...current])
      uploaded = false
      form.reset()
      setPublishImmediately(false)
      setNotice(item.active ? `${activeSection === 'image' ? 'Image' : 'Video'} uploaded and published on the hotel gallery.` : `${activeSection === 'image' ? 'Image' : 'Video'} uploaded as a private draft.`)
    } catch (uploadError) {
      let cleanupMessage = ''
      if (uploaded) {
        try {
          const { error: cleanupError } = await client.storage.from('hotel-public-media').remove([storagePath])
          if (cleanupError) cleanupMessage = ` The uploaded file could not be removed (${cleanupError.message}); contact the hotel administrator.`
        } catch (cleanupError) {
          cleanupMessage = ` The uploaded file could not be removed (${cleanupError instanceof Error ? cleanupError.message : 'unexpected cleanup error'}); contact the hotel administrator.`
        }
      }
      setError(`Could not complete the ${activeSection} upload: ${uploadError instanceof Error ? uploadError.message : 'Unexpected network error.'}${cleanupMessage}`)
    } finally {
      setUploading(false)
    }
  }

  async function updatePublication(item: GalleryItem) {
    if (!supabase || !canPublish) return
    const client = supabase
    setUpdatingId(item.id)
    setError('')
    setNotice('')
    try {
      const { data, error: updateError } = await client.from('hotel_gallery_items')
        .update({ active: !item.published })
        .eq('hotel_id', hotelId)
        .eq('id', item.id)
        .select('active')
        .single()
      if (updateError) {
        setError(`Could not ${item.published ? 'unpublish' : 'publish'} this gallery item: ${updateError.message}`)
      } else {
        setItems((current) => current.map((entry) => entry.id === item.id ? { ...entry, published: data.active } : entry))
        setNotice(data.active ? 'Gallery item published.' : 'Gallery item removed from the public gallery.')
      }
    } catch (updateError) {
      setError(`Could not ${item.published ? 'unpublish' : 'publish'} this gallery item: ${updateError instanceof Error ? updateError.message : 'Unexpected network error.'}`)
    } finally {
      setUpdatingId('')
    }
  }

  return <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
    <section className="modal-card gallery-setup-modal" role="dialog" aria-modal="true" aria-labelledby="gallery-setup-title">
      <div className="modal-header"><div><span className="eyebrow">SALES & MARKETING · DIGITAL MEDIA</span><h2 id="gallery-setup-title">Gallery {activeSection === 'image' ? 'images' : 'videos'}</h2></div><button className="icon-button" aria-label="Close dialog" onClick={onClose}><X size={18} /></button></div>
      <p className="modal-description">{activeSection === 'image' ? 'Upload and organize approved hotel photography.' : 'Upload and organize approved hotel films.'} Only the General Manager or hotel IT staff can upload, edit, or publish gallery content.</p>
      <div className="gallery-section-tabs" role="tablist" aria-label="Manage gallery media">
        <button type="button" role="tab" aria-selected={activeSection === 'image'} className={activeSection === 'image' ? 'active' : ''} onClick={() => { setActiveSection('image'); setError(''); setNotice('') }}><Images size={15} /> Images</button>
        <button type="button" role="tab" aria-selected={activeSection === 'video'} className={activeSection === 'video' ? 'active' : ''} onClick={() => { setActiveSection('video'); setError(''); setNotice('') }}><Play size={15} /> Videos</button>
      </div>
      <form className="gallery-upload-form" onSubmit={(event) => void uploadMedia(event)}>
        {error && <div className="inline-error" role="alert">{error}</div>}
        {notice && <div className="department-success" role="status"><Check size={15} />{notice}</div>}
        <label className="gallery-file-field">{activeSection === 'image' ? 'Choose a hotel image' : 'Choose a hotel video'}<input key={activeSection} name="mediaFile" type="file" accept={activeSection === 'image' ? 'image/jpeg,image/png,image/webp' : 'video/mp4,video/webm'} required disabled={uploading} /><small>{activeSection === 'image' ? 'JPG, PNG, or WebP · 15 MB maximum' : 'MP4 or WebM · 100 MB maximum'}</small></label>
        <label>Gallery collection<select name="category" defaultValue="architecture" disabled={uploading}>{categories.map(([value, label]) => <option value={value} key={value}>{label}</option>)}</select></label>
        <label>Title<input name="title" maxLength={120} required placeholder="A short, considered title" disabled={uploading} /></label>
        <label>{activeSection === 'image' ? 'Accessible image description' : 'Accessible video description'}<input name="altText" maxLength={240} required placeholder={activeSection === 'image' ? 'Describe what the image shows' : 'Describe what the film shows'} disabled={uploading} /></label>
        <label className="gallery-upload-full">Caption <span className="booking-field-optional">Optional</span><textarea name="caption" rows={2} maxLength={500} placeholder="A brief line of editorial context" disabled={uploading} /></label>
        {canPublish && <label className="gallery-publish-toggle"><input type="checkbox" checked={publishImmediately} onChange={(event) => setPublishImmediately(event.target.checked)} disabled={uploading} /> Publish this item as soon as it uploads</label>}
        <div className="booking-form-note gallery-upload-full"><ShieldCheck size={16} /> Only hotel-approved media should be uploaded. Supported files are publicly accessible after publishing.</div>
        <button type="submit" className="button button-primary gallery-upload-full" disabled={uploading || !canManage}>{uploading ? `Uploading ${activeSection}…` : <>{activeSection === 'image' ? <Images size={15} /> : <Play size={15} />} Upload {activeSection === 'image' ? 'image' : 'video'}</>}</button>
      </form>
      <div className="gallery-library-heading"><div><h3>{activeSection === 'image' ? 'Image library' : 'Video library'}</h3><p>{publishedCount} published · {draftCount} drafts</p></div></div>
      {error && !loading && <div className="gallery-management-error" role="alert">{error}<button type="button" className="button button-outline" onClick={() => void loadItems()}>Retry</button></div>}
      {loading ? <div className="page-empty-state" role="status"><p>Loading {activeSection} library…</p></div> : sectionItems.length === 0 ? <div className="page-empty-state"><>{activeSection === 'image' ? <Images size={22} /> : <Play size={22} />}</><p>No {activeSection === 'image' ? 'images' : 'videos'} have been uploaded yet.</p></div> : <div className="gallery-library-list">{sectionItems.map((item) => <article className="gallery-library-item" key={item.id}>
        <div className="gallery-library-preview">{item.mediaType === 'video' ? <video src={item.src} muted playsInline preload="metadata" /> : <img src={item.src} alt="" />}</div>
        <div className="gallery-library-copy"><span>{categories.find(([value]) => value === item.category)?.[1] ?? item.category} · {item.mediaType}</span><strong>{item.title}</strong><small>{item.caption || item.altText}</small><em className={item.published ? 'gallery-status-live' : 'gallery-status-draft'}>{item.published ? 'Published' : 'Private draft'}</em></div>
        {canPublish && <button className="button button-outline" type="button" disabled={updatingId === item.id} onClick={() => void updatePublication(item)}>{updatingId === item.id ? 'Saving…' : item.published ? 'Unpublish' : 'Publish'}</button>}
      </article>)}</div>}
    </section>
  </div>
}

function ReservationModal({ onClose, onSubmit, rooms, isSaving, serverError }: { onClose: () => void; onSubmit: (event: FormEvent<HTMLFormElement>) => Promise<void>; rooms?: RoomOption[]; isSaving: boolean; serverError: string }) {
  const [error, setError] = useState('')
  async function validateAndSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const data = new FormData(form)
    const arrival = String(data.get('arrival'))
    const departure = String(data.get('departure'))
    if (!arrival || !departure || departure <= arrival) {
      setError('Check-out must be later than check-in.')
      return
    }
    if (arrival < new Date().toISOString().slice(0, 10)) {
      setError('Check-in cannot be in the past.')
      return
    }
    if (rooms !== undefined && (!Number.isFinite(Number(data.get('amount'))) || Number(data.get('amount')) <= 0)) {
      setError('Enter the agreed room total in NGN before saving.')
      return
    }
    setError('')
    await onSubmit(event)
  }
  return <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}><section className="modal-card" role="dialog" aria-modal="true" aria-labelledby="modal-title"><div className="modal-header"><div><span className="eyebrow">THE FRONT DESK</span><h2 id="modal-title">Create a reservation</h2><p>Record the guest’s booking and required verification details.</p></div><button className="icon-button" aria-label="Close dialog" onClick={onClose}><X size={18} /></button></div><form className="frontdesk-reservation-form" onSubmit={validateAndSubmit}>
    <label>Guest full legal name<input name="guest" placeholder="e.g. Ada Okafor" minLength={2} maxLength={160} required autoFocus /></label>
    <label>Guest email<input name="guest_email" type="email" placeholder="guest@example.com" autoComplete="email" maxLength={254} required /></label>
    <label>Guest phone<input name="guest_phone" type="tel" autoComplete="tel" maxLength={40} required /></label>
    <label>Room<select name="room" defaultValue={rooms?.[0]?.id ?? ''} required>{rooms?.length ? rooms.map((room) => <option key={room.id} value={room.id}>{room.label}{room.baseRate ? ` · ₦${room.baseRate.toLocaleString()} base rate` : ''}</option>) : <option value="">No live rooms available</option>}</select></label>
    <div className="form-two"><label>Check-in<input name="arrival" type="date" min={new Date().toISOString().slice(0, 10)} required /></label><label>Check-out<input name="departure" type="date" min={new Date().toISOString().slice(0, 10)} required /></label></div>
    <label>Total room amount (NGN)<input name="amount" type="number" min="0.01" step="0.01" placeholder="Enter the agreed total" required /></label>
    <div className="frontdesk-reservation-divider">Guest identification · for authorized reservation staff only</div>
    <label>Document type<select name="identityDocumentType" defaultValue="" required><option value="" disabled>Select document type</option><option value="passport">Passport</option><option value="national_id">National identity card</option><option value="drivers_license">Driver’s licence</option><option value="residence_permit">Residence permit</option></select></label>
    <label>Document number<input name="identityDocumentNumber" autoComplete="off" maxLength={64} required /></label>
    <label>Issuing country<input name="identityDocumentCountry" maxLength={80} required /></label>
    <label>Document expiry<input name="identityDocumentExpiry" type="date" required /></label>
    <div className="frontdesk-reservation-divider">Next of kin</div>
    <label>Full name<input name="nextOfKinName" autoComplete="off" maxLength={120} required /></label>
    <label>Relationship<input name="nextOfKinRelationship" autoComplete="off" maxLength={80} required /></label>
    <label>Phone<input name="nextOfKinPhone" type="tel" autoComplete="off" maxLength={40} required /></label>
    <label>Email<input name="nextOfKinEmail" type="email" autoComplete="off" maxLength={254} required /></label>
    <div className="frontdesk-reservation-divider">Arrival & guest preferences · optional</div>
    <label>Nationality<select name="guestNationality" defaultValue=""><option value="">Not provided</option>{countries.map(({ code, name }) => <option value={code} key={code}>{name}</option>)}</select></label>
    <label>Preferred language<input name="preferredLanguage" autoComplete="language" maxLength={80} /></label>
    <label>Estimated arrival time · hotel local time<input name="arrivalTime" type="time" /></label>
    <label>Accessibility needs<textarea name="accessibilityNeeds" rows={2} maxLength={1000} placeholder="Share arrangements needed for this stay; no medical history." /></label>
    <label>Dietary requirements<textarea name="dietaryRequirements" rows={2} maxLength={500} /></label>
    <div className="field-note frontdesk-reservation-note">Enter details from the guest’s identification; verify the original at check-in. Never store or upload an ID image. The guest account and secure login link are created only after the reservation is accepted.</div>
    {serverError && <div className="form-error" role="alert">{serverError}</div>}{rooms && rooms.length === 0 && <div className="form-error" role="alert">Add room inventory to this hotel before creating reservations.</div>}{error && <div className="form-error" role="alert">{error}</div>}
    <div className="modal-note"><ShieldCheck size={15} /> {rooms ? 'Reservation and identity data are saved securely; account provisioning waits for acceptance.' : 'Preview only; no real reservation data is sent.'}</div>
    <div className="modal-actions"><button type="button" className="button button-outline" onClick={onClose}>Cancel</button><button type="submit" className="button button-primary" disabled={isSaving || Boolean(rooms && rooms.length === 0)}>{isSaving ? 'Saving securely…' : <><Plus size={15} /> Create reservation</>}</button></div></form></section></div>
}

function InfoModal({ onClose }: { onClose: () => void }) {
  return <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}><section className="modal-card info-modal" role="dialog" aria-modal="true" aria-labelledby="info-title"><div className="modal-header"><div><span className="eyebrow">VELVET COMPASS</span><h2 id="info-title">A note about this preview</h2><p>This experience uses sample hotel information only.</p></div><button className="icon-button" aria-label="Close dialog" onClick={onClose}><X size={18} /></button></div><p className="info-copy">Connect a Supabase project and deploy the included migration before using real guest, staff, financial or reservation data. Channel sync, payment processing, messages and HR workflows also require their respective provider integrations and credentials.</p><button className="button button-primary info-button" onClick={onClose}>Understood</button></section></div>
}

function ActionModal({ action, onClose }: { action: ActionRequest; onClose: () => void }) {
  return <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}><section className="modal-card info-modal" role="dialog" aria-modal="true" aria-labelledby="action-title"><div className="modal-header"><div><span className="eyebrow">ACTION STATUS</span><h2 id="action-title">{action.title}</h2></div><button className="icon-button" aria-label="Close dialog" onClick={onClose}><X size={18} /></button></div><p className="info-copy">{action.detail}</p><div className="modal-note"><ShieldCheck size={15} /> {action.nextStep}</div><button className="button button-primary info-button" onClick={onClose}>Done</button></section></div>
}

function SpaWellnessPage({ profile, photos, activePhotoIndex, onPhotoChange, loading, error, onRetry, hotelName, hotelLocationLabel, routeLink }: {
  profile: SpaProfile
  photos: string[]
  activePhotoIndex: number
  onPhotoChange: (index: number) => void
  loading: boolean
  error: string
  onRetry: () => void
  hotelName: string
  hotelLocationLabel: string
  routeLink: (path: string, label: ReactNode, className?: string) => ReactNode
}) {
  const experiences = [
    { title: 'Spa Center', eyebrow: 'RESTORE & RECONNECT', description: profile.spaDescription, hours: profile.spaHours, imageIndex: 0, topic: 'spa', action: 'Enquire with the Spa Center' },
    { title: 'Fitness & Movement', eyebrow: 'MOVE AT YOUR PACE', description: profile.fitnessDescription, hours: profile.fitnessHours, imageIndex: 1, topic: 'fitness', action: 'Ask about Fitness & Movement' },
    { title: 'Wellness Experiences', eyebrow: 'A MORE MINDFUL MOMENT', description: profile.wellnessDescription, hours: profile.wellnessHours, imageIndex: 2, topic: 'wellness', action: 'Explore Wellness Experiences' },
    { title: 'Health Club & Pool', eyebrow: 'SPACE TO RESET', description: profile.poolDescription, hours: profile.poolHours, imageIndex: 1, topic: 'pool', action: 'Plan a Pool visit' },
    { title: 'Beauty Treatments', eyebrow: 'THOUGHTFUL RITUALS', description: profile.beautyDescription, hours: profile.beautyHours, imageIndex: 0, topic: 'beauty', action: 'Enquire about Beauty Treatments' },
  ]
  const previewDescriptions = [
    'Spa treatments and service details are being prepared by the hotel.',
    'Fitness and movement facilities will be described once the hotel confirms the available equipment and access.',
    'Wellness experiences are being shaped around the services the hotel can provide.',
    'Health club and pool facilities, access conditions, and service hours are awaiting confirmation.',
    'Beauty services and available treatments will be listed after confirmation by the hotel.',
  ]
  function getEtiquette(entry: string) {
    const separator = entry.indexOf('|')
    return separator > -1
      ? { title: entry.slice(0, separator).trim(), body: entry.slice(separator + 1).trim() }
      : { title: 'Spa guidance', body: entry }
  }
  return <main className="spa-public-page">
    <section className="spa-public-hero" aria-label="Spa and wellness photography">
      <img key={photos[activePhotoIndex % photos.length]} src={photos[activePhotoIndex % photos.length]} alt={profile.published ? 'Spa and wellness facilities at the hotel' : 'Representative spa and wellness photography'} onError={(event) => { event.currentTarget.style.visibility = 'hidden' }} />
      <div className="spa-public-hero-shade" />
      <div className="spa-public-hero-copy"><span className="public-eyebrow"><i /> SO MANY WAYS TO UNWIND</span><h1>Spa &<br /><em>Wellness.</em></h1><p>A little space to restore, move, and feel more like yourself.</p></div>
      <div className="spa-public-hero-caption"><span>{hotelName.toUpperCase()}{hotelLocationLabel && <> <i /> {hotelLocationLabel.toUpperCase()}</>}</span><span>{profile.published ? `EXPERIENCE ${String(activePhotoIndex + 1).padStart(2, '0')}` : 'REPRESENTATIVE PREVIEW PHOTOGRAPHY'}</span></div>
      <div className="spa-public-hero-controls" aria-label="Spa photo slideshow">
        <button type="button" aria-label="Previous spa photo" onClick={() => onPhotoChange((activePhotoIndex - 1 + photos.length) % photos.length)}><ChevronLeft size={18} /></button>
        <span>{String(activePhotoIndex + 1).padStart(2, '0')} <i /> {String(photos.length).padStart(2, '0')}</span>
        <button type="button" aria-label="Next spa photo" onClick={() => onPhotoChange((activePhotoIndex + 1) % photos.length)}><ChevronRight size={18} /></button>
      </div>
    </section>
    {error && <div className="spa-public-error" role="alert"><span>{error}</span><button type="button" onClick={onRetry}>Retry <ArrowRight size={14} /></button></div>}
    {loading && <div className="spa-public-loading" role="status">Loading the latest Spa & Wellness details…</div>}
    {!profile.published && !loading && <div className="spa-public-preview-note"><ShieldCheck size={16} /> This is a preview. The hotel is preparing its verified treatments, facilities, hours, and guest guidance.</div>}
    <section className="spa-public-intro">
      <span className="public-eyebrow"><i /> A MORE CONSIDERED KIND OF CARE</span>
      <h2>Make room for<br /><em>feeling well.</em></h2>
      <p>Discover restorative treatments, mindful movement, and wellness experiences. Each offering and its current availability will be confirmed by the hotel before your visit.</p>
    </section>
    <section className="spa-experiences-section">
      <div className="spa-experiences-heading"><div><span className="public-eyebrow"><i /> EXPERIENCES</span><h2>Find your own<br /><em>way to unwind.</em></h2></div><p>From a moment of stillness to a little more movement, explore the spaces and services that make up Spa & Wellness.</p></div>
      <div className="spa-experience-grid">{experiences.map((experience, index) => <article className={`spa-experience-card ${index % 2 ? 'spa-experience-card-reverse' : ''}`} key={experience.title}>
        <div className="spa-experience-image"><img src={photos[experience.imageIndex % photos.length]} alt={profile.published ? experience.title : `Representative ${experience.title.toLowerCase()} photography`} onError={(event) => { event.currentTarget.style.visibility = 'hidden' }} /><span>{String(index + 1).padStart(2, '0')} / 05</span></div>
        <div className="spa-experience-copy"><span className="spa-experience-kicker">{experience.eyebrow}</span><h3>{experience.title}</h3><p>{profile.published ? experience.description : previewDescriptions[index]}</p><div className="spa-experience-hours"><Clock3 size={15} /><strong>HOURS</strong>{profile.published && experience.hours.length ? <span>{experience.hours.join(' · ')}</span> : <span>To be confirmed by the hotel</span>}</div>{routeLink(`/enquiry?topic=${experience.topic}`, <>{experience.action} <ArrowRight size={14} /></>, 'spa-experience-link')}</div>
      </article>)}</div>
    </section>
    <section className="spa-etiquette-section">
      <div className="spa-etiquette-heading"><span className="public-eyebrow"><i /> A FEW HELPFUL DETAILS</span><h2>Spa <em>etiquette.</em></h2><p>Good-to-know guidance for a comfortable visit.</p></div>
      {profile.published && profile.etiquette.length ? <div className="spa-etiquette-list">{profile.etiquette.map((entry, index) => {
        const item = getEtiquette(entry)
        return <details key={`${item.title}-${index}`}><summary><span>{String(index + 1).padStart(2, '0')}</span><strong>{item.title}</strong><ChevronDown size={17} /></summary><p>{item.body}</p></details>
      })}</div> : <div className="spa-etiquette-empty"><ShieldCheck size={17} /><span>Guest guidance will appear here once the hotel confirms its spa policies.</span></div>}
    </section>
    <section className="spa-public-cta"><span className="public-eyebrow"><i /> YOUR MOMENT, YOUR WAY</span><h2>Ready to find<br /><em>your stillness?</em></h2><p>Ask the Spa & Wellness team about treatments, availability, accessibility, or an experience that feels right for you.</p>{routeLink('/enquiry?topic=spa', <>Enquire about Spa & Wellness <ArrowRight size={15} /></>, 'public-book-link')}</section>
  </main>
}

function PublicSite({ onStaffLogin, onGuestLogin }: { onStaffLogin: () => void; onGuestLogin: () => void }) {
  const [pathname, setPathname] = useState(() => window.location.pathname.replace(/\/$/, '') || '/')
  const [searchString, setSearchString] = useState(() => window.location.search)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [pagesDropdownOpen, setPagesDropdownOpen] = useState(false)
  const [theme, setTheme] = useState<'day' | 'night'>(() => {
    try {
      const savedTheme = window.localStorage.getItem('velvet-compass-theme')
      if (savedTheme === 'day' || savedTheme === 'night') return savedTheme
      return 'day'
    } catch {
      return 'day'
    }
  })
  const [actionRequest, setActionRequest] = useState<ActionRequest | null>(null)
  const [rooms, setRooms] = useState<PublicRoom[]>(previewPublicRooms)
  const [restaurantProfile, setRestaurantProfile] = useState<RestaurantProfile>(previewRestaurantProfile)
  const [restaurantProfileLoading, setRestaurantProfileLoading] = useState(false)
  const [restaurantProfileError, setRestaurantProfileError] = useState('')
  const [activeRestaurantPhotoIndex, setActiveRestaurantPhotoIndex] = useState(0)
  const [spaProfile, setSpaProfile] = useState<SpaProfile>(previewSpaProfile)
  const [spaProfileLoading, setSpaProfileLoading] = useState(false)
  const [spaProfileError, setSpaProfileError] = useState('')
  const [activeSpaPhotoIndex, setActiveSpaPhotoIndex] = useState(0)
  const [galleryItems, setGalleryItems] = useState<GalleryItem[]>([])
  const [galleryMode, setGalleryMode] = useState<'live' | 'preview'>('preview')
  const [galleryLoading, setGalleryLoading] = useState(false)
  const [galleryError, setGalleryError] = useState('')
  const [selectedGalleryItem, setSelectedGalleryItem] = useState<GalleryItem | null>(null)
  const [roomDataMode, setRoomDataMode] = useState<'live' | 'preview' | 'offline'>('preview')
  const [availability, setAvailability] = useState<PublicAvailability | null>(null)
  const [searching, setSearching] = useState(false)
  const [submittingEnquiry, setSubmittingEnquiry] = useState(false)
  const [preferredContactMethod, setPreferredContactMethod] = useState<'email' | 'phone'>('email')
  const [careerIntroductionOpen, setCareerIntroductionOpen] = useState(false)
  const [careerIntroductionError, setCareerIntroductionError] = useState('')
  const [roomSliderPaused, setRoomSliderPaused] = useState(false)
  const extraServicesCarouselRef = useRef<HTMLDivElement>(null)
  const roomGalleryCloseButtonRef = useRef<HTMLButtonElement>(null)
  const roomGalleryTriggerRef = useRef<HTMLButtonElement | null>(null)
  const roomDetailContentRef = useRef<HTMLElement>(null)
  const [activeRoomPhotoIndex, setActiveRoomPhotoIndex] = useState<number | null>(null)
  const [selectedRoomPhotoIndex, setSelectedRoomPhotoIndex] = useState(0)
  const [extraServicesPage, setExtraServicesPage] = useState(0)
  const [extraServicesPageCount, setExtraServicesPageCount] = useState(1)
  const [hotelProfile, setHotelProfile] = useState<{
    slug: string
    name: string
    address: string
    city: string
    country: string
    phone: string | null
    email: string | null
    website_url: string | null
    latitude: number | null
    longitude: number | null
  }>({
    slug: '',
    name: 'The Velvet House',
    address: '',
    city: '',
    country: '',
    phone: null,
    email: null,
    website_url: null,
    latitude: null,
    longitude: null,
  })
  const [locations, setLocations] = useState<HotelLocation[]>([])
  const [siteContentUnavailable, setSiteContentUnavailable] = useState(false)
  const [editorialPage, setEditorialPage] = useState<PublicEditorialPage | null>(null)
  const [faqCategory, setFaqCategory] = useState('All topics')
  const [faqSearch, setFaqSearch] = useState('')
  const [careerOpenings, setCareerOpenings] = useState<CareerOpening[]>([])
  const [editorialPageLoading, setEditorialPageLoading] = useState(false)
  const [editorialPageError, setEditorialPageError] = useState(false)
  const [pageRequestNonce, setPageRequestNonce] = useState(0)
  const pageTitles: Record<string, string> = {
    '/': 'The Velvet House | A quieter kind of luxury',
    '/about': 'About | The Velvet House',
    '/rooms': 'Rooms & Suites | The Velvet House',
    '/experience': 'The Experience | The Velvet House',
    '/restaurant': 'Restaurant & Bar | The Velvet House',
    '/spa': 'Spa & Wellness | The Velvet House',
    '/services': 'Hotel Services | The Velvet House',
    '/facilities': 'Hotel Facilities | The Velvet House',
    '/careers': 'Careers | The Velvet House',
    '/faqs': 'Frequently Asked Questions | The Velvet House',
    '/gallery': 'Gallery | The Velvet House',
    '/testimonials': 'Guest Stories | The Velvet House',
    '/news': 'Journal | The Velvet House',
    '/location': 'Location | The Velvet House',
    '/booking': 'Plan Your Stay | The Velvet House',
    '/contact': 'Contact | The Velvet House',
    '/enquiry': 'Guest Enquiry | The Velvet House',
    '/room-enquiry': 'Room Enquiry | The Velvet House',
    '/privacy': 'Privacy | The Velvet House',
  }
  const requestedPropertySlug = new URLSearchParams(searchString).get('property') || ''
  const selectedPropertySlug = requestedPropertySlug || hotelProfile.slug
  const hotelLocationLabel = [hotelProfile.city, hotelProfile.country].filter(Boolean).join(', ')

  function publicApiUrl(path: string) {
    const url = new URL(path, window.location.origin)
    if (requestedPropertySlug) url.searchParams.set('property', requestedPropertySlug)
    return `${url.pathname}${url.search}`
  }

  useEffect(() => {
    const carousel = extraServicesCarouselRef.current
    if (pathname !== '/rooms' || !carousel) return

    const updatePageCount = () => {
      const firstCard = carousel.firstElementChild
      if (!(firstCard instanceof HTMLElement)) return
      const gap = Number.parseFloat(window.getComputedStyle(carousel).columnGap) || 0
      const visibleCards = Math.max(1, Math.round(carousel.clientWidth / (firstCard.getBoundingClientRect().width + gap)))
      const pageCount = Math.max(1, Math.ceil(carousel.children.length / visibleCards))
      setExtraServicesPageCount(pageCount)
      setExtraServicesPage((currentPage) => Math.min(currentPage, pageCount - 1))
    }

    updatePageCount()
    const resizeObserver = new ResizeObserver(updatePageCount)
    resizeObserver.observe(carousel)
    return () => resizeObserver.disconnect()
  }, [pathname])

  useEffect(() => {
    function handlePopState() {
      setPathname(window.location.pathname.replace(/\/$/, '') || '/')
      setSearchString(window.location.search)
      setMobileMenuOpen(false)
    }
    window.addEventListener('popstate', handlePopState)
    return () => window.removeEventListener('popstate', handlePopState)
  }, [])

  useEffect(() => {
    try {
      window.localStorage.setItem('velvet-compass-theme', theme)
    } catch {
      // Keep the selected theme for this visit when browser storage is unavailable.
    }
  }, [theme])

  useEffect(() => {
    let active = true
    fetch(publicApiUrl('/api/public/site-content'))
      .then(async (response) => {
        if (!response.ok) throw new Error('Public hotel profile is unavailable.')
        return response.json() as Promise<{ hotel?: HotelLocation; locations?: HotelLocation[] }>
      })
      .then((result) => {
        if (!active) return
        if (Array.isArray(result.locations)) setLocations(result.locations)
        if (result.hotel) {
          setHotelProfile({
            ...result.hotel,
            name: result.hotel.name || 'The Velvet House',
            city: result.hotel.city || '',
            country: result.hotel.country || '',
          })
        } else if (result.locations && result.locations.length > 1) {
          setHotelProfile({
            slug: '',
            name: 'Choose a hotel location',
            address: '',
            city: '',
            country: '',
            phone: null,
            email: null,
            website_url: null,
            latitude: null,
            longitude: null,
          })
        }
      })
      .catch(() => {
        if (active) setSiteContentUnavailable(true)
      })
    fetch(publicApiUrl('/api/public/rooms'))
      .then(async (response) => {
        if (!response.ok) throw new Error('Public room data is unavailable.')
        return response.json() as Promise<{ mode: 'live' | 'preview'; rooms: PublicRoom[] }>
      })
      .then((result) => {
        if (!active || !Array.isArray(result.rooms)) return
        setRooms(result.rooms)
        setRoomDataMode(result.mode)
      })
      .catch(() => {
        if (active) setRoomDataMode('offline')
      })
    return () => { active = false }
  }, [requestedPropertySlug])

  useEffect(() => {
    const slug = pathname.slice(1)
    if (!['services', 'facilities', 'careers', 'faqs'].includes(slug)) {
      setEditorialPage(null)
      setEditorialPageError(false)
      return
    }
    if (slug === 'faqs') {
      setFaqCategory('All topics')
      setFaqSearch('')
    }
    let active = true
    setEditorialPage(null)
    setEditorialPageError(false)
    setEditorialPageLoading(true)
    fetch(publicApiUrl(`/api/public/${slug}`))
      .then(async (response) => {
        if (!response.ok) throw new Error('Public page content is unavailable.')
        return response.json() as Promise<{ page?: PublicEditorialPage; openings?: CareerOpening[] }>
      })
      .then((result) => {
        if (!active) return
        if (!result.page) throw new Error('The API returned no page content.')
        if (slug === 'services') {
          const features = previewServicePage.features.map((defaultFeature, index) => {
            const savedFeature = result.page?.features?.find((feature) => isServicePageFeature(feature) && feature.title === defaultFeature.title)
            return isServicePageFeature(savedFeature)
              ? {
                ...defaultFeature,
                description: savedFeature.description,
                image: savedFeature.image === legacyServiceFeatureImages[index] ? defaultFeature.image : savedFeature.image,
              }
              : defaultFeature
          })
          setEditorialPage({
            ...result.page,
            slug: 'services',
            heroImage: result.page.heroImage || previewServicePage.heroImage,
            features,
            sections: result.page.sections ?? [],
            cards: result.page.cards ?? [],
          })
          return
        }
        if (slug === 'facilities') {
          setEditorialPage({
            ...result.page,
            cards: result.page.cards && result.page.cards.length >= previewFacilityCards.length
              ? result.page.cards
              : previewFacilityCards,
            sections: result.page.sections ?? [],
          })
          return
        }
        setEditorialPage(slug === 'careers'
          ? { ...result.page, openings: result.openings ?? [] }
          : result.page)
        if (slug === 'careers') setCareerOpenings(result.openings ?? [])
      })
      .catch(() => {
        if (active) setEditorialPageError(true)
      })
      .finally(() => {
        if (active) setEditorialPageLoading(false)
      })
    return () => { active = false }
  }, [pathname, pageRequestNonce, requestedPropertySlug])

  useEffect(() => {
    if (!selectedGalleryItem) return
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') setSelectedGalleryItem(null)
    }
    window.addEventListener('keydown', closeOnEscape)
    return () => window.removeEventListener('keydown', closeOnEscape)
  }, [selectedGalleryItem])

  useEffect(() => {
    if (!careerIntroductionOpen) return
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === 'Escape' && !submittingEnquiry) setCareerIntroductionOpen(false)
    }
    window.addEventListener('keydown', closeOnEscape)
    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', closeOnEscape)
    }
  }, [careerIntroductionOpen, submittingEnquiry])

  useEffect(() => {
    if (pathname !== '/restaurant') {
      setRestaurantProfileError('')
      setRestaurantProfileLoading(false)
      return
    }
    let active = true
    setRestaurantProfile(previewRestaurantProfile)
    setActiveRestaurantPhotoIndex(0)
    setRestaurantProfileError('')
    setRestaurantProfileLoading(true)
    fetch(publicApiUrl('/api/public/restaurant'))
      .then(async (response) => {
        if (!response.ok) throw new Error('Restaurant & Bar information is temporarily unavailable.')
        return response.json() as Promise<{ profile?: RestaurantProfile }>
      })
      .then((result) => {
        if (!active) return
        if (!result.profile) throw new Error('The restaurant profile is missing from the hotel API response.')
        setRestaurantProfile(result.profile)
        setActiveRestaurantPhotoIndex(0)
      })
      .catch((loadError: unknown) => {
        if (active) {
          setRestaurantProfile(previewRestaurantProfile)
          setRestaurantProfileError(loadError instanceof Error ? loadError.message : 'Restaurant & Bar information could not be loaded.')
        }
      })
      .finally(() => {
        if (active) setRestaurantProfileLoading(false)
      })
    return () => { active = false }
  }, [pathname, pageRequestNonce, requestedPropertySlug])

  useEffect(() => {
    const photoCount = restaurantProfile.imagePaths.length || 3
    if (pathname !== '/restaurant' || photoCount < 2 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const timer = window.setInterval(() => {
      setActiveRestaurantPhotoIndex((index) => (index + 1) % photoCount)
    }, 6000)
    return () => window.clearInterval(timer)
  }, [pathname, restaurantProfile.imagePaths.length])

  useEffect(() => {
    if (pathname !== '/spa') {
      setSpaProfileError('')
      setSpaProfileLoading(false)
      return
    }
    let active = true
    setSpaProfile(previewSpaProfile)
    setActiveSpaPhotoIndex(0)
    setSpaProfileError('')
    setSpaProfileLoading(true)
    fetch(publicApiUrl('/api/public/spa'))
      .then(async (response) => {
        if (!response.ok) throw new Error('Spa & Wellness information is temporarily unavailable.')
        return response.json() as Promise<{ profile?: SpaProfile }>
      })
      .then((result) => {
        if (!active) return
        if (!result.profile) throw new Error('The Spa & Wellness profile is missing from the hotel API response.')
        setSpaProfile(result.profile)
      })
      .catch((loadError: unknown) => {
        if (active) {
          setSpaProfile(previewSpaProfile)
          setSpaProfileError(loadError instanceof Error ? loadError.message : 'Spa & Wellness information could not be loaded.')
        }
      })
      .finally(() => {
        if (active) setSpaProfileLoading(false)
      })
    return () => { active = false }
  }, [pathname, pageRequestNonce, requestedPropertySlug])

  useEffect(() => {
    if (pathname !== '/gallery') {
      setGalleryLoading(false)
      setGalleryError('')
      setSelectedGalleryItem(null)
      return
    }
    let active = true
    setGalleryLoading(true)
    setGalleryError('')
    fetch(publicApiUrl('/api/public/gallery'))
      .then(async (response) => {
        const result = await response.json() as { mode?: 'live' | 'preview'; items?: GalleryItem[]; error?: string; hint?: string }
        if (!response.ok) throw new Error([result.error || `Hotel gallery request failed (${response.status}).`, result.hint].filter(Boolean).join(' '))
        return result
      })
      .then((result) => {
        if (!active) return
        if (!Array.isArray(result.items)) throw new Error('The gallery service returned an invalid response.')
        setGalleryItems(result.items)
        setGalleryMode(result.mode === 'live' ? 'live' : 'preview')
      })
      .catch((error: unknown) => {
        if (active) setGalleryError(error instanceof Error ? error.message : 'Hotel gallery could not be loaded.')
      })
      .finally(() => {
        if (active) setGalleryLoading(false)
      })
    return () => { active = false }
  }, [pathname, pageRequestNonce, requestedPropertySlug])

  useEffect(() => {
    const photoCount = spaProfile.imagePaths.length || 3
    if (pathname !== '/spa' || photoCount < 2 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const timer = window.setInterval(() => {
      setActiveSpaPhotoIndex((index) => (index + 1) % photoCount)
    }, 6000)
    return () => window.clearInterval(timer)
  }, [pathname, spaProfile.imagePaths.length])

  useEffect(() => {
    document.title = pathname.startsWith('/news/')
      ? 'The Journal | The Velvet House'
      : pageTitles[pathname] ?? 'Rooms & Suites | The Velvet House'
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [pathname])

  function navigate(path: string) {
    const [nextPath, search = ''] = path.split('?')
    const normalizedPath = nextPath.replace(/\/$/, '') || '/'
    const params = new URLSearchParams(search)
    const currentProperty = new URLSearchParams(searchString).get('property')
    if (currentProperty && !params.has('property')) params.set('property', currentProperty)
    const nextSearch = params.toString()
    window.history.pushState(null, '', `${normalizedPath}${nextSearch ? `?${nextSearch}` : ''}`)
    setPathname(normalizedPath)
    setSearchString(nextSearch ? `?${nextSearch}` : '')
    setMobileMenuOpen(false)
  }

  function selectProperty(slug: string) {
    const params = new URLSearchParams(searchString)
    if (slug) params.set('property', slug)
    else params.delete('property')
    const query = params.toString()
    navigate(`${pathname}${query ? `?${query}` : ''}`)
  }

  function toggleTheme() {
    setTheme((currentTheme) => currentTheme === 'day' ? 'night' : 'day')
  }

  function scrollExtraServicesTo(page: number) {
    const carousel = extraServicesCarouselRef.current
    if (!carousel) return
    const nextPage = Math.max(0, Math.min(page, extraServicesPageCount - 1))
    carousel.scrollTo({ left: nextPage * carousel.clientWidth, behavior: 'smooth' })
    setExtraServicesPage(nextPage)
  }

  function updateExtraServicesPage(event: UIEvent<HTMLDivElement>) {
    const carousel = event.currentTarget
    const maxScroll = carousel.scrollWidth - carousel.clientWidth
    const page = maxScroll > 0
      ? Math.round((carousel.scrollLeft / maxScroll) * (extraServicesPageCount - 1))
      : 0
    setExtraServicesPage(Math.max(0, Math.min(page, extraServicesPageCount - 1)))
  }

  function handleRouteLink(event: MouseEvent<HTMLAnchorElement>) {
    const { href } = event.currentTarget
    const url = new URL(href)
    if (url.origin !== window.location.origin) return
    event.preventDefault()
    const dropdown = event.currentTarget.closest('details')
    if (dropdown instanceof HTMLDetailsElement) dropdown.open = false
    setPagesDropdownOpen(false)
    navigate(`${url.pathname}${url.search}`)
  }

  function routeLink(path: string, label: ReactNode, className?: string) {
    return <a className={className} href={path} onClick={handleRouteLink} aria-current={pathname === path ? 'page' : undefined}>{label}</a>
  }

  async function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const formData = new FormData(event.currentTarget)
    const arrival = String(formData.get('arrival'))
    const departure = String(formData.get('departure'))
    if (!arrival || !departure || departure <= arrival) {
      setActionRequest({ title: 'Choose valid stay dates', detail: 'Your departure date must be after your arrival date.', nextStep: 'Update the dates and search again.' })
      return
    }
    const params = new URLSearchParams({
      arrival,
      departure,
      adults: String(formData.get('adults')),
      children: String(formData.get('children')),
      rooms: String(formData.get('rooms')),
      guests: String(Number(formData.get('adults')) + Number(formData.get('children'))),
    })
    setSearching(true)
    try {
      const response = await fetch(publicApiUrl(`/api/public/availability?${new URLSearchParams({
        checkIn: arrival,
        checkOut: departure,
        adults: String(formData.get('adults')),
        children: String(formData.get('children')),
        rooms: String(formData.get('rooms')),
      })}`))
      const result = await response.json() as { mode?: 'live' | 'preview'; liveAvailability?: boolean; rooms?: PublicAvailability['rooms']; error?: string }
      if (!response.ok) throw new Error(result.error || 'Availability could not be checked.')
      setAvailability({
        mode: result.mode ?? 'preview',
        liveAvailability: result.liveAvailability ?? false,
        rooms: result.rooms ?? [],
      })
    } catch {
      setAvailability({ mode: 'offline', liveAvailability: false, rooms: [] })
    } finally {
      setSearching(false)
    }
    navigate(`/rooms?${params.toString()}`)
  }

  async function submitCareerCandidate(formData: FormData, openingId: string | null) {
    const resume = formData.get('resume')
    if (!(resume instanceof File) || resume.size === 0) throw new Error('Attach your résumé as a PDF before submitting.')
    const coverLetterDocument = formData.get('coverLetterDocument')
    const supportingDocuments = formData.getAll('supportingDocuments').filter((file): file is File => file instanceof File && file.size > 0)
    const uploadedFiles = [
      resume,
      ...(coverLetterDocument instanceof File && coverLetterDocument.size > 0 ? [coverLetterDocument] : []),
      ...supportingDocuments,
    ]
    if (supportingDocuments.length > 3) throw new Error('Attach no more than three supporting documents or certificates.')
    if (uploadedFiles.some((file) => file.size > 5 * 1024 * 1024)) throw new Error('Each career document must be 5 MB or smaller.')
    if (uploadedFiles.some((file) => file.type !== 'application/pdf' || !file.name.toLowerCase().endsWith('.pdf'))) throw new Error('Career documents must be PDF files.')
    if (uploadedFiles.reduce((total, file) => total + file.size, 0) > 20 * 1024 * 1024) throw new Error('Career documents must total 20 MB or less.')
    const skills = String(formData.get('skills') ?? '').split(',').map((skill) => skill.trim()).filter(Boolean)
    const payload = {
      openingId,
      name: String(formData.get('name') ?? ''),
      email: String(formData.get('email') ?? ''),
      phone: String(formData.get('phone') ?? ''),
      location: String(formData.get('location') ?? ''),
      desiredRole: String(formData.get('desiredRole') ?? ''),
      yearsExperience: Number(formData.get('yearsExperience') ?? 0),
      education: String(formData.get('education') ?? ''),
      skills,
      experienceSummary: String(formData.get('experienceSummary') ?? ''),
      coverLetter: String(formData.get('coverLetter') ?? ''),
      availabilityDate: String(formData.get('availabilityDate') ?? ''),
      consent: formData.get('careerDataConsent') === 'on',
    }
    const submission = new FormData()
    submission.append('resume', resume, resume.name)
    if (coverLetterDocument instanceof File && coverLetterDocument.size > 0) submission.append('coverLetterDocument', coverLetterDocument, coverLetterDocument.name)
    supportingDocuments.forEach((file) => submission.append('supportingDocuments', file, file.name))
    const response = await fetch(publicApiUrl('/api/public/career-applications'), {
      method: 'POST',
      headers: {
        'X-Career-Submission': JSON.stringify(payload),
      },
      body: submission,
    })
    const result = await response.json() as { applicationId?: string; notification?: 'sent' | 'failed'; estimatedResponseTime?: string; error?: string }
    if (!response.ok) throw new Error(result.error || 'Your career submission could not be sent.')
    return result
  }

  async function submitCareerIntroduction(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submittingEnquiry) return
    const form = event.currentTarget
    setSubmittingEnquiry(true)
    setCareerIntroductionError('')
    try {
      const result = await submitCareerCandidate(new FormData(form), null)
      const responseTime = result.estimatedResponseTime || '5–7 business days'
      setActionRequest({
        title: 'Introduction received',
        detail: `Your introduction and documents are securely in the private HR and General Manager talent pool. The People & Culture team usually reviews submissions within ${responseTime}.${result.notification === 'sent' ? ' An acknowledgement email has been sent to your address.' : ' We could not deliver the acknowledgement email, so please keep this on-screen confirmation.'}`,
        nextStep: result.applicationId ? `Profile reference: ${result.applicationId}` : 'Only shortlisted candidates may receive a further response.',
      })
      form.reset()
      setCareerIntroductionOpen(false)
    } catch (error) {
      setCareerIntroductionError(error instanceof Error ? error.message : 'The career service could not save your introduction.')
    } finally {
      setSubmittingEnquiry(false)
    }
  }

  async function submitEnquiry(event: FormEvent<HTMLFormElement>, type: 'booking' | 'contact') {
    event.preventDefault()
    if (submittingEnquiry) return
    const form = event.currentTarget
    const formData = new FormData(form)
    const checkIn = String(formData.get('checkIn') ?? '')
    const checkOut = String(formData.get('checkOut') ?? '')
    if (type === 'booking' && (!checkIn || !checkOut || checkOut <= checkIn)) {
      setActionRequest({ title: 'Choose valid stay dates', detail: 'Your departure date must be after your arrival date.', nextStep: 'Update the dates and try again.' })
      return
    }
    const message = String(formData.get('message') ?? '').trim()
    const enquiryCategory = String(formData.get('enquiryCategory') ?? (formData.get('roomSlug') ? 'room' : 'general'))
    const careerOpeningId = String(formData.get('openingId') ?? '')
    const contextualDetails = Array.from(form.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>('[data-enquiry-detail]'))
      .map((field) => {
        const value = field instanceof HTMLSelectElement ? field.selectedOptions[0]?.textContent ?? '' : field.value
        return value.trim() ? `${field.dataset.enquiryLabel || field.name}: ${value.trim()}` : ''
      })
      .filter(Boolean)
    const contextualMessage = [
      ...contextualDetails,
      ...(message ? [`Guest message: ${message}`] : []),
    ].join('\n')
    setSubmittingEnquiry(true)
    try {
      if (type === 'contact' && enquiryCategory === 'careers' && careerOpeningId) {
        const applicationResult = await submitCareerCandidate(formData, careerOpeningId)
        const responseTime = applicationResult.estimatedResponseTime || '5–7 business days'
        setActionRequest({
          title: 'Application received',
          detail: `Your application and documents are securely in the private HR and General Manager review queue. The People & Culture team usually reviews submissions within ${responseTime}.${applicationResult.notification === 'sent' ? ' An acknowledgement email has been sent to your address.' : ' We could not deliver the acknowledgement email, so please keep this on-screen confirmation.'}`,
          nextStep: applicationResult.applicationId ? `Application reference: ${applicationResult.applicationId}` : 'Only shortlisted candidates may receive a further response.',
        })
        form.reset()
        return
      }
      const response = await fetch(publicApiUrl('/api/public/enquiries'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type,
          enquiryCategory,
          name: String(formData.get('name') ?? ''),
          email: String(formData.get('email') ?? ''),
          phone: String(formData.get('phone') ?? ''),
          subject: String(formData.get('subject') ?? ''),
          bookingReference: String(formData.get('bookingReference') ?? ''),
          preferredContactMethod: formData.has('preferredContactMethod') ? String(formData.get('preferredContactMethod')) : undefined,
          roomSlug: String(formData.get('roomSlug') ?? ''),
          roomName: String((form.querySelector('[name="roomSlug"]') as HTMLSelectElement | null)?.selectedOptions[0]?.textContent ?? ''),
          checkIn,
          checkOut,
          adults: Number(formData.get('adults') ?? formData.get('guests') ?? 1),
          children: Number(formData.get('children') ?? 0),
          rooms: Number(formData.get('rooms') ?? 1),
          message: type === 'booking'
            ? message || 'No special requests'
            : formData.get('roomSlug')
              ? `Topic: ${String(formData.get('enquiryTopic') ?? 'Room enquiry')}\n\n${message}`
              : contextualMessage || message,
          identityDocumentType: String(formData.get('identityDocumentType') ?? ''),
          identityDocumentNumber: String(formData.get('identityDocumentNumber') ?? ''),
          identityDocumentCountry: String(formData.get('identityDocumentCountry') ?? ''),
          identityDocumentExpiry: String(formData.get('identityDocumentExpiry') ?? ''),
          nextOfKinName: String(formData.get('nextOfKinName') ?? ''),
          nextOfKinRelationship: String(formData.get('nextOfKinRelationship') ?? ''),
          nextOfKinPhone: String(formData.get('nextOfKinPhone') ?? ''),
          nextOfKinEmail: String(formData.get('nextOfKinEmail') ?? ''),
          guestNationality: String(formData.get('guestNationality') ?? '').toUpperCase(),
          preferredLanguage: String(formData.get('preferredLanguage') ?? '').trim(),
          arrivalTime: String(formData.get('arrivalTime') ?? ''),
          accessibilityNeeds: String(formData.get('accessibilityNeeds') ?? '').trim(),
          dietaryRequirements: String(formData.get('dietaryRequirements') ?? '').trim(),
          guestDataConsent: formData.get('guestDataConsent') === 'on',
          guestAddress: {
            line1: String(formData.get('guest_address_line1') ?? ''),
            line2: String(formData.get('guest_address_line2') ?? ''),
            city: String(formData.get('guest_address_city') ?? ''),
            region: String(formData.get('guest_address_region') ?? ''),
            postalCode: String(formData.get('guest_address_postal_code') ?? ''),
            country: String(formData.get('guest_address_country') ?? '').toUpperCase(),
          },
          nextOfKinAddress: {
            line1: String(formData.get('next_of_kin_address_line1') ?? ''),
            line2: String(formData.get('next_of_kin_address_line2') ?? ''),
            city: String(formData.get('next_of_kin_address_city') ?? ''),
            region: String(formData.get('next_of_kin_address_region') ?? ''),
            postalCode: String(formData.get('next_of_kin_address_postal_code') ?? ''),
            country: String(formData.get('next_of_kin_address_country') ?? '').toUpperCase(),
          },
        }),
      })
      const result = await response.json() as { received?: boolean; enquiryId?: string; notificationStatus?: 'sent' | 'failed' | 'unknown'; acknowledgementStatus?: 'sent' | 'failed' | 'unknown'; error?: string }
      if (!response.ok) throw new Error(result.error || 'The hotel could not receive your enquiry.')
      const isRoomEnquiry = type === 'contact' && Boolean(String(formData.get('roomSlug') ?? ''))
      const enquiryReceiptTitles: Record<string, string> = {
        general: 'General hotel enquiry received',
        room: 'Reservations & rooms enquiry received',
        restaurant: 'Restaurant & dining enquiry received',
        housekeeping: 'Housekeeping enquiry received',
        facilities: 'Facilities & maintenance enquiry received',
        services: 'Hotel services enquiry received',
        careers: 'People & Culture enquiry received',
        spa: 'Spa Center enquiry received',
        fitness: 'Fitness & Movement enquiry received',
        wellness: 'Wellness Experiences enquiry received',
        pool: 'Health Club & Pool enquiry received',
        beauty: 'Beauty Treatments enquiry received',
      }
      const acknowledgementMessage = result.acknowledgementStatus === 'sent'
        ? ' An acknowledgement email has been sent to your address.'
        : result.acknowledgementStatus === 'failed'
          ? ' We could not deliver the acknowledgement email, so please keep this on-screen confirmation.'
          : ' Acknowledgement email delivery could not be confirmed, so please keep this on-screen confirmation.'
      const staffDeliveryMessage = result.notificationStatus === 'sent'
        ? 'Your enquiry was routed to the appropriate hotel team.'
        : result.notificationStatus === 'failed'
          ? 'Your enquiry was saved, but the appropriate hotel team could not be notified automatically. Please contact the hotel directly to ensure a timely response.'
          : 'Your enquiry was saved, but delivery to the appropriate hotel team could not be confirmed. Please contact the hotel directly to ensure a timely response.'
      setActionRequest({
        title: type === 'booking' ? 'Enquiry received' : isRoomEnquiry ? 'Room enquiry received' : enquiryReceiptTitles[enquiryCategory] || 'Message received',
        detail: type === 'booking'
          ? `${staffDeliveryMessage} This is a request only; your stay is not confirmed until the hotel responds.${acknowledgementMessage}`
          : `${staffDeliveryMessage}${acknowledgementMessage}`,
        nextStep: result.enquiryId ? `Reference: ${result.enquiryId}` : 'The hotel team will follow up using the email address you provided.',
      })
      form.reset()
      setPreferredContactMethod('email')
    } catch (error) {
      setActionRequest({
        title: enquiryCategory === 'careers' && careerOpeningId ? 'Application could not be submitted' : 'Enquiry could not be sent',
        detail: error instanceof Error ? error.message : 'The hotel enquiry service is currently unavailable. No message or booking request was saved.',
        nextStep: 'Please try again later or contact the hotel directly.',
      })
    } finally {
      setSubmittingEnquiry(false)
    }
  }

  const searchParams = new URLSearchParams(searchString)
  const enquiryTopics = {
    general: { title: 'A question for our team.', eyebrow: 'THE VELVET HOUSE · GUEST ENQUIRY', description: 'Tell us how we can help and we’ll direct your message to the right hotel team.', submit: 'Send hotel enquiry' },
    restaurant: { title: 'A table worth looking forward to.', eyebrow: 'RESTAURANT · DINING ENQUIRY', description: 'Ask about restaurant reservations, menus, dietary needs, or a special occasion.', submit: 'Send restaurant enquiry' },
    bar: { title: 'Make an evening of it.', eyebrow: 'THE BAR · DINING ENQUIRY', description: 'Ask about bar reservations, drinks, opening hours, or an occasion.', submit: 'Send bar enquiry' },
    spa: { title: 'A restorative spa visit.', eyebrow: 'SPA & WELLNESS · SPA CENTER', description: 'Share the treatment and appointment details you have in mind. The Spa team will confirm its current services and availability.', submit: 'Send Spa Center enquiry' },
    beauty: { title: 'A little time for yourself.', eyebrow: 'SPA & WELLNESS · BEAUTY TREATMENTS', description: 'Tell the Beauty team which service you’re considering and when you hope to visit. They’ll confirm what is currently available.', submit: 'Send Beauty Treatments enquiry' },
    fitness: { title: 'Make your time to move count.', eyebrow: 'SPA & WELLNESS · FITNESS & MOVEMENT', description: 'Ask about facility access, equipment, or how to plan your visit to Fitness & Movement.', submit: 'Send Fitness & Movement enquiry' },
    wellness: { title: 'Find the experience that feels right.', eyebrow: 'SPA & WELLNESS · WELLNESS EXPERIENCES', description: 'Share the kind of wellness experience you’re exploring. The team will confirm what is currently offered.', submit: 'Send Wellness Experiences enquiry' },
    pool: { title: 'Plan a refreshing visit.', eyebrow: 'SPA & WELLNESS · HEALTH CLUB & POOL', description: 'Ask about pool and health club access so the team can confirm current arrangements before you arrive.', submit: 'Send Health Club & Pool enquiry' },
    services: { title: 'A stay, made easier.', eyebrow: 'GUEST SERVICES · HOTEL SERVICES ENQUIRY', description: 'Tell us what would help with your arrival or stay so we can direct your request appropriately.', submit: 'Send services enquiry' },
    concierge: { title: 'A little local knowledge.', eyebrow: 'GUEST SERVICES · CONCIERGE', description: 'Tell our Guest Services team what you are planning. They can share local guidance and confirm which arrangements are available.', submit: 'Send concierge enquiry' },
    transfers: { title: 'Make the journey simpler.', eyebrow: 'GUEST SERVICES · AIRPORT TRANSFERS', description: 'Share your arrival details and ask the team whether an airport transfer can be arranged. Availability and pricing are confirmed by the hotel.', submit: 'Send transfer enquiry' },
    housekeeping: { title: 'We’re here to make you comfortable.', eyebrow: 'HOUSEKEEPING · IN-ROOM CARE', description: 'Tell the Housekeeping team what would make your room more comfortable. The team will confirm timing and availability.', submit: 'Send housekeeping request' },
    room_service: { title: 'A meal, brought to your room.', eyebrow: 'RESTAURANT & BAR · IN-ROOM DINING', description: 'Ask the Restaurant & Bar team about current in-room dining options and service times. Availability and any applicable charges are confirmed before ordering.', submit: 'Send in-room dining enquiry' },
    facilities: { title: 'Ask about our facilities.', eyebrow: 'THE VELVET HOUSE · FACILITIES ENQUIRY', description: 'Ask about access, availability, or practical details for a hotel facility.', submit: 'Send facilities enquiry' },
    careers: { title: 'Your next chapter.', eyebrow: 'PEOPLE & CULTURE · CAREERS ENQUIRY', description: 'Share the role or opportunity you’re interested in. Please do not include sensitive personal information.', submit: 'Send careers enquiry' },
    faqs: { title: 'Let’s find an answer.', eyebrow: 'GUEST SERVICES · HOTEL QUESTION', description: 'Share the question you still have and our team will follow up.', submit: 'Send your question' },
    location: { title: 'Plan your arrival.', eyebrow: 'GUEST SERVICES · LOCATION ENQUIRY', description: 'Ask about directions, transport, or arrival arrangements.', submit: 'Send arrival enquiry' },
  } as const
  const requestedEnquiryTopic = searchParams.get('topic') ?? 'general'
  const isCareerApplication = requestedEnquiryTopic === 'careers' && Boolean(searchParams.get('openingId'))
  const enquiryConfig = requestedEnquiryTopic in enquiryTopics
    ? enquiryTopics[requestedEnquiryTopic as keyof typeof enquiryTopics]
    : enquiryTopics.general
  const editorialEnquiryTopic = pathname === '/careers' ? 'careers' : pathname === '/facilities' ? 'facilities' : pathname === '/services' ? 'services' : pathname === '/faqs' ? 'faqs' : 'general'
  const allFaqCategories = editorialPage?.faqCategories ?? []
  const normalizedFaqSearch = faqSearch.trim().toLowerCase()
  const visibleFaqCategories = allFaqCategories
    .filter((category) => faqCategory === 'All topics' || category.title === faqCategory)
    .map((category) => ({
      ...category,
      items: category.items.filter((item) => !normalizedFaqSearch
        || `${item.question} ${item.answer}`.toLowerCase().includes(normalizedFaqSearch)),
    }))
    .filter((category) => category.items.length > 0)
  const visibleFaqCount = visibleFaqCategories.reduce((total, category) => total + category.items.length, 0)
  const requestedArrival = searchParams.get('arrival') ?? ''
  const arrival = isValidDateInput(requestedArrival) && requestedArrival >= dateInputValue()
    ? requestedArrival
    : dateInputValue(1)
  const requestedDeparture = searchParams.get('departure') ?? ''
  const departure = isValidDateInput(requestedDeparture) && requestedDeparture > arrival
    ? requestedDeparture
    : dateInputValue(4) > arrival ? dateInputValue(4) : nextDateInputValue(arrival)
  const requestedAdults = Number(searchParams.get('adults') ?? searchParams.get('guests') ?? 2)
  const adultCount = String(Number.isInteger(requestedAdults) && requestedAdults >= 1 && requestedAdults <= 10 ? requestedAdults : 2)
  const requestedChildren = Number(searchParams.get('children') ?? 0)
  const childCount = String(Number.isInteger(requestedChildren) && requestedChildren >= 0 && requestedChildren <= 5 ? requestedChildren : 0)
  const requestedRooms = Number(searchParams.get('rooms') ?? 1)
  const roomCount = String(Number.isInteger(requestedRooms) && requestedRooms >= 1 && requestedRooms <= 5 ? requestedRooms : 1)
  const partySummary = `${adultCount} ${Number(adultCount) === 1 ? 'adult' : 'adults'}, ${childCount} ${Number(childCount) === 1 ? 'child' : 'children'} · ${roomCount} ${Number(roomCount) === 1 ? 'room' : 'rooms'}`
  const roomSlug = pathname.startsWith('/rooms/') ? pathname.slice('/rooms/'.length) : ''
  const isRoomPreview = roomDataMode !== 'live' || rooms.length === 0
  const roomCatalog = isRoomPreview ? previewPublicRooms : rooms
  const selectedRoom = roomCatalog.find((room) => room.slug === roomSlug)
  const selectedRoomGallery = selectedRoom
    ? roomPhotoGalleries[selectedRoom.slug] ?? fallbackRoomGallery
    : []
  const restaurantPhotos = restaurantProfile.published && restaurantProfile.imagePaths.length
    ? restaurantProfile.imagePaths
    : ['/images/rooms/service-breakfast.jpg', '/images/rooms/service-refreshments.jpg', '/images/rooms/terrace-suite.jpg']
  const spaPhotos = spaProfile.published && spaProfile.imagePaths.length
    ? spaProfile.imagePaths
    : [
      'https://images.unsplash.com/photo-1540555700478-4be289fbecef?auto=format&fit=crop&w=1800&q=85',
      'https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b?auto=format&fit=crop&w=1400&q=85',
      'https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=1400&q=85',
    ]
  const activeRoomPhoto = activeRoomPhotoIndex === null ? null : selectedRoomGallery[activeRoomPhotoIndex]
  const requestedEnquiryRoomSlug = pathname === '/room-enquiry' ? searchParams.get('room') ?? '' : ''
  const selectedEnquiryRoom = roomCatalog.find((room) => room.slug === requestedEnquiryRoomSlug)
  const displayedRooms = !isRoomPreview && availability?.mode === 'live' && availability.liveAvailability
    ? roomCatalog.filter((room) => availability.rooms.some((result) => result.slug === room.slug && result.available))
    : roomCatalog

  useEffect(() => {
    if (selectedRoom) document.title = `${selectedRoom.name} | The Velvet House`
  }, [selectedRoom?.name])

  useEffect(() => {
    setActiveRoomPhotoIndex(null)
    setSelectedRoomPhotoIndex(0)
    setRoomSliderPaused(false)
  }, [roomSlug])

  useEffect(() => {
    if (activeRoomPhotoIndex === null) return
    if (!document.activeElement?.closest('.room-gallery-dialog')) roomGalleryCloseButtonRef.current?.focus()

    function handleGalleryKeys(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        closeRoomGallery()
      } else if (event.key === 'ArrowLeft') {
        moveRoomPhoto(-1)
      } else if (event.key === 'ArrowRight') {
        moveRoomPhoto(1)
      }
    }

    window.addEventListener('keydown', handleGalleryKeys)
    return () => window.removeEventListener('keydown', handleGalleryKeys)
  }, [activeRoomPhotoIndex, selectedRoomGallery.length, selectedRoomPhotoIndex])

  useEffect(() => {
    if (!selectedRoom || roomSliderPaused || activeRoomPhotoIndex !== null || selectedRoomGallery.length < 2) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const timer = window.setInterval(() => {
      setSelectedRoomPhotoIndex((index) => (index + 1) % selectedRoomGallery.length)
    }, 5000)
    return () => window.clearInterval(timer)
  }, [selectedRoom, roomSliderPaused, activeRoomPhotoIndex, selectedRoomGallery.length])

  function closeRoomGallery() {
    setActiveRoomPhotoIndex(null)
    roomGalleryTriggerRef.current?.focus()
  }

  function showRoomPhoto(index: number) {
    setSelectedRoomPhotoIndex(index)
    setActiveRoomPhotoIndex(index)
  }

  function moveRoomPhoto(direction: -1 | 1) {
    const index = (selectedRoomPhotoIndex + direction + selectedRoomGallery.length) % selectedRoomGallery.length
    setSelectedRoomPhotoIndex(index)
    setActiveRoomPhotoIndex(index)
  }

  return <div className="public-site" data-theme={theme}>
    <div className="hotel-utility-bar"><span>{hotelProfile.name.toUpperCase()}{hotelLocationLabel && <> <i /> {hotelLocationLabel.toUpperCase()}</>}</span><span>A quieter kind of luxury <i /> Thoughtful stays, beautifully run</span>{siteContentUnavailable && <span className="hotel-api-warning">Hotel profile unavailable · preview details shown</span>}</div>
    <header className="public-header">
      <a className="public-brand" href="/" onClick={handleRouteLink} aria-label="The Velvet House home">
        <img src={theme === 'night' ? '/brand/velvet-compass-dark.svg' : '/brand/velvet-compass-light.svg'} alt="Velvet Compass" />
      </a>
      <nav className="public-primary-nav" aria-label="Main navigation">
        {routeLink('/about', 'About')}{routeLink('/rooms', 'Rooms & Suites')}{routeLink('/restaurant', 'Restaurant & Bar')}{routeLink('/spa', 'Spa & Wellness')}
        <div className={`public-nav-dropdown ${pagesDropdownOpen ? 'is-open' : ''}`} onMouseEnter={() => setPagesDropdownOpen(true)} onMouseLeave={() => setPagesDropdownOpen(false)} onFocus={() => setPagesDropdownOpen(true)} onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setPagesDropdownOpen(false)
        }} onKeyDown={(event) => {
          if (event.key === 'Escape') {
            setPagesDropdownOpen(false)
            event.currentTarget.querySelector('button')?.focus()
          }
        }}>
          <button className="public-nav-dropdown-trigger" type="button" aria-haspopup="true" aria-expanded={pagesDropdownOpen} onClick={() => setPagesDropdownOpen(true)}>Pages <ChevronDown size={13} /></button>
          <div className="public-nav-submenu" aria-hidden={!pagesDropdownOpen}>{routeLink('/gallery', 'Gallery')}{routeLink('/services', 'Services')}{routeLink('/facilities', 'Facilities')}{routeLink('/careers', 'Careers')}{routeLink('/faqs', 'FAQs')}{routeLink('/testimonials', 'Guest stories')}{routeLink('/news', 'Journal')}{routeLink('/location', 'Location')}</div>
        </div>
        {routeLink('/contact', 'Contact')}
      </nav>
      <div className="public-header-actions">{locations.length > 1 && <label className="public-location-switcher"><MapPin size={14} /><span className="sr-only">Choose hotel location</span><select aria-label="Choose hotel location" value={selectedPropertySlug} onChange={(event) => selectProperty(event.currentTarget.value)}><option value="" disabled>Choose location</option>{locations.map((location) => <option value={location.slug} key={location.slug}>{location.name} · {location.city}</option>)}</select></label>}{routeLink('/booking', <>Book your stay <ArrowRight size={15} /></>, 'public-book-link')}<button className="public-stay" onClick={onGuestLogin}>My stay</button></div>
      <button className="public-theme-toggle" type="button" onClick={toggleTheme} aria-label={`Switch to ${theme === 'night' ? 'day' : 'night'} mode`} aria-pressed={theme === 'night'} title={`Switch to ${theme === 'night' ? 'day' : 'night'} mode`}>{theme === 'night' ? <Sun size={16} /> : <Moon size={16} />}<span>{theme === 'night' ? 'Day' : 'Night'}</span></button>
      <button className="mobile-public-menu" aria-expanded={mobileMenuOpen} aria-controls="mobile-public-nav" onClick={() => setMobileMenuOpen(!mobileMenuOpen)}>{mobileMenuOpen ? <><X size={17} /> Close</> : <><Menu size={17} /> Menu</>}</button>
      {mobileMenuOpen && <nav className="mobile-public-nav" id="mobile-public-nav" aria-label="Mobile navigation">
        {routeLink('/about', 'About')}{routeLink('/rooms', 'Rooms & Suites')}{rooms.map((room) => routeLink(`/rooms/${room.slug}`, room.name))}
        {routeLink('/restaurant', 'Restaurant & Bar')}{routeLink('/spa', 'Spa & Wellness')}{routeLink('/gallery', 'Gallery')}{routeLink('/services', 'Services')}{routeLink('/facilities', 'Facilities')}{routeLink('/careers', 'Careers')}{routeLink('/faqs', 'FAQs')}{routeLink('/testimonials', 'Guest stories')}{routeLink('/news', 'Journal')}{routeLink('/location', 'Location')}{routeLink('/contact', 'Contact')}{routeLink('/booking', 'Book your stay')}
        <button onClick={onGuestLogin}>My stay · Guest sign in</button>
      </nav>}
    </header>
    {pathname === '/' && <>
      <section className="public-hero"><div className="hero-grain" /><div className="public-hero-copy"><span className="public-eyebrow"><i /> A QUIETER KIND OF LUXURY{hotelLocationLabel && ` · ${hotelLocationLabel.toUpperCase()}`}</span><h1>Make room<br />for <em>yourself.</em></h1><p>A considered stay{hotelProfile.city ? ` in ${hotelProfile.city}` : ''}. Thoughtful details, warm welcomes, and a little more room to breathe.</p>{routeLink('/rooms', <>Discover the rooms <ArrowDownLeft size={16} /></>, 'hero-discover')}</div><div className="hero-caption"><span>{hotelProfile.name.toUpperCase()}{hotelLocationLabel && ` · ${hotelLocationLabel.toUpperCase()}`}</span><span>THOUGHTFUL STAYS, BEAUTIFULLY RUN</span></div><div className="hero-number">01<span> / 03</span></div><a className="hero-scroll-cue" href="#home-welcome" aria-label="Scroll to discover the hotel"><span /> SCROLL TO DISCOVER</a></section>
      <section className="booking-search"><form onSubmit={search}><label><span>CHECK IN</span><input type="date" name="arrival" defaultValue={dateInputValue(1)} min={dateInputValue()} aria-label="Check-in date" required /></label><label><span>CHECK OUT</span><input type="date" name="departure" defaultValue={dateInputValue(4)} min={dateInputValue(1)} aria-label="Check-out date" required /></label><label><span>ADULTS</span><select name="adults" defaultValue="2" aria-label="Number of adults">{Array.from({ length: 10 }, (_, index) => <option value={index + 1} key={index}>{index + 1} {index === 0 ? 'adult' : 'adults'}</option>)}</select></label><label><span>CHILDREN</span><select name="children" defaultValue="0" aria-label="Number of children">{Array.from({ length: 6 }, (_, index) => <option value={index} key={index}>{index} {index === 1 ? 'child' : 'children'}</option>)}</select></label><label><span>ROOMS</span><select name="rooms" defaultValue="1" aria-label="Number of rooms">{Array.from({ length: 5 }, (_, index) => <option value={index + 1} key={index}>{index + 1} {index === 0 ? 'room' : 'rooms'}</option>)}</select></label><button className="button button-primary" type="submit" disabled={searching}>{searching ? 'Checking…' : <>Check availability <ArrowRight size={16} /></>}</button></form></section>
      <section className="home-welcome" id="home-welcome"><div className="home-welcome-visual"><div className="home-welcome-photo" role="img" aria-label="A softly lit, thoughtfully prepared hotel room" /><div className="home-welcome-note"><Sparkles size={16} /><span>MADE FOR THE MOMENTS IN BETWEEN</span></div></div><div className="home-welcome-copy"><span className="public-eyebrow"><i /> THE ART OF BEING HERE</span><h2>Good hospitality<br />is a <em>feeling.</em></h2><p>It is the welcome that makes a long journey feel shorter. The quiet confidence that everything has been thought of. And the sense that, for a little while, you belong exactly where you are.</p><p>At The Velvet House, every detail is an invitation to slow down and settle in.</p><span className="signature">Welcome to The Velvet House</span><div>{routeLink('/experience', <>Discover our story <ArrowRight size={15} /></>, 'home-text-link')}</div></div></section>
      <section className="home-values" aria-label="The Velvet House experience"><div><BedDouble size={22} /><span><strong>Thoughtful rooms</strong><small>Considered spaces to settle in</small></span></div><div><Sparkles size={22} /><span><strong>Personal touches</strong><small>Warm, attentive hospitality</small></span></div><div><ShieldCheck size={22} /><span><strong>Guest-first service</strong><small>Support throughout your stay</small></span></div></section>
      <section className="home-facilities"><div className="home-facilities-heading"><span className="public-eyebrow"><i /> THE HOUSE, THOUGHTFULLY CONSIDERED</span><h2>Everything in its<br /><em>own good time.</em></h2><p>A place to rest, gather, and reconnect with the things that make a stay feel like yours.</p></div><div className="home-facilities-grid">
        <article className="home-facility-card"><div className="home-facility-image home-facility-dining" role="img" aria-label="An intimate hotel dining space" /><div className="home-facility-copy"><span>AT THE TABLE</span><h3>Restaurant & bar</h3><p>Good food, thoughtful drinks, and time to enjoy both. Ask the hotel to confirm current menus and hours.</p>{routeLink('/restaurant', <>Discover dining <ArrowRight size={14} /></>, 'home-text-link')}</div></article>
        <article className="home-facility-card home-facility-featured">
          <div className="home-facility-image home-facility-wellness" role="img" aria-label="A calm and restorative wellness space" />
          <div className="home-facility-copy"><span>SPACE TO RESET</span><h3>Spa & Wellness</h3><p>Explore restorative treatments and wellness experiences, with verified services and hours confirmed by the hotel.</p>{routeLink('/spa', <>Explore Spa & Wellness <ArrowRight size={14} /></>, 'home-text-link')}</div>
        </article>
        <article className="home-facility-card"><div className="home-facility-image home-facility-stay" role="img" aria-label="Quiet details of a prepared guest room" /><div className="home-facility-copy"><span>THE LITTLE DETAILS</span><h3>Services for your stay</h3><p>From a considered welcome to in-stay support, find the right way to reach our team.</p>{routeLink('/services', <>Explore services <ArrowRight size={14} /></>, 'home-text-link')}</div></article>
      </div><div className="home-facilities-foot">{routeLink('/facilities', <>View hotel facilities <ArrowRight size={15} /></>, 'public-action-button')}<span>Availability and service hours are confirmed by the hotel.</span></div></section>
      <section className="home-rooms"><div className="home-section-heading"><div><span className="public-eyebrow"><i /> YOUR ROOM TO EXHALE</span><h2>A place to feel<br /><em>like yourself.</em></h2></div><div><p>Each room has its own rhythm. Find the space that feels right for your stay.</p>{routeLink('/rooms', <>View all rooms <ArrowRight size={15} /></>, 'home-text-link')}</div></div><div className="home-room-grid">{rooms.map((room) => <article className="home-room-card" key={room.slug}><a className={`home-room-photo ${room.image}`} href={`/rooms/${room.slug}`} onClick={handleRouteLink} aria-label={`Discover ${room.name}`} /><div className="home-room-copy"><div><span>{room.detail.split(' · ').slice(1).join(' · ')}</span><strong>{room.price}</strong></div><h3>{routeLink(`/rooms/${room.slug}`, room.name)}</h3><p>{room.description}</p>{routeLink(`/rooms/${room.slug}`, <>Discover this room <ArrowRight size={14} /></>, 'home-text-link')}</div></article>)}</div></section>
      <section className="home-experience"><div className="home-experience-image" role="img" aria-label="A calm and welcoming hotel interior" /><div className="home-experience-copy"><span className="public-eyebrow"><i /> THE VELVET HOUSE EXPERIENCE</span><h2>Stay present.<br /><em>Feel at home.</em></h2><p>From the first welcome to the last slow morning, discover a more considered way to stay in Lagos.</p>{routeLink('/experience', <>Explore the experience <ArrowRight size={15} /></>, 'public-book-link')}</div></section>
      <section className="public-quote"><span className="quote-mark">“</span><blockquote>A little more room to breathe, and a lot more thought in every detail.</blockquote><span>{hotelProfile.name}{hotelLocationLabel && ` · ${hotelLocationLabel.toUpperCase()}`}</span></section>
    </>}
    {pathname === '/rooms' && <main className="public-page rooms-page">
      <section className="rooms-masthead">
        <div className="rooms-masthead-shade" />
        <div className="rooms-masthead-copy">
          <div className="rooms-masthead-rating" aria-label="Luxury hotel">
            {Array.from({ length: 5 }, (_, index) => <Star key={index} size={13} fill="currentColor" aria-hidden="true" />)}
          </div>
          <span className="rooms-masthead-kicker">THE VELVET COMPASS · LAGOS</span>
          <h1>Rooms & Suites</h1>
        </div>
      </section>
      <section className="rooms-listing-section" id="room-collection">
        <div className="rooms-page-content">
          {isRoomPreview && <p className="rooms-data-note"><ShieldCheck size={14} /><span>{roomDataMode === 'live' ? 'Sample room preview · live room types are not published; names, rates and availability are unconfirmed.' : roomDataMode === 'offline' ? 'Sample room preview · live room details and rates are temporarily unavailable.' : 'Sample room preview · live room details and rates are not connected yet.'}</span></p>}
          {!isRoomPreview && availability && <div className="availability-note"><Check size={16} /> {availability.mode === 'live' ? `Live inventory checked for ${new Date(`${arrival}T12:00:00`).toLocaleDateString('en', { month: 'short', day: 'numeric' })} – ${new Date(`${departure}T12:00:00`).toLocaleDateString('en', { month: 'short', day: 'numeric' })} · ${partySummary}.` : `Search dates: ${new Date(`${arrival}T12:00:00`).toLocaleDateString('en', { month: 'short', day: 'numeric' })} – ${new Date(`${departure}T12:00:00`).toLocaleDateString('en', { month: 'short', day: 'numeric' })} · ${partySummary}. Live availability is not connected.`}</div>}
          {!isRoomPreview && availability?.mode === 'live' && availability.liveAvailability && displayedRooms.length === 0
              ? <div className="page-empty-state"><BedDouble size={25} /><h2>No rooms available for those dates</h2><p>Try different dates or contact the hotel team for assistance.</p>{routeLink('/booking', 'Choose different dates', 'public-book-link')}</div>
              : <div className="public-room-grid">{displayedRooms.map((room) => {
                const roomFeatures = room.features.slice(0, 4)
                return <article className="public-room-card" key={room.slug}>
                  <div className="public-room-image" role="group" aria-label={`${room.name} at The Velvet House`}>
                    <div className={`room-card-photo ${room.image}`} role="img" aria-label={`${room.name} guest room`} />
                    {isRoomPreview
                      ? routeLink(`/room-enquiry?room=${encodeURIComponent(room.slug)}`, 'Enquire', 'room-image-book')
                      : routeLink(`/booking?room=${room.slug}&arrival=${encodeURIComponent(arrival)}&departure=${encodeURIComponent(departure)}&adults=${encodeURIComponent(adultCount)}&children=${encodeURIComponent(childCount)}&rooms=${encodeURIComponent(roomCount)}`, 'Book', 'room-image-book')}
                    <div className="room-image-copy">
                      <span className="room-card-price">{room.price}</span>
                      <h2>{routeLink(`/rooms/${room.slug}`, room.name)}</h2>
                      <div className="room-card-rule" />
                      <div className="room-card-bottom">
                        <ul className="room-card-features" aria-label={`${room.name} features`}>{roomFeatures.map((feature) => {
                          const FeatureIcon = /guest/i.test(feature) ? Users : /bed/i.test(feature) ? BedDouble : /bath/i.test(feature) ? Bath : /breakfast|coffee/i.test(feature) ? Coffee : /towel|linen/i.test(feature) ? Shirt : /m²|area/i.test(feature) ? House : /view|terrace|garden/i.test(feature) ? MapPin : Check
                          return <li key={feature}><span className="room-feature-icon" title={feature}><FeatureIcon size={17} aria-hidden="true" /><span className="sr-only">{feature}</span></span></li>
                        })}</ul>
                        {routeLink(`/rooms/${room.slug}`, <>Details <ArrowRight size={13} /></>, 'room-card-link')}
                      </div>
                    </div>
                  </div>
                </article>
              })}</div>}
        </div>
      </section>
      <section className="rooms-extra-services" aria-labelledby="rooms-extra-heading">
        <div className="rooms-extra-inner">
          <div className="rooms-extra-intro">
            <span className="rooms-extra-eyebrow">THOUGHTFUL EXTRAS</span>
            <h2 id="rooms-extra-heading">Extra Services</h2>
            <p>Small comforts can make a stay feel entirely your own. Ask our team about current options, availability, and pricing.</p>
            <p>Service times and any additional costs are confirmed with you before arrangements are made.</p>
            <div className="rooms-service-contact">
              <PhoneCall size={20} />
              <span><small>FOR INFORMATION</small>{hotelProfile.phone ? <a href={`tel:${hotelProfile.phone}`}>{hotelProfile.phone}</a> : routeLink('/contact', 'Contact the hotel')}</span>
            </div>
          </div>
          <div className="rooms-extra-carousel">
          <div className="rooms-extra-cards" ref={extraServicesCarouselRef} onScroll={updateExtraServicesPage} role="region" aria-label="Extra hotel services" tabIndex={0}>
            <article className="rooms-extra-card">
              <div className="rooms-extra-card-image room-service-housekeeping" role="img" aria-label="A prepared guest room" />
              <div className="rooms-extra-card-copy">
                <h3>Room cleaning</h3>
                <strong>On request</strong>
                <ul><li>Ask about service times</li><li>Arrangements confirmed by the hotel</li></ul>
              </div>
            </article>
            <article className="rooms-extra-card">
              <div className="rooms-extra-card-image room-service-refreshments" role="img" aria-label="Refreshing drinks" />
              <div className="rooms-extra-card-copy">
                <h3>Drinks & refreshments</h3>
                <strong>On request</strong>
                <ul><li>Ask about in-room options</li><li>Current selection confirmed by the hotel</li></ul>
              </div>
            </article>
            <article className="rooms-extra-card">
              <div className="rooms-extra-card-image room-service-breakfast" role="img" aria-label="Breakfast served at the hotel" />
              <div className="rooms-extra-card-copy">
                <h3>Room breakfast</h3>
                <strong>On request</strong>
                <ul><li>Ask about the current menu</li><li>Service times confirmed by the hotel</li></ul>
              </div>
            </article>
            <article className="rooms-extra-card">
              <div className="rooms-extra-card-image room-service-secure" role="img" aria-label="A private hotel room" />
              <div className="rooms-extra-card-copy">
                <h3>Safe & secure</h3>
                <strong>On request</strong>
                <ul><li>Ask about secure storage</li><li>Availability confirmed by the hotel</li></ul>
              </div>
            </article>
          </div>
          {extraServicesPageCount > 1 && <div className="rooms-extra-carousel-controls" aria-label="Extra services carousel controls">
            <div className="rooms-extra-carousel-dots">{Array.from({ length: extraServicesPageCount }, (_, index) => <button key={index} type="button" className={index === extraServicesPage ? 'is-active' : ''} aria-label={`Show extra services page ${index + 1}`} aria-pressed={index === extraServicesPage} onClick={() => scrollExtraServicesTo(index)} />)}</div>
            <div className="rooms-extra-carousel-arrows">
              <button type="button" aria-label="Previous extra services" disabled={extraServicesPage === 0} onClick={() => scrollExtraServicesTo(extraServicesPage - 1)}><ChevronLeft size={17} /></button>
              <button type="button" aria-label="Next extra services" disabled={extraServicesPage >= extraServicesPageCount - 1} onClick={() => scrollExtraServicesTo(extraServicesPage + 1)}><ChevronRight size={17} /></button>
            </div>
          </div>}
          </div>
        </div>
      </section>
      <section className="rooms-booking-section" aria-labelledby="rooms-booking-heading">
        <div className="rooms-booking-inner">
          <div className="rooms-booking-copy">
            <div className="rooms-booking-rating" aria-label="Luxury hotel">
              {Array.from({ length: 5 }, (_, index) => <Star key={index} size={13} fill="currentColor" aria-hidden="true" />)}
            </div>
            <span className="rooms-booking-eyebrow">THE VELVET COMPASS</span>
            <p className="rooms-booking-description">A thoughtful stay begins with the right room. Choose your dates and guest details to check what is available.</p>
            <div className="rooms-booking-contact"><PhoneCall size={20} /><span><small>RESERVATIONS</small>{hotelProfile.phone ? <a href={`tel:${hotelProfile.phone}`}>{hotelProfile.phone}</a> : routeLink('/contact', 'Contact the hotel')}</span></div>
            <small className="rooms-booking-footnote">{hotelProfile.phone ? 'Call our team for assistance with your stay.' : 'Contact details are provided on the hotel contact page.'}</small>
          </div>
          <div className="rooms-booking-panel">
            <div className="rooms-booking-panel-heading"><span>ROOMS & SUITES</span><h2 id="rooms-booking-heading">Hotel Booking Form</h2></div>
            <form className="rooms-booking-form" onSubmit={search}>
              <label><span>CHECK IN</span><input type="date" name="arrival" defaultValue={arrival} min={dateInputValue()} required /></label>
              <label><span>CHECK OUT</span><input type="date" name="departure" defaultValue={departure} min={nextDateInputValue(arrival)} required /></label>
              <label><span>ADULTS</span><select name="adults" defaultValue={adultCount}>{Array.from({ length: 10 }, (_, index) => <option value={index + 1} key={index}>{index + 1}</option>)}</select></label>
              <label><span>CHILDREN</span><select name="children" defaultValue={childCount}>{Array.from({ length: 6 }, (_, index) => <option value={index} key={index}>{index}</option>)}</select></label>
              <input type="hidden" name="rooms" value={roomCount} />
              <button type="submit" disabled={searching}>{searching ? 'Checking…' : <>Check availability <ArrowRight size={15} /></>}</button>
            </form>
          </div>
        </div>
      </section>
    </main>}
    {selectedRoom && <main className={`public-page room-detail-page${isRoomPreview ? ' is-preview' : ''}`}>
      <section className="room-detail-slider" aria-label={`${selectedRoom.name} photo slideshow`} aria-roledescription="carousel">
        <button
          className="room-slider-image"
          type="button"
          onClick={(event) => {
            roomGalleryTriggerRef.current = event.currentTarget
            showRoomPhoto(selectedRoomPhotoIndex)
          }}
          aria-label={`View photo ${selectedRoomPhotoIndex + 1} of ${selectedRoomGallery.length}: ${selectedRoomGallery[selectedRoomPhotoIndex]?.alt}`}
          aria-haspopup="dialog"
        >
          <img key={selectedRoomGallery[selectedRoomPhotoIndex]?.src} src={selectedRoomGallery[selectedRoomPhotoIndex]?.src} alt={selectedRoomGallery[selectedRoomPhotoIndex]?.alt ?? `${selectedRoom.name} room`} />
        </button>
        <div className="room-slider-shade" />
        <div className="room-slider-caption">
          <span>{hotelProfile.name.toUpperCase()}{hotelLocationLabel && <> <i /> {hotelLocationLabel.toUpperCase()}</>}</span>
          <small>{isRoomPreview ? 'Representative preview photography · images may not depict the actual room' : 'Representative photography · confirm images and room details with the hotel'}</small>
        </div>
        <div className="room-slider-controls" aria-label="Photo slideshow controls">
          <button type="button" aria-label="Previous room photo" onClick={() => setSelectedRoomPhotoIndex((index) => (index - 1 + selectedRoomGallery.length) % selectedRoomGallery.length)}><ChevronLeft size={17} /></button>
          <span>{String(selectedRoomPhotoIndex + 1).padStart(2, '0')} <i /> {String(selectedRoomGallery.length).padStart(2, '0')}</span>
          <button type="button" aria-label="Next room photo" onClick={() => setSelectedRoomPhotoIndex((index) => (index + 1) % selectedRoomGallery.length)}><ChevronRight size={17} /></button>
          <button type="button" aria-label={roomSliderPaused ? 'Play photo slideshow' : 'Pause photo slideshow'} aria-pressed={roomSliderPaused} onClick={() => setRoomSliderPaused((paused) => !paused)}>{roomSliderPaused ? <Play size={14} /> : <Pause size={14} />}</button>
        </div>
        <a className="room-slider-down" href="#room-detail-content" aria-label="Scroll to room information"><ArrowRight size={18} /></a>
      </section>
      <section className="room-detail-content-section" id="room-detail-content" ref={roomDetailContentRef}>
        <div className="room-detail-container">
          <div className="room-detail-heading">
            <span className="room-detail-rating" aria-label="Luxury hotel"><Star size={13} fill="currentColor" /><Star size={13} fill="currentColor" /><Star size={13} fill="currentColor" /><Star size={13} fill="currentColor" /><Star size={13} fill="currentColor" /></span>
            <span className="room-detail-subtitle">LUXURY HOTEL · {hotelProfile.name.toUpperCase()}</span>
            <h1>{selectedRoom.name}</h1>
          </div>
          <div className="room-detail-columns">
            <article className="room-detail-main-copy">
              <p>{selectedRoom.description}</p>
              <p>Every stay is arranged with the hotel team. Ask us to confirm the room details, current rate, availability, and any arrangements you may need before booking.</p>
              <div className="room-detail-checkin-grid">
                <section>
                  <h2>Check-in</h2>
                  <ul>
                    <li><Check size={15} /><span>Arrival time is confirmed with your reservation.</span></li>
                    <li><Check size={15} /><span>Contact the front desk if you need to arrange an early arrival.</span></li>
                  </ul>
                </section>
                <section>
                  <h2>Check-out</h2>
                  <ul>
                    <li><Check size={15} /><span>Check-out details are provided when your stay is confirmed.</span></li>
                    <li><Check size={15} /><span>Ask the team about late check-out availability.</span></li>
                  </ul>
                </section>
              </div>
              <section className="room-detail-policy">
                <h2>Arrival information</h2>
                <p>The front desk can confirm arrival instructions and help with any questions before your visit.</p>
              </section>
              <section className="room-detail-policy">
                <h2>Pets</h2>
                <p>Please contact the hotel to confirm the current pet policy before booking.</p>
              </section>
              <section className="room-detail-policy">
                <h2>Children & extra beds</h2>
                <p>Ask the hotel to confirm child occupancy and extra-bed arrangements for your dates.</p>
              </section>
              <div className="room-detail-cta">
                {routeLink(`/room-enquiry?room=${encodeURIComponent(selectedRoom.slug)}`, <>Enquire about this room <ArrowRight size={16} /></>, 'public-book-link')}
                <small>No payment is taken when you send an enquiry.</small>
              </div>
            </article>
            <aside className="room-detail-amenities">
              <h2>Amenities</h2>
              {selectedRoom.features.length > 0
                ? <ul>{selectedRoom.features.map((feature, index) => {
                  const FeatureIcon = /guest|person|occupancy/i.test(feature) ? Users : /bed/i.test(feature) ? BedDouble : /bath/i.test(feature) ? Bath : /breakfast|coffee/i.test(feature) ? Coffee : Check
                  return <li key={`${feature}-${index}`}><span><FeatureIcon size={16} /></span><p>{feature}</p></li>
                })}</ul>
                : <p className="room-detail-amenities-empty">Room amenities have not been published yet. Please ask the hotel for current details.</p>}
              <div className="room-detail-rate-note"><span>ROOM RATE</span><strong>{selectedRoom.price}</strong><small>Rates and availability are confirmed by the hotel.</small></div>
            </aside>
          </div>
        </div>
      </section>
      <section className="room-similar-section">
        <div className="room-similar-container">
          <div className="room-similar-heading"><span>LUXURY HOTEL</span><h2>Similar Rooms</h2></div>
          <div className="room-similar-grid">
            {roomCatalog.filter((room) => room.slug !== selectedRoom.slug).slice(0, 3).map((room) => <article className="room-similar-card" key={room.slug}>
              <a className={`room-similar-image ${room.image}`} href={`/rooms/${room.slug}`} onClick={handleRouteLink} aria-label={`View ${room.name} details`} />
              {routeLink(`/room-enquiry?room=${encodeURIComponent(room.slug)}`, 'Enquire', 'room-similar-enquire')}
              <div className="room-similar-copy">
                <span>{room.price}</span>
                <h3>{routeLink(`/rooms/${room.slug}`, room.name)}</h3>
                <div className="room-similar-rule" />
                <div className="room-similar-meta"><span><Users size={14} /> Up to {room.maxGuests} guests</span>{routeLink(`/rooms/${room.slug}`, <>Details <ArrowRight size={14} /></>, 'room-similar-link')}</div>
              </div>
            </article>)}
          </div>
          <p className="room-similar-note">Room imagery and details are illustrative previews until confirmed by the hotel.</p>
        </div>
      </section>
    </main>}
    {activeRoomPhoto && selectedRoom && <div
      className="room-gallery-lightbox"
      role="presentation"
      onMouseDown={(event) => { if (event.target === event.currentTarget) closeRoomGallery() }}
    >
      <section
        className="room-gallery-dialog"
        role="dialog"
        aria-modal="true"
        aria-label={`${selectedRoom.name} photo ${activeRoomPhotoIndex! + 1} of ${selectedRoomGallery.length}`}
        onKeyDown={(event) => {
          if (event.key !== 'Tab') return
          const controls = event.currentTarget.querySelectorAll<HTMLElement>('button:not(:disabled)')
          const firstControl = controls[0]
          const lastControl = controls[controls.length - 1]
          if (event.shiftKey && document.activeElement === firstControl) {
            event.preventDefault()
            lastControl?.focus()
          } else if (!event.shiftKey && document.activeElement === lastControl) {
            event.preventDefault()
            firstControl?.focus()
          }
        }}
      >
        <header className="room-gallery-dialog-header">
          <div><span>THE VELVET HOUSE</span><strong>{selectedRoom.name}</strong></div>
          <button ref={roomGalleryCloseButtonRef} type="button" onClick={closeRoomGallery} aria-label="Close photo gallery"><X size={21} /></button>
        </header>
        <div className="room-gallery-viewer">
          <button type="button" className="room-gallery-arrow" aria-label="Previous photo" onClick={() => moveRoomPhoto(-1)}><ChevronLeft size={24} /></button>
          <img src={activeRoomPhoto.src} alt={activeRoomPhoto.alt} />
          <button type="button" className="room-gallery-arrow" aria-label="Next photo" onClick={() => moveRoomPhoto(1)}><ChevronRight size={24} /></button>
        </div>
        <footer className="room-gallery-dialog-footer">
          <span>{activeRoomPhoto.alt}</span>
          <strong>{String(activeRoomPhotoIndex! + 1).padStart(2, '0')} <i /> {String(selectedRoomGallery.length).padStart(2, '0')}</strong>
        </footer>
      </section>
    </div>}
    {['/services', '/facilities', '/careers', '/faqs'].includes(pathname) && <main className={`public-page editorial-page public-editorial-route public-${pathname.slice(1)}-page`}>
      {editorialPageLoading && <div className="page-empty-state" role="status"><span className="public-eyebrow"><i /> LOADING HOTEL INFORMATION</span><h2>One moment, please.</h2><p>This page is loading its latest content from the hotel service.</p></div>}
      {editorialPageError && <div className="page-empty-state" role="alert"><CircleHelp size={25} /><h2>We couldn’t load this page</h2><p>The hotel page service is unavailable right now. Please try again.</p><button className="public-action-button" onClick={() => setPageRequestNonce((nonce) => nonce + 1)}>Try again <ArrowRight size={15} /></button></div>}
      {editorialPage?.slug === pathname.slice(1) && (editorialPage.slug === 'careers' ? <>
        <section className="careers-masthead">
          <div className="careers-masthead-copy"><span className="public-eyebrow"><i /> PEOPLE & CULTURE · LAGOS</span><h1>Make good work<br />feel like <em>belonging.</em></h1><p>{editorialPage.intro}</p><a href="#career-openings" className="services-feature-link">Explore current roles <ArrowRight size={15} /></a></div>
          <div className="careers-masthead-image" role="img" aria-label="A warm and welcoming hotel interior" />
        </section>
        <section className="careers-openings-section" id="career-openings">
          <div className="careers-openings-heading"><div><span className="services-feature-eyebrow">GROW WITH US</span><h2>Find your next chapter.</h2></div><p>Thoughtful hospitality begins with people who care. Explore current opportunities and share how you could contribute.</p></div>
          {careerOpenings.length ? <div className="careers-role-list">{careerOpenings.map((opening, index) => <article className="careers-role-card" key={opening.id}>
            <div className="careers-role-number">{String(index + 1).padStart(2, '0')}</div>
            <div className="careers-role-copy"><span>{opening.location || hotelProfile.city} <i /> {opening.employment_type}</span><h3>{opening.title}</h3><p>{opening.description}</p><small>{opening.minimum_experience_years ? `${opening.minimum_experience_years}+ years’ experience` : 'Experience considered'}{opening.required_skills?.length ? ` · Skills: ${opening.required_skills.join(', ')}` : ''}</small></div>
            {routeLink(`/enquiry?topic=careers&openingId=${encodeURIComponent(opening.id)}&role=${encodeURIComponent(opening.title)}`, <>Apply for this role <ArrowRight size={15} /></>, 'careers-apply-link')}
          </article>)}</div>
            : <div className="careers-empty-state"><BriefcaseBusiness size={26} /><h3>There are no open positions right now.</h3><p>We’re always glad to hear from people who share our approach to hospitality. Check back soon or send the People & Culture team a general careers enquiry.</p>{routeLink('/enquiry?topic=careers', <>Contact People & Culture <ArrowRight size={15} /></>, 'public-action-button')}</div>}
        </section>
        <section className="careers-introduction-section" aria-labelledby="career-introduction-title">
          <div className="careers-introduction-heading"><span className="public-eyebrow"><i /> KEEP THE DOOR OPEN</span><h2 id="career-introduction-title">No role for you today?</h2><p>Introduce yourself and share your résumé. Your profile joins a private talent pool; HR and the General Manager can review it when a suitable opening appears.</p></div>
          <button type="button" className="public-action-button career-introduction-trigger" onClick={() => { setCareerIntroductionError(''); setCareerIntroductionOpen(true) }}>Introduce Yourself <ArrowRight size={16} /></button>
        </section>
        {careerIntroductionOpen && <div className="career-introduction-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !submittingEnquiry) setCareerIntroductionOpen(false) }}>
          <section className="career-introduction-dialog" role="dialog" aria-modal="true" aria-labelledby="career-introduction-dialog-title" onKeyDown={(event) => {
            if (event.key !== 'Tab') return
            const focusable = Array.from(event.currentTarget.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled), textarea:not(:disabled), select:not(:disabled), a[href]'))
              .filter((element) => element.tabIndex >= 0)
            const first = focusable[0]
            const last = focusable[focusable.length - 1]
            if (event.shiftKey && document.activeElement === first) {
              event.preventDefault()
              last?.focus()
            } else if (!event.shiftKey && document.activeElement === last) {
              event.preventDefault()
              first?.focus()
            }
          }}>
            <header className="career-introduction-dialog-heading"><div><span className="public-eyebrow"><i /> PRIVATE TALENT INTRODUCTION</span><h2 id="career-introduction-dialog-title">Tell us about yourself.</h2><p>Share your experience and documents for confidential consideration by People &amp; Culture.</p></div><button type="button" className="career-introduction-close" aria-label="Close introduction form" disabled={submittingEnquiry} onClick={() => setCareerIntroductionOpen(false)}><X size={19} /></button></header>
            <form className="career-public-form career-introduction-form" onSubmit={(event) => void submitCareerIntroduction(event)}>
              <div className="career-form-section-title"><span>01</span><div><h3>Your details</h3><p>Tell us how the People &amp; Culture team can reach you.</p></div></div>
              <label>Full name<input name="name" autoComplete="name" maxLength={120} required autoFocus /></label>
              <label>Email address<input name="email" type="email" autoComplete="email" maxLength={254} required /></label>
              <label>Phone number<input name="phone" type="tel" autoComplete="tel" maxLength={40} required /></label>
              <label>Current location<input name="location" maxLength={120} placeholder="City, country" /></label>
              <div className="career-form-section-title"><span>02</span><div><h3>Your experience</h3><p>These details help us compare your profile with future roles.</p></div></div>
              <label>Role or work area of interest<input name="desiredRole" maxLength={160} placeholder="e.g. Front desk, culinary, housekeeping" required /></label>
              <label>Years of relevant experience<input name="yearsExperience" type="number" min={0} max={60} defaultValue={0} required /></label>
              <label>Education or professional qualification<input name="education" maxLength={160} placeholder="Qualification or institution" /></label>
              <label className="career-form-wide">Skills, comma separated<input name="skills" maxLength={1200} placeholder="e.g. guest relations, Opera PMS, food safety" required /></label>
              <label className="career-form-wide">Relevant experience<textarea name="experienceSummary" rows={4} minLength={20} maxLength={2000} placeholder="Summarize your relevant experience, responsibilities, and achievements." required /></label>
              <label className="career-form-wide">Cover letter<textarea name="coverLetter" rows={4} minLength={20} maxLength={3000} placeholder="Tell us what kind of hospitality work you are looking for and why you would like to join us." required /></label>
              <label>Earliest availability<input name="availabilityDate" type="date" min={dateInputValue()} /></label>
              <label className="career-resume-field">CV / résumé (PDF, max 5 MB)<input name="resume" type="file" accept=".pdf,application/pdf" required /><small>Required. Stored privately; only authorized HR and the General Manager can access it.</small></label>
              <label className="career-resume-field career-form-wide">Cover letter document (optional PDF)<input name="coverLetterDocument" type="file" accept=".pdf,application/pdf" /><small>You can include a separate cover letter file in addition to the written cover letter above.</small></label>
              <label className="career-resume-field career-form-wide">Certificates or supporting documents (optional, up to 3 PDFs)<input name="supportingDocuments" type="file" accept=".pdf,application/pdf" multiple /><small>Combine related pages into one PDF where practical. Maximum 5 MB per file and 20 MB total.</small></label>
              <label className="career-consent-check career-form-wide"><input name="careerDataConsent" type="checkbox" required /> I consent to the hotel securely storing these details and documents for recruitment consideration and contacting me about suitable opportunities.</label>
              {careerIntroductionError && <p className="career-introduction-error" role="alert">{careerIntroductionError}</p>}
              <div className="career-form-footer"><span><ShieldCheck size={16} /> Confidential submission. We usually review introductions within 5–7 business days; only shortlisted candidates may receive a further response.</span><button type="submit" className="public-book-link" disabled={submittingEnquiry}>{submittingEnquiry ? 'Sending introduction…' : <>Send Introduction <ArrowRight size={15} /></>}</button></div>
            </form>
          </section>
        </div>}
        <section className="careers-values-band"><div><span className="public-eyebrow"><i /> OUR APPROACH</span><h2>Care is in the details.</h2><p>We value warmth, curiosity, reliability, and the quiet pride of doing the small things well. Our team creates a place where guests and colleagues can feel at home.</p></div><div className="careers-values-list"><span><i>01</i> Genuine welcome</span><span><i>02</i> Thoughtful teamwork</span><span><i>03</i> Room to grow</span></div></section>
      </> : editorialPage.slug === 'facilities' ? <>
        <div className="public-page-heading facilities-page-heading"><span className="public-eyebrow"><i /> {editorialPage.eyebrow}</span><h1>{editorialPage.title.slice(0, editorialPage.title.length - editorialPage.accent.length)}<em>{editorialPage.accent}</em></h1><p>{editorialPage.intro}</p><span className="page-preview-label">HOTEL INFORMATION · PLEASE CONFIRM AVAILABILITY</span></div>
        <section className="facilities-amenities" aria-labelledby="facilities-amenities-title">
          <div className="facilities-amenities-heading"><span className="services-feature-eyebrow">THE VELVET HOUSE · LAGOS</span><h2 id="facilities-amenities-title">A few thoughtful comforts.</h2><p>Explore the services guests often ask about. The hotel team can confirm current availability, access, and service hours.</p></div>
          <div className="facilities-amenities-grid">{editorialPage.cards.map((card, index) => {
            const title = card.title.toLowerCase()
            const FacilityIcon = title.includes('transfer') ? CarFront
              : title.includes('parking') ? ParkingCircle
                : title.includes('dining') || title.includes('restaurant') || title.includes('breakfast') ? Coffee
                  : title.includes('pool') || title.includes('spa') || title.includes('beauty') ? Bath
                    : title.includes('internet') || title.includes('wi-fi') || title.includes('business') ? Globe2
                      : title.includes('room') || title.includes('outdoor') || title.includes('terrace') ? House
                        : title.includes('housekeeping') || title.includes('laundry') ? Shirt
                          : title.includes('concierge') || title.includes('support') || title.includes('luggage') ? Headphones
                            : title.includes('meeting') || title.includes('event') ? Users
                              : title.includes('accessibility') ? ShieldCheck
                                : title.includes('fitness') ? Sparkles
                                  : index === 0 ? CarFront : MapPin
            return <article className="facilities-amenity-card" key={card.title}>
              <span className="facilities-amenity-icon"><FacilityIcon size={24} strokeWidth={1.5} /></span>
              <span className="facilities-amenity-index">{String(index + 1).padStart(2, '0')} / COMFORTS</span>
              <h3>{card.title}</h3>
              <p>{card.description}</p>
              {routeLink(card.link, <>{card.action} <ArrowRight size={14} /></>, 'facilities-amenity-link')}
            </article>
          })}</div>
        </section>
        <section className="facilities-highlight">
          <div className="facilities-highlight-image"><img src="/images/services/pool-club.jpg" alt="The hotel's pool and surrounding guest facilities" loading="lazy" /></div>
          <div className="facilities-highlight-copy"><span className="public-eyebrow"><i /> THE DETAILS, CONFIRMED</span><h2>Comfort should feel<br />easy to <em>arrange.</em></h2><p>Some services vary by date and guest arrangements. Send a quick enquiry and our team will confirm the details before you plan around them.</p>{routeLink('/enquiry?topic=facilities', <>Ask about hotel facilities <ArrowRight size={15} /></>, 'services-feature-link')}</div>
        </section>
        <section className="facilities-cta"><span className="services-booking-kicker">THE VELVET HOUSE · LAGOS</span><h2>Make room for a stay<br />that feels like yours.</h2><p>Choose your dates or speak with our team about planning your visit.</p><div>{routeLink('/booking', <>Book your stay <ArrowRight size={15} /></>, 'services-booking-link')}{routeLink('/contact', 'Contact the hotel', 'facilities-contact-link')}</div></section>
      </> : editorialPage.slug === 'services' && editorialPage.features?.length ? <>
        <section className="services-page-banner" aria-labelledby="services-page-title">
          <img
            className="services-page-banner-image"
            src={editorialPage.heroImage || '/images/services/services-hero.jpg'}
            alt=""
            onError={(event) => {
              const fallback = '/images/services/services-hero.jpg'
              if (event.currentTarget.getAttribute('src') !== fallback) event.currentTarget.src = fallback
            }}
          />
          <span className="services-page-banner-shade" />
          <div className="services-page-banner-copy">
            <span>{editorialPage.eyebrow}</span>
            <h1 id="services-page-title">{editorialPage.title}</h1>
          </div>
          {!editorialPage.published && <span className="services-page-preview-flag">HOTEL PREVIEW · DETAILS TO BE CONFIRMED</span>}
        </section>
        <section className="services-feature-list" aria-label="Hotel services">
          <div className="services-feature-container">
            {editorialPage.features.map((feature, index) => <article className="services-feature-row" key={`${feature.title}-${index}`}>
              {routeLink(feature.link, <>
                <img
                  src={feature.image}
                  alt={`${feature.title} at the hotel`}
                  loading={index < 2 ? 'eager' : 'lazy'}
                  onError={(event) => {
                    const fallback = previewServicePage.features[index]?.image
                    if (fallback && event.currentTarget.getAttribute('src') !== fallback) event.currentTarget.src = fallback
                  }}
                />
              </>, 'services-feature-image')}
              <div className="services-feature-copy"><div className="services-feature-content"><span className="services-feature-eyebrow">{feature.eyebrow}</span><h2>{feature.title}</h2><p>{feature.description}</p>{routeLink(feature.link, <>Learn More <ArrowRight size={15} /></>, 'services-feature-link')}</div></div>
            </article>)}
          </div>
        </section>
        <section className="services-booking-band" aria-labelledby="services-booking-title">
          <div className="services-booking-container">
            <div className="services-booking-copy">
              <span className="services-booking-kicker">THE VELVET HOUSE · LAGOS</span>
              <h2 id="services-booking-title">Make time for a stay that feels like yours.</h2>
              <p>Share your dates and we’ll show the rooms available to explore. Your request is confirmed by the hotel before any stay is final.</p>
              {routeLink('/booking', <>Plan your stay <ArrowRight size={15} /></>, 'services-booking-link')}
            </div>
            <div className="services-booking-card">
              <div className="services-booking-card-heading"><span>ROOMS & SUITES</span><h3>Check availability</h3></div>
              <form className="services-booking-form" onSubmit={(event) => void search(event)}>
                <label>Check in<input type="date" name="arrival" defaultValue={dateInputValue(1)} min={dateInputValue()} required /></label>
                <label>Check out<input type="date" name="departure" defaultValue={dateInputValue(4)} min={dateInputValue(1)} required /></label>
                <label>Adults<select name="adults" defaultValue="2">{Array.from({ length: 10 }, (_, index) => <option value={index + 1} key={index}>{index + 1}</option>)}</select></label>
                <label>Children<select name="children" defaultValue="0">{Array.from({ length: 6 }, (_, index) => <option value={index} key={index}>{index}</option>)}</select></label>
                <label>Rooms<select name="rooms" defaultValue="1">{Array.from({ length: 5 }, (_, index) => <option value={index + 1} key={index}>{index + 1}</option>)}</select></label>
                <button type="submit" disabled={searching}>{searching ? 'Checking…' : <>Check availability <ArrowRight size={15} /></>}</button>
              </form>
            </div>
          </div>
        </section>
      </> : editorialPage.slug === 'faqs' ? <section className="hotel-faqs-page" aria-labelledby="hotel-faqs-title">
        <div className="hotel-faqs-hero">
          <span className="public-eyebrow"><i /> {editorialPage.eyebrow}</span>
          <h1 id="hotel-faqs-title">{editorialPage.title.slice(0, editorialPage.title.length - editorialPage.accent.length)}<em>{editorialPage.accent}</em></h1>
          <p>{editorialPage.intro}</p>
          <div className="hotel-faqs-hero-meta"><span><CircleHelp size={15} /> {allFaqCategories.length} helpful topics</span><span>{editorialPage.published ? 'HOTEL INFORMATION · VERIFIED' : 'HOTEL INFORMATION · PREVIEW'}</span></div>
        </div>
        <div className="hotel-faqs-content">
          <div className="hotel-faqs-toolbar">
            <label className="hotel-faq-search"><Search size={17} /><input type="search" value={faqSearch} onChange={(event) => setFaqSearch(event.target.value)} placeholder="Search questions and answers" aria-label="Search frequently asked questions" /><span>{visibleFaqCount} answers</span></label>
            <nav className="hotel-faq-categories" aria-label="FAQ topics">
              <button type="button" className={faqCategory === 'All topics' ? 'active' : ''} onClick={() => setFaqCategory('All topics')}>All topics <span>{allFaqCategories.reduce((total, category) => total + category.items.length, 0)}</span></button>
              {allFaqCategories.map((category) => <button type="button" key={category.title} className={faqCategory === category.title ? 'active' : ''} onClick={() => setFaqCategory(category.title)}>{category.title}<span>{category.items.length}</span></button>)}
            </nav>
          </div>
          {visibleFaqCategories.length ? <div className="hotel-faq-category-list">{visibleFaqCategories.map((category, categoryIndex) => <section className="hotel-faq-category" key={category.title} aria-labelledby={`hotel-faq-category-${categoryIndex}`}>
            <header><span>{String(allFaqCategories.findIndex((entry) => entry.title === category.title) + 1).padStart(2, '0')} / {String(allFaqCategories.length).padStart(2, '0')}</span><h2 id={`hotel-faq-category-${categoryIndex}`}>{category.title}</h2><p>{category.description}</p></header>
            <div className="public-faq-list">{category.items.map((faq, index) => <details className="public-faq-item" key={faq.question}><summary><span>{String(index + 1).padStart(2, '0')}</span>{faq.question}<ChevronDown size={17} /></summary><p>{faq.answer}</p></details>)}</div>
          </section>)}</div> : <div className="hotel-faq-empty" role="status"><Search size={22} /><h2>No answers found</h2><p>Try another phrase or choose a different topic to find what you need.</p><button type="button" className="public-action-button" onClick={() => { setFaqSearch(''); setFaqCategory('All topics') }}>Clear search</button></div>}
          <section className="hotel-faq-contact"><div><span className="public-eyebrow"><i /> STILL HAVE A QUESTION?</span><h2>We’re happy to help.</h2><p>Our Guest Services team can help with details specific to your visit.</p></div>{routeLink('/enquiry?topic=faqs', <>Ask Guest Services <ArrowRight size={15} /></>, 'public-action-button')}</section>
        </div>
      </section> : <>
        <div className="public-page-heading"><span className="public-eyebrow"><i /> {editorialPage.eyebrow}</span><h1>{editorialPage.title.slice(0, editorialPage.title.length - editorialPage.accent.length)}<em>{editorialPage.accent}</em></h1><p>{editorialPage.intro}</p><span className="page-preview-label">HOTEL INFORMATION · PREVIEW</span></div>
        {editorialPage.cards.length > 0 && <div className="public-editorial-cards">{editorialPage.cards.map((card, index) => <article className="public-editorial-card" key={card.title}><span className="editorial-card-index">0{index + 1}</span><h2>{card.title}</h2><p>{card.description}</p>{routeLink(card.link, <>{card.action} <ArrowRight size={15} /></>, 'public-page-card-link')}</article>)}</div>}
        {editorialPage.faqs && <div className="public-faq-list">{editorialPage.faqs.map((faq, index) => <details className="public-faq-item" key={faq.question}><summary><span>{String(index + 1).padStart(2, '0')}</span>{faq.question}<ChevronDown size={17} /></summary><p>{faq.answer}</p></details>)}</div>}
        {editorialPage.empty && <div className="page-empty-state public-careers-empty"><BriefcaseBusiness size={25} /><h2>{editorialPage.empty.title}</h2><p>{editorialPage.empty.description}</p>{routeLink('/enquiry?topic=careers', <>Ask about careers <ArrowRight size={15} /></>, 'public-action-button')}</div>}
        {editorialPage.sections.length > 0 && <div className="public-editorial-sections">{editorialPage.sections.map((section) => <article key={section.title}><span className="public-eyebrow"><i /> THE VELVET HOUSE</span><h2>{section.title}</h2><p>{section.body}</p></article>)}</div>}
        <div className="public-editorial-endnote"><span>THE VELVET HOUSE · LAGOS</span>{routeLink(`/enquiry?topic=${editorialEnquiryTopic}`, <>Ask the {editorialEnquiryTopic === 'careers' ? 'People & Culture' : editorialEnquiryTopic === 'faqs' ? 'Guest Services' : 'hotel'} team <ArrowRight size={15} /></>, 'public-action-button')}</div>
      </>)}
    </main>}
    {pathname === '/about' && <main className="about-page">
      <section className="about-masthead">
        <div className="about-masthead-image" role="img" aria-label="Warm light across a quiet hotel interior" />
        <div className="about-masthead-shade" />
        <div className="about-masthead-copy">
          <span className="public-eyebrow"><i /> OUR STORY{hotelLocationLabel && ` · ${hotelLocationLabel.toUpperCase()}`}</span>
          <h1>A little more<br />room to <em>be.</em></h1>
          <p>Thoughtful hospitality for the moments that make a place feel like yours.</p>
          {routeLink('/booking', <>Find your stay <ArrowRight size={15} /></>, 'public-book-link')}
        </div>
        <span className="about-masthead-caption">THE VELVET HOUSE · A QUIETER KIND OF LUXURY</span>
      </section>

      <section className="about-introduction">
        <div className="about-introduction-visual">
          <div className="about-introduction-photo" role="img" aria-label="A thoughtfully prepared guest room" />
          <div className="about-introduction-detail" role="img" aria-label="Natural textures and details in a welcoming room" />
          <span className="about-image-note"><Sparkles size={16} /> MADE FOR THE MOMENTS IN BETWEEN</span>
        </div>
        <div className="about-introduction-copy">
          <span className="public-eyebrow"><i /> THE ART OF BEING HERE</span>
          <h2>Hospitality should feel<br />like <em>exhaling.</em></h2>
          <p>A good stay is more than a beautiful room. It is the ease of being welcomed, the comfort of knowing the details have been considered, and the freedom to settle into your own rhythm.</p>
          <p>That is the feeling we are building at The Velvet House: a thoughtful Lagos retreat shaped around genuine warmth and the simple pleasure of feeling at home.</p>
          <span className="about-signature">Welcome to The Velvet House</span>
        </div>
      </section>

      <section className="about-principles">
        <div className="about-section-heading">
          <span className="public-eyebrow"><i /> WHAT MATTERS TO US</span>
          <h2>Considered in every<br /><em>little detail.</em></h2>
        </div>
        <div className="about-principles-grid">
          <article className="about-principle-card"><span className="about-principle-icon"><Sparkles size={20} /></span><span className="about-principle-index">01 / THE WELCOME</span><h3>Warmth, without fuss.</h3><p>People remember how a place made them feel. We want every hello to feel sincere, every detail to feel considered, and every guest to feel at ease.</p></article>
          <article className="about-principle-card"><span className="about-principle-icon"><BedDouble size={20} /></span><span className="about-principle-index">02 / THE SPACE</span><h3>Room to find your rhythm.</h3><p>Spaces should make it easier to pause, recharge, and feel like yourself, whether you are here for a night or a little longer.</p></article>
          <article className="about-principle-card"><span className="about-principle-icon"><ShieldCheck size={20} /></span><span className="about-principle-index">03 / THE CARE</span><h3>Thoughtful, all the way through.</h3><p>From planning a stay to getting help while you are here, good hospitality means making care feel natural and dependable.</p></article>
        </div>
      </section>

      <section className="about-lagos">
        <div className="about-lagos-visual" role="img" aria-label="A calm, light-filled hotel space with natural textures" />
        <div className="about-lagos-copy">
          <span className="public-eyebrow"><i /> ROOTED IN LAGOS</span>
          <h2>A city with its own<br /><em>beautiful rhythm.</em></h2>
          <p>Lagos is full of movement, colour, and possibility. We imagine The Velvet House as a place to return to its quieter side: a welcoming base where you can take a breath, make your plans, and feel looked after.</p>
          <p>Our story is still unfolding, and we believe the best way to tell it is through the care guests experience for themselves.</p>
          {routeLink('/experience', <>Discover the experience <ArrowRight size={15} /></>, 'public-action-button')}
        </div>
      </section>

      <section className="about-values">
        <div><span>01</span><strong>Arrive</strong><p>A warm welcome, at your own pace.</p></div>
        <div><span>02</span><strong>Unwind</strong><p>A little more space to feel at home.</p></div>
        <div><span>03</span><strong>Feel cared for</strong><p>Thoughtful help, whenever you need it.</p></div>
      </section>

      <section className="about-closing">
        <div className="about-closing-image" role="img" aria-label="An inviting hotel interior at the end of the day" />
        <div className="about-closing-shade" />
        <div className="about-closing-copy">
          <span className="public-eyebrow"><i /> YOUR STORY STARTS HERE</span>
          <h2>Make room<br />for <em>yourself.</em></h2>
          <p>We would love to welcome you to The Velvet House.</p>
          {routeLink('/booking', <>Book your stay <ArrowRight size={15} /></>, 'public-book-link')}
        </div>
      </section>
    </main>}
    {pathname === '/restaurant' && <main className="restaurant-page">
      <section className="restaurant-hero" aria-label="Restaurant and bar photography">
        <img key={restaurantPhotos[activeRestaurantPhotoIndex % restaurantPhotos.length]} src={restaurantPhotos[activeRestaurantPhotoIndex % restaurantPhotos.length]} alt={restaurantProfile.published ? `${restaurantProfile.restaurantName} and ${restaurantProfile.barName}` : 'Representative dining and hospitality photography'} onError={(event) => { event.currentTarget.style.visibility = 'hidden' }} />
        <div className="restaurant-hero-shade" />
        <div className="restaurant-hero-copy"><span className="public-eyebrow"><i /> DINING AT THE VELVET HOUSE</span><h1>Good taste.<br /><em>Good company.</em></h1><p>Restaurant & Bar</p></div>
        <div className="restaurant-hero-caption"><span>{hotelProfile.name.toUpperCase()}{hotelLocationLabel && <> <i /> {hotelLocationLabel.toUpperCase()}</>}</span><span>{restaurantProfile.published ? `${String(activeRestaurantPhotoIndex + 1).padStart(2, '0')} / ${String(restaurantPhotos.length).padStart(2, '0')}` : 'DINING PREVIEW'}</span></div>
        <div className="restaurant-hero-controls" aria-label="Dining photo slideshow">
          <button type="button" aria-label="Previous dining photo" onClick={() => setActiveRestaurantPhotoIndex((index) => (index - 1 + restaurantPhotos.length) % restaurantPhotos.length)}><ChevronLeft size={18} /></button>
          <span>{String(activeRestaurantPhotoIndex + 1).padStart(2, '0')} <i /> {String(restaurantPhotos.length).padStart(2, '0')}</span>
          <button type="button" aria-label="Next dining photo" onClick={() => setActiveRestaurantPhotoIndex((index) => (index + 1) % restaurantPhotos.length)}><ChevronRight size={18} /></button>
        </div>
      </section>
      {restaurantProfileError && <div className="restaurant-load-error" role="alert"><span>{restaurantProfileError}</span><button type="button" onClick={() => setPageRequestNonce((nonce) => nonce + 1)}>Retry <ArrowRight size={14} /></button></div>}
      {restaurantProfileLoading && <div className="restaurant-loading" role="status">Loading the latest restaurant and bar details…</div>}
      {!restaurantProfile.published && !restaurantProfileLoading && <div className="restaurant-preview-note"><ShieldCheck size={16} /> Dining information is being prepared by the hotel. Details below are not yet published or available for booking.</div>}
      <section className="restaurant-intro-section">
        <div className="restaurant-section-heading"><span className="public-eyebrow"><i /> AT THE TABLE</span><h2>A place to gather,<br /><em>a moment to savour.</em></h2></div>
        <div className="restaurant-intro-grid">
          <div className="restaurant-story"><span className="restaurant-index">01 / THE RESTAURANT</span><h3>{restaurantProfile.restaurantName}</h3><p>{restaurantProfile.published ? restaurantProfile.restaurantDescription : 'A considered dining experience is taking shape. The hotel will share the restaurant story, menu, and service details here as soon as they are confirmed.'}</p><div className="restaurant-detail-actions">{routeLink('/enquiry?topic=restaurant', <>Ask about dining <ArrowRight size={14} /></>, 'public-action-button')}{routeLink('/booking', <>Book your stay <ArrowRight size={14} /></>, 'restaurant-text-link')}</div></div>
          <div className="restaurant-facts">
            <article><span><Clock3 size={17} /> HOURS</span><h4>Restaurant hours</h4>{restaurantProfile.published && restaurantProfile.restaurantHours.length ? <ul>{restaurantProfile.restaurantHours.map((line) => <li key={line}>{line}</li>)}</ul> : <p>Hours will be confirmed by the hotel.</p>}</article>
            <article><span><Shirt size={17} /> GUEST GUIDANCE</span><h4>Dress code</h4><p>{restaurantProfile.published ? restaurantProfile.dressCode : 'Please contact the hotel for current guidance.'}</p></article>
            <article><span><Sun size={17} /> A LITTLE OUTDOORS</span><h4>The terrace</h4><p>{restaurantProfile.published ? restaurantProfile.terraceDetails : 'Terrace access and service details will be shared once confirmed.'}</p></article>
          </div>
        </div>
      </section>
      <section className="restaurant-bar-section">
        <div className="restaurant-bar-photo"><img src={restaurantPhotos[(activeRestaurantPhotoIndex + 1) % restaurantPhotos.length]} alt={restaurantProfile.published ? restaurantProfile.barName : 'Representative bar and hospitality photography'} onError={(event) => { event.currentTarget.style.visibility = 'hidden' }} /><span>02 / THE BAR</span></div>
        <div className="restaurant-bar-copy"><span className="public-eyebrow"><i /> WHEN THE EVENING DRAWS IN</span><h2>One more for<br /><em>the conversation.</em></h2><h3>{restaurantProfile.barName}</h3><p>{restaurantProfile.published ? restaurantProfile.barDescription : 'The bar is a space for a relaxed pause and good conversation. Verified details and service information will be added by the hotel.'}</p><div className="restaurant-bar-meta"><div><strong>HOURS</strong>{restaurantProfile.published && restaurantProfile.barHours.length ? restaurantProfile.barHours.map((line) => <span key={line}>{line}</span>) : <span>To be confirmed</span>}</div><div><strong>HIGHLIGHTS</strong>{restaurantProfile.published && restaurantProfile.barHighlights.length ? restaurantProfile.barHighlights.map((line) => <span key={line}>{line}</span>) : <span>Details to follow</span>}</div></div>{routeLink('/enquiry?topic=bar', <>Ask the hotel about the bar <ArrowRight size={14} /></>, 'restaurant-text-link')}</div>
      </section>
      <section className="restaurant-endnote"><span className="public-eyebrow"><i /> GOOD THINGS, TAKEN AT YOUR PACE</span><p>For menus, table reservations, dietary requests, and current availability, our team will be glad to help.</p>{routeLink('/enquiry?topic=restaurant', <>Make a dining enquiry <ArrowRight size={15} /></>, 'public-book-link')}</section>
    </main>}
    {pathname === '/spa' && <SpaWellnessPage profile={spaProfile} photos={spaPhotos} activePhotoIndex={activeSpaPhotoIndex} onPhotoChange={setActiveSpaPhotoIndex} loading={spaProfileLoading} error={spaProfileError} onRetry={() => setPageRequestNonce((nonce) => nonce + 1)} hotelName={hotelProfile.name} hotelLocationLabel={hotelLocationLabel} routeLink={routeLink} />}
    {pathname === '/gallery' && <main className="cappa-gallery-page">
      <section className="cappa-gallery-banner" aria-labelledby="gallery-page-title"><div className="cappa-gallery-banner-inner"><span>Images &amp; Videos</span><h1 id="gallery-page-title">Our Gallery</h1></div></section>
      <section className="cappa-gallery-image-section" aria-labelledby="gallery-images-heading">
        <div className="cappa-gallery-container">
          <div className="cappa-gallery-section-title"><span>Images</span><h2 id="gallery-images-heading">Image Gallery</h2></div>
          {!galleryLoading && !galleryError && galleryMode === 'preview' && <div className="cappa-gallery-preview-note"><ShieldCheck size={15} /> Representative preview photography · approved hotel images appear here after publication.</div>}
          {galleryLoading && <div className="cappa-gallery-state" role="status">Gathering hotel photography and films…</div>}
          {galleryError && <div className="cappa-gallery-state" role="alert"><CircleHelp size={20} /><span>Could not load gallery images: {galleryError}</span><button className="public-action-button" onClick={() => setPageRequestNonce((nonce) => nonce + 1)}>Try again <ArrowRight size={15} /></button></div>}
          {!galleryLoading && !galleryError && <>
            {galleryItems.filter((item) => item.mediaType === 'image').length > 0
              ? <div className="cappa-gallery-image-grid">{galleryItems.filter((item) => item.mediaType === 'image').map((item, index) => <button className={`cappa-gallery-image-card cappa-gallery-image-card-${index % 8}`} key={item.id} type="button" onClick={() => setSelectedGalleryItem(item)} aria-label={`View image: ${item.title}`}>
                <img src={item.src} alt={item.altText} loading="lazy" />
                <span className="cappa-gallery-zoom" aria-hidden="true"><ExternalLink size={19} /></span>
                <span className="cappa-gallery-image-caption">{item.title}</span>
              </button>)}</div>
              : <div className="cappa-gallery-state"><Images size={20} /><span>No hotel images have been published yet.</span></div>}
          </>}
        </div>
      </section>
      <section className="cappa-gallery-video-section" aria-labelledby="gallery-videos-heading">
        <div className="cappa-gallery-container">
          <div className="cappa-gallery-section-title"><span>Videos</span><h2 id="gallery-videos-heading">Video Gallery</h2></div>
          {galleryLoading && <div className="cappa-gallery-state" role="status">Loading video gallery…</div>}
          {galleryError && <div className="cappa-gallery-state" role="alert"><CircleHelp size={20} /><span>Could not load gallery videos: {galleryError}</span><button className="public-action-button" onClick={() => setPageRequestNonce((nonce) => nonce + 1)}>Try again <ArrowRight size={15} /></button></div>}
          {!galleryLoading && !galleryError && <>
            {galleryItems.filter((item) => item.mediaType === 'video').length > 0
              ? <div className="cappa-gallery-video-grid">{galleryItems.filter((item) => item.mediaType === 'video').map((item, index) => {
                const imageItems = galleryItems.filter((galleryItem) => galleryItem.mediaType === 'image')
                const poster = imageItems.find((image) => image.category === item.category)?.src ?? imageItems[index % Math.max(imageItems.length, 1)]?.src ?? '/images/rooms/rooms-banner.jpg'
                return <button className={`cappa-gallery-video-card ${index < 2 ? 'cappa-gallery-video-card-half' : 'cappa-gallery-video-card-third'}`} key={item.id} type="button" onClick={() => setSelectedGalleryItem(item)} aria-label={`Play video: ${item.title}`}>
                  <img src={poster} alt="" loading="lazy" />
                  <span className="cappa-gallery-play" aria-hidden="true"><Play size={19} fill="currentColor" /></span>
                  <span className="cappa-gallery-video-title">{item.title}</span>
                </button>
              })}</div>
              : <div className="cappa-gallery-state cappa-gallery-video-empty"><Play size={20} /><span>Hotel films will appear here once they are published.</span></div>}
          </>}
        </div>
      </section>
    </main>}
    {pathname === '/gallery' && selectedGalleryItem && <div className="cappa-gallery-lightbox" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelectedGalleryItem(null) }}>
      <section className="cappa-gallery-dialog" role="dialog" aria-modal="true" aria-label={`${selectedGalleryItem.title} gallery item`}>
        <button className="cappa-gallery-close" type="button" aria-label="Close gallery viewer" onClick={() => setSelectedGalleryItem(null)}><X size={20} /></button>
        {selectedGalleryItem.mediaType === 'video' ? <video src={selectedGalleryItem.src} controls autoPlay playsInline aria-label={selectedGalleryItem.altText} /> : <img src={selectedGalleryItem.src} alt={selectedGalleryItem.altText} />}
        <div className="cappa-gallery-dialog-caption"><span>{selectedGalleryItem.category.replaceAll('_', ' ')}</span><strong>{selectedGalleryItem.title}</strong>{selectedGalleryItem.caption && <p>{selectedGalleryItem.caption}</p>}</div>
      </section>
    </div>}
    {pathname === '/testimonials' && <GuestTestimonialsPage routeLink={routeLink} propertySlug={selectedPropertySlug} />}
    {pathname === '/news' || pathname.startsWith('/news/') ? <HotelNewsPage pathname={pathname} routeLink={routeLink} propertySlug={selectedPropertySlug} hotelName={hotelProfile.name} hotelLocationLabel={hotelLocationLabel} /> : null}
    {pathname === '/experience' && <main className="public-page editorial-page"><div className="public-page-heading"><span className="public-eyebrow"><i /> THE ART OF BEING HERE</span><h1>Good hospitality<br /><em>is a feeling.</em></h1><p>A quieter kind of luxury, shaped around the moments that make a stay memorable.</p></div><div className="editorial-content"><h2>Thoughtful, never overdone.</h2><p>From a warm welcome after a long journey to the calm of a well-prepared room, The Velvet House is designed to make it easier to slow down and feel at home.</p><p>Our team is here to help you make the most of your time in Lagos. Guest services and in-stay requests are available through the secure guest dashboard during an active, verified stay.</p>{routeLink('/rooms', <>Explore rooms & suites <ArrowRight size={16} /></>, 'public-book-link')}</div></main>}
    {pathname === '/location' && <main className="public-page locations-page">
      <div className="public-page-heading"><span className="public-eyebrow"><i /> FIND YOUR WAY HERE</span><h1>Find your <em>place.</em></h1><p>{locations.length > 1 ? 'Explore our hotels and choose the location that feels right for your stay.' : `${hotelProfile.name}${hotelLocationLabel ? ` · ${hotelLocationLabel}` : ''}`}</p></div>
      <section className="hotel-locations-section">
        <div className="hotel-locations-map-panel"><HotelLocationsMap locations={locations} /></div>
        {locations.length ? <div className="hotel-location-cards">{locations.map((location) => {
          const address = [location.address, location.city, location.country].filter(Boolean).join(', ')
          const directionsUrl = location.latitude !== null && location.longitude !== null
            ? `https://www.openstreetmap.org/?mlat=${location.latitude}&mlon=${location.longitude}#map=16/${location.latitude}/${location.longitude}`
            : `https://www.openstreetmap.org/search?query=${encodeURIComponent(address)}`
          return <article className={`hotel-location-card${location.slug === selectedPropertySlug ? ' is-selected' : ''}`} key={location.slug}>
            <span className="public-eyebrow"><i /> {location.city}, {location.country}</span>
            <h2>{location.name}</h2>
            <p>{address || 'Address details are being prepared by the hotel.'}</p>
            <div className="hotel-location-actions"><a href={directionsUrl} target="_blank" rel="noreferrer"><MapPin size={15} /> Directions</a><button type="button" onClick={() => selectProperty(location.slug)}>{location.slug === selectedPropertySlug ? 'Selected location' : 'Explore this hotel'} <ArrowRight size={14} /></button></div>
          </article>
        })}</div> : <div className="locations-no-properties"><h2>Hotel locations are being prepared.</h2><p>Published properties will appear here with their verified addresses and directions.</p></div>}
      </section>
    </main>}
    {pathname === '/booking' && <main className="public-page booking-page">
      <div className="booking-print-brand"><img src="/brand/velvet-compass-light.svg" alt="Velvet Compass" /><div><strong>Booking request form</strong><span>{hotelProfile.name} · {hotelProfile.city}, {hotelProfile.country}</span></div></div>
      <div className="booking-print-actions"><button type="button" className="public-book-link" onClick={() => window.print()}><Printer size={16} /> Print booking form</button></div>
      <div className="public-page-heading"><span className="public-eyebrow"><i /> MAKE IT YOURS</span><h1>Plan your <em>stay.</em></h1><p>Share your stay dates, room and guest details, identification, and emergency contact so the hotel can review your request. Availability and rates are confirmed by the hotel.</p></div>
      <form className="booking-form guest-booking-form" onSubmit={(event) => void submitEnquiry(event, 'booking')}>
        <div className="guest-booking-section"><span className="guest-booking-section-title">01 · YOUR STAY</span>
          <label>Check in<input type="date" name="checkIn" defaultValue={arrival} min={dateInputValue()} onChange={(event) => {
            const form = event.currentTarget.form
            const checkOut = form?.elements.namedItem('checkOut')
            const identityExpiry = form?.elements.namedItem('identityDocumentExpiry')
            if (!(checkOut instanceof HTMLInputElement)) return
            const minimumDeparture = nextDateInputValue(event.currentTarget.value)
            checkOut.min = minimumDeparture
            if (checkOut.value < minimumDeparture) checkOut.value = minimumDeparture
            if (identityExpiry instanceof HTMLInputElement) identityExpiry.min = nextDateInputValue(checkOut.value)
          }} required /></label>
          <label>Check out<input type="date" name="checkOut" defaultValue={departure} min={nextDateInputValue(arrival)} onChange={(event) => {
            const identityExpiry = event.currentTarget.form?.elements.namedItem('identityDocumentExpiry')
            if (identityExpiry instanceof HTMLInputElement) identityExpiry.min = nextDateInputValue(event.currentTarget.value)
          }} required /></label>
          <label>Adults<select name="adults" defaultValue={adultCount}>{Array.from({ length: 10 }, (_, index) => <option value={index + 1} key={index}>{index + 1} {index === 0 ? 'adult' : 'adults'}</option>)}</select></label>
          <label>Children<select name="children" defaultValue={childCount}>{Array.from({ length: 6 }, (_, index) => <option value={index} key={index}>{index} {index === 1 ? 'child' : 'children'}</option>)}</select></label>
          <label>Rooms<select name="rooms" defaultValue={roomCount}>{Array.from({ length: 5 }, (_, index) => <option value={index + 1} key={index}>{index + 1} {index === 0 ? 'room' : 'rooms'}</option>)}</select></label>
          <label>Room type<select name="roomSlug" defaultValue={searchParams.get('room') ?? ''} required><option value="" disabled>Select a room</option>{rooms.map((room) => <option value={room.slug} key={room.slug}>{room.name}</option>)}</select></label>
        </div>
        <div className="guest-booking-section"><span className="guest-booking-section-title">02 · PRIMARY GUEST</span>
          <label>Full legal name<input name="name" autoComplete="name" minLength={2} maxLength={120} required /></label>
          <label>Email address<input name="email" type="email" autoComplete="email" maxLength={254} required /></label>
          <label>Phone number<input name="phone" type="tel" autoComplete="tel" inputMode="tel" minLength={5} maxLength={40} placeholder="+234 800 000 0000" required /></label>
        </div>
        <div className="guest-booking-section"><span className="guest-booking-section-title">03 · HOME ADDRESS</span>
          <p className="booking-section-description">Enter the guest’s current residential address. Address details are available only to authorized hotel employees handling reservations.</p>
          <label>Street address<input name="guest_address_line1" autoComplete="address-line1" minLength={3} maxLength={160} required /></label>
          <label>Apartment, unit, etc. <span className="booking-field-optional">Optional</span><input name="guest_address_line2" autoComplete="address-line2" maxLength={120} /></label>
          <label>City / town<input name="guest_address_city" autoComplete="address-level2" minLength={2} maxLength={100} required /></label>
          <label>State / province / region<input name="guest_address_region" autoComplete="address-level1" minLength={2} maxLength={100} required /></label>
          <label>Postal / ZIP code <span className="booking-field-optional">If applicable</span><input name="guest_address_postal_code" autoComplete="postal-code" maxLength={20} /></label>
          <label>Country<select name="guest_address_country" autoComplete="country" defaultValue="" required><option value="" disabled>Select country</option>{countries.map(({ code, name }) => <option value={code} key={code}>{name}</option>)}</select></label>
        </div>
        <div className="guest-booking-section"><span className="guest-booking-section-title">04 · IDENTIFICATION</span>
          <p className="booking-section-description">Provide valid identification details for verification at check-in. Do not upload or email document images.</p>
          <label>Document type<select name="identityDocumentType" defaultValue="" required><option value="" disabled>Select document type</option><option value="passport">Passport</option><option value="national_id">National identity card</option><option value="drivers_license">Driver’s licence</option><option value="residence_permit">Residence permit</option></select></label>
          <label>Document number<input name="identityDocumentNumber" autoComplete="off" maxLength={64} required /></label>
          <label>Issuing country<select name="identityDocumentCountry" autoComplete="country" defaultValue="" required><option value="" disabled>Select country</option>{countries.map(({ code, name }) => <option value={code} key={code}>{name}</option>)}</select></label>
          <label>Expiry date<input type="date" name="identityDocumentExpiry" min={nextDateInputValue(departure)} required /></label>
        </div>
        <div className="guest-booking-section"><span className="guest-booking-section-title">05 · EMERGENCY CONTACT</span>
          <p className="booking-section-description">Provide a trusted emergency contact. Their information is used only for reservation and guest-safety needs.</p>
          <label>Full name<input name="nextOfKinName" autoComplete="off" maxLength={120} required /></label>
          <label>Relationship<input name="nextOfKinRelationship" autoComplete="off" maxLength={80} required /></label>
          <label>Phone number<input name="nextOfKinPhone" type="tel" autoComplete="off" inputMode="tel" minLength={5} maxLength={40} placeholder="+234 800 000 0000" required /></label>
          <label>Email address<input name="nextOfKinEmail" type="email" autoComplete="off" maxLength={254} required /></label>
        </div>
        <div className="guest-booking-section"><span className="guest-booking-section-title">06 · EMERGENCY CONTACT ADDRESS</span>
          <p className="booking-section-description">Provide the emergency contact’s current address so the hotel can identify and reach them if required.</p>
          <label>Street address<input name="next_of_kin_address_line1" autoComplete="off" minLength={3} maxLength={160} required /></label>
          <label>Apartment, unit, etc. <span className="booking-field-optional">Optional</span><input name="next_of_kin_address_line2" autoComplete="off" maxLength={120} /></label>
          <label>City / town<input name="next_of_kin_address_city" autoComplete="off" minLength={2} maxLength={100} required /></label>
          <label>State / province / region<input name="next_of_kin_address_region" autoComplete="off" minLength={2} maxLength={100} required /></label>
          <label>Postal / ZIP code <span className="booking-field-optional">If applicable</span><input name="next_of_kin_address_postal_code" autoComplete="off" maxLength={20} /></label>
          <label>Country<select name="next_of_kin_address_country" autoComplete="off" defaultValue="" required><option value="" disabled>Select country</option>{countries.map(({ code, name }) => <option value={code} key={code}>{name}</option>)}</select></label>
        </div>
        <div className="guest-booking-section"><span className="guest-booking-section-title">07 · ARRIVAL & PREFERENCES</span>
          <p className="booking-section-description">Optional details help the hotel prepare a comfortable arrival. Share only information relevant to this stay.</p>
          <label>Nationality <span className="booking-field-optional">Optional</span><select name="guestNationality" autoComplete="country" defaultValue=""><option value="">Select nationality</option>{countries.map(({ code, name }) => <option value={code} key={code}>{name}</option>)}</select></label>
          <label>Preferred language <span className="booking-field-optional">Optional</span><input name="preferredLanguage" autoComplete="language" maxLength={80} placeholder="e.g. English" /></label>
          <label>Estimated arrival time · hotel local time <span className="booking-field-optional">Optional</span><input name="arrivalTime" type="time" /></label>
          <label>Accessibility needs <span className="booking-field-optional">Optional</span><textarea name="accessibilityNeeds" rows={3} maxLength={1000} placeholder="Share arrangements that would make your stay accessible. No medical history needed." /></label>
          <label>Dietary requirements <span className="booking-field-optional">Optional</span><textarea name="dietaryRequirements" rows={3} maxLength={500} placeholder="Share dietary requirements relevant to your stay." /></label>
        </div>
        <label className="booking-message-field">Special requests or notes <span className="booking-field-optional">Optional</span><textarea name="message" rows={4} maxLength={2000} placeholder="Share any other details that will help us prepare for your stay." /></label>
        <label className="guest-data-consent"><input type="checkbox" name="guestDataConsent" required /> I confirm these details are accurate and authorize the hotel to use my contact, address, identification, arrival preferences, and emergency-contact information to review and administer this reservation. Access is restricted to authorized hotel employees.</label>
        <div className="booking-form-note"><ShieldCheck size={16} /> Submitting this form sends a booking request, not a confirmed stay or payment. The hotel creates your guest account only after accepting the reservation and emails you a secure, unique sign-in link. Optional access and dietary notes should be limited to what the hotel needs to prepare for this stay; do not include medical history.</div>
        <button type="submit" className="public-book-link" disabled={submittingEnquiry}>{submittingEnquiry ? 'Sending secure booking request…' : <>Send booking request <ArrowRight size={16} /></>}</button>
      </form>
    </main>}
    {pathname === '/room-enquiry' && <main className="public-page room-enquiry-page">
      <section className="room-enquiry-hero">
        <div className="room-enquiry-hero-copy">
          <span className="room-enquiry-kicker"><i /> PERSONAL ROOM ENQUIRY <span>01 / THE VELVET HOUSE</span></span>
          <h1>Let’s find your<br /><em>kind of room.</em></h1>
          <p>Share what matters to you. Our Front Desk team will help with the details and get back to you personally.</p>
        </div>
        {selectedEnquiryRoom
          ? <div className={`room-enquiry-hero-image ${selectedEnquiryRoom.image}`} role="img" aria-label={`${selectedEnquiryRoom.name} guest room`} />
          : <div className="room-enquiry-hero-image public-room-one" role="img" aria-label="A thoughtfully prepared guest room" />}
      </section>
      <div className="room-enquiry-layout">
        <div className="room-enquiry-main">
          {selectedEnquiryRoom && <div className="room-enquiry-selected">
            <div className={`room-card-photo ${selectedEnquiryRoom.image}`} role="img" aria-label={`${selectedEnquiryRoom.name} guest room`} />
            <div><span className="room-enquiry-overline">YOUR ROOM OF INTEREST</span><h2>{selectedEnquiryRoom.name}</h2><p>{selectedEnquiryRoom.detail}</p></div>
            <BedDouble className="room-enquiry-room-icon" size={22} aria-hidden="true" />
          </div>}
          <form className="room-enquiry-form" onSubmit={(event) => void submitEnquiry(event, 'contact')}>
            <div className="room-enquiry-form-heading"><span>01</span><div><h2>Tell us what you’re looking for</h2><p>A few details help us give you a useful answer.</p></div></div>
            <label className="room-enquiry-field room-enquiry-full">Room or suite
              <select name="roomSlug" defaultValue={selectedEnquiryRoom?.slug ?? ''} required>
                <option value="" disabled>Select a room</option>{roomCatalog.map((room) => <option value={room.slug} key={room.slug}>{room.name}</option>)}
              </select>
            </label>
            <label className="room-enquiry-field">What can we help with?
              <select name="enquiryTopic" defaultValue="Availability and dates">
                <option>Availability and dates</option><option>Rates and inclusions</option><option>Room features and amenities</option><option>Special arrangements</option><option>Something else</option>
              </select>
            </label>
            <div className="room-enquiry-form-heading room-enquiry-contact-heading"><span>02</span><div><h2>Where can we reach you?</h2><p>We’ll only use these details to reply to this enquiry.</p></div></div>
            <label className="room-enquiry-field">Your name<input name="name" autoComplete="name" maxLength={120} placeholder="Name you’d like us to use" required /></label>
            <label className="room-enquiry-field">Email address<input name="email" type="email" autoComplete="email" maxLength={254} placeholder="you@example.com" required /></label>
            <label className="room-enquiry-field room-enquiry-full">Phone number <span>Optional</span><input name="phone" type="tel" autoComplete="tel" maxLength={40} placeholder="+234" /></label>
            <label className="room-enquiry-field room-enquiry-full">Your message<textarea name="message" rows={5} maxLength={1800} placeholder="Tell us what you’d like to know or any details that would help us advise you." required /></label>
            <div className="room-enquiry-form-footer"><span><ShieldCheck size={16} /> Your details are shared only with the hotel team handling your enquiry.</span><button type="submit" className="public-book-link" disabled={submittingEnquiry}>{submittingEnquiry ? 'Sending your enquiry…' : <>Send room enquiry <ArrowRight size={16} /></>}</button></div>
          </form>
        </div>
        <aside className="room-enquiry-aside">
          <span className="room-enquiry-overline">A PERSONAL RESPONSE</span><h2>Consider it<br /><em>taken care of.</em></h2>
          <p>Your enquiry goes to our Guest Services team and hotel leadership, so the right person can follow up.</p>
          <ol><li><span>01</span><div><strong>We receive your note</strong><small>Your room and question go straight to the hotel team.</small></div></li><li><span>02</span><div><strong>We check the details</strong><small>Our team confirms current information with you.</small></div></li><li><span>03</span><div><strong>You hear from us</strong><small>We reply using the contact details you provided.</small></div></li></ol>
          <div className="room-enquiry-aside-contact"><PhoneCall size={17} /><span><small>PREFER TO CALL?</small>{hotelProfile.phone ? <a href={`tel:${hotelProfile.phone}`}>{hotelProfile.phone}</a> : routeLink('/contact', 'Contact the hotel')}</span></div>
          <p className="room-enquiry-disclaimer">An enquiry is not a reservation. Rates and availability are confirmed by the hotel.</p>
        </aside>
      </div>
    </main>}
    {pathname === '/enquiry' && <main className="public-page editorial-page enquiry-page">
      <div className="public-page-heading"><span className="public-eyebrow"><i /> {enquiryConfig.eyebrow}</span><h1>{isCareerApplication ? `Apply for ${searchParams.get('role') || 'this role'}.` : enquiryConfig.title}</h1><p>{isCareerApplication ? 'Share a little about your relevant experience. The application goes directly to the hotel’s private Human Resources review queue.' : enquiryConfig.description}</p></div>
      <form className="booking-form contact-form" onSubmit={(event) => void submitEnquiry(event, 'contact')}>
        <input type="hidden" name="enquiryCategory" value={requestedEnquiryTopic in enquiryTopics ? requestedEnquiryTopic : 'general'} />
        {(requestedEnquiryTopic === 'restaurant' || requestedEnquiryTopic === 'bar') && <>
          <label>Preferred date<input type="date" name="preferredDate" data-enquiry-detail data-enquiry-label="Preferred date" min={dateInputValue()} /></label>
          <label>Preferred time<input type="time" name="preferredTime" data-enquiry-detail data-enquiry-label="Preferred time" /></label>
          <label>Party size<select name="partySize" data-enquiry-detail data-enquiry-label="Party size" defaultValue="2"><option value="1">1 guest</option><option value="2">2 guests</option><option value="3">3 guests</option><option value="4">4 guests</option><option value="5">5 guests</option><option value="6">6 guests</option><option value="7+">7 or more guests</option></select></label>
          <label>Occasion or dietary needs<input name="diningPreferences" data-enquiry-detail data-enquiry-label="Occasion or dietary needs" maxLength={300} placeholder="Optional" /></label>
        </>}
        {requestedEnquiryTopic === 'spa' && <div className="service-enquiry-fields">
          <div className="service-enquiry-heading"><span>01 · YOUR SPA VISIT</span><h2>Shape a moment of restoration.</h2><p>Tell our Spa team what you have in mind. They can confirm the treatments and appointment options available.</p></div>
          <label>Treatment you’re interested in<select name="treatmentInterest" data-enquiry-detail data-enquiry-label="Treatment interest" defaultValue="I’d like a recommendation"><option>I’d like a recommendation</option><option>Massage</option><option>Body treatment</option><option>Relaxation treatment</option><option>Another treatment</option></select></label>
          <label>Preferred treatment length<select name="treatmentLength" data-enquiry-detail data-enquiry-label="Preferred treatment length" defaultValue="Please advise"><option>Please advise</option><option>Up to 30 minutes</option><option>About 60 minutes</option><option>More than 60 minutes</option></select></label>
          <label>Preferred appointment date<input type="date" name="preferredDate" data-enquiry-detail data-enquiry-label="Preferred appointment date" min={dateInputValue()} /></label>
          <label>Preferred appointment time<input type="time" name="preferredTime" data-enquiry-detail data-enquiry-label="Preferred appointment time" /></label>
          <label className="service-enquiry-full">Any preferences for your visit?<textarea name="spaPreferences" data-enquiry-detail data-enquiry-label="Spa visit preferences" rows={3} maxLength={400} placeholder="Share preferences relevant to arranging your visit. Please do not include medical or sensitive personal information." /></label>
        </div>}
        {requestedEnquiryTopic === 'fitness' && <div className="service-enquiry-fields">
          <div className="service-enquiry-heading"><span>01 · FITNESS & MOVEMENT</span><h2>Make your time to move count.</h2><p>Let the team know what you need to plan a comfortable visit to the fitness facilities.</p></div>
          <label>Your main interest<select name="fitnessInterest" data-enquiry-detail data-enquiry-label="Fitness interest" defaultValue="Facility access and information"><option>Facility access and information</option><option>Equipment and available facilities</option><option>Movement or exercise options</option><option>Guidance for my visit</option><option>Something else</option></select></label>
          <label>How will you be visiting?<select name="fitnessGuestType" data-enquiry-detail data-enquiry-label="Fitness guest type" defaultValue="Hotel guest"><option>Hotel guest</option><option>Visiting the hotel</option><option>Not sure yet</option></select></label>
          <label>Preferred visit date<input type="date" name="preferredDate" data-enquiry-detail data-enquiry-label="Preferred fitness visit date" min={dateInputValue()} /></label>
          <label>Approximate arrival time<input type="time" name="preferredTime" data-enquiry-detail data-enquiry-label="Preferred fitness visit time" /></label>
          <label className="service-enquiry-full">What would you like the team to clarify?<textarea name="fitnessQuestion" data-enquiry-detail data-enquiry-label="Fitness question" rows={3} maxLength={400} placeholder="For example, ask about access arrangements, facilities, or what to bring." /></label>
        </div>}
        {requestedEnquiryTopic === 'wellness' && <div className="service-enquiry-fields">
          <div className="service-enquiry-heading"><span>01 · WELLNESS EXPERIENCES</span><h2>Find the experience that feels right.</h2><p>Share the kind of wellness experience you’re exploring. The team will confirm what is currently offered.</p></div>
          <label>Area of interest<select name="wellnessInterest" data-enquiry-detail data-enquiry-label="Wellness interest" defaultValue="I’d like a recommendation"><option>I’d like a recommendation</option><option>Mindfulness or relaxation</option><option>Movement-based experience</option><option>Time to recharge</option><option>Another kind of experience</option></select></label>
          <label>Preferred setting<select name="wellnessSetting" data-enquiry-detail data-enquiry-label="Preferred wellness setting" defaultValue="Please recommend"><option>Please recommend</option><option>Individual experience</option><option>Shared experience</option><option>Either is suitable</option></select></label>
          <label>Preferred date<input type="date" name="preferredDate" data-enquiry-detail data-enquiry-label="Preferred wellness date" min={dateInputValue()} /></label>
          <label>Number of guests<input type="number" name="partySize" data-enquiry-detail data-enquiry-label="Wellness party size" min={1} max={20} defaultValue={1} /></label>
          <label className="service-enquiry-full">What would make this experience work for you?<textarea name="wellnessPreferences" data-enquiry-detail data-enquiry-label="Wellness preferences" rows={3} maxLength={400} placeholder="Share practical preferences or questions; please avoid medical or sensitive personal details." /></label>
        </div>}
        {requestedEnquiryTopic === 'pool' && <div className="service-enquiry-fields">
          <div className="service-enquiry-heading"><span>01 · HEALTH CLUB & POOL</span><h2>Plan a refreshing visit.</h2><p>Ask about pool and health club access so the team can confirm current arrangements before you arrive.</p></div>
          <label>Your visit type<select name="poolVisitType" data-enquiry-detail data-enquiry-label="Pool visit type" defaultValue="Hotel guest"><option>Hotel guest</option><option>Visiting the hotel</option><option>Planning a future stay</option><option>Not sure yet</option></select></label>
          <label>Number of visitors<input type="number" name="partySize" data-enquiry-detail data-enquiry-label="Number of pool visitors" min={1} max={20} defaultValue={1} /></label>
          <label>Preferred visit date<input type="date" name="preferredDate" data-enquiry-detail data-enquiry-label="Preferred pool visit date" min={dateInputValue()} /></label>
          <label>Approximate arrival time<input type="time" name="preferredTime" data-enquiry-detail data-enquiry-label="Preferred pool visit time" /></label>
          <label className="service-enquiry-full">What would you like to confirm?<select name="poolQuestion" data-enquiry-detail data-enquiry-label="Pool question" defaultValue="Access and visiting arrangements"><option>Access and visiting arrangements</option><option>Opening hours</option><option>Facilities and guest guidance</option><option>Accessibility arrangements</option><option>Something else</option></select></label>
        </div>}
        {requestedEnquiryTopic === 'beauty' && <div className="service-enquiry-fields">
          <div className="service-enquiry-heading"><span>01 · BEAUTY TREATMENTS</span><h2>A considered touch, just for you.</h2><p>Tell the Beauty team what you’re interested in and when you hope to visit. They’ll confirm current services and availability.</p></div>
          <label>Treatment you’re considering<select name="beautyInterest" data-enquiry-detail data-enquiry-label="Beauty treatment interest" defaultValue="I’d like a recommendation"><option>I’d like a recommendation</option><option>Facial treatment</option><option>Nail care</option><option>Hair or styling service</option><option>Another beauty service</option></select></label>
          <label>Preferred appointment length<select name="appointmentLength" data-enquiry-detail data-enquiry-label="Preferred appointment length" defaultValue="Please advise"><option>Please advise</option><option>Up to 30 minutes</option><option>About 60 minutes</option><option>More than 60 minutes</option></select></label>
          <label>Preferred appointment date<input type="date" name="preferredDate" data-enquiry-detail data-enquiry-label="Preferred beauty appointment date" min={dateInputValue()} /></label>
          <label>Preferred appointment time<input type="time" name="preferredTime" data-enquiry-detail data-enquiry-label="Preferred beauty appointment time" /></label>
          <label className="service-enquiry-full">Anything the team should know?<textarea name="beautyPreferences" data-enquiry-detail data-enquiry-label="Beauty visit preferences" rows={3} maxLength={400} placeholder="Share service preferences or practical questions. Please do not include medical or sensitive personal information." /></label>
        </div>}
        {requestedEnquiryTopic === 'services' && <>
          <label>Service you’re asking about<select name="serviceInterest" data-enquiry-detail data-enquiry-label="Service interest" defaultValue={searchParams.get('service') ?? ''}><option value="" disabled>Select a service area</option><option>Arrival and departure arrangements</option><option>Accessibility arrangements</option><option>Transport or transfers</option><option>Guest services</option><option>Luggage assistance</option><option>Other</option></select></label>
          <label>Arrival date, if known<input type="date" name="arrivalDate" data-enquiry-detail data-enquiry-label="Arrival date" min={dateInputValue()} /></label>
        </>}
        {requestedEnquiryTopic === 'concierge' && <>
          <label>What would you like help planning?<select name="conciergeInterest" data-enquiry-detail data-enquiry-label="Concierge interest" defaultValue="Local recommendations"><option>Local recommendations</option><option>Places to visit</option><option>Getting around locally</option><option>A special occasion</option><option>Other assistance</option></select></label>
          <label>Preferred date, if known<input type="date" name="preferredDate" data-enquiry-detail data-enquiry-label="Preferred concierge date" min={dateInputValue()} /></label>
        </>}
        {requestedEnquiryTopic === 'transfers' && <>
          <label>Arrival date<input type="date" name="arrivalDate" data-enquiry-detail data-enquiry-label="Transfer arrival date" min={dateInputValue()} /></label>
          <label>Arrival time<input type="time" name="arrivalTime" data-enquiry-detail data-enquiry-label="Transfer arrival time" /></label>
          <label>Flight number<input name="flightNumber" data-enquiry-detail data-enquiry-label="Flight number" maxLength={20} placeholder="Optional" /></label>
          <label>Number of passengers<input type="number" name="partySize" data-enquiry-detail data-enquiry-label="Transfer passenger count" min={1} max={20} defaultValue={1} /></label>
        </>}
        {requestedEnquiryTopic === 'housekeeping' && <>
          <label>What do you need?<select name="housekeepingRequest" data-enquiry-detail data-enquiry-label="Housekeeping request" defaultValue={searchParams.get('request') ?? 'Room refresh'}><option>Room refresh</option><option>Extra towels or amenities</option><option>Laundry</option><option>Housekeeping timing</option><option>Other in-room care</option></select></label>
          <label>Preferred date<input type="date" name="preferredDate" data-enquiry-detail data-enquiry-label="Housekeeping preferred date" min={dateInputValue()} /></label>
          <label>Preferred time<input type="time" name="preferredTime" data-enquiry-detail data-enquiry-label="Housekeeping preferred time" /></label>
        </>}
        {requestedEnquiryTopic === 'room_service' && <>
          <label>What would you like to know?<select name="diningRequest" data-enquiry-detail data-enquiry-label="In-room dining request" defaultValue="Current menu and options"><option>Current menu and options</option><option>Service hours</option><option>Dietary options</option><option>Arranging a meal</option><option>Other dining question</option></select></label>
          <label>Preferred date, if known<input type="date" name="preferredDate" data-enquiry-detail data-enquiry-label="In-room dining preferred date" min={dateInputValue()} /></label>
          <label>Preferred time, if known<input type="time" name="preferredTime" data-enquiry-detail data-enquiry-label="In-room dining preferred time" /></label>
        </>}
        {requestedEnquiryTopic === 'facilities' && <>
          <label>Facility you’re asking about<input name="facility" data-enquiry-detail data-enquiry-label="Facility" maxLength={120} defaultValue={searchParams.get('facility') ?? ''} placeholder="e.g. parking, Wi-Fi, or meeting facilities" required /></label>
          <label>Visit date, if known<input type="date" name="visitDate" data-enquiry-detail data-enquiry-label="Visit date" min={dateInputValue()} /></label>
        </>}
        {requestedEnquiryTopic === 'careers' && (isCareerApplication ? <>
          <input type="hidden" name="openingId" value={searchParams.get('openingId') ?? ''} />
          <input type="hidden" name="desiredRole" value={searchParams.get('role') ?? ''} />
          <label>Current location<input name="location" maxLength={120} placeholder="City, country" /></label>
          <label>Years of relevant experience<input name="yearsExperience" type="number" min={0} max={60} defaultValue={0} required /></label>
          <label>Education or professional qualification<input name="education" maxLength={160} placeholder="Optional" /></label>
          <label className="career-form-wide">Skills, comma separated<input name="skills" maxLength={1200} placeholder="e.g. guest relations, Opera PMS, food safety" required /></label>
          <label className="career-form-wide">Relevant experience<textarea name="experienceSummary" rows={4} minLength={20} maxLength={2000} placeholder="Summarize your relevant experience, responsibilities, and achievements." required /></label>
          <label className="career-form-wide">Cover letter<textarea name="coverLetter" rows={5} minLength={20} maxLength={3000} placeholder="Explain why you are interested in this role and what you would bring to the team." required /></label>
          <label>Earliest availability<input name="availabilityDate" type="date" min={dateInputValue()} /></label>
          <label className="career-resume-field">Résumé (PDF, max 5 MB)<input name="resume" type="file" accept=".pdf,application/pdf" required /><small>Your résumé is stored privately and can only be opened by authorized HR and General Manager accounts.</small></label>
          <label className="career-resume-field career-form-wide">Cover letter document (optional PDF)<input name="coverLetterDocument" type="file" accept=".pdf,application/pdf" /></label>
          <label className="career-resume-field career-form-wide">Certificates or supporting documents (optional, up to 3 PDFs)<input name="supportingDocuments" type="file" accept=".pdf,application/pdf" multiple /><small>Maximum 5 MB per file and 20 MB total.</small></label>
          <label className="career-consent-check career-form-wide"><input name="careerDataConsent" type="checkbox" required /> I consent to the hotel securely storing these details and résumé to assess this application and contact me about this role.</label>
        </> : <>
          <label>Role or department of interest<input name="roleInterest" data-enquiry-detail data-enquiry-label="Role or department of interest" maxLength={120} required /></label>
          <label>Relevant experience<textarea name="experience" data-enquiry-detail data-enquiry-label="Relevant experience" rows={4} maxLength={500} placeholder="A short overview; do not include sensitive personal information." /></label>
        </>)}
        {requestedEnquiryTopic === 'faqs' && <label>Question topic<input name="questionTopic" data-enquiry-detail data-enquiry-label="Question topic" maxLength={120} placeholder="e.g. check-in, accessibility, or hotel services" /></label>}
        {requestedEnquiryTopic === 'location' && <>
          <label>What do you need help with?<select name="arrivalHelp" data-enquiry-detail data-enquiry-label="Arrival question" defaultValue="Directions"><option>Directions</option><option>Airport or local transport</option><option>Arrival arrangements</option><option>Other</option></select></label>
          <label>Arrival date, if known<input type="date" name="arrivalDate" data-enquiry-detail data-enquiry-label="Arrival date" min={dateInputValue()} /></label>
        </>}
        {requestedEnquiryTopic === 'general' && <label>Subject<input name="subject" data-enquiry-detail data-enquiry-label="Subject" maxLength={120} required /></label>}
        <label>Your name<input name="name" autoComplete="name" maxLength={120} required /></label>
        <label>Email address<input name="email" type="email" autoComplete="email" maxLength={254} required /></label>
        <label>Phone number {!isCareerApplication && <span className="booking-field-optional">Optional</span>}<input name="phone" type="tel" autoComplete="tel" maxLength={40} required={isCareerApplication} /></label>
        {!isCareerApplication && <label className="booking-message-field">{requestedEnquiryTopic === 'careers' ? 'Anything else you’d like us to know?' : 'Your message'}<textarea name="message" rows={5} maxLength={requestedEnquiryTopic === 'careers' ? 1000 : 1500} placeholder={requestedEnquiryTopic === 'careers' ? 'Share any additional context; please do not include sensitive personal information.' : 'Tell us a little more so the right team can help.'} required /></label>}
        <div className="booking-form-note"><ShieldCheck size={16} /> {isCareerApplication ? 'Your application is shared only with authorized Human Resources staff and the General Manager. Do not include sensitive personal information.' : 'Your enquiry is routed to the hotel team responsible for this service. We’ll use your contact details only to respond.'}</div>
        <button type="submit" className="public-book-link" disabled={submittingEnquiry}>{submittingEnquiry ? 'Sending…' : <>{isCareerApplication ? 'Submit application' : enquiryConfig.submit} <ArrowRight size={16} /></>}</button>
      </form>
      <div className="editorial-content"><p>For a general question, use our hotel contact page. Guests with an active, verified stay can also reach the hotel team through the guest dashboard.</p>{routeLink('/contact', 'General contact', 'public-inline-button')} <button className="public-inline-button" onClick={onGuestLogin}>Guest sign in</button></div>
    </main>}
    {pathname === '/contact' && <main className="public-page contact-page">
      <section className="contact-masthead">
        <div className="contact-masthead-image" role="img" aria-label="A warm, welcoming hotel interior" />
        <div className="contact-masthead-shade" />
        <div className="contact-masthead-copy">
          <span className="public-eyebrow"><i /> {hotelProfile.name.toUpperCase()}{hotelLocationLabel && ` · ${hotelLocationLabel.toUpperCase()}`}</span>
          <h1>We’d love to<br /><em>hear from you.</em></h1>
          <p>Whether you are planning a stay or have a question for our team, we are here to help make things simple.</p>
        </div>
        <span className="contact-masthead-caption">THOUGHTFUL STAYS, BEAUTIFULLY RUN</span>
      </section>
      <section className="contact-main-section">
        <div className="contact-main-inner">
          <aside className="contact-information">
            <span className="contact-section-kicker">GET IN TOUCH</span>
            <h2>We’re always<br />happy to <em>help.</em></h2>
            <p>Select the team you need and your message will be routed directly to its department workspace and hotel leadership.</p>
            <div className="contact-detail-list">
              {hotelProfile.phone ? <a className="contact-detail-item" href={`tel:${hotelProfile.phone}`}><span className="contact-detail-icon"><PhoneCall size={18} /></span><span><small>CALL THE HOTEL</small><strong>{hotelProfile.phone}</strong><em>Reservations & general enquiries</em></span><ArrowRight size={15} /></a> : <div className="contact-detail-item"><span className="contact-detail-icon"><PhoneCall size={18} /></span><span><small>CALL THE HOTEL</small><strong>Phone details are not published</strong><em>Send a message and the team will reply by email.</em></span></div>}
              {hotelProfile.email ? <a className="contact-detail-item" href={`mailto:${hotelProfile.email}`}><span className="contact-detail-icon"><Mail size={18} /></span><span><small>EMAIL OUR TEAM</small><strong>{hotelProfile.email}</strong><em>We’ll follow up using your preferred contact</em></span><ArrowRight size={15} /></a> : <div className="contact-detail-item"><span className="contact-detail-icon"><Mail size={18} /></span><span><small>EMAIL OUR TEAM</small><strong>Email details are not published</strong><em>Use the contact form to reach the hotel.</em></span></div>}
              <div className="contact-detail-item contact-address-item"><span className="contact-detail-icon"><MapPin size={18} /></span><span><small>HOTEL LOCATION</small><strong>{hotelProfile.address || hotelProfile.city || 'Address details are not published'}</strong><em>{hotelLocationLabel || 'See published hotel locations and directions.'}</em></span>{routeLink('/location', <ArrowRight size={15} />)}</div>
            </div>
            <div className="contact-guest-note"><ShieldCheck size={17} /><p>Already staying with us? Sign in to your guest account for secure, stay-related support.</p><button type="button" onClick={onGuestLogin}>Guest sign in <ArrowRight size={14} /></button></div>
          </aside>
          <div className="contact-form-panel">
            <div className="contact-form-heading"><span className="contact-section-kicker">SEND A MESSAGE</span><h2>How can we help?</h2><p>Share a few details and the right team will get back to you.</p></div>
            <form className="booking-form contact-form" onSubmit={(event) => void submitEnquiry(event, 'contact')}>
              <label className="contact-form-team-field">Which team would you like to reach?
                <select name="enquiryCategory" defaultValue="general">
                  <option value="general">General enquiries · Guest Services</option>
                  <option value="room">Reservations & rooms · Guest Services</option>
                  <option value="restaurant">Restaurant & dining · Food & Beverage</option>
                  <option value="spa">Spa & Wellness · Spa & Wellness</option>
                  <option value="housekeeping">Housekeeping · Housekeeping</option>
                  <option value="facilities">Facilities & maintenance · Guest Services & Maintenance</option>
                  <option value="services">Hotel services & concierge · Guest Services</option>
                  <option value="careers">Careers · People & Culture</option>
                </select>
              </label>
              <label>Subject<input name="subject" autoComplete="off" data-enquiry-detail data-enquiry-label="Subject" maxLength={120} placeholder="What would you like to know?" required /></label>
              <label>Your name<input name="name" autoComplete="name" maxLength={120} placeholder="Full name" required /></label>
              <label>Email address<input name="email" type="email" autoComplete="email" maxLength={254} placeholder="you@example.com" required /></label>
              <label>Phone number <span className="contact-optional">{preferredContactMethod === 'phone' ? '(required for phone follow-up)' : '(optional)'}</span><input name="phone" type="tel" autoComplete="tel" maxLength={40} placeholder="+234" required={preferredContactMethod === 'phone'} /></label>
              <label>Preferred way to reach you
                <select name="preferredContactMethod" data-enquiry-detail data-enquiry-label="Preferred response method" value={preferredContactMethod} onChange={(event) => setPreferredContactMethod(event.currentTarget.value === 'phone' ? 'phone' : 'email')}>
                  <option value="email">Email</option>
                  <option value="phone">Phone</option>
                </select>
              </label>
              <label>Booking reference <span className="contact-optional">(if you have one)</span><input name="bookingReference" data-enquiry-detail data-enquiry-label="Booking reference" autoComplete="off" maxLength={80} placeholder="Optional reference" /></label>
              <label className="booking-message-field">Your message<textarea name="message" rows={5} maxLength={1500} placeholder="Tell us how we can help…" required /></label>
              <div className="booking-form-note"><ShieldCheck size={16} /><span>Your message and contact preference will be routed to the selected team. We’ll send a receipt to your email; this confirms delivery only and is not a reservation confirmation.</span></div>
              <button type="submit" className="contact-send-button" disabled={submittingEnquiry}>{submittingEnquiry ? 'Sending your message…' : <>Send your message <ArrowRight size={16} /></>}</button>
            </form>
          </div>
        </div>
      </section>
      <section className="contact-bottom-banner">
        <div><span className="contact-section-kicker">LOOKING FOR A ROOM?</span><h2>Your Lagos stay<br /><em>starts here.</em></h2></div>
        {routeLink('/booking', <>Explore a stay <ArrowRight size={16} /></>, 'contact-booking-link')}
      </section>
    </main>}
    {pathname === '/privacy' && <main className="public-page editorial-page"><div className="public-page-heading"><span className="public-eyebrow"><i /> YOUR INFORMATION</span><h1>Privacy & <em>guest access.</em></h1><p>How access to guest services and booking details is handled in this application.</p></div><div className="editorial-content"><h2>Stay access</h2><p>Guest dashboard access requires an authenticated account linked to a reservation. The hotel platform is designed to enforce guest access against the reservation and scheduled checkout time.</p><h2>Booking information</h2><p>Booking requests may include contact details, residential and emergency-contact addresses, identification details, and optional arrival, language, accessibility, and dietary preferences. In the live system, sensitive reservation information is restricted to authorized hotel employees. Please share only details needed to arrange your stay and do not enter medical history.</p><p>This website preview is not a published legal privacy policy. The hotel must provide and review its full privacy, retention, and data-processing terms before launch.</p></div></main>}
    {!pageTitles[pathname] && !pathname.startsWith('/news/') && !selectedRoom && pathname !== '/rooms' && <main className="public-page not-found-page"><div className="public-page-heading"><span className="public-eyebrow"><i /> THE VELVET HOUSE</span><h1>We can’t find<br /><em>that page.</em></h1><p>The page may have moved, or the address may be incorrect.</p>{routeLink('/', 'Return home', 'public-book-link')}</div></main>}
    <footer className="public-footer">
      <div className="public-footer-main">
        <div className="public-footer-brand">{routeLink('/', <img src="/brand/velvet-compass-dark.svg" alt="Velvet Compass" />, undefined)}<p>Thoughtful stays, warm welcomes, and a little more room to breathe.</p></div>
        <nav className="public-footer-column footer-explore" aria-label="Explore the hotel"><h2>Explore</h2>{routeLink('/rooms', 'Rooms & Suites')}{routeLink('/restaurant', 'Restaurant & Bar')}{routeLink('/spa', 'Spa & Wellness')}{routeLink('/about', 'About the hotel')}{routeLink('/contact', 'Contact')}</nav>
        <nav className="public-footer-column footer-stay" aria-label="Guest services"><h2>Your Stay</h2>{routeLink('/booking', 'Availability & reservations')}{routeLink('/testimonials', 'Guest stories')}{routeLink('/faqs', 'Frequently asked questions')}{routeLink('/careers', 'Careers')}<span>In-stay guest services are available from your guest dashboard.</span></nav>
        <div className="public-footer-column footer-contact"><h2>Contact</h2><address className="footer-contact-text"><MapPin size={16} aria-hidden="true" /><span>{hotelProfile.address || hotelLocationLabel || 'Hotel address not published'}</span></address>{hotelProfile.phone && <a className="footer-contact-phone" href={`tel:${hotelProfile.phone}`}><PhoneCall size={17} aria-hidden="true" /><span>{hotelProfile.phone}</span></a>}{hotelProfile.email && <a className="footer-contact-email" href={`mailto:${hotelProfile.email}`}><Mail size={16} aria-hidden="true" /><span>{hotelProfile.email}</span></a>}<div className="footer-social-links" aria-label="Follow Velvet Compass"><a href="https://www.instagram.com/velvetcompass/" aria-label="Instagram" target="_blank" rel="noopener noreferrer"><Instagram size={18} /></a><a href="https://www.facebook.com/velvetcompass/" aria-label="Facebook" target="_blank" rel="noopener noreferrer"><Facebook size={18} /></a><a href="https://www.linkedin.com/company/velvet-compass/" aria-label="LinkedIn" target="_blank" rel="noopener noreferrer"><Linkedin size={18} /></a><a href="https://www.youtube.com/@velvetcompass" aria-label="YouTube" target="_blank" rel="noopener noreferrer"><Youtube size={18} /></a></div></div>
      </div>
      <div className="public-footer-bottom"><span>© {new Date().getFullYear()} The Velvet House · A Velvet Compass experience</span><span>{routeLink('/privacy', 'Privacy & guest access')}<i /><button onClick={onStaffLogin}>Team Portal</button></span><span className="footer-powered-by">Powered by <a href="https://greyinfotech.com.ng">Grey InfoTech</a></span></div>
    </footer>
    {actionRequest && <ActionModal action={actionRequest} onClose={() => setActionRequest(null)} />}
  </div>
}

export default App
