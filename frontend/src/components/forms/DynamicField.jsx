import { Input, Select, Textarea } from '../ui'

const INPUT_TYPES = { short_text: 'text', email: 'email', phone: 'tel', number: 'number', date: 'date' }

/** Draws one field of an organizer-designed form. */
export default function DynamicField({ field, value, error, onChange }) {
  const common = { label: field.label, required: field.required, error }

  if (field.type === 'radio' || field.type === 'checkbox') {
    return <ChoiceField field={field} value={value} error={error} onChange={onChange} />
  }
  if (field.type === 'dropdown') {
    return (
      <Select {...common} value={value ?? ''} onChange={(e) => onChange(e.target.value)}>
        <option value="">Choose…</option>
        {field.options.map((option) => (
          <option key={option}>{option}</option>
        ))}
      </Select>
    )
  }
  if (field.type === 'long_text') {
    return <Textarea {...common} maxLength={5000} value={value ?? ''} onChange={(e) => onChange(e.target.value)} />
  }
  return (
    <Input
      {...common}
      type={INPUT_TYPES[field.type]}
      step={field.type === 'number' ? 'any' : undefined}
      maxLength={200}
      value={value ?? ''}
      onChange={(e) => onChange(e.target.value)}
    />
  )
}

/** Radio buttons store one option; checkboxes store a list. */
function ChoiceField({ field, value, error, onChange }) {
  const isMultiple = field.type === 'checkbox'
  const chosen = isMultiple ? (value ?? []) : [value]

  function toggle(option) {
    if (!isMultiple) onChange(option)
    else onChange(chosen.includes(option) ? chosen.filter((o) => o !== option) : [...chosen, option])
  }

  return (
    <fieldset>
      <legend className="mb-1 text-sm font-medium text-slate-700">
        {field.label} {field.required && <span className="text-red-500">*</span>}
      </legend>
      <div className="space-y-1">
        {field.options.map((option) => (
          <label key={option} className="flex items-center gap-2 text-sm">
            <input
              type={field.type}
              name={field.id}
              checked={chosen.includes(option)}
              onChange={() => toggle(option)}
            />
            {option}
          </label>
        ))}
      </div>
      {error && <span className="mt-1 block text-xs text-red-600">{error}</span>}
    </fieldset>
  )
}
