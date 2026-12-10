"""Pydantic models: shapes and validation for request and response bodies."""

from datetime import date, datetime, time
from typing import Any, Literal

from pydantic import AwareDatetime, BaseModel, ConfigDict, EmailStr, Field, model_validator

from app.models import EventMode, EventStatus

PHONE_PATTERN = r"^\+?[0-9]{7,15}$"


# ---------- Auth / organization ----------

class LoginIn(BaseModel):
    email: EmailStr
    password: str


class OrgOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    email: EmailStr
    phone: str
    logo_url: str | None
    description: str | None
    created_at: datetime


class TokenOut(BaseModel):
    access_token: str
    token_type: str = "bearer"
    org: OrgOut


# ---------- Events ----------

class EventBase(BaseModel):
    name: str = Field(min_length=3, max_length=200)
    description: str | None = None
    category: str | None = Field(default=None, max_length=100)
    event_date: date
    start_time: time
    end_time: time
    mode: EventMode = EventMode.offline
    venue: str | None = Field(default=None, max_length=300)
    organizer_name: str | None = Field(default=None, max_length=200)
    contact_email: EmailStr | None = None
    contact_phone: str | None = Field(default=None, pattern=PHONE_PATTERN)
    banner_url: str | None = Field(default=None, max_length=500, pattern=r"^https?://\S+$")
    logo_url: str | None = Field(default=None, max_length=500, pattern=r"^https?://\S+$")

    @model_validator(mode="after")
    def check_times(self):
        if self.end_time <= self.start_time:
            raise ValueError("End time must be after start time")
        return self


class EventCreate(EventBase):
    # Required when creating: the address, or the meeting link if online.
    venue: str = Field(min_length=1, max_length=300)


class StatusIn(BaseModel):
    action: Literal["publish", "unpublish", "close", "cancel"]


class EventOut(EventBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    slug: str
    status: EventStatus
    max_capacity: int | None
    reg_start: datetime | None
    reg_end: datetime | None
    created_at: datetime
    updated_at: datetime


# ---------- Dashboard ----------

class RecentRegistrationOut(BaseModel):
    id: int
    reg_code: str
    name: str
    email: str
    event_name: str
    ticket_name: str
    created_at: datetime


class DashboardOut(BaseModel):
    total_events: int
    active_events: int
    total_registrations: int
    upcoming_events: list[EventOut]
    past_events: list[EventOut]
    recent_registrations: list[RecentRegistrationOut]


# ---------- Tickets ----------

class TicketIn(BaseModel):
    id: int | None = None  # None = a new ticket
    name: str = Field(min_length=1, max_length=100)
    description: str | None = Field(default=None, max_length=300)
    quantity: int = Field(ge=1, le=1_000_000)


class TicketSettingsIn(BaseModel):
    tickets: list[TicketIn] = Field(min_length=1, max_length=20)
    max_capacity: int | None = Field(default=None, ge=1)
    reg_start: AwareDatetime | None = None
    reg_end: AwareDatetime | None = None

    @model_validator(mode="after")
    def check(self):
        names = [ticket.name.strip().lower() for ticket in self.tickets]
        if len(set(names)) != len(names):
            raise ValueError("Two tickets have the same name")
        if self.reg_start and self.reg_end and self.reg_end <= self.reg_start:
            raise ValueError("Registration must end after it starts")
        return self


class TicketOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    description: str | None
    quantity: int
    sold_count: int


class TicketSettingsOut(BaseModel):
    tickets: list[TicketOut]
    max_capacity: int | None
    reg_start: datetime | None
    reg_end: datetime | None
    total_registered: int
    seats_left: int


# ---------- Participants ----------

class ParticipantOut(BaseModel):
    id: int
    reg_code: str
    name: str
    email: str
    phone: str | None
    ticket_name: str
    answers: dict[str, dict[str, Any]]
    created_at: datetime
