import { useEffect, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import api, { errorMessage } from '../api/client'
import { Alert, Button, Input, PageLoader } from '../components/ui'
import { useUnsavedWarning } from '../hooks/useUnsavedWarning'
import { fromLocalInput, toLocalInput } from '../utils/dates'

function newTicket(name = '') {
  return { key: crypto.randomUUID(), id: null, name, description: '', quantity: '50', sold_count: 0 }
}

/** API settings -> form values (everything as text, ready for inputs). */
function toForm(settings) {
  const tickets = settings.tickets.map((ticket) => ({
    ...ticket,
    key: ticket.id,
    description: ticket.description || '',
    quantity: String(ticket.quantity),
  }))
  return {
    tickets: tickets.length ? tickets : [newTicket('General')],
    max_capacity: settings.max_capacity ? String(settings.max_capacity) : '',
    reg_start: toLocalInput(settings.reg_start),
    reg_end: toLocalInput(settings.reg_end),
  }
}

const isCount = (text) => /^[1-9]\d{0,5}$/.test(text)

function validate(form) {
  const errors = {}
  for (const ticket of form.tickets) {
    if (!ticket.name.trim()) errors[`${ticket.key}.name`] = 'Enter a name'
    if (!isCount(ticket.quantity)) errors[`${ticket.key}.quantity`] = 'Enter a whole number'
    else if (Number(ticket.quantity) < ticket.sold_count) {
      errors[`${ticket.key}.quantity`] = `${ticket.sold_count} already registered`
    }
  }
  if (form.max_capacity && !isCount(form.max_capacity)) errors.max_capacity = 'Enter a whole number'
  if (form.reg_start && form.reg_end && form.reg_end <= form.reg_start) {
    errors.reg_end = 'Must be after registration opens'
  }
  return errors
}

export default function TicketEditor() {
  const { event } = useOutletContext()
  const [form, setForm] = useState(null)
  const [savedForm, setSavedForm] = useState(null)
  const [errors, setErrors] = useState({})
  const [serverError, setServerError] = useState('')
  const [saving, setSaving] = useState(false)

  function show(settings) {
    const next = toForm(settings)
    setForm(next)
    // The starter ticket counts as unsaved, so "Save" is available right away.
    setSavedForm(settings.tickets.length ? next : null)
  }

  useEffect(() => {
    api
      .get(`/api/events/${event.id}/tickets`)
      .then((res) => show(res.data))
      .catch((err) => setServerError(errorMessage(err)))
  }, [event.id])

  const dirty = form !== savedForm
  useUnsavedWarning(dirty && savedForm !== null)

  if (!form) return serverError ? <Alert>{serverError}</Alert> : <PageLoader />

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value })
  const setTickets = (tickets) => setForm({ ...form, tickets })
  const setTicket = (key, field) => (e) =>
    setTickets(form.tickets.map((t) => (t.key === key ? { ...t, [field]: e.target.value } : t)))

  async function save(e) {
    e.preventDefault()
    setServerError('')
    const found = validate(form)
    setErrors(found)
    if (Object.keys(found).length) return

    setSaving(true)
    try {
      const res = await api.put(`/api/events/${event.id}/tickets`, {
        tickets: form.tickets.map((t) => ({
          id: t.id,
          name: t.name.trim(),
          description: t.description.trim() || null,
          quantity: Number(t.quantity),
        })),
        max_capacity: form.max_capacity ? Number(form.max_capacity) : null,
        reg_start: fromLocalInput(form.reg_start),
        reg_end: fromLocalInput(form.reg_end),
      })
      show(res.data)
    } catch (err) {
      setServerError(errorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={save} noValidate className="max-w-3xl space-y-6">
      <Alert>{serverError}</Alert>

      <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-5">
        <div>
          <h2 className="font-semibold">Ticket types</h2>
          <p className="text-sm text-slate-500">All tickets are free.</p>
        </div>
        {form.tickets.map((ticket) => (
          <div key={ticket.key} className="space-y-3 rounded-lg bg-slate-50 p-4">
            <div className="grid gap-3 sm:grid-cols-[1fr_8rem]">
              <Input
                label="Name"
                required
                maxLength={100}
                placeholder="General, Student, VIP…"
                value={ticket.name}
                error={errors[`${ticket.key}.name`]}
                onChange={setTicket(ticket.key, 'name')}
              />
              <Input
                label="Seats"
                required
                inputMode="numeric"
                value={ticket.quantity}
                error={errors[`${ticket.key}.quantity`]}
                onChange={setTicket(ticket.key, 'quantity')}
              />
            </div>
            <Input
              label="Description"
              maxLength={300}
              value={ticket.description}
              onChange={setTicket(ticket.key, 'description')}
            />
            <div className="flex justify-between text-sm">
              <span className="text-slate-500">{ticket.sold_count} registered</span>
              {ticket.sold_count === 0 && form.tickets.length > 1 && (
                <button
                  type="button"
                  className="text-red-600 hover:underline"
                  onClick={() => setTickets(form.tickets.filter((t) => t.key !== ticket.key))}
                >
                  Remove
                </button>
              )}
            </div>
          </div>
        ))}
        <Button
          type="button"
          variant="secondary"
          disabled={form.tickets.length >= 20}
          onClick={() => setTickets([...form.tickets, newTicket()])}
        >
          + Add ticket type
        </Button>
      </section>

      <section className="grid gap-4 rounded-xl border border-slate-200 bg-white p-5 sm:grid-cols-3">
        <h2 className="font-semibold sm:col-span-3">Limits and dates (optional)</h2>
        <Input
          label="Maximum registrations"
          inputMode="numeric"
          placeholder="No overall limit"
          value={form.max_capacity}
          error={errors.max_capacity}
          onChange={set('max_capacity')}
        />
        <Input label="Registration opens" type="datetime-local" value={form.reg_start} onChange={set('reg_start')} />
        <Input
          label="Registration closes"
          type="datetime-local"
          value={form.reg_end}
          error={errors.reg_end}
          onChange={set('reg_end')}
        />
      </section>

      <div className="flex items-center gap-3">
        <Button type="submit" loading={saving} disabled={saving || !dirty}>
          Save tickets
        </Button>
        <span className="text-sm text-slate-500">{dirty ? 'Unsaved changes' : 'Saved'}</span>
      </div>
    </form>
  )
}
