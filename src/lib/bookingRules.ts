export function isValidDateInput(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const parsed = new Date(`${value}T00:00:00Z`)
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value
}

export function nextDateInputValue(value: string): string {
  if (!isValidDateInput(value)) return ''
  const nextDate = new Date(`${value}T00:00:00Z`)
  nextDate.setUTCDate(nextDate.getUTCDate() + 1)
  return nextDate.toISOString().slice(0, 10)
}

export function staysOverlap(
  first: { checkIn: string; checkOut: string },
  second: { checkIn: string; checkOut: string },
): boolean {
  return first.checkIn < second.checkOut && second.checkIn < first.checkOut
}

export function guestCheckoutPassed(
  checkoutDate: string,
  checkoutTime: string,
  timeZone: string,
  now: Date = new Date(),
): boolean {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(now)
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]))
  const localDate = `${values.year}-${values.month}-${values.day}`
  if (localDate > checkoutDate) return true
  if (localDate < checkoutDate) return false
  return `${values.hour}:${values.minute}:${values.second}` >= checkoutTime
}

export function guestServiceWindowOpen(
  status: string,
  checkInDate: string,
  checkoutDate: string,
  checkoutTime: string,
  timeZone: string,
  now: Date = new Date(),
): boolean {
  if (status !== 'Checked in') return false
  if (guestCheckoutPassed(checkoutDate, checkoutTime, timeZone, now)) return false
  const localDate = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now)
  return localDate >= checkInDate
}
