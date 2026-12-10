"""When an event accepts registrations, and how many seats are left."""

import enum
from datetime import date, datetime, timezone
from zoneinfo import ZoneInfo

from app.config import get_settings
from app.models import Event, EventStatus


def event_timezone() -> ZoneInfo:
    """Event dates and times are local to this time zone, wherever the server runs."""
    return ZoneInfo(get_settings().event_timezone)


def local_today() -> date:
    return datetime.now(event_timezone()).date()


class RegistrationState(str, enum.Enum):
    open = "open"
    not_started = "not_started"  # before the registration start date
    closed = "closed"            # closed by the organizer, or after the end date
    full = "full"
    ended = "ended"              # the event is over
    cancelled = "cancelled"


def total_registered(event: Event) -> int:
    return sum(ticket.sold_count for ticket in event.ticket_categories)


def seats_left(event: Event) -> int:
    """Seats left across all tickets, also limited by the event's overall maximum."""
    left = sum(ticket.quantity - ticket.sold_count for ticket in event.ticket_categories)
    if event.max_capacity is not None:
        left = min(left, event.max_capacity - total_registered(event))
    return max(left, 0)


def registration_state(event: Event) -> RegistrationState:
    now = datetime.now(timezone.utc)
    event_end = datetime.combine(event.event_date, event.end_time, tzinfo=event_timezone())

    if event.status == EventStatus.cancelled:
        return RegistrationState.cancelled
    if event_end <= now:
        return RegistrationState.ended
    if event.status != EventStatus.published:
        return RegistrationState.closed
    if event.reg_end and event.reg_end <= now:
        return RegistrationState.closed
    if event.reg_start and event.reg_start > now:
        return RegistrationState.not_started
    if seats_left(event) == 0:
        return RegistrationState.full
    return RegistrationState.open
