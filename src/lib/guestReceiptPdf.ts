export type GuestReceiptDetails = {
  hotelName: string
  confirmation: string
  room: string
  stay: string
  amount: number
  currency: string
  status: string
}

function pdfText(value: string) {
  return value
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)')
}

function wrapText(value: string, limit: number) {
  const words = value.split(/\s+/)
  const lines: string[] = []
  let line = ''

  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word
    if (candidate.length > limit && line) {
      lines.push(line)
      line = word
    } else {
      line = candidate
    }
  }
  if (line) lines.push(line)
  return lines
}

export function createGuestReceiptPdf(details: GuestReceiptDetails) {
  const amount = new Intl.NumberFormat('en', {
    style: 'currency',
    currency: details.currency || 'NGN',
    currencyDisplay: 'code',
    maximumFractionDigits: 2,
  }).format(details.amount).replace(/\u00a0/g, ' ')

  const commands = [
    'q 0.09 0.22 0.16 rg 0 640 612 202 re f Q',
    `BT /F1 10 Tf 48 790 Td (${pdfText('VELVET COMPASS  |  GUEST SERVICES')}) Tj ET`,
    `BT /F1 24 Tf 48 748 Td (${pdfText('Reservation receipt')}) Tj ET`,
    `BT /F1 11 Tf 48 720 Td (${pdfText(details.hotelName || 'Hotel')}) Tj ET`,
    '0.82 0.77 0.62 RG 48 688 m 564 688 l S',
    `BT /F1 10 Tf 48 652 Td (${pdfText('RESERVATION DETAILS')}) Tj ET`,
    `BT /F1 10 Tf 48 618 Td (${pdfText('Confirmation')}) Tj ET`,
    `BT /F1 12 Tf 48 596 Td (${pdfText(details.confirmation)}) Tj ET`,
    `BT /F1 10 Tf 320 618 Td (${pdfText('Room')}) Tj ET`,
    `BT /F1 12 Tf 320 596 Td (${pdfText(details.room)}) Tj ET`,
    `BT /F1 10 Tf 48 552 Td (${pdfText('Stay dates')}) Tj ET`,
    `BT /F1 12 Tf 48 530 Td (${pdfText(details.stay)}) Tj ET`,
    `BT /F1 10 Tf 320 552 Td (${pdfText('Reservation status')}) Tj ET`,
    `BT /F1 12 Tf 320 530 Td (${pdfText(details.status)}) Tj ET`,
    '0.88 0.91 0.87 rg 48 438 516 58 re f',
    `BT /F1 10 Tf 64 474 Td (${pdfText('RESERVATION TOTAL')}) Tj ET`,
    `BT /F1 18 Tf 64 452 Td (${pdfText(amount)}) Tj ET`,
    '0.72 0.76 0.72 RG 48 402 m 564 402 l S',
    `BT /F1 10 Tf 48 376 Td (${pdfText('IMPORTANT INFORMATION')}) Tj ET`,
    ...wrapText('This receipt reflects the reservation total shown in your booking. It is not a live folio or final tax invoice.', 86)
      .flatMap((line, index) => [`BT /F1 10 Tf 48 ${350 - index * 16} Td (${pdfText(line)}) Tj ET`]),
    `BT /F1 9 Tf 48 48 Td (${pdfText('Please contact the hotel directly if you need an itemized folio or tax invoice.')}) Tj ET`,
  ]
  const stream = commands.join('\n')
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 842] /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>',
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
  ]

  let pdf = '%PDF-1.4\n'
  const offsets = [0]
  for (const [index, object] of objects.entries()) {
    offsets.push(pdf.length)
    pdf += `${index + 1} 0 obj\n${object}\nendobj\n`
  }
  const xrefOffset = pdf.length
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`
  for (const offset of offsets.slice(1)) {
    pdf += `${String(offset).padStart(10, '0')} 00000 n \n`
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`
  return pdf
}
