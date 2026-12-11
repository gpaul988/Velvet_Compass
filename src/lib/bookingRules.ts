export function staysOverlap(
  first: { checkIn: string; checkOut: string },
  second: { checkIn: string; checkOut: string },
): boolean {
  return first.checkIn < second.checkOut && second.checkIn < first.checkOut
}

export function guestServiceWindowOpen(
  status: string,
  checkoutDate: string,
  checkoutTime: string,
  timeZone: string,
  now: Date = new Date(),
): boolean {
  if (status !== 'Checked in') return false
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
  if (localDate < checkoutDate) return true
  if (localDate > checkoutDate) return false
  const localTime = `${values.hour}:${values.minute}:${values.second}`
  return localTime < checkoutTime
}
