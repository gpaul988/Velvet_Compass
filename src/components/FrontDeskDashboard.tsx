import { ArrowRight, BedDouble, CalendarDays, Clock3, Users } from 'lucide-react'
import type { Reservation } from '../data'

function localDateKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

function hotelDateKey(date: Date, timeZone?: string) {
  if (!timeZone) return localDateKey(date)
  const parts = new Intl.DateTimeFormat('en', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date)
  const part = (type: 'year' | 'month' | 'day') => parts.find((item) => item.type === type)?.value ?? ''
  return `${part('year')}-${part('month')}-${part('day')}`
}

export function FrontDeskDashboard({
  reservations,
  pendingBookings,
  canCreateReservation,
  onOpenReservations,
  onNewReservation,
}: {
  reservations: Reservation[]
  pendingBookings: number
  canCreateReservation: boolean
  onOpenReservations: () => void
  onNewReservation: () => void
}) {
  const today = hotelDateKey(new Date(), reservations.find((reservation) => reservation.hotelTimezone)?.hotelTimezone)
  const activeReservations = reservations.filter((reservation) => !reservation.publicEnquiryId
    && !['Cancelled', 'No show', 'Checked out'].includes(reservation.status))
  const arrivals = activeReservations.filter((reservation) => reservation.arrival === today
    && ['Pending', 'Confirmed'].includes(reservation.status))
  const inHouse = activeReservations.filter((reservation) => reservation.status === 'Checked in')
  const departures = inHouse.filter((reservation) => reservation.departure === today)
  const arrivalQueue = activeReservations
    .filter((reservation) => ['Pending', 'Confirmed', 'Checked in'].includes(reservation.status))
    .sort((a, b) => {
      const aDate = a.status === 'Checked in' ? a.departure : a.arrival
      const bDate = b.status === 'Checked in' ? b.departure : b.arrival
      return aDate.localeCompare(bDate)
    })
    .slice(0, 5)

  return <div className="front-desk-dashboard">
    <header className="front-desk-heading">
      <div>
        <span className="eyebrow">GUEST SERVICES · FRONT DESK</span>
        <h1>Front desk</h1>
        <p>Today’s arrivals, in-house guests, departures, and booking requests.</p>
      </div>
      <div className="front-desk-heading-actions">
        <button className="button button-outline" onClick={onOpenReservations}><CalendarDays size={15} /> Manage bookings</button>
        {canCreateReservation && <button className="button button-primary" onClick={onNewReservation}>New reservation <ArrowRight size={14} /></button>}
      </div>
    </header>

    <section className="front-desk-metrics" aria-label="Front desk summary">
      <article><span><CalendarDays size={15} /> Arrivals today</span><strong>{arrivals.length}</strong><small>Pending or confirmed</small></article>
      <article><span><Users size={15} /> Guests in house</span><strong>{inHouse.length}</strong><small>Checked in</small></article>
      <article><span><Clock3 size={15} /> Departures today</span><strong>{departures.length}</strong><small>Checked-in guests</small></article>
      <article className={pendingBookings ? 'front-desk-attention' : ''}><span><BedDouble size={15} /> Booking requests</span><strong>{pendingBookings}</strong><small>Awaiting front-desk review</small></article>
    </section>

    <section className="front-desk-bookings panel">
      <div className="front-desk-section-heading">
        <div><span className="panel-kicker">ARRIVALS & IN-HOUSE</span><h2>Guest schedule</h2><p>Reservation details for your hotel workspace.</p></div>
        <button className="text-link" onClick={onOpenReservations}>Open reservation desk <ArrowRight size={14} /></button>
      </div>
      {arrivalQueue.length ? <div className="front-desk-booking-list">
        {arrivalQueue.map((reservation) => <article key={reservation.id}>
          <span className={`guest-avatar avatar-${reservation.color}`}>{reservation.initials}</span>
          <span className="front-desk-booking-guest"><strong>{reservation.guest}</strong><small>{reservation.id} · {reservation.room}</small></span>
          <span className="front-desk-booking-dates">{reservation.dates}</span>
          <span className={`status-pill status-${reservation.status.toLowerCase().replaceAll(' ', '-')}`}><i />{reservation.status}</span>
        </article>)}
      </div> : <div className="front-desk-empty"><CalendarDays size={19} /><strong>No active stays to show</strong><span>New reservations and confirmed arrivals will appear here.</span></div>}
      <div className="front-desk-booking-footer"><span>{reservations.filter((reservation) => !reservation.publicEnquiryId).length} reservations in this workspace</span><button className="button button-outline" onClick={onOpenReservations}>View all bookings <ArrowRight size={14} /></button></div>
    </section>

    <aside className="front-desk-requests panel">
      <div><span className="panel-kicker">BOOKING INBOX</span><h2>Online booking requests</h2><p>{pendingBookings ? `${pendingBookings} request${pendingBookings === 1 ? '' : 's'} need review.` : 'No booking requests are waiting for review.'}</p></div>
      <button className="button button-outline" onClick={onOpenReservations}>{pendingBookings ? 'Review requests' : 'Open booking inbox'} <ArrowRight size={14} /></button>
    </aside>
  </div>
}
