import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useParams } from 'react-router-dom'
import api, { errorMessage } from '../api/client'
import StatusBadge from './StatusBadge'
import { Alert, PageLoader } from './ui'

const TABS = [
  ['', 'Overview'],
  ['edit', 'Details'],
  ['page', 'Landing page'],
  ['form', 'Registration form'],
  ['tickets', 'Tickets'],
  ['participants', 'Participants'],
]

/** Loads one of the organization's events and shares it with the tab being shown. */
export default function EventLayout() {
  const { eventId } = useParams()
  const [event, setEvent] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    api
      .get(`/api/events/${eventId}`)
      .then((res) => setEvent(res.data))
      .catch((err) => setError(errorMessage(err)))
  }, [eventId])

  if (error) return <Alert>{error}</Alert>
  if (!event) return <PageLoader />

  return (
    <div className="space-y-6">
      <div>
        <Link to="/dashboard" className="text-sm text-slate-500 hover:text-slate-900">
          ← Back to dashboard
        </Link>
        <div className="mt-1 flex flex-wrap items-center gap-3">
          <h1 className="min-w-0 break-words text-2xl font-semibold">{event.name}</h1>
          <StatusBadge status={event.status} />
        </div>
      </div>
      <nav className="flex gap-1 overflow-x-auto border-b border-slate-200" aria-label="Event">
        {TABS.map(([path, label]) => (
          <NavLink
            key={path}
            to={path}
            end
            className={({ isActive }) =>
              `shrink-0 border-b-2 px-3 py-2 text-sm font-medium ${
                isActive ? 'border-indigo-600 text-indigo-700' : 'border-transparent text-slate-600 hover:text-slate-900'
              }`
            }
          >
            {label}
          </NavLink>
        ))}
      </nav>
      <Outlet context={{ event, setEvent }} />
    </div>
  )
}
