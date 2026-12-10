import { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { errorMessage } from '../api/client'
import { Alert, Button, Field, Input, Textarea } from '../components/ui'
import { useAuth } from '../context/AuthContext'
import { AuthCard } from './Login'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const PHONE_RE = /^\+?[0-9]{7,15}$/ // same rule as the backend

// Client-side checks for quick feedback. The server re-checks everything.
function validate(form) {
  const errors = {}
  if (form.name.trim().length < 2) errors.name = 'Enter your organization name'
  if (!EMAIL_RE.test(form.email)) errors.email = 'Enter a valid email'
  if (!PHONE_RE.test(form.phone)) errors.phone = '7–15 digits, optional leading +'
  if (form.password.length < 8) errors.password = 'At least 8 characters'
  if (form.logo && form.logo.size > 5 * 1024 * 1024) errors.logo = 'Logo must be 5 MB or smaller'
  return errors
}

export default function Signup() {
  const { org, signup } = useAuth()
  const navigate = useNavigate()
  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    password: '',
    description: '',
    logo: null,
  })
  const [errors, setErrors] = useState({})
  const [serverError, setServerError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  if (org) return <Navigate to="/dashboard" replace />

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value })

  async function handleSubmit(e) {
    e.preventDefault()
    setServerError('')
    const found = validate(form)
    setErrors(found)
    if (Object.keys(found).length) return

    const data = new FormData()
    for (const key of ['name', 'email', 'phone', 'password', 'description']) {
      if (form[key]) data.append(key, form[key])
    }
    if (form.logo) data.append('logo', form.logo)

    setSubmitting(true)
    try {
      await signup(data)
      navigate('/dashboard')
    } catch (err) {
      setServerError(errorMessage(err))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AuthCard title="Create your organization account">
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <Alert>{serverError}</Alert>
        <Input label="Organization name" required value={form.name} onChange={set('name')} error={errors.name} />
        <Input label="Email" type="email" required value={form.email} onChange={set('email')} error={errors.email} />
        <Input label="Phone" type="tel" required value={form.phone} onChange={set('phone')} error={errors.phone} />
        <Input
          label="Password"
          type="password"
          required
          value={form.password}
          onChange={set('password')}
          error={errors.password}
        />
        <Field label="Logo" error={errors.logo}>
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={(e) => setForm({ ...form, logo: e.target.files[0] || null })}
            className="block w-full text-sm text-slate-600 file:mr-3 file:rounded-md file:border-0 file:bg-indigo-50 file:px-3 file:py-1.5 file:text-indigo-700"
          />
        </Field>
        <Textarea label="Description" value={form.description} onChange={set('description')} />
        <Button type="submit" loading={submitting} className="w-full">
          Create account
        </Button>
      </form>
      <p className="mt-4 text-center text-sm text-slate-600">
        Already have an account?{' '}
        <Link to="/login" className="font-medium text-indigo-600 hover:underline">
          Log in
        </Link>
      </p>
    </AuthCard>
  )
}
