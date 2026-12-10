import { useState } from 'react'
import { SECTION_TYPES, newItem } from '../landing/sectionTypes'
import { Button, Input, Textarea } from '../ui'
import ImageUpload from './ImageUpload'

/**
 * One section in the builder's list.
 * onChange receives a function (old section -> new section), so a slow image
 * upload never overwrites text typed in the meantime.
 */
export default function SectionEditor({ section, isFirst, isLast, onChange, onMove, onRemove }) {
  const [open, setOpen] = useState(false)
  const type = SECTION_TYPES[section.type]
  const set = (key, value) => onChange((old) => ({ ...old, [key]: value }))
  const setItems = (update) => onChange((old) => ({ ...old, items: update(old.items) }))

  return (
    <li className="rounded-lg border border-slate-200">
      <div className="flex items-center gap-1 p-2">
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
          className="min-w-0 flex-1 truncate px-1 text-left text-sm font-medium"
        >
          {open ? '▾' : '▸'} {section.title || type.label}
        </button>
        <IconButton label={`Move ${type.label} up`} disabled={isFirst} onClick={() => onMove(-1)}>
          ↑
        </IconButton>
        <IconButton label={`Move ${type.label} down`} disabled={isLast} onClick={() => onMove(1)}>
          ↓
        </IconButton>
        <IconButton label={`Remove ${type.label}`} onClick={onRemove}>
          ✕
        </IconButton>
      </div>

      {open && (
        <div className="space-y-4 border-t border-slate-200 p-3">
          <Input
            label="Section heading"
            maxLength={300}
            value={section.title}
            onChange={(e) => set('title', e.target.value)}
          />
          {type.body && (
            <Textarea
              label={type.body}
              maxLength={5000}
              value={section.body}
              onChange={(e) => set('body', e.target.value)}
            />
          )}
          {type.image && (
            <ImageUpload label="Image" value={section.image_url} onChange={(url) => set('image_url', url)} />
          )}

          {type.item && (
            <>
              {section.items.map((item, i) => (
                <ItemEditor
                  key={i}
                  fields={type.item}
                  item={item}
                  number={i + 1}
                  onChange={(key, value) =>
                    setItems((items) => items.map((old, j) => (j === i ? { ...old, [key]: value } : old)))
                  }
                  onRemove={() => setItems((items) => items.filter((_, j) => j !== i))}
                />
              ))}
              <Button
                type="button"
                variant="secondary"
                className="w-full"
                onClick={() => setItems((items) => [...items, newItem()])}
              >
                + Add {type.item.name}
              </Button>
            </>
          )}
        </div>
      )}
    </li>
  )
}

function ItemEditor({ fields, item, number, onChange, onRemove }) {
  return (
    <div className="space-y-3 rounded-lg bg-slate-50 p-3">
      <div className="flex items-center justify-between text-xs font-medium text-slate-500">
        <span className="capitalize">
          {fields.name} {number}
        </span>
        <button type="button" onClick={onRemove} className="text-red-600 hover:underline">
          Remove
        </button>
      </div>
      {['title', 'subtitle', 'link'].map(
        (key) =>
          fields[key] && (
            <Input
              key={key}
              label={fields[key]}
              maxLength={300}
              value={item[key]}
              onChange={(e) => onChange(key, e.target.value)}
            />
          ),
      )}
      {fields.text && (
        <Textarea
          label={fields.text}
          maxLength={5000}
          value={item.text}
          onChange={(e) => onChange('text', e.target.value)}
        />
      )}
      {fields.image_url && (
        <ImageUpload label={fields.image_url} value={item.image_url} onChange={(url) => onChange('image_url', url)} />
      )}
    </div>
  )
}

function IconButton({ label, children, ...props }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className="rounded px-2 py-1 text-sm text-slate-500 hover:bg-slate-100 disabled:opacity-30"
      {...props}
    >
      {children}
    </button>
  )
}
