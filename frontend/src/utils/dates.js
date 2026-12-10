// The API sends dates as "2027-03-15" and times as "10:00:00".

export function formatDate(date) {
  return new Date(`${date}T00:00`).toLocaleDateString(undefined, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

export function formatTime(time) {
  return new Date(`2000-01-01T${time}`).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })
}

/** Local date as "2027-03-15", some days from today. */
export function isoDaysFromNow(days) {
  const date = new Date()
  date.setDate(date.getDate() + days)
  const pad = (n) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

export function formatDateTime(iso) {
  return new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
}

/** API time (UTC) -> value for <input type="datetime-local">, in the user's time zone. */
export function toLocalInput(iso) {
  if (!iso) return ''
  const date = new Date(iso)
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
}

/** Value of <input type="datetime-local"> -> API time (UTC), or null if empty. */
export function fromLocalInput(value) {
  return value ? new Date(value).toISOString() : null
}
