// Small reusable UI pieces so every form and page looks consistent.

export function Button({ loading, children, variant = 'primary', className = '', ...props }) {
  const styles = {
    primary: 'bg-indigo-600 text-white hover:bg-indigo-700',
    secondary: 'bg-white text-slate-700 border border-slate-300 hover:bg-slate-50',
    danger: 'bg-red-600 text-white hover:bg-red-700',
  }
  return (
    <button
      disabled={loading || props.disabled}
      className={`inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition disabled:opacity-60 ${styles[variant]} ${className}`}
      {...props}
    >
      {loading && <Spinner className="h-4 w-4" />}
      {children}
    </button>
  )
}

export function Field({ label, error, required, children }) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-medium text-slate-700">
        {label} {required && <span className="text-red-500">*</span>}
      </span>
      {children}
      {error && <span className="mt-1 block text-xs text-red-600">{error}</span>}
    </label>
  )
}

const inputClass =
  'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100'

export function Input({ label, error, required, ...props }) {
  return (
    <Field label={label} error={error} required={required}>
      <input className={`${inputClass} ${error ? 'border-red-400' : ''}`} {...props} />
    </Field>
  )
}

export function Textarea({ label, error, required, ...props }) {
  return (
    <Field label={label} error={error} required={required}>
      <textarea className={`${inputClass} ${error ? 'border-red-400' : ''}`} rows={3} {...props} />
    </Field>
  )
}

export function Select({ label, error, required, children, ...props }) {
  return (
    <Field label={label} error={error} required={required}>
      <select className={`${inputClass} ${error ? 'border-red-400' : ''}`} {...props}>
        {children}
      </select>
    </Field>
  )
}

export function Alert({ children, type = 'error' }) {
  if (!children) return null
  const styles = {
    error: 'bg-red-50 text-red-700 border-red-200',
    success: 'bg-green-50 text-green-700 border-green-200',
  }
  return <div className={`rounded-lg border px-3 py-2 text-sm ${styles[type]}`}>{children}</div>
}

export function Spinner({ className = 'h-6 w-6' }) {
  return (
    <span
      className={`inline-block animate-spin rounded-full border-2 border-current border-t-transparent ${className}`}
      role="status"
      aria-label="Loading"
    />
  )
}

export function PageLoader() {
  return (
    <div className="flex min-h-[50vh] items-center justify-center text-indigo-600">
      <Spinner className="h-8 w-8" />
    </div>
  )
}
