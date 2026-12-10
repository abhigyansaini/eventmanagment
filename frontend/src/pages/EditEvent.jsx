import { useNavigate, useOutletContext } from 'react-router-dom'
import api from '../api/client'
import EventForm from '../components/event/EventForm'

export default function EditEvent() {
  const { event, setEvent } = useOutletContext()
  const navigate = useNavigate()

  async function save(details) {
    const res = await api.put(`/api/events/${event.id}`, details)
    setEvent(res.data)
    navigate(`/events/${event.id}`)
  }

  return (
    <div className="max-w-2xl">
      <EventForm initial={event} submitLabel="Save changes" onSubmit={save} />
    </div>
  )
}
