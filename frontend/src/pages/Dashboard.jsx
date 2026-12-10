import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import api, { errorMessage } from '../api/client'
import StatusBadge from '../components/StatusBadge'
import { Alert, PageLoader } from '../components/ui'
import { useAuth } from '../context/AuthContext'
import { formatDate, formatTime } from '../utils/dates'

export default function Dashboard() {
  const { org } = useAuth()
  const [data, setData] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    api
      .get('/api/dashboard')
      .then((res) => setData(res.data))
      .catch((err) => setError(errorMessage(err)))
  }, [])

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">Welcome, {org.name}</h1>
        <Link
          to="/events/new"
          className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-indigo-700"
        >
          + Create event
        </Link>
      </div>

      <Alert>{error}</Alert>
      {!data && !error && <PageLoader />}

      {data && (
        <>
          <dl className="grid gap-4 sm:grid-cols-3">
            <StatCard label="Total events" value={data.total_events} />
            <StatCard label="Active events" value={data.active_events} />
            <StatCard label="Total registrations" value={data.total_registrations} />
          </dl>

          <div className="grid gap-8 lg:grid-cols-[3fr_2fr]">
            <div className="min-w-0 space-y-8">
              <Panel title="Upcoming events">
                <EventList events={data.upcoming_events} empty="No upcoming events. Create one to get started." />
              </Panel>
              <Panel title="Past events">
                <EventList events={data.past_events} empty="No past events yet." />
              </Panel>
            </div>
            <Panel title="Recent registrations">
              <RegistrationList registrations={data.recent_registrations} />
            </Panel>
          </div>
        </>
      )}
    </div>
  )
}

function StatCard({ label, value }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5">
      <dt className="text-sm text-slate-500">{label}</dt>
      <dd className="mt-1 text-3xl font-semibold">{value}</dd>
    </div>
  )
}

function Panel({ title, children }) {
  return (
    <section className="min-w-0">
      <h2 className="mb-3 font-semibold">{title}</h2>
      <div className="rounded-xl border border-slate-200 bg-white">{children}</div>
    </section>
  )
}

function EventList({ events, empty }) {
  if (events.length === 0) return <EmptyText>{empty}</EmptyText>
  return (
    <ul className="divide-y divide-slate-200">
      {events.map((event) => (
        <li key={event.id} className="flex items-center justify-between gap-4 px-4 py-3">
          <div className="min-w-0">
            <p className="truncate font-medium">{event.name}</p>
            <p className="text-sm text-slate-500">
              {formatDate(event.event_date)} · {formatTime(event.start_time)}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-3">
            <StatusBadge status={event.status} />
            <Link
              to={`/events/${event.id}`}
              className="text-sm font-medium text-indigo-600 hover:underline"
            >
              Manage
            </Link>
          </div>
        </li>
      ))}
    </ul>
  )
}

function RegistrationList({ registrations }) {
  if (registrations.length === 0) return <EmptyText>Registrations will show up here.</EmptyText>
  return (
    <ul className="divide-y divide-slate-200">
      {registrations.map((reg) => (
        <li key={reg.id} className="px-4 py-3">
          <div className="flex justify-between gap-3">
            <p className="truncate font-medium">{reg.name}</p>
            <p className="shrink-0 text-sm text-slate-500">{new Date(reg.created_at).toLocaleDateString()}</p>
          </div>
          <p className="truncate text-sm text-slate-500">
            {reg.event_name} · {reg.ticket_name}
          </p>
        </li>
      ))}
    </ul>
  )
}

function EmptyText({ children }) {
  return <p className="px-4 py-8 text-center text-sm text-slate-500">{children}</p>
}
