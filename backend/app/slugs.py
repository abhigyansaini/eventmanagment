import re

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Event


def slugify(text: str) -> str:
    """'TechFest 2027!' -> 'techfest-2027'"""
    slug = re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")
    return slug[:100] or "event"


def unique_event_slug(db: Session, name: str) -> str:
    """Return a slug not used by any other event, adding -2, -3, ... if needed."""
    base = slugify(name)
    taken = set(db.scalars(select(Event.slug).where(Event.slug.like(f"{base}%"))))
    if base not in taken:
        return base
    n = 2
    while f"{base}-{n}" in taken:
        n += 1
    return f"{base}-{n}"
