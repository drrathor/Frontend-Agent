import { Navigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { RefreshCw } from 'lucide-react'

export default function ProtectedRoute({ children }) {
  const { isAuthenticated, loading } = useAuth()

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center
        dark:bg-[#1A2332] bg-[#F5F7FA]">
        <div className="flex flex-col items-center gap-3">
          <RefreshCw size={24} className="animate-spin text-violet-400" />
          <p className="text-sm text-muted">Loading...</p>
        </div>
      </div>
    )
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />
  }

  return children
}
