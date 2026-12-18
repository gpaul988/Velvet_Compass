import { useMemo, useState } from 'react'
import { CalendarDays, ChevronLeft, ChevronRight, DoorOpen } from 'lucide-react'
import type { Reservation } from '../data'
import { isValidDateInput } from '../lib/bookingRules'

export type ReservationCalendarRoom = { id: string; label: string }

const millisecondsPerDay = 24 * 60 * 60 * 1000

export function getReservationCalendarSpan(
  arrival: string,
  departure: string,
  year: number,
  month: number,
): { startDay: number; endDay: number } | null {
  if (!isValidDateInput(arrival) || !isValidDateInput(departure) || departure <= arrival) return null

  const monthStart = Date.UTC(year, month, 1) / millisecondsPerDay
  const monthEnd = Date.UTC(year, month + 1, 1) / millisecondsPerDay
  const arrivalDay = Date.parse(`${arrival}T00:00:00Z`) / millisecondsPerDay
  const departureDay = Date.parse(`${departure}T00:00:00Z`) / millisecondsPerDay
  if (arrivalDay >= monthEnd || departureDay <= monthStart) return null

  return {
    startDay: Math.max(arrivalDay, monthStart) - monthStart,
    endDay: Math.min(departureDay, monthEnd) - monthStart,
  }
}

function displayDate(value: string) {
  return new Date(`${value}T12:00:00`).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

function hotelDateParts(date: Date, timeZone?: string) {
  const parts = new Intl.DateTimeFormat('en', {
    ...(timeZone ? { timeZone } : {}),
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date)
  const value = (type: 'year' | 'month' | 'day') => parts.find((part) => part.type === type)?.value ?? ''
  return { year: Number(value('year')), month: Number(value('month')), day: Number(value('day')) }
}

export function ReservationCalendar({
  reservations,
  rooms,
  hotelName,
  hotelTimezone,
}: {
  reservations: Reservation[]
  rooms: ReservationCalendarRoom[]
  hotelName: string
  hotelTimezone?: string
}) {
  const [visibleMonth, setVisibleMonth] = useState(() => {
    const now = hotelDateParts(new Date(), hotelTimezone)
    return new Date(now.year, now.month - 1, 1)
  })
  const [selectedReservationId, setSelectedReservationId] = useState<string | null>(null)
  const year = visibleMonth.getFullYear()
  const month = visibleMonth.getMonth()
  const dayCount = new Date(year, month + 1, 0).getDate()
  const today = hotelDateParts(new Date(), hotelTimezone)
  const todayKey = `${today.year}-${String(today.month).padStart(2, '0')}-${String(today.day).padStart(2, '0')}`

  const monthReservations = useMemo(() => reservations
    .filter((reservation) => !['Cancelled', 'No show'].includes(reservation.status))
    .flatMap((reservation) => {
      const span = getReservationCalendarSpan(reservation.arrival, reservation.departure, year, month)
      return span ? [{ reservation, span }] : []
    }), [reservations, year, month])

  const roomRows = useMemo(() => {
    const rows = new Map<string, ReservationCalendarRoom>()
    rooms.forEach((room) => rows.set(room.label, room))
    monthReservations.forEach(({ reservation }) => {
      if (!rows.has(reservation.room)) rows.set(reservation.room, { id: reservation.room, label: reservation.room })
    })
    return [...rows.values()].sort((a, b) => a.label.localeCompare(b.label, undefined, { numeric: true }))
  }, [rooms, monthReservations])

  const selectedReservation = reservations.find((reservation) =>
    (reservation.recordId ?? reservation.id) === selectedReservationId)
  const monthLabel = visibleMonth.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })
  const occupiedNights = monthReservations.reduce((total, { span }) => total + span.endDay - span.startDay, 0)

  function moveMonth(offset: number) {
    setVisibleMonth((current) => new Date(current.getFullYear(), current.getMonth() + offset, 1))
    setSelectedReservationId(null)
  }

  return <section className="reservation-calendar" aria-label={`${hotelName} reservation calendar`}>
    <header className="reservation-calendar-header">
      <div>
        <span className="panel-kicker">ROOM AVAILABILITY</span>
        <h2>{monthLabel}</h2>
        <p>{hotelName} · {roomRows.length} rooms · {monthReservations.length} reservations in view</p>
      </div>
      <nav className="reservation-calendar-navigation" aria-label="Calendar month navigation">
        <button className="button button-outline" onClick={() => moveMonth(-1)} aria-label="Previous month"><ChevronLeft size={16} /></button>
        <button className="button button-outline reservation-calendar-today" onClick={() => {
          const now = hotelDateParts(new Date(), hotelTimezone)
          setVisibleMonth(new Date(now.year, now.month - 1, 1))
          setSelectedReservationId(null)
        }}>Today</button>
        <button className="button button-outline" onClick={() => moveMonth(1)} aria-label="Next month"><ChevronRight size={16} /></button>
      </nav>
    </header>

    <div className="reservation-calendar-summary" aria-live="polite">
      <span><i className="calendar-legend-confirmed" /> Confirmed / checked in</span>
      <span><i className="calendar-legend-pending" /> Pending room hold</span>
      <span className="reservation-calendar-nights">{occupiedNights} room-nights scheduled</span>
    </div>

    {roomRows.length ? <div className="reservation-calendar-scroll" role="region" aria-label="Room booking timeline" tabIndex={0}>
      <div className="reservation-calendar-grid" style={{ gridTemplateColumns: `minmax(150px, 190px) repeat(${dayCount}, minmax(32px, 1fr))`, minWidth: `${190 + dayCount * 32}px` }}>
        <div className="reservation-calendar-corner">ROOM</div>
        {Array.from({ length: dayCount }, (_, index) => {
          const date = new Date(year, month, index + 1)
          const dateKey = `${year}-${String(month + 1).padStart(2, '0')}-${String(index + 1).padStart(2, '0')}`
          return <div key={dateKey} className={`reservation-calendar-day ${dateKey === todayKey ? 'is-today' : ''}`}>
            <span>{date.toLocaleDateString(undefined, { weekday: 'short' }).slice(0, 2)}</span>
            <strong>{index + 1}</strong>
          </div>
        })}
        {roomRows.map((room) => <div
          className="reservation-calendar-room-row"
          key={room.id}
          style={{ gridTemplateColumns: `minmax(150px, 190px) repeat(${dayCount}, minmax(32px, 1fr))` }}
        >
          <div className="reservation-calendar-room-name" title={room.label}><DoorOpen size={14} /><span>{room.label}</span></div>
          {Array.from({ length: dayCount }, (_, index) => {
            const dateKey = `${year}-${String(month + 1).padStart(2, '0')}-${String(index + 1).padStart(2, '0')}`
            return <div key={dateKey} className={`reservation-calendar-cell ${dateKey === todayKey ? 'is-today' : ''}`} style={{ gridRow: 1 }} />
          })}
          {monthReservations.filter(({ reservation }) => reservation.room === room.label).map(({ reservation, span }) => {
            const reservationId = reservation.recordId ?? reservation.id
            return <button
              key={reservationId}
              className={`reservation-calendar-booking ${reservation.status === 'Pending' ? 'is-pending' : 'is-confirmed'} ${selectedReservationId === reservationId ? 'is-selected' : ''}`}
              style={{ gridColumn: `${span.startDay + 2} / ${span.endDay + 2}`, gridRow: 1 }}
              title={`${reservation.guest} · ${reservation.status} · ${displayDate(reservation.arrival)} – ${displayDate(reservation.departure)}`}
              aria-label={`${reservation.guest}, ${reservation.room}, ${reservation.status}, ${displayDate(reservation.arrival)} to ${displayDate(reservation.departure)}`}
              aria-pressed={selectedReservationId === reservationId}
              onClick={() => setSelectedReservationId(selectedReservationId === reservationId ? null : reservationId)}
            >
              <strong>{reservation.guest}</strong><span>{reservation.id}</span>
            </button>
          })}
        </div>)}
      </div>
    </div> : <div className="reservation-calendar-empty">
      <CalendarDays size={22} />
      <strong>No rooms or reservations to display</strong>
      <span>Rooms and stays for this hotel will appear here when available.</span>
    </div>}

    {selectedReservation && <aside className="reservation-calendar-detail" aria-live="polite">
      <div><span className="panel-kicker">RESERVATION DETAILS</span><strong>{selectedReservation.guest}</strong><span>{selectedReservation.id} · {selectedReservation.room}</span></div>
      <div><span>Stay</span><strong>{displayDate(selectedReservation.arrival)} – {displayDate(selectedReservation.departure)}</strong></div>
      <span className={`status-pill status-${selectedReservation.status.toLowerCase().replaceAll(' ', '-')}`}><i />{selectedReservation.status}</span>
      <button className="subtle-icon" onClick={() => setSelectedReservationId(null)} aria-label="Close reservation details">×</button>
    </aside>}
  </section>
}
