"""Database tables.

Fixed, queryable data (names, dates, counts) lives in normal columns.
Organizer-designed data whose shape varies per event lives in JSON columns:
  - Event.page_config  -> landing page theme + ordered list of sections
  - Event.form_schema  -> list of registration form fields
  - Registration.answers -> participant's answers, keyed by field id
"""

import enum
from datetime import date, datetime, time, timezone

from sqlalchemy import (
    JSON,
    Boolean,
    CheckConstraint,
    Date,
    DateTime,
    Enum,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    Time,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.types import TypeDecorator

from app.database import Base


class UTCDateTime(TypeDecorator):
    """SQLite drops time zones, so store every datetime as UTC and restore it on load."""

    impl = DateTime
    cache_ok = True

    def process_bind_param(self, value, dialect):
        if value is None:
            return None
        if value.tzinfo is None:
            raise ValueError("Datetimes must include a time zone")
        return value.astimezone(timezone.utc).replace(tzinfo=None)

    def process_result_value(self, value, dialect):
        return value.replace(tzinfo=timezone.utc) if value is not None else None


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


class EventMode(str, enum.Enum):
    online = "online"
    offline = "offline"


class EventStatus(str, enum.Enum):
    draft = "draft"            # being built, not public
    published = "published"    # public page live, registrations open (if within dates)
    closed = "closed"          # public page live, registrations stopped by organizer
    cancelled = "cancelled"    # event called off
    taken_down = "taken_down"  # removed by platform admin


def _enum(cls):
    # Store enums as plain strings.
    return Enum(cls, native_enum=False, length=20)


class Organization(Base):
    __tablename__ = "organizations"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(200))
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True)
    phone: Mapped[str] = mapped_column(String(20))
    password_hash: Mapped[str] = mapped_column(String(255))
    logo_url: Mapped[str | None] = mapped_column(String(500))
    description: Mapped[str | None] = mapped_column(Text)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    created_at: Mapped[datetime] = mapped_column(UTCDateTime, default=utc_now)

    events: Mapped[list["Event"]] = relationship(back_populates="organization", cascade="all, delete-orphan")


class Event(Base):
    __tablename__ = "events"

    id: Mapped[int] = mapped_column(primary_key=True)
    org_id: Mapped[int] = mapped_column(ForeignKey("organizations.id", ondelete="CASCADE"), index=True)
    slug: Mapped[str] = mapped_column(String(120), unique=True, index=True)

    # Basic details
    name: Mapped[str] = mapped_column(String(200))
    description: Mapped[str | None] = mapped_column(Text)
    category: Mapped[str | None] = mapped_column(String(100))
    event_date: Mapped[date] = mapped_column(Date)
    start_time: Mapped[time] = mapped_column(Time)
    end_time: Mapped[time] = mapped_column(Time)
    mode: Mapped[EventMode] = mapped_column(_enum(EventMode), default=EventMode.offline)
    venue: Mapped[str | None] = mapped_column(String(300))  # address, or meeting link if online
    organizer_name: Mapped[str | None] = mapped_column(String(200))
    contact_email: Mapped[str | None] = mapped_column(String(255))
    contact_phone: Mapped[str | None] = mapped_column(String(20))

    # Media
    banner_url: Mapped[str | None] = mapped_column(String(500))
    logo_url: Mapped[str | None] = mapped_column(String(500))

    # Registration rules
    status: Mapped[EventStatus] = mapped_column(_enum(EventStatus), default=EventStatus.draft, index=True)
    max_capacity: Mapped[int | None] = mapped_column(Integer)  # None = only per-category limits apply
    reg_start: Mapped[datetime | None] = mapped_column(UTCDateTime)
    reg_end: Mapped[datetime | None] = mapped_column(UTCDateTime)

    # Builder output
    page_config: Mapped[dict] = mapped_column(JSON, default=dict)
    form_schema: Mapped[list] = mapped_column(JSON, default=list)

    created_at: Mapped[datetime] = mapped_column(UTCDateTime, default=utc_now)
    updated_at: Mapped[datetime] = mapped_column(UTCDateTime, default=utc_now, onupdate=utc_now)

    organization: Mapped[Organization] = relationship(back_populates="events")
    ticket_categories: Mapped[list["TicketCategory"]] = relationship(
        back_populates="event", cascade="all, delete-orphan", order_by="TicketCategory.position"
    )
    registrations: Mapped[list["Registration"]] = relationship(
        back_populates="event", cascade="all, delete-orphan"
    )


class TicketCategory(Base):
    __tablename__ = "ticket_categories"
    __table_args__ = (
        CheckConstraint("quantity >= 0", name="ck_ticket_quantity_nonneg"),
        CheckConstraint("sold_count <= quantity", name="ck_ticket_not_oversold"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    event_id: Mapped[int] = mapped_column(ForeignKey("events.id", ondelete="CASCADE"), index=True)
    name: Mapped[str] = mapped_column(String(100))
    description: Mapped[str | None] = mapped_column(String(300))
    quantity: Mapped[int] = mapped_column(Integer)
    # Kept in sync inside the registration transaction so seat checks are a single-row lookup.
    sold_count: Mapped[int] = mapped_column(Integer, default=0)
    position: Mapped[int] = mapped_column(Integer, default=0)

    event: Mapped[Event] = relationship(back_populates="ticket_categories")


class Registration(Base):
    __tablename__ = "registrations"
    __table_args__ = (Index("ix_registrations_event_created", "event_id", "created_at"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    reg_code: Mapped[str] = mapped_column(String(20), unique=True, index=True)  # shown to participant
    event_id: Mapped[int] = mapped_column(ForeignKey("events.id", ondelete="CASCADE"))
    ticket_category_id: Mapped[int] = mapped_column(ForeignKey("ticket_categories.id", ondelete="RESTRICT"))

    # Copied out of `answers` so search, filtering and CSV export stay simple.
    name: Mapped[str] = mapped_column(String(200))
    email: Mapped[str] = mapped_column(String(255), index=True)
    phone: Mapped[str | None] = mapped_column(String(20))

    answers: Mapped[dict] = mapped_column(JSON, default=dict)
    created_at: Mapped[datetime] = mapped_column(UTCDateTime, default=utc_now)

    event: Mapped[Event] = relationship(back_populates="registrations")
    ticket_category: Mapped[TicketCategory] = relationship()


class Admin(Base):
    """Platform owner account (bonus module). Created via a seed script, not sign-up."""

    __tablename__ = "admins"

    id: Mapped[int] = mapped_column(primary_key=True)
    email: Mapped[str] = mapped_column(String(255), unique=True)
    password_hash: Mapped[str] = mapped_column(String(255))
