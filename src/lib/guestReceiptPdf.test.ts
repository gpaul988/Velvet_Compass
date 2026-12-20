import { describe, expect, it } from 'vitest'
import { createGuestReceiptPdf } from './guestReceiptPdf'

describe('guest reservation receipt PDF', () => {
  it('creates a valid PDF document containing reservation details', () => {
    const pdf = createGuestReceiptPdf({
      hotelName: 'Velvet Compass (Lagos)',
      confirmation: 'VC-1042',
      room: 'Suite 5',
      stay: '12–15 June 2026',
      amount: 125000,
      currency: 'NGN',
      status: 'Confirmed',
    })

    expect(pdf).toMatch(/^%PDF-1\.4/)
    expect(pdf).toContain('/Type /Page')
    expect(pdf).toContain('xref\n0 6')
    expect(pdf).toContain('Velvet Compass \\(Lagos\\)')
    expect(pdf).toContain('VC-1042')
    expect(pdf).toContain('NGN 125,000.00')
    expect(pdf).toMatch(/startxref\n\d+\n%%EOF$/)
  })
})
