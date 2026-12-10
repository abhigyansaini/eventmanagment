import { Route, Routes } from 'react-router-dom'
import DashboardLayout from './components/DashboardLayout'
import EventLayout from './components/EventLayout'
import ProtectedRoute from './components/ProtectedRoute'
import PublicLayout from './components/PublicLayout'
import Confirmation from './pages/Confirmation'
import CreateEvent from './pages/CreateEvent'
import Dashboard from './pages/Dashboard'
import Discover from './pages/Discover'
import EditEvent from './pages/EditEvent'
import EventOverview from './pages/EventOverview'
import FormBuilder from './pages/FormBuilder'
import Login from './pages/Login'
import NotFound from './pages/NotFound'
import PageBuilder from './pages/PageBuilder'
import Participants from './pages/Participants'
import PublicEvent from './pages/PublicEvent'
import Signup from './pages/Signup'
import TicketEditor from './pages/TicketEditor'

export default function App() {
  return (
    <Routes>
      {/* Anyone: browse and register without logging in */}
      <Route element={<PublicLayout />}>
        <Route path="/" element={<Discover />} />
        <Route path="/event/:slug" element={<PublicEvent />} />
        <Route path="/registration/:code" element={<Confirmation />} />
      </Route>

      <Route path="/login" element={<Login />} />
      <Route path="/signup" element={<Signup />} />

      {/* Organizations: requires login */}
      <Route element={<ProtectedRoute />}>
        <Route element={<DashboardLayout />}>
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/events/new" element={<CreateEvent />} />
          <Route path="/events/:eventId" element={<EventLayout />}>
            <Route index element={<EventOverview />} />
            <Route path="edit" element={<EditEvent />} />
            <Route path="page" element={<PageBuilder />} />
            <Route path="form" element={<FormBuilder />} />
            <Route path="tickets" element={<TicketEditor />} />
            <Route path="participants" element={<Participants />} />
          </Route>
        </Route>
      </Route>

      <Route path="*" element={<NotFound />} />
    </Routes>
  )
}
