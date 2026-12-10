import { EMAIL_RE, PHONE_RE } from '../constants'

/** Short status shown on event cards and pages. `event` comes from the public API. */
export function registrationLabel(event) {
  switch (event.registration_state) {
    case 'open':
      return `${event.seats_left} ${event.seats_left === 1 ? 'seat' : 'seats'} left`
    case 'not_started':
      return 'Opening soon'
    case 'full':
      return 'Full'
    case 'ended':
      return 'Event over'
    case 'cancelled':
      return 'Cancelled'
    default:
      return 'Registration closed'
  }
}

/** Quick check before sending. The server checks everything again. Returns errors by field id. */
export function validateAnswers(fields, answers) {
  const errors = {}
  for (const field of fields) {
    const value = answers[field.id]
    const text = typeof value === 'string' ? value.trim() : value
    if (!text || text.length === 0) {
      if (field.required) errors[field.id] = 'This field is required'
    } else if (field.type === 'email' && !EMAIL_RE.test(text)) {
      errors[field.id] = 'Enter a valid email'
    } else if (field.type === 'phone' && !PHONE_RE.test(text.replace(/[\s()-]/g, ''))) {
      errors[field.id] = 'Enter 7–15 digits, with an optional leading +'
    } else if (field.type === 'number' && !Number.isFinite(Number(text))) {
      errors[field.id] = 'Enter a number'
    }
  }
  return errors
}
