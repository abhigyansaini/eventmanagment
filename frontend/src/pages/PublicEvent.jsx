import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import api, { errorMessage } from '../api/client'
import RegistrationForm from '../components/event/RegistrationForm'
import LandingPage from '../components/landing/LandingPage'
import { Alert, PageLoader } from '../components/ui'

/** The event's public page: the organizer's design, then the registration form. */
export default function PublicEvent() {
  const { slug } = useParams()
  const [event, setEvent] = useState(null)
  const [error, setError] = useState('')

  const load = useCallback(() => {
    api
      .get(`/api/public/events/${slug}`)
      .then((res) => {
        setEvent(res.data)
        document.title = `${res.data.name} | EventHub`
      })
      .catch((err) => setError(errorMessage(err)))
  }, [slug])

  useEffect(() => {
    load()
    return () => {
      document.title = 'EventHub'
    }
  }, [load])

  if (error && !event) {
    return (
      <div className="mx-auto max-w-md space-y-4 px-4 py-20 text-center">
        <Alert>{error}</Alert>
        <Link to="/" className="font-medium text-indigo-600 hover:underline">
          Browse other events
        </Link>
      </div>
    )
  }
  if (!event) return <PageLoader />

  return (
    <>
      {event.registration_state === 'cancelled' && (
        <p className="bg-red-600 px-4 py-3 text-center font-medium text-white">This event was cancelled.</p>
      )}
      <LandingPage event={event} config={event.page} showRegister={event.registration_state === 'open'}>
        <RegistrationForm event={event} onStale={load} />
      </LandingPage>
    </>
  )
}
