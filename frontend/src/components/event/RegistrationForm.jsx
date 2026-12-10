import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import api, { errorMessage } from '../../api/client'
import { formatDateTime } from '../../utils/dates'
import { registrationLabel, validateAnswers } from '../../utils/registration'
import DynamicField from '../forms/DynamicField'
import { Alert, Button } from '../ui'

/** Ticket choice plus the organizer's own questions, at the end of the event page. */
export default function RegistrationForm({ event, onStale }) {
  const navigate = useNavigate()
  const available = event.tickets.filter((ticket) => ticket.remaining > 0)
  const [ticketId, setTicketId] = useState(available.length === 1 ? available[0].id : null)
  const [answers, setAnswers] = useState({})
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const isOpen = event.registration_state === 'open'

  async function handleSubmit(e) {
    e.preventDefault()
    setFormError('')
    const found = validateAnswers(event.form, answers)
    if (!ticketId) found.ticket = 'Choose a ticket'
    setErrors(found)
    if (Object.keys(found).length) {
      setFormError('Please fix the highlighted fields')
      return
    }

    setSubmitting(true)
    try {
      const res = await api.post(`/api/public/events/${event.slug}/register`, {
        ticket_category_id: ticketId,
        answers,
      })
      navigate(`/registration/${res.data.reg_code}`)
    } catch (err) {
      setErrors(err.response?.data?.detail?.fields || {})
      setFormError(errorMessage(err))
      setSubmitting(false)
      if (err.response?.status === 409) onStale() // seats or status changed: refresh them
    }
  }

  return (
    <section id="register" className="scroll-mt-4 rounded-2xl border border-slate-200 bg-white p-5 text-slate-900 shadow-sm sm:p-8">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-2xl font-bold">Register</h2>
        <span
          className={`rounded-full px-3 py-1 text-sm font-medium ${
            isOpen ? 'bg-green-100 text-green-800' : 'bg-slate-100 text-slate-600'
          }`}
        >
          {registrationLabel(event)}
        </span>
      </div>

      {/* Kept when registration closes mid-way, so the visitor sees why it failed. */}
      {!isOpen && <Alert>{formError}</Alert>}
      {!isOpen && <p className="mt-3 text-slate-600">{closedText(event)}</p>}

      {isOpen && (
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <fieldset>
            <legend className="mb-1 text-sm font-medium text-slate-700">
              Ticket <span className="text-red-500">*</span>
            </legend>
            <div className="space-y-2">
              {event.tickets.map((ticket) => (
                <label
                  key={ticket.id}
                  className={`flex items-center gap-3 rounded-lg border p-3 ${
                    ticketId === ticket.id ? 'border-indigo-600 bg-indigo-50' : 'border-slate-300'
                  } ${ticket.remaining ? 'cursor-pointer' : 'opacity-50'}`}
                >
                  <input
                    type="radio"
                    name="ticket"
                    disabled={!ticket.remaining}
                    checked={ticketId === ticket.id}
                    onChange={() => setTicketId(ticket.id)}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium">{ticket.name}</span>
                    {ticket.description && <span className="block text-sm text-slate-500">{ticket.description}</span>}
                  </span>
                  <span className="shrink-0 text-sm text-slate-600">
                    {ticket.remaining ? `${ticket.remaining} left` : 'Sold out'}
                  </span>
                </label>
              ))}
            </div>
            {errors.ticket && <span className="mt-1 block text-xs text-red-600">{errors.ticket}</span>}
          </fieldset>

          {event.form.map((field) => (
            <DynamicField
              key={field.id}
              field={field}
              value={answers[field.id]}
              error={errors[field.id]}
              onChange={(value) => setAnswers((old) => ({ ...old, [field.id]: value }))}
            />
          ))}

          <Alert>{formError}</Alert>
          <Button type="submit" loading={submitting} className="w-full py-3">
            Register for free
          </Button>
          {event.reg_end && (
            <p className="text-center text-xs text-slate-500">Registration closes {formatDateTime(event.reg_end)}</p>
          )}
        </form>
      )}
    </section>
  )
}

function closedText(event) {
  switch (event.registration_state) {
    case 'not_started':
      return `Registration opens ${formatDateTime(event.reg_start)}.`
    case 'full':
      return 'All seats are taken.'
    case 'ended':
      return 'This event is over.'
    case 'cancelled':
      return 'This event was cancelled.'
    default:
      return 'The organizer is no longer taking registrations.'
  }
}
