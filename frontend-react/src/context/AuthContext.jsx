import { createContext, useContext, useState, useEffect } from 'react'
import axios from 'axios'

const AuthContext = createContext()

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [token, setToken] = useState(() => localStorage.getItem('auth-token') || '')
  const [loading, setLoading] = useState(true)

  // Set axios default header when token changes
  useEffect(() => {
    if (token) {
      axios.defaults.headers.common['Authorization'] = `Bearer ${token}`
      localStorage.setItem('auth-token', token)
    } else {
      delete axios.defaults.headers.common['Authorization']
      localStorage.removeItem('auth-token')
    }
  }, [token])

  // Verify token on mount
  useEffect(() => {
    const verify = async () => {
      if (!token) {
        setLoading(false)
        return
      }
      try {
        const { data } = await axios.get('/api/auth/me')
        setUser(data.user)
      } catch {
        setToken('')
        setUser(null)
      } finally {
        setLoading(false)
      }
    }
    verify()
  }, [])

  const login = async (email, password) => {
    const { data } = await axios.post('/api/auth/login', { email, password })
    setToken(data.token)
    setUser(data.user)
    return data
  }

  const signup = async (name, email, password) => {
    const { data } = await axios.post('/api/auth/signup', { name, email, password })
    setToken(data.token)
    setUser(data.user)
    return data
  }

  const logout = () => {
    setToken('')
    setUser(null)
  }

  return (
    <AuthContext.Provider value={{ user, token, loading, login, signup, logout, isAuthenticated: !!user }}>
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => useContext(AuthContext)
