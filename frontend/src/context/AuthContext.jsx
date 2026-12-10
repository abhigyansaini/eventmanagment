import { createContext, useContext, useEffect, useState } from 'react'
import api, { TOKEN_KEY } from '../api/client'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [org, setOrg] = useState(null)
  // True until we've checked whether a saved token is still valid.
  const [loading, setLoading] = useState(() => Boolean(localStorage.getItem(TOKEN_KEY)))

  useEffect(() => {
    if (!localStorage.getItem(TOKEN_KEY)) return
    api
      .get('/api/auth/me')
      .then((res) => setOrg(res.data))
      .catch(() => localStorage.removeItem(TOKEN_KEY))
      .finally(() => setLoading(false))
  }, [])

  function saveSession({ access_token, org }) {
    localStorage.setItem(TOKEN_KEY, access_token)
    setOrg(org)
  }

  async function login(email, password) {
    const res = await api.post('/api/auth/login', { email, password })
    saveSession(res.data)
  }

  /** formData: FormData with name, email, phone, password, description, logo */
  async function signup(formData) {
    const res = await api.post('/api/auth/signup', formData)
    saveSession(res.data)
  }

  function logout() {
    localStorage.removeItem(TOKEN_KEY)
    setOrg(null)
  }

  return (
    <AuthContext.Provider value={{ org, loading, login, signup, logout }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  return useContext(AuthContext)
}
