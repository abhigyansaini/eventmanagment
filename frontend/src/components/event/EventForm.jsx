import { useState } from 'react'
import { errorMessage } from '../../api/client'
import { CATEGORIES, EMAIL_RE, PHONE_RE } from '../../constants'
import ImageUpload from '../builder/ImageUpload'
import { Alert, Button, Input, Select, Textarea } from '../ui'

const STEPS = ['Basic details', 'Location & contact', 'Images']

// One validator per step, so each step is checked before moving on.
// The server re-checks everything.
const validators = [
  (form) => {
    const errors = {}
    if (form.name.trim().length < 3) errors.name = 'At least 3 characters'
    if (!form.event_date) errors.event_date = 'Choose a date'
    if (!form.start_time) errors.start_time = 'Choose a start time'
    if (!form.end_time) errors.end_time = 'Choose an end time'
    else if (form.start_time && form.end_time <= form.start_time) {
      errors.end_time = 'Must be after the start time'
    }
    return errors
  },
  (form) => {
    const errors = {}
    if (!form.venue.trim()) {
      errors.venue = form.mode === 'online' ? 'Enter the meeting link' : 'Enter the venue'
    }
    if (form.contact_email && !EMAIL_RE.test(form.contact_email)) errors.contact_email = 'Enter a valid email'
    if (form.contact_phone && !PHONE_RE.test(form.contact_phone)) {
      errors.contact_phone = '7–15 digits, optional leading +'
    }
    return errors
  },
  () => ({}),
]

const BLANK = {
  name: '',
  description: '',
  category: '',
  event_date: '',
  start_time: '',
  end_time: '',
  mode: 'offline',
  venue: '',
  organizer_name: '',
  contact_email: '',
  contact_phone: '',
  banner_url: '',
  logo_url: '',
}

/** Starting values: BLANK, overridden by any matching fields in `initial`. */
function startingForm(initial) {
  const form = Object.fromEntries(Object.entries(BLANK).map(([key, blank]) => [key, initial[key] ?? blank]))
  form.start_time = form.start_time.slice(0, 5) // "10:00:00" -> "10:00"
  form.end_time = form.end_time.slice(0, 5)
  return form
}

/** Step-by-step event form, used to create and to edit. onSubmit may throw an API error. */
export default function EventForm({ initial, submitLabel, onSubmit }) {
  const [step, setStep] = useState(0)
  const [form, setForm] = useState(() => startingForm(initial))
  const [errors, setErrors] = useState({})
  const [serverError, setServerError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const isLastStep = step === STEPS.length - 1
  const set = (key, value) => setForm((old) => ({ ...old, [key]: value }))

  // Props shared by every text-like input.
  const bind = (key) => ({
    value: form[key],
    error: errors[key],
    onChange: (e) => set(key, e.target.value),
  })

  async function handleSubmit(e) {
    e.preventDefault()
    setServerError('')
    const found = validators[step](form)
    setErrors(found)
    if (Object.keys(found).length) return

    if (!isLastStep) {
      setStep(step + 1)
      return
    }

    setSubmitting(true)
    try {
      // Empty optional fields are sent as null.
      await onSubmit(Object.fromEntries(Object.entries(form).map(([k, v]) => [k, v.trim() || null])))
    } catch (err) {
      setServerError(errorMessage(err))
      setSubmitting(false)
    }
  }

  return (
    <>
      <StepIndicator current={step} />
      <form
        onSubmit={handleSubmit}
        noValidate
        className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 sm:p-6"
      >
        <Alert>{serverError}</Alert>

        {step === 0 && (
          <>
            <Input label="Event name" required maxLength={200} placeholder="TechFest 2027" {...bind('name')} />
            <Textarea label="Description" placeholder="What is this event about?" {...bind('description')} />
            <Select label="Category" {...bind('category')}>
              <option value="">Choose a category</option>
              {/* Keeps a category saved before this list changed. */}
              {form.category && !CATEGORIES.includes(form.category) && <option>{form.category}</option>}
              {CATEGORIES.map((category) => (
                <option key={category}>{category}</option>
              ))}
            </Select>
            <div className="grid gap-4 sm:grid-cols-3">
              <Input label="Date" type="date" required {...bind('event_date')} />
              <Input label="Start time" type="time" required {...bind('start_time')} />
              <Input label="End time" type="time" required {...bind('end_time')} />
            </div>
          </>
        )}

        {step === 1 && (
          <>
            <Select label="Event type" required {...bind('mode')}>
              <option value="offline">In person</option>
              <option value="online">Online</option>
            </Select>
            <Input
              label={form.mode === 'online' ? 'Meeting link (shown only after registering)' : 'Venue'}
              required
              maxLength={300}
              {...bind('venue')}
            />
            <Input label="Organizer name" maxLength={200} {...bind('organizer_name')} />
            <div className="grid gap-4 sm:grid-cols-2">
              <Input label="Contact email" type="email" {...bind('contact_email')} />
              <Input label="Contact phone" type="tel" {...bind('contact_phone')} />
            </div>
          </>
        )}

        {step === 2 && (
          <>
            <p className="text-sm text-slate-500">Both images are optional. JPG, PNG or WEBP, up to 5 MB.</p>
            <ImageUpload label="Event banner" value={form.banner_url} onChange={(url) => set('banner_url', url)} />
            <ImageUpload label="Event logo" value={form.logo_url} onChange={(url) => set('logo_url', url)} />
          </>
        )}

        <div className="flex justify-between pt-2">
          <Button
            type="button"
            variant="secondary"
            disabled={step === 0 || submitting}
            onClick={() => {
              setErrors({})
              setServerError('')
              setStep(step - 1)
            }}
          >
            Back
          </Button>
          <Button type="submit" loading={submitting}>
            {isLastStep ? submitLabel : 'Next'}
          </Button>
        </div>
      </form>
    </>
  )
}

function StepIndicator({ current }) {
  return (
    <ol className="mb-4 flex gap-2">
      {STEPS.map((label, i) => (
        <li
          key={label}
          aria-current={i === current ? 'step' : undefined}
          className={`flex-1 border-t-4 pt-2 text-xs font-medium sm:text-sm ${
            i <= current ? 'border-indigo-600 text-indigo-700' : 'border-slate-200 text-slate-400'
          }`}
        >
          {i + 1}. {label}
        </li>
      ))}
    </ol>
  )
}
