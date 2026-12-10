import { formatDate, formatTime } from '../../utils/dates'

const FONTS = {
  sans: 'ui-sans-serif, system-ui, "Segoe UI", sans-serif',
  serif: 'Georgia, Cambria, "Times New Roman", serif',
  rounded: '"Trebuchet MS", "Segoe UI", sans-serif',
  mono: 'ui-monospace, Consolas, monospace',
}

/** Dark or white text, whichever is easier to read on the given color. */
function readableOn(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
  return (r * 299 + g * 587 + b * 114) / 1000 > 140 ? '#0f172a' : '#ffffff'
}

/**
 * Draws an event's landing page from its config. Used by the builder's preview
 * and the public page, so organizers see what visitors get. Children go at the
 * end of the page; showRegister adds a button that jumps to id="register".
 *
 * Sizes use container queries (@md:), not screen queries (md:), so the page
 * also lays out correctly inside the builder's narrow preview panel.
 */
export default function LandingPage({ event, config, showRegister = false, children }) {
  const { theme, highlights, sections } = config
  const Hero = config.template === 'bold' ? BoldHero : ClassicHero

  const style = {
    '--primary': theme.primary_color,
    '--on-primary': readableOn(theme.primary_color),
    '--radius': theme.corners === 'rounded' ? '0.75rem' : '0',
    backgroundColor: theme.background_color,
    color: theme.text_color,
    fontFamily: FONTS[theme.font],
  }

  return (
    <div style={style} className="@container min-h-full wrap-break-word">
      <Hero event={event} hero={config.hero} showRegister={showRegister} />
      <div className="mx-auto max-w-4xl space-y-12 px-5 py-10">
        {highlights.some(Boolean) && (
          <ul className="grid gap-3 @md:grid-cols-2 @2xl:grid-cols-3">
            {highlights.filter(Boolean).map((text, i) => (
              <li key={i} className="rounded-(--radius) border border-current/15 px-4 py-3 font-medium">
                <span className="mr-2 text-(--primary)">★</span>
                {text}
              </li>
            ))}
          </ul>
        )}
        {sections.map((section) => (
          <LandingSection key={section.id} section={section} />
        ))}
        {children}
      </div>
    </div>
  )
}

// ---------- Templates ----------

function EventFacts({ event }) {
  return (
    <p className="mt-4 text-sm font-medium @md:text-base">
      {formatDate(event.event_date)} · {formatTime(event.start_time)} – {formatTime(event.end_time)}
      <br />
      {event.mode === 'online' ? 'Online event' : event.venue}
    </p>
  )
}

function RegisterButton({ className }) {
  return (
    <a
      href="#register"
      className={`mt-6 inline-block rounded-(--radius) px-6 py-3 font-semibold transition hover:opacity-85 ${className}`}
    >
      Register now
    </a>
  )
}

/** Banner on top, centered text below. */
function ClassicHero({ event, hero, showRegister }) {
  const banner = hero.banner_url || event.banner_url
  return (
    <header>
      {banner ? (
        <img src={banner} alt="" className="h-48 w-full object-cover @2xl:h-80" />
      ) : (
        <div className="h-3 bg-(--primary)" />
      )}
      <div className="mx-auto max-w-3xl px-5 pt-10 text-center">
        {event.logo_url && (
          <img src={event.logo_url} alt="" className="mx-auto mb-4 h-20 w-20 rounded-(--radius) object-cover" />
        )}
        <h1 className="text-3xl font-bold text-(--primary) @2xl:text-5xl">{hero.heading || event.name}</h1>
        {hero.subheading && <p className="mt-3 text-lg opacity-80">{hero.subheading}</p>}
        <EventFacts event={event} />
        {showRegister && <RegisterButton className="bg-(--primary) text-(--on-primary)" />}
      </div>
    </header>
  )
}

/** Large left-aligned text over the banner, or over the main color. */
function BoldHero({ event, hero, showRegister }) {
  const banner = hero.banner_url || event.banner_url
  return (
    <header className="relative overflow-hidden bg-(--primary) text-(--on-primary)">
      {banner && (
        <>
          <img src={banner} alt="" className="absolute inset-0 h-full w-full object-cover" />
          <div className="absolute inset-0 bg-black/60" />
        </>
      )}
      <div className={`relative mx-auto max-w-4xl px-5 py-16 @2xl:py-28 ${banner ? 'text-white' : ''}`}>
        {event.logo_url && (
          <img src={event.logo_url} alt="" className="mb-5 h-16 w-16 rounded-(--radius) object-cover" />
        )}
        <h1 className="text-4xl font-black @2xl:text-6xl">{hero.heading || event.name}</h1>
        {hero.subheading && <p className="mt-4 max-w-2xl text-lg @2xl:text-xl">{hero.subheading}</p>}
        <EventFacts event={event} />
        {showRegister && <RegisterButton className="bg-white text-slate-900" />}
      </div>
    </header>
  )
}

// ---------- Sections ----------

const ITEM_LISTS = {
  schedule: ScheduleItems,
  speakers: SpeakerItems,
  sponsors: SponsorItems,
  faqs: FaqItems,
  gallery: GalleryItems,
}

function LandingSection({ section }) {
  const Items = ITEM_LISTS[section.type]
  const isEmpty = !section.body && !section.image_url && section.items.length === 0
  if (isEmpty) return null // unfinished sections stay off the page

  return (
    <section>
      {section.title && (
        <h2 className="mb-5 border-l-4 border-(--primary) pl-3 text-2xl font-bold">{section.title}</h2>
      )}
      {section.image_url && (
        <img src={section.image_url} alt="" className="mb-4 max-h-96 w-full rounded-(--radius) object-cover" />
      )}
      {section.body && <p className="whitespace-pre-line leading-relaxed">{section.body}</p>}
      {Items && section.items.length > 0 && <Items items={section.items} />}
    </section>
  )
}

function ScheduleItems({ items }) {
  return (
    <ol className="space-y-3">
      {items.map((item, i) => (
        <li key={i} className="rounded-(--radius) border border-current/15 p-4 @md:flex @md:gap-6">
          <p className="w-32 shrink-0 font-semibold text-(--primary)">{item.subtitle}</p>
          <div className="min-w-0">
            <p className="font-semibold">{item.title}</p>
            <p className="whitespace-pre-line opacity-80">{item.text}</p>
          </div>
        </li>
      ))}
    </ol>
  )
}

function SpeakerItems({ items }) {
  return (
    <ul className="grid gap-5 @md:grid-cols-2 @2xl:grid-cols-3">
      {items.map((item, i) => (
        <li key={i} className="rounded-(--radius) border border-current/15 p-5 text-center">
          {item.image_url ? (
            <img src={item.image_url} alt={item.title} className="mx-auto mb-3 h-24 w-24 rounded-full object-cover" />
          ) : (
            <div className="mx-auto mb-3 flex h-24 w-24 items-center justify-center rounded-full bg-(--primary) text-3xl font-bold text-(--on-primary)">
              {item.title.charAt(0).toUpperCase()}
            </div>
          )}
          <p className="font-semibold">{item.title}</p>
          <p className="text-sm text-(--primary)">{item.subtitle}</p>
          <p className="mt-2 whitespace-pre-line text-sm opacity-80">{item.text}</p>
        </li>
      ))}
    </ul>
  )
}

function SponsorItems({ items }) {
  return (
    <ul className="flex flex-wrap items-center gap-4">
      {items.map((item, i) => {
        const content = item.image_url ? (
          <img src={item.image_url} alt={item.title} className="h-16 max-w-40 object-contain" />
        ) : (
          <span className="font-semibold">{item.title}</span>
        )
        // Saved links are always http(s); this check covers unsaved previews.
        const isSafeLink = /^https?:\/\//.test(item.link)
        return (
          <li key={i} className="rounded-(--radius) border border-current/15 px-5 py-4">
            {isSafeLink ? (
              <a href={item.link} target="_blank" rel="noopener noreferrer">
                {content}
              </a>
            ) : (
              content
            )}
          </li>
        )
      })}
    </ul>
  )
}

function FaqItems({ items }) {
  return (
    <div className="space-y-3">
      {items.map((item, i) => (
        <details key={i} className="rounded-(--radius) border border-current/15 px-4 py-3">
          <summary className="cursor-pointer font-semibold">{item.title}</summary>
          <p className="mt-2 whitespace-pre-line opacity-80">{item.text}</p>
        </details>
      ))}
    </div>
  )
}

function GalleryItems({ items }) {
  return (
    <ul className="grid gap-4 @md:grid-cols-2 @2xl:grid-cols-3">
      {items
        .filter((item) => item.image_url)
        .map((item, i) => (
          <li key={i}>
            <img src={item.image_url} alt={item.title} className="h-48 w-full rounded-(--radius) object-cover" />
            <p className="mt-1 text-sm opacity-80">{item.title}</p>
          </li>
        ))}
    </ul>
  )
}
