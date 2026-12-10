const STYLES = {
  draft: 'bg-slate-100 text-slate-600',
  published: 'bg-green-100 text-green-700',
  closed: 'bg-amber-100 text-amber-800',
  cancelled: 'bg-red-100 text-red-700',
  taken_down: 'bg-red-100 text-red-700',
}

export default function StatusBadge({ status }) {
  return (
    <span className={`rounded-full px-2 py-0.5 text-xs font-medium capitalize ${STYLES[status]}`}>
      {status.replace('_', ' ')}
    </span>
  )
}
