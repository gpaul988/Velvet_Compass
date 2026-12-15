import { describe, expect, it } from 'vitest'
import { guestCheckoutPassed, guestServiceWindowOpen, isValidDateInput, nextDateInputValue, staysOverlap } from './bookingRules'

describe('booking form date constraints', () => {
  it('validates actual calendar dates', () => {
    expect(isValidDateInput('2028-02-29')).toBe(true)
    expect(isValidDateInput('2027-02-29')).toBe(false)
    expect(isValidDateInput('2027-13-01')).toBe(false)
  })

  it('returns the following calendar day across month and leap-year boundaries', () => {
    expect(nextDateInputValue('2027-01-31')).toBe('2027-02-01')
    expect(nextDateInputValue('2028-02-28')).toBe('2028-02-29')
    expect(nextDateInputValue('invalid')).toBe('')
  })
})

describe('room inventory date ranges', () => {
  it('allows back-to-back stays that meet at checkout', () => {
    expect(staysOverlap(
      { checkIn: '2026-12-11', checkOut: '2026-12-13' },
      { checkIn: '2026-12-13', checkOut: '2026-12-15' },
    )).toBe(false)
  })

  it('detects an intersecting stay', () => {
    expect(staysOverlap(
      { checkIn: '2026-12-11', checkOut: '2026-12-14' },
      { checkIn: '2026-12-13', checkOut: '2026-12-15' },
    )).toBe(true)
  })
})

describe('guest service access window', () => {
  it('keeps checked-in guests active before local checkout time', () => {
    expect(guestServiceWindowOpen('Checked in', '2026-12-12', '2026-12-13', '11:00:00', 'Africa/Lagos', new Date('2026-12-12T09:59:00Z'))).toBe(true)
  })

  it('closes guest access at the hotel local checkout time', () => {
    expect(guestServiceWindowOpen('Checked in', '2026-12-11', '2026-12-12', '11:00:00', 'Africa/Lagos', new Date('2026-12-12T10:00:00Z'))).toBe(false)
  })

  it('uses the hotel timezone when deciding checkout access', () => {
    expect(guestServiceWindowOpen('Checked in', '2026-12-12', '2026-12-13', '11:00:00', 'America/Los_Angeles', new Date('2026-12-12T18:30:00Z'))).toBe(true)
  })

  it('never grants stay access to a reservation that is not checked in', () => {
    expect(guestServiceWindowOpen('Confirmed', '2026-12-12', '2026-12-13', '11:00:00', 'Africa/Lagos', new Date('2026-12-12T10:00:00Z'))).toBe(false)
  })

  it('does not open guest services before the local arrival date', () => {
    expect(guestServiceWindowOpen('Checked in', '2026-12-13', '2026-12-15', '11:00:00', 'Africa/Lagos', new Date('2026-12-12T12:00:00Z'))).toBe(false)
  })

  it('marks guest services expired at the hotel-local checkout cutoff', () => {
    expect(guestCheckoutPassed('2026-12-12', '11:00:00', 'Africa/Lagos', new Date('2026-12-12T10:00:00Z'))).toBe(true)
    expect(guestCheckoutPassed('2026-12-12', '11:00:00', 'Africa/Lagos', new Date('2026-12-12T09:59:00Z'))).toBe(false)
  })
})
