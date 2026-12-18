import { describe, expect, it } from 'vitest'
import { getReservationCalendarSpan } from './ReservationCalendar'

describe('reservation calendar date spans', () => {
  it('uses inclusive arrival and exclusive departure dates', () => {
    expect(getReservationCalendarSpan('2026-12-10', '2027-01-01', 2026, 11))
      .toEqual({ startDay: 9, endDay: 31 })
  })

  it('clips reservations that cross a month boundary', () => {
    expect(getReservationCalendarSpan('2026-11-28', '2026-12-04', 2026, 11))
      .toEqual({ startDay: 0, endDay: 3 })
    expect(getReservationCalendarSpan('2026-12-29', '2027-01-04', 2026, 11))
      .toEqual({ startDay: 28, endDay: 31 })
  })

  it('does not show a departure night or reservations outside the visible month', () => {
    expect(getReservationCalendarSpan('2026-11-29', '2026-12-01', 2026, 11)).toBeNull()
    expect(getReservationCalendarSpan('2027-01-01', '2027-01-03', 2026, 11)).toBeNull()
  })

  it('rejects invalid or reversed stay dates', () => {
    expect(getReservationCalendarSpan('2026-02-30', '2026-03-02', 2026, 1)).toBeNull()
    expect(getReservationCalendarSpan('2026-12-12', '2026-12-12', 2026, 11)).toBeNull()
  })
})
