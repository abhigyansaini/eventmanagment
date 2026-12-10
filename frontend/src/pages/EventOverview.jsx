import { useEffect, useState } from 'react'
import { Link, useNavigate, useOutletContext } from 'react-router-dom'
import api, { errorMessage } from '../api/client'
import { Alert, Button, PageLoader } from '../components/ui'

export default function EventOverview() {
  const { event, setEvent } = useOutletContext()
  const navigate = useNavigate()
  const [stats, setStats] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    api
      .get(`/api/events/${event.id}/tickets`)
      .then((res) => setStats(res.data))
      .catch((err) => setError(errorMessage(err)))
  }, [event.id])

  async function run(task) {
    setError('')
    setBusy(true)
    try {
      await task()
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  function changeStatus(action, question) {
    if (question && !window.confirm(question)) return
    run(async () => {
      const res = await api.post(`/api/events/${event.id}/status`, { action })
      setEvent(res.data)
    })
  }

  function deleteEvent() {
    if (!window.confirm(`Delete "${event.name}"? This can't be undone.`)) return
    run(async () => {
      await api.delete(`/api/events/${event.id}`)
      navigate('/dashboard')
    })
  }

  if (!stats) return error ? <Alert>{error}</Alert> : <PageLoader />

  const isPublic = ['published', 'closed'].includes(event.status)

  return (
    <div className="space-y-6">
      <Alert>{error}</Alert>

      {event.status === 'draft' && <SetupSteps hasTickets={stats.tickets.length > 0} />}
      {isPublic && <PublicLink slug={event.slug} />}

      <dl className="grid gap-4 sm:grid-cols-2">
        <Stat label="Total registrations" value={stats.total_registered} />
        <Stat label="Seats left" value={stats.seats_left} />
      </dl>

      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="mb-4 font-semibold">Registrations by ticket</h2>
        {stats.tickets.length === 0 && <p className="text-sm text-slate-500">No tickets yet.</p>}
        <ul className="space-y-4">
          {stats.tickets.map((ticket) => (
            <li key={ticket.id}>
              <div className="mb-1 flex justify-between gap-3 text-sm">
                <span className="min-w-0 truncate font-medium">{ticket.name}</span>
                <span className="shrink-0 text-slate-500">
                  {ticket.sold_count} of {ticket.quantity}
                </span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full bg-indigo-600"
                  style={{ width: `${(ticket.sold_count / ticket.quantity) * 100}%` }}
                />
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="mb-4 font-semibold">Manage event</h2>
        <div className="flex flex-wrap gap-3">
          {event.status === 'draft' && (
            <Button disabled={busy} onClick={() => changeStatus('publish')}>
              Publish event
            </Button>
          )}
          {event.status === 'published' && (
            <Button
              disabled={busy}
              variant="secondary"
              onClick={() => changeStatus('close', 'Stop taking registrations? You can reopen them later.')}
            >
              Close registrations
            </Button>
          )}
          {event.status === 'closed' && (
            <Button disabled={busy} onClick={() => changeStatus('publish')}>
              Reopen registrations
            </Button>
          )}
          {isPublic && (
            <>
              <Button
                disabled={busy}
                variant="secondary"
                onClick={() => changeStatus('unpublish', 'Hide this event from the public?')}
              >
                Unpublish
              </Button>
              <Button
                disabled={busy}
                variant="danger"
                onClick={() => changeStatus('cancel', "Cancel this event? This can't be undone.")}
              >
                Cancel event
              </Button>
            </>
          )}
          {stats.total_registered === 0 && (
            <Button disabled={busy} variant="danger" onClick={deleteEvent}>
              Delete event
            </Button>
          )}
        </div>
        {event.status === 'cancelled' && (
          <p className="mt-3 text-sm text-slate-500">
            This event is cancelled. Its public page now says so, and nobody can register.
          </p>
        )}
      </section>
    </div>
  )
}

function Stat({ label, value }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5">
      <dt className="text-sm text-slate-500">{label}</dt>
      <dd className="mt-1 text-3xl font-semibold">{value}</dd>
    </div>
  )
}

function SetupSteps({ hasTickets }) {
  const steps = [
    ['page', 'Design your landing page', 'A starter page is ready to edit'],
    ['form', 'Choose what to ask participants', 'Name, email and phone are included'],
    ['tickets', 'Add tickets', hasTickets ? '✓ Done' : 'Needed before you can publish'],
  ]
  return (
    <section className="rounded-xl border border-indigo-200 bg-indigo-50 p-5">
      <h2 className="font-semibold">Get ready to publish</h2>
      <ol className="mt-3 space-y-2">
        {steps.map(([path, title, note], i) => (
          <li key={path} className="text-sm">
            <Link to={path} className="font-medium text-indigo-700 hover:underline">
              {i + 1}. {title}
            </Link>{' '}
            <span className="text-slate-500">{note}</span>
          </li>
        ))}
        <li className="text-sm font-medium">4. Publish below</li>
      </ol>
    </section>
  )
}

function PublicLink({ slug }) {
  const url = `${window.location.origin}/event/${slug}`
  const [copied, setCopied] = useState(false)

  async function copy() {
    await navigator.clipboard.writeText(url)
    setCopied(true)
  }

  return (
    <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-green-200 bg-green-50 p-5">
      <div className="min-w-0">
        <h2 className="font-semibold">Public link</h2>
        <a href={url} target="_blank" rel="noopener noreferrer" className="break-all text-sm text-indigo-700 underline">
          {url}
        </a>
      </div>
      <Button variant="secondary" onClick={copy}>
        {copied ? 'Copied' : 'Copy link'}
      </Button>
    </section>
  )
}
