import { useEffect, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import api, { errorMessage } from '../api/client'
import DynamicField from '../components/forms/DynamicField'
import { Alert, Button, Input, PageLoader, Select, Textarea } from '../components/ui'
import { useUnsavedWarning } from '../hooks/useUnsavedWarning'

const FIELD_TYPES = {
  short_text: 'Short text',
  long_text: 'Long text',
  email: 'Email',
  phone: 'Phone',
  number: 'Number',
  dropdown: 'Dropdown',
  radio: 'Choose one',
  checkbox: 'Choose several',
  date: 'Date',
}
const OPTION_TYPES = ['dropdown', 'radio', 'checkbox']
const LOCKED_IDS = ['name', 'email'] // always needed, so they can't be removed or made optional
const FIXED_TYPE_IDS = [...LOCKED_IDS, 'phone']
const MAX_FIELDS = 40

// Ready-made questions: [label, type, options]
const SUGGESTIONS = [
  ['College or university', 'short_text'],
  ['Course or branch', 'short_text'],
  ['Year of study', 'dropdown', ['1st year', '2nd year', '3rd year', '4th year']],
  ['Company', 'short_text'],
  ['Designation', 'short_text'],
  ['Age', 'number'],
  ['Gender', 'radio', ['Female', 'Male', 'Non-binary', 'Prefer not to say']],
  ['Address', 'long_text'],
]

function newField(label = '', type = 'short_text', options = []) {
  return { id: crypto.randomUUID(), label, type, required: false, options }
}

const cleanOptions = (options) => options.map((option) => option.trim()).filter(Boolean)

function validate(fields) {
  const errors = {}
  for (const field of fields) {
    if (!field.label.trim()) errors[field.id] = { label: 'Enter a question' }
    else if (OPTION_TYPES.includes(field.type)) {
      const options = cleanOptions(field.options)
      if (options.length === 0) errors[field.id] = { options: 'Add at least one option' }
      else if (new Set(options).size < options.length) errors[field.id] = { options: 'Two options are the same' }
    }
  }
  return errors
}

export default function FormBuilder() {
  const { event } = useOutletContext()
  const [fields, setFields] = useState(null)
  const [savedFields, setSavedFields] = useState(null)
  const [errors, setErrors] = useState({})
  const [serverError, setServerError] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    api
      .get(`/api/events/${event.id}/form`)
      .then((res) => {
        setFields(res.data.fields)
        setSavedFields(res.data.fields)
      })
      .catch((err) => setServerError(errorMessage(err)))
  }, [event.id])

  const dirty = fields !== savedFields
  useUnsavedWarning(dirty)

  if (!fields) return serverError ? <Alert>{serverError}</Alert> : <PageLoader />

  const updateField = (id, changes) => setFields(fields.map((f) => (f.id === id ? { ...f, ...changes } : f)))
  const isFull = fields.length >= MAX_FIELDS

  function move(index, offset) {
    const next = [...fields]
    const [moved] = next.splice(index, 1)
    next.splice(index + offset, 0, moved)
    setFields(next)
  }

  async function save() {
    setServerError('')
    const found = validate(fields)
    setErrors(found)
    if (Object.keys(found).length) {
      setServerError('Please fix the highlighted questions')
      return
    }
    setSaving(true)
    try {
      const body = fields.map((f) => ({ ...f, label: f.label.trim(), options: cleanOptions(f.options) }))
      await api.put(`/api/events/${event.id}/form`, { fields: body })
      setSavedFields(fields)
    } catch (err) {
      setServerError(errorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-slate-600">Choose what participants fill in when they register.</p>
        <div className="flex items-center gap-3">
          <span className="text-sm text-slate-500">{dirty ? 'Unsaved changes' : 'Saved'}</span>
          <Button loading={saving} disabled={saving || !dirty} onClick={save}>
            Save form
          </Button>
        </div>
      </div>
      <Alert>{serverError}</Alert>

      <div className="grid items-start gap-6 lg:grid-cols-2">
        <div className="min-w-0 space-y-3">
          {fields.map((field, i) => (
            <FieldEditor
              key={field.id}
              field={field}
              errors={errors[field.id]}
              isFirst={i === 0}
              isLast={i === fields.length - 1}
              onChange={(changes) => updateField(field.id, changes)}
              onMove={(offset) => move(i, offset)}
              onRemove={() => setFields(fields.filter((f) => f.id !== field.id))}
            />
          ))}
          <Button
            variant="secondary"
            className="w-full"
            disabled={isFull}
            onClick={() => setFields([...fields, newField()])}
          >
            + Add question
          </Button>
          <div className="flex flex-wrap gap-2">
            {SUGGESTIONS.filter(([label]) => !fields.some((f) => f.label === label)).map((suggestion) => (
              <button
                key={suggestion[0]}
                type="button"
                disabled={isFull}
                onClick={() => setFields([...fields, newField(...suggestion)])}
                className="rounded-full bg-indigo-50 px-3 py-1 text-sm text-indigo-700 hover:bg-indigo-100 disabled:opacity-50"
              >
                + {suggestion[0]}
              </button>
            ))}
          </div>
        </div>
        <FormPreview fields={fields} />
      </div>
    </div>
  )
}

function FieldEditor({ field, errors = {}, isFirst, isLast, onChange, onMove, onRemove }) {
  const isLocked = LOCKED_IDS.includes(field.id)
  const iconClass = 'rounded px-2 py-1 text-slate-500 hover:bg-slate-100 disabled:opacity-30'
  const name = field.label || 'question'

  return (
    <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
      <div className="grid gap-3 sm:grid-cols-[1fr_10rem]">
        <Input
          label="Question"
          maxLength={200}
          value={field.label}
          error={errors.label}
          onChange={(e) => onChange({ label: e.target.value })}
        />
        <Select
          label="Answer type"
          value={field.type}
          disabled={FIXED_TYPE_IDS.includes(field.id)}
          onChange={(e) => onChange({ type: e.target.value })}
        >
          {Object.entries(FIELD_TYPES).map(([type, label]) => (
            <option key={type} value={type}>
              {label}
            </option>
          ))}
        </Select>
      </div>
      {OPTION_TYPES.includes(field.type) && (
        <Textarea
          label="Options (one per line)"
          value={field.options.join('\n')}
          error={errors.options}
          onChange={(e) => onChange({ options: e.target.value.split('\n') })}
        />
      )}
      <div className="flex items-center justify-between text-sm">
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={field.required}
            disabled={isLocked}
            onChange={(e) => onChange({ required: e.target.checked })}
          />
          {isLocked ? 'Always required' : 'Required'}
        </label>
        <div>
          <button
            type="button"
            aria-label={`Move ${name} up`}
            disabled={isFirst}
            onClick={() => onMove(-1)}
            className={iconClass}
          >
            ↑
          </button>
          <button
            type="button"
            aria-label={`Move ${name} down`}
            disabled={isLast}
            onClick={() => onMove(1)}
            className={iconClass}
          >
            ↓
          </button>
          {!isLocked && (
            <button type="button" aria-label={`Remove ${name}`} onClick={onRemove} className={iconClass}>
              ✕
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

function FormPreview({ fields }) {
  const [answers, setAnswers] = useState({})
  return (
    <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 lg:sticky lg:top-4 lg:max-h-[calc(100vh-2rem)] lg:overflow-y-auto">
      <h2 className="font-semibold">Preview</h2>
      {fields.map((field) => {
        const key = field.id + field.type // a changed type starts with a fresh answer
        const shown = {
          ...field,
          label: field.label || 'Untitled question',
          options: [...new Set(cleanOptions(field.options))],
        }
        return (
          <DynamicField
            key={key}
            field={shown}
            value={answers[key]}
            onChange={(value) => setAnswers({ ...answers, [key]: value })}
          />
        )
      })}
    </section>
  )
}
