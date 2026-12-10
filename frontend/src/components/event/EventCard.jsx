import { Link } from 'react-router-dom'
import { formatDate, formatTime } from '../../utils/dates'
import { registrationLabel } from '../../utils/registration'

export function EventCard({ event }) {
  return (
    <Link
      to={`/event/${event.slug}`}
      className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white transition hover:-translate-y-0.5 hover:shadow-lg"
    >
      <EventImage event={event} className="h-40 w-full" />
      <div className="flex flex-1 flex-col p-4">
        <p className="text-sm font-semibold text-indigo-600">
          {formatDate(event.event_date)} · {formatTime(event.start_time)}
        </p>
        <h3 className="mt-1 line-clamp-2 text-lg font-bold group-hover:text-indigo-700">{event.name}</h3>
        <p className="mt-1 truncate text-sm text-slate-500">{event.venue || 'Online'}</p>
        <div className="mt-auto flex items-center justify-between gap-2 pt-4 text-xs">
          <span className="truncate text-slate-500">By {event.org_name}</span>
          <SeatBadge event={event} />
        </div>
      </div>
    </Link>
  )
}

/** Wide card for the next event coming up. */
export function FeaturedEvent({ event }) {
  return (
    <Link
      to={`/event/${event.slug}`}
      className="group grid overflow-hidden rounded-2xl bg-slate-900 text-white shadow-lg md:grid-cols-[3fr_2fr]"
    >
      <EventImage event={event} className="h-52 w-full md:h-80" />
      <div className="flex flex-col justify-center gap-3 p-6 md:p-8">
        <p className="text-xs font-bold uppercase tracking-widest text-amber-300">Up next</p>
        <h2 className="line-clamp-3 text-2xl font-extrabold md:text-3xl">{event.name}</h2>
        <p className="text-slate-300">
          {formatDate(event.event_date)} · {formatTime(event.start_time)}
          <br />
          {event.venue || 'Online'}
        </p>
        <p className="text-sm text-slate-400">By {event.org_name}</p>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <span className="rounded-lg bg-white px-4 py-2 text-sm font-semibold text-slate-900 group-hover:bg-amber-300">
            View event
          </span>
          <SeatBadge event={event} />
        </div>
      </div>
    </Link>
  )
}

function SeatBadge({ event }) {
  const isOpen = event.registration_state === 'open'
  return (
    <span
      className={`shrink-0 rounded-full px-2 py-1 text-xs font-medium ${
        isOpen ? 'bg-green-100 text-green-800' : 'bg-slate-100 text-slate-600'
      }`}
    >
      {registrationLabel(event)}
    </span>
  )
}

const GRADIENTS = [
  'from-indigo-500 to-fuchsia-500',
  'from-emerald-500 to-cyan-500',
  'from-orange-500 to-rose-500',
  'from-sky-500 to-indigo-600',
]

/** The event's banner, or a colored panel if it has none. */
function EventImage({ event, className }) {
  if (event.banner_url) return <img src={event.banner_url} alt="" className={`object-cover ${className}`} />
  const gradient = GRADIENTS[event.slug.length % GRADIENTS.length]
  return (
    <div
      aria-hidden="true"
      className={`flex items-center justify-center bg-linear-to-br text-6xl font-black text-white/80 ${gradient} ${className}`}
    >
      {event.name.charAt(0).toUpperCase()}
    </div>
  )
}
