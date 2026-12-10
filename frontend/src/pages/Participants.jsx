import { useEffect, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import api, { errorMessage } from '../api/client'
import { Alert, Button, Input, PageLoader, Select } from '../components/ui'
import { formatDateTime } from '../utils/dates'

const NO_FILTERS = { q: '', ticket_id: '', date_from: '', date_to: '' }

export default function Participants() {
  const { event } = useOutletContext()
  const [tickets, setTickets] = useState([])
  const [filters, setFilters] = useState(NO_FILTERS)
  const [participants, setParticipants] = useState(null)
  const [openId, setOpenId] = useState(null)
  const [error, setError] = useState('')
  const [exporting, setExporting] = useState(false)

  const url = `/api/events/${event.id}/participants`

  useEffect(() => {
    api
      .get(`/api/events/${event.id}/tickets`)
      .then((res) => setTickets(res.data.tickets))
      .catch((err) => setError(errorMessage(err)))
  }, [event.id])

  useEffect(() => {
    let cancelled = false
    // Short wait, so typing a name doesn't send a request per letter.
    const timer = setTimeout(() => {
      api
        .get(url, { params: activeFilters(filters) })
        .then((res) => {
          if (cancelled) return
          setParticipants(res.data)
          setError('')
        })
        .catch((err) => !cancelled && setError(errorMessage(err)))
    }, 250)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [url, filters])

  // Fetched with the login token, then handed to the browser as a download.
  async function exportCsv() {
    setExporting(true)
    try {
      const res = await api.get(`${url}/export.csv`, { params: activeFilters(filters), responseType: 'blob' })
      const link = document.createElement('a')
      link.href = URL.createObjectURL(res.data)
      link.download = `${event.slug}-participants.csv`
      link.click()
      URL.revokeObjectURL(link.href)
    } catch {
      setError('Could not export participants. Please try again.')
    } finally {
      setExporting(false)
    }
  }

  const set = (key) => (e) => setFilters({ ...filters, [key]: e.target.value })
  const hasFilters = Object.values(filters).some(Boolean)

  return (
    <div className="space-y-4">
      <div className="grid gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1fr]">
        <Input label="Search" type="search" placeholder="Name, email or phone" value={filters.q} onChange={set('q')} />
        <Select label="Ticket" value={filters.ticket_id} onChange={set('ticket_id')}>
          <option value="">All tickets</option>
          {tickets.map((ticket) => (
            <option key={ticket.id} value={ticket.id}>
              {ticket.name}
            </option>
          ))}
        </Select>
        <Input label="Registered from" type="date" value={filters.date_from} onChange={set('date_from')} />
        <Input label="Registered to" type="date" value={filters.date_to} onChange={set('date_to')} />
      </div>

      <Alert>{error}</Alert>
      {!participants && !error && <PageLoader />}

      {participants && (
        <>
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm text-slate-600">
              {participants.length} {participants.length === 1 ? 'participant' : 'participants'}
              {hasFilters && (
                <button onClick={() => setFilters(NO_FILTERS)} className="ml-3 text-indigo-600 hover:underline">
                  Clear filters
                </button>
              )}
            </p>
            <Button
              variant="secondary"
              loading={exporting}
              disabled={exporting || !participants.length}
              onClick={exportCsv}
            >
              Export CSV
            </Button>
          </div>

          {participants.length === 0 ? (
            <p className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-slate-500">
              {hasFilters ? 'No participants match these filters.' : 'Nobody has registered yet.'}
            </p>
          ) : (
            <ul className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white">
              {participants.map((person) => (
                <ParticipantRow
                  key={person.id}
                  person={person}
                  isOpen={openId === person.id}
                  onToggle={() => setOpenId(openId === person.id ? null : person.id)}
                />
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  )
}

function activeFilters(filters) {
  return Object.fromEntries(Object.entries(filters).filter(([, value]) => value))
}

function ParticipantRow({ person, isOpen, onToggle }) {
  return (
    <li>
      <button
        onClick={onToggle}
        aria-expanded={isOpen}
        className="grid w-full gap-1 px-4 py-3 text-left hover:bg-slate-50 sm:grid-cols-[2fr_2fr_1fr_1.5fr] sm:items-center sm:gap-4"
      >
        <span className="truncate font-medium">
          {isOpen ? '▾' : '▸'} {person.name}
        </span>
        <span className="truncate text-sm text-slate-600">{person.email}</span>
        <span className="truncate text-sm text-slate-600">{person.ticket_name}</span>
        <span className="text-sm text-slate-500">{formatDateTime(person.created_at)}</span>
      </button>
      {isOpen && (
        <dl className="grid gap-x-6 gap-y-3 bg-slate-50 px-4 py-4 text-sm sm:grid-cols-2">
          <Detail label="Registration ID">{person.reg_code}</Detail>
          {Object.entries(person.answers).map(([id, { label, value }]) => (
            <Detail key={id} label={label}>
              {Array.isArray(value) ? value.join(', ') : value}
            </Detail>
          ))}
        </dl>
      )}
    </li>
  )
}

function Detail({ label, children }) {
  return (
    <div className="min-w-0">
      <dt className="text-slate-500">{label}</dt>
      <dd className="whitespace-pre-line break-words font-medium">{children}</dd>
    </div>
  )
}
