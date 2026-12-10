"""Response and request shapes for routes that don't need a login.

Kept apart from schemas.py so it's easy to see exactly what the public can see.
"""

from datetime import date, datetime, time
from typing import Any

from pydantic import BaseModel

from app.form_schema import FormField
from app.models import EventMode, EventStatus
from app.page_config import PageConfig
from app.registration_rules import RegistrationState


class PublicEventOut(BaseModel):
    slug: str
    name: str
    description: str | None
    category: str | None
    event_date: date
    start_time: time
    end_time: time
    mode: EventMode
    venue: str | None
    banner_url: str | None
    logo_url: str | None
    org_name: str
    seats_left: int
    registration_state: RegistrationState


class PublicEventList(BaseModel):
    total: int
    events: list[PublicEventOut]


class PublicTicketOut(BaseModel):
    id: int
    name: str
    description: str | None
    remaining: int


class PublicEventDetail(PublicEventOut):
    page: PageConfig
    form: list[FormField]
    tickets: list[PublicTicketOut]
    reg_start: datetime | None
    reg_end: datetime | None


class RegisterIn(BaseModel):
    ticket_category_id: int
    answers: dict[str, Any]


class RegisterOut(BaseModel):
    reg_code: str


class ConfirmationOut(BaseModel):
    reg_code: str
    name: str
    ticket_name: str
    event_name: str
    event_slug: str
    event_status: EventStatus
    event_date: date
    start_time: time
    end_time: time
    mode: EventMode
    venue: str | None
    email_sent: bool
