import { Link, useNavigate } from 'react-router-dom'
import api from '../api/client'
import EventForm from '../components/event/EventForm'
import { useAuth } from '../context/AuthContext'

export default function CreateEvent() {
  const { org } = useAuth()
  const navigate = useNavigate()

  async function create(details) {
    const res = await api.post('/api/events', details)
    navigate(`/events/${res.data.id}`)
  }

  return (
    <div className="mx-auto max-w-2xl">
      <Link to="/dashboard" className="text-sm text-slate-500 hover:text-slate-900">
        ← Back to dashboard
      </Link>
      <h1 className="mb-6 mt-2 text-2xl font-semibold">Create event</h1>
      <EventForm
        initial={{ organizer_name: org.name, contact_email: org.email, contact_phone: org.phone }}
        submitLabel="Create event"
        onSubmit={create}
      />
    </div>
  )
}
