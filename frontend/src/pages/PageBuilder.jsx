import { useEffect, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import api, { errorMessage } from '../api/client'
import ImageUpload from '../components/builder/ImageUpload'
import SectionEditor from '../components/builder/SectionEditor'
import LandingPage from '../components/landing/LandingPage'
import { SECTION_TYPES, newSection } from '../components/landing/sectionTypes'
import { Alert, Button, Field, Input, PageLoader, Select, Textarea } from '../components/ui'
import { useUnsavedWarning } from '../hooks/useUnsavedWarning'

const MAX_SECTIONS = 20 // same limit as the backend
const MAX_HIGHLIGHTS = 12

const COLORS = [
  ['primary_color', 'Main color'],
  ['background_color', 'Background'],
  ['text_color', 'Text'],
]

export default function PageBuilder() {
  const { event } = useOutletContext()
  const eventId = event.id
  const [config, setConfig] = useState(null)
  const [savedConfig, setSavedConfig] = useState(null)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [previewing, setPreviewing] = useState(false)

  useEffect(() => {
    api
      .get(`/api/events/${eventId}/page`)
      .then((res) => {
        setConfig(res.data)
        setSavedConfig(res.data)
      })
      .catch((err) => setError(errorMessage(err)))
  }, [eventId])

  // Every edit makes a new config object, so comparing references is enough.
  const dirty = config !== savedConfig
  useUnsavedWarning(dirty)

  if (!config) return error ? <Alert>{error}</Alert> : <PageLoader />

  // Edits are functions of the latest config, so none of them can be lost.
  const set = (key, value) => setConfig((old) => ({ ...old, [key]: value }))
  const setPart = (part, key, value) => setConfig((old) => ({ ...old, [part]: { ...old[part], [key]: value } }))
  const setSections = (update) => setConfig((old) => ({ ...old, sections: update(old.sections) }))

  function setHighlights(text) {
    const lines = text === '' ? [] : text.split('\n')
    set(
      'highlights',
      lines.slice(0, MAX_HIGHLIGHTS).map((line) => line.slice(0, 300)),
    )
  }

  function moveSection(index, offset) {
    setSections((sections) => {
      const next = [...sections]
      const [moved] = next.splice(index, 1)
      next.splice(index + offset, 0, moved)
      return next
    })
  }

  async function save() {
    setError('')
    setSaving(true)
    try {
      await api.put(`/api/events/${eventId}/page`, config)
      setSavedConfig(config)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-slate-600">Design the page visitors see.</p>
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-sm text-slate-500">{dirty ? 'Unsaved changes' : 'Saved'}</span>
          <Button variant="secondary" onClick={() => setPreviewing(!previewing)}>
            {previewing ? 'Back to editing' : 'Full preview'}
          </Button>
          <Button loading={saving} disabled={saving || !dirty} onClick={save}>
            Save page
          </Button>
        </div>
      </div>

      <Alert>{error}</Alert>

      <div className={previewing ? '' : 'grid items-start gap-6 lg:grid-cols-[22rem_1fr]'}>
        {/* Hidden, not removed, so editors keep their place during a full preview. */}
        <div className={previewing ? 'hidden' : 'min-w-0 space-y-4'}>
          <EditorPanel title="Template and style">
            <Select label="Template" value={config.template} onChange={(e) => set('template', e.target.value)}>
              <option value="classic">Classic: banner with centered text</option>
              <option value="bold">Bold: large text over the banner</option>
            </Select>
            <div className="grid grid-cols-3 gap-3">
              {COLORS.map(([key, label]) => (
                <Field key={key} label={label}>
                  <input
                    type="color"
                    value={config.theme[key]}
                    onChange={(e) => setPart('theme', key, e.target.value)}
                    className="h-9 w-full cursor-pointer rounded border border-slate-300 bg-white p-1"
                  />
                </Field>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Select
                label="Font"
                value={config.theme.font}
                onChange={(e) => setPart('theme', 'font', e.target.value)}
              >
                <option value="sans">Modern</option>
                <option value="serif">Elegant serif</option>
                <option value="rounded">Friendly</option>
                <option value="mono">Technical</option>
              </Select>
              <Select
                label="Corners"
                value={config.theme.corners}
                onChange={(e) => setPart('theme', 'corners', e.target.value)}
              >
                <option value="rounded">Rounded</option>
                <option value="square">Square</option>
              </Select>
            </div>
          </EditorPanel>

          <EditorPanel title="Page header">
            <Input
              label="Heading"
              maxLength={300}
              value={config.hero.heading}
              onChange={(e) => setPart('hero', 'heading', e.target.value)}
            />
            <Input
              label="Subheading"
              maxLength={300}
              value={config.hero.subheading}
              onChange={(e) => setPart('hero', 'subheading', e.target.value)}
            />
            <ImageUpload
              label="Page banner (replaces the event banner)"
              value={config.hero.banner_url}
              onChange={(url) => setPart('hero', 'banner_url', url)}
            />
            <Textarea
              label={`Highlights (one per line, up to ${MAX_HIGHLIGHTS})`}
              value={config.highlights.join('\n')}
              onChange={(e) => setHighlights(e.target.value)}
            />
          </EditorPanel>

          <EditorPanel title="Sections">
            <p className="text-sm text-slate-500">Empty sections don&apos;t appear on the page.</p>
            <ul className="space-y-2">
              {config.sections.map((section, i) => (
                <SectionEditor
                  key={section.id}
                  section={section}
                  isFirst={i === 0}
                  isLast={i === config.sections.length - 1}
                  onChange={(update) =>
                    setSections((sections) => sections.map((s) => (s.id === section.id ? update(s) : s)))
                  }
                  onMove={(offset) => moveSection(i, offset)}
                  onRemove={() => setSections((sections) => sections.filter((s) => s.id !== section.id))}
                />
              ))}
            </ul>
            <Select
              label="Add a section"
              value=""
              disabled={config.sections.length >= MAX_SECTIONS}
              onChange={(e) => setSections((sections) => [...sections, newSection(e.target.value)])}
            >
              <option value="" disabled>
                Choose a section…
              </option>
              {Object.entries(SECTION_TYPES).map(([type, { label }]) => (
                <option key={type} value={type}>
                  {label}
                </option>
              ))}
            </Select>
          </EditorPanel>
        </div>

        <div
          aria-label="Page preview"
          className={`min-w-0 overflow-hidden rounded-xl border border-slate-300 ${
            previewing ? '' : 'lg:sticky lg:top-4 lg:max-h-[calc(100vh-2rem)] lg:overflow-y-auto'
          }`}
        >
          <LandingPage event={event} config={config} />
        </div>
      </div>
    </div>
  )
}

function EditorPanel({ title, children }) {
  return (
    <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-4">
      <h2 className="font-semibold">{title}</h2>
      {children}
    </section>
  )
}
