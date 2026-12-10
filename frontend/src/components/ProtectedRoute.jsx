import { Navigate, Outlet } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { PageLoader } from './ui'

// UI-only guard for nicer navigation. Real protection is on the server.
export default function ProtectedRoute() {
  const { org, loading } = useAuth()
  if (loading) return <PageLoader />
  if (!org) return <Navigate to="/login" replace />
  return <Outlet />
}
