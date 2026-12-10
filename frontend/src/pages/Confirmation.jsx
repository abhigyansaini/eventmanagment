import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import api, { errorMessage } from '../api/client'
import { Alert, Button, PageLoader } from '../components/ui'
import { formatDate, formatTime } from '../utils/dates'

export default function Confirmation() {
  const { code } = useParams()
  const [reg, setReg] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    api
      .get(`/api/public/registrations/${code}`)
      .then((res) => setReg(res.data))
      .catch((err) => setError(errorMessage(err)))
  }, [code])

  if (error) {
    return (
      <div className="mx-auto max-w-md px-4 py-20">
        <Alert>{error}</Alert>
      </div>
    )
  }
  if (!reg) return <PageLoader />

  const isLink = /^https?:\/\//.test(reg.venue || '')
  return (
    <div className="mx-auto max-w-lg px-4 py-12">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        {reg.event_status === 'cancelled' ? (
          <Alert>This event was cancelled by the organizer.</Alert>
        ) : (
          <p className="text-sm font-bold uppercase tracking-wide text-green-700">✓ You&apos;re registered</p>
        )}
        <h1 className="mt-2 text-2xl font-extrabold">{reg.event_name}</h1>

        <div className="my-6 rounded-xl bg-slate-100 p-4 text-center">
          <p className="text-xs uppercase tracking-wide text-slate-500">Registration ID</p>
          <p className="font-mono text-xl font-bold">{reg.reg_code}</p>
        </div>

        <dl className="space-y-3 text-sm">
          <Row label="Name">{reg.name}</Row>
          <Row label="Ticket">{reg.ticket_name}</Row>
          <Row label="Date">{formatDate(reg.event_date)}</Row>
          <Row label="Time">
            {formatTime(reg.start_time)} – {formatTime(reg.end_time)}
          </Row>
          <Row label={reg.mode === 'online' ? 'Meeting link' : 'Venue'}>
            {isLink ? (
              <a href={reg.venue} target="_blank" rel="noopener noreferrer" className="text-indigo-600 underline">
                {reg.venue}
              </a>
            ) : (
              reg.venue
            )}
          </Row>
        </dl>

        <p className="mt-6 text-sm text-slate-500">
          {reg.email_sent
            ? 'A confirmation email is on its way. You can also print or bookmark this page.'
            : 'Print or bookmark this page to keep your registration ID.'}
        </p>
        <div className="mt-4 flex flex-wrap gap-3 print:hidden">
          <Button variant="secondary" onClick={() => window.print()}>
            Print
          </Button>
          <Link to="/" className="rounded-lg px-4 py-2 text-sm font-medium text-indigo-600 hover:underline">
            Browse more events
          </Link>
        </div>
      </div>
    </div>
  )
}

function Row({ label, children }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="shrink-0 text-slate-500">{label}</dt>
      <dd className="min-w-0 break-words text-right font-medium">{children}</dd>
    </div>
  )
}
