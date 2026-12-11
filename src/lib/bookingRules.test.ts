import { describe, expect, it } from 'vitest'
import { guestServiceWindowOpen, staysOverlap } from './bookingRules'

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
    expect(guestServiceWindowOpen('Checked in', '2026-12-12', '11:00:00', 'Africa/Lagos', new Date('2026-12-12T09:59:00Z'))).toBe(true)
  })

  it('closes guest access at the hotel local checkout time', () => {
    expect(guestServiceWindowOpen('Checked in', '2026-12-12', '11:00:00', 'Africa/Lagos', new Date('2026-12-12T10:00:00Z'))).toBe(false)
  })

  it('uses the hotel timezone when deciding checkout access', () => {
    expect(guestServiceWindowOpen('Checked in', '2026-12-12', '11:00:00', 'America/Los_Angeles', new Date('2026-12-12T18:30:00Z'))).toBe(true)
  })

  it('never grants stay access to a reservation that is not checked in', () => {
    expect(guestServiceWindowOpen('Confirmed', '2026-12-13', '11:00:00', 'Africa/Lagos', new Date('2026-12-12T10:00:00Z'))).toBe(false)
  })
})
