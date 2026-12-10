import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import api, { errorMessage } from '../api/client'
import { EventCard, FeaturedEvent } from '../components/event/EventCard'
import { Alert, Button, PageLoader } from '../components/ui'
import { CATEGORIES } from '../constants'
import { isoDaysFromNow } from '../utils/dates'

const PAGE_SIZE = 12
const SEARCH_DELAY_MS = 300

// Label -> how many days ahead to look.
const DATE_RANGES = { today: 0, week: 7, month: 30 }

/** Home page: upcoming events from every organization, no login needed. */
export default function Discover() {
  // Filters live in the URL, so a search can be shared and the Back button works.
  const [params, setParams] = useSearchParams()
  const q = params.get('q') || ''
  const category = params.get('category') || ''
  const mode = params.get('mode') || ''
  const when = params.get('when') || ''
  const hasFilters = Boolean(q || category || mode || when)

  const filterKey = params.toString()
  const [result, setResult] = useState(null) // { key, events, total }
  const [error, setError] = useState('')
  const [loadingMore, setLoadingMore] = useState(false)

  function fetchEvents(limit, offset) {
    const query = { limit, offset }
    if (q) query.q = q
    if (category) query.category = category
    if (mode) query.mode = mode
    if (when in DATE_RANGES) query.date_to = isoDaysFromNow(DATE_RANGES[when])
    return api.get('/api/public/events', { params: query }).then((res) => res.data)
  }

  useEffect(() => {
    let cancelled = false // ignore replies to searches that have since changed
    fetchEvents(PAGE_SIZE + 1, 0) // one extra: the featured event
      .then((data) => {
        if (cancelled) return
        setResult({ key: filterKey, ...data })
        setError('')
      })
      .catch((err) => !cancelled && setError(errorMessage(err)))
    return () => {
      cancelled = true
    }
    // filterKey changes exactly when any filter does
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filterKey])

  async function loadMore() {
    setLoadingMore(true)
    try {
      const data = await fetchEvents(PAGE_SIZE, result.events.length)
      // Skip the reply if the filters changed while it was loading.
      setResult((old) => (old.key === filterKey ? { ...old, events: [...old.events, ...data.events] } : old))
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setLoadingMore(false)
    }
  }

  function setFilter(key, value) {
    setParams(
      (old) => {
        const next = new URLSearchParams(old)
        if (value) next.set(key, value)
        else next.delete(key)
        return next
      },
      { replace: key === 'q' }, // don't add a history entry per search
    )
  }

  const events = result?.events ?? []
  const [featured, ...others] = events
  const showFeatured = !hasFilters && featured
  const isStale = result && result.key !== filterKey

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-8">
      <div className="text-center">
        <h1 className="text-3xl font-extrabold md:text-4xl">Discover events around you</h1>
        <p className="mt-2 text-slate-600">
          Workshops, concerts, sports, meetups and more. No account needed to register.
        </p>
      </div>

      <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <SearchBox value={q} onSearch={(text) => setFilter('q', text)} />
        <div className="flex flex-wrap gap-2" role="group" aria-label="Category">
          {['', ...CATEGORIES].map((name) => (
            <button
              key={name}
              aria-pressed={category === name}
              onClick={() => setFilter('category', name)}
              className={`shrink-0 rounded-full px-3 py-1.5 text-sm font-medium transition ${
                category === name ? 'bg-indigo-600 text-white' : 'bg-indigo-50 text-indigo-700 hover:bg-indigo-100'
              }`}
            >
              {name || 'All'}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <FilterSelect label="Date" value={when} onChange={(v) => setFilter('when', v)}>
            <option value="">Any date</option>
            <option value="today">Today</option>
            <option value="week">Next 7 days</option>
            <option value="month">Next 30 days</option>
          </FilterSelect>
          <FilterSelect label="Event type" value={mode} onChange={(v) => setFilter('mode', v)}>
            <option value="">In person or online</option>
            <option value="offline">In person</option>
            <option value="online">Online</option>
          </FilterSelect>
          {hasFilters && (
            <button onClick={() => setParams({})} className="text-indigo-600 hover:underline">
              Clear all
            </button>
          )}
        </div>
      </div>

      <Alert>{error}</Alert>
      {!result && !error && <PageLoader />}

      {result && (
        <div className={`space-y-8 transition ${isStale ? 'opacity-50' : ''}`}>
          {events.length === 0 && <EmptyState hasFilters={hasFilters} />}
          {showFeatured && <FeaturedEvent event={featured} />}
          {(showFeatured ? others : events).length > 0 && (
            <section>
              <h2 className="mb-4 text-xl font-bold">
                {hasFilters ? `${result.total} ${result.total === 1 ? 'event' : 'events'} found` : 'More upcoming events'}
              </h2>
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {(showFeatured ? others : events).map((event) => (
                  <EventCard key={event.slug} event={event} />
                ))}
              </div>
            </section>
          )}
          {events.length < result.total && (
            <div className="text-center">
              <Button variant="secondary" loading={loadingMore} onClick={loadMore}>
                Show more events
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

function SearchBox({ value, onSearch }) {
  const [text, setText] = useState(value)
  const [lastValue, setLastValue] = useState(value)
  const input = useRef(null)
  const timer = useRef(null)
  const latestOnSearch = useRef(onSearch) // so a delayed search doesn't undo a newer filter

  // Follow changes made elsewhere, such as "Clear all" or the Back button.
  if (value !== lastValue) {
    setLastValue(value)
    if (value !== text.trim()) setText(value)
  }

  useEffect(() => {
    latestOnSearch.current = onSearch
  })

  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        input.current.focus()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      clearTimeout(timer.current)
    }
  }, [])

  function handleChange(e) {
    const next = e.target.value
    setText(next)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => latestOnSearch.current(next.trim()), SEARCH_DELAY_MS)
  }

  return (
    <div className="flex items-center gap-3">
      <input
        ref={input}
        type="search"
        aria-label="Search events"
        placeholder="Search by event, place or organizer"
        maxLength={200}
        value={text}
        onChange={handleChange}
        className="w-full rounded-lg border border-slate-300 bg-slate-50 px-4 py-3 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
      />
      <kbd className="hidden shrink-0 rounded border border-slate-300 bg-slate-100 px-2 py-1 text-xs text-slate-600 md:block">
        Ctrl K
      </kbd>
    </div>
  )
}

function FilterSelect({ label, value, onChange, children }) {
  return (
    <select
      aria-label={label}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="rounded-lg border border-slate-300 bg-white px-3 py-2"
    >
      {children}
    </select>
  )
}

function EmptyState({ hasFilters }) {
  return (
    <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
      <p className="font-semibold">{hasFilters ? 'No events match your search' : 'No upcoming events yet'}</p>
      <p className="mt-1 text-sm text-slate-500">
        {hasFilters ? 'Try different filters.' : 'Published events will show up here.'}
      </p>
    </div>
  )
}
