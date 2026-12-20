import { describe, expect, it } from 'vitest'
import { createGuestReceiptPdf } from './guestReceiptPdf'

describe('guest reservation receipt PDF', () => {
  it('creates a valid PDF document containing reservation details', () => {
    const logoJpeg = Uint8Array.from([0xff, 0xd8, 0xff, 0xd9])
    const pdf = createGuestReceiptPdf({
      hotelName: 'Velvet Compass (Lagos)',
      confirmation: 'VC-1042',
      room: 'Suite 5',
      stay: '12–15 June 2026',
      amount: 125000,
      currency: 'NGN',
      status: 'Confirmed',
    }, logoJpeg)
    const contents = new TextDecoder().decode(pdf)

    expect(contents).toMatch(/^%PDF-1\.4/)
    expect(contents).toContain('/Type /Page')
    expect(contents).toContain('/Subtype /Image')
    expect(contents).toContain('/DCTDecode')
    expect(contents).toContain('/Logo Do')
    expect(contents).toContain('xref\n0 7')
    expect(contents).toContain('Velvet Compass \\(Lagos\\)')
    expect(contents).toContain('VC-1042')
    expect(contents).toContain('NGN 125,000.00')
    expect(contents).toMatch(/startxref\n\d+\n%%EOF$/)

    const xref = contents.slice(contents.indexOf('xref\n0 7')).split('\n')
    for (let object = 1; object <= 6; object += 1) {
      const offset = Number(xref[object + 2].slice(0, 10))
      expect(new TextDecoder().decode(pdf.slice(offset, offset + 7))).toBe(`${object} 0 obj`)
    }
  })
})
