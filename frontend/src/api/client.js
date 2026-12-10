import axios from 'axios'

export const TOKEN_KEY = 'eventhub_token'

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:8000',
})

// Attach the JWT to every request.
api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY)
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

// Token expired or invalid: clear it and send the user to login.
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const onAuthPage = ['/login', '/signup'].includes(window.location.pathname)
    if (error.response?.status === 401 && localStorage.getItem(TOKEN_KEY) && !onAuthPage) {
      localStorage.removeItem(TOKEN_KEY)
      window.location.assign('/login')
    }
    return Promise.reject(error)
  },
)

/** Turn any API error into one readable message for the UI. */
export function errorMessage(error) {
  const detail = error.response?.data?.detail
  if (typeof detail === 'string') return detail
  if (detail?.message) return detail.message
  // FastAPI validation errors: [{ loc: [...], msg: '...' }, ...]
  if (Array.isArray(detail) && detail.length) {
    return detail
      .map((d) => {
        const message = d.msg.replace('Value error, ', '')
        const field = d.loc?.at(-1)
        // Only name the field when there is one: "body" means the whole form.
        return typeof field === 'string' && field !== 'body' ? `${field}: ${message}` : message
      })
      .join(', ')
  }
  if (!error.response) return 'Cannot reach the server. Is the backend running?'
  return 'Something went wrong. Please try again.'
}

export default api
