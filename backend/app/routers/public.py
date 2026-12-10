"""Routes anyone can use without logging in: browse events and register."""

import secrets
from datetime import date
from typing import Annotated

from fastapi import APIRouter, BackgroundTasks, HTTPException, Query, status
from sqlalchemy import func, or_, select, update
from sqlalchemy.orm import Session, contains_eager, selectinload

from app.config import get_settings
from app.deps import DbSession
from app.emails import email_is_configured, send_email
from app.form_schema import get_form_fields, validate_answers
from app.models import Event, EventMode, EventStatus, Organization, Registration, TicketCategory
from app.page_config import get_page_config
from app.public_schemas import (
    ConfirmationOut,
    PublicEventDetail,
    PublicEventList,
    PublicEventOut,
    PublicTicketOut,
    RegisterIn,
    RegisterOut,
)
from app.registration_rules import RegistrationState, local_today, registration_state, seats_left

router = APIRouter(prefix="/api/public", tags=["public"])

LISTED = [EventStatus.published, EventStatus.closed]
VISIBLE = [*LISTED, EventStatus.cancelled]  # cancelled pages stay up to tell visitors

# No 0/O or 1/I, which are easy to mix up when read aloud.
CODE_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ"

CLOSED_MESSAGES = {
    RegistrationState.not_started: "Registration hasn't opened yet",
    RegistrationState.closed: "Registration is closed",
    RegistrationState.full: "This event is full",
    RegistrationState.ended: "This event is over",
    RegistrationState.cancelled: "This event was cancelled",
}


def _public_fields(event: Event) -> dict:
    return {
        "slug": event.slug,
        "name": event.name,
        "description": event.description,
        "category": event.category,
        "event_date": event.event_date,
        "start_time": event.start_time,
        "end_time": event.end_time,
        "mode": event.mode,
        # For online events this is the meeting link, shown only after registering.
        "venue": None if event.mode == EventMode.online else event.venue,
        "banner_url": event.banner_url,
        "logo_url": event.logo_url,
        "org_name": event.organization.name,
        "seats_left": seats_left(event),
        "registration_state": registration_state(event),
    }


def _find_event(db: Session, slug: str) -> Event:
    event = db.scalar(
        select(Event)
        .join(Event.organization)
        .where(Event.slug == slug, Event.status.in_(VISIBLE), Organization.is_active)
    )
    if event is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Event not found")
    return event


@router.get("/events", response_model=PublicEventList)
def list_events(
    db: DbSession,
    q: Annotated[str, Query(max_length=200)] = "",
    category: Annotated[str, Query(max_length=100)] = "",
    mode: EventMode | None = None,
    date_to: date | None = None,
    limit: Annotated[int, Query(ge=1, le=50)] = 13,
    offset: Annotated[int, Query(ge=0)] = 0,
):
    """Upcoming events from every organization, soonest first."""
    filters = [Event.status.in_(LISTED), Organization.is_active, Event.event_date >= local_today()]
    if q.strip():
        text = q.strip()
        filters.append(
            or_(
                Event.name.icontains(text, autoescape=True),
                Event.description.icontains(text, autoescape=True),
                Organization.name.icontains(text, autoescape=True),
                # Never match on an online event's private meeting link.
                (Event.mode == EventMode.offline) & Event.venue.icontains(text, autoescape=True),
            )
        )
    if category:
        filters.append(Event.category == category)
    if mode:
        filters.append(Event.mode == mode)
    if date_to:
        filters.append(Event.event_date <= date_to)

    total = db.scalar(select(func.count(Event.id)).join(Event.organization).where(*filters))
    events = db.scalars(
        select(Event)
        .join(Event.organization)
        .where(*filters)
        .options(contains_eager(Event.organization), selectinload(Event.ticket_categories))
        .order_by(Event.event_date, Event.start_time, Event.id)
        .limit(limit)
        .offset(offset)
    )
    return PublicEventList(total=total, events=[PublicEventOut(**_public_fields(event)) for event in events])


@router.get("/events/{slug}", response_model=PublicEventDetail)
def get_event(slug: str, db: DbSession):
    event = _find_event(db, slug)
    event_seats = seats_left(event)
    return PublicEventDetail(
        **_public_fields(event),
        page=get_page_config(event),
        form=get_form_fields(event),
        tickets=[
            PublicTicketOut(
                id=ticket.id,
                name=ticket.name,
                description=ticket.description,
                remaining=max(min(ticket.quantity - ticket.sold_count, event_seats), 0),
            )
            for ticket in event.ticket_categories
        ],
        reg_start=event.reg_start,
        reg_end=event.reg_end,
    )


@router.post("/events/{slug}/register", response_model=RegisterOut, status_code=status.HTTP_201_CREATED)
def register(slug: str, body: RegisterIn, db: DbSession, background: BackgroundTasks):
    event = _find_event(db, slug)
    state = registration_state(event)
    if state != RegistrationState.open:
        raise HTTPException(status.HTTP_409_CONFLICT, CLOSED_MESSAGES[state])

    fields = get_form_fields(event)
    answers, errors = validate_answers(fields, body.answers)
    if errors:
        raise HTTPException(
            status.HTTP_422_UNPROCESSABLE_CONTENT,
            {"message": "Please fix the highlighted fields", "fields": errors},
        )

    def conflict(message: str) -> HTTPException:
        db.rollback()  # gives back the seat claimed below
        return HTTPException(status.HTTP_409_CONFLICT, message)

    # Claim a seat. Checking and adding in one UPDATE means two people can't both
    # take the last seat. SQLite then blocks other writers until this transaction
    # ends, so the checks below can't be overtaken either.
    claimed = db.execute(
        update(TicketCategory)
        .where(
            TicketCategory.id == body.ticket_category_id,
            TicketCategory.event_id == event.id,
            TicketCategory.sold_count < TicketCategory.quantity,
        )
        .values(sold_count=TicketCategory.sold_count + 1)
        .execution_options(synchronize_session=False)
    )
    if claimed.rowcount != 1:
        raise conflict("This ticket is no longer available. Please choose another.")

    if event.max_capacity is not None:
        registered = db.scalar(
            select(func.sum(TicketCategory.sold_count)).where(TicketCategory.event_id == event.id)
        )
        if registered > event.max_capacity:
            raise conflict(CLOSED_MESSAGES[RegistrationState.full])

    already_registered = db.scalar(
        select(Registration.id).where(
            Registration.event_id == event.id, Registration.email == answers["email"]
        )
    )
    if already_registered:
        raise conflict("This email is already registered for this event")

    labels = {field.id: field.label for field in fields}
    registration = Registration(
        reg_code="EH-" + "".join(secrets.choice(CODE_ALPHABET) for _ in range(10)),
        event_id=event.id,
        ticket_category_id=body.ticket_category_id,
        name=answers["name"],
        email=answers["email"],
        phone=answers.get("phone"),
        # Labels are saved too, so answers stay readable if the form changes later.
        answers={key: {"label": labels[key], "value": value} for key, value in answers.items()},
    )
    db.add(registration)
    db.commit()

    background.add_task(
        send_email,
        to=registration.email,
        subject=f"You're registered for {event.name}",
        body=_confirmation_text(event, registration),
    )
    return RegisterOut(reg_code=registration.reg_code)


def _confirmation_text(event: Event, registration: Registration) -> str:
    place = "Meeting link" if event.mode == EventMode.online else "Venue"
    return f"""Hi {registration.name},

You're registered for {event.name}.

Registration ID: {registration.reg_code}
Ticket: {registration.ticket_category.name}
Date: {event.event_date:%A, %d %B %Y}
Time: {event.start_time:%H:%M} to {event.end_time:%H:%M}
{place}: {event.venue}

View your registration: {get_settings().frontend_url}/registration/{registration.reg_code}

{event.organization.name}
"""


@router.get("/registrations/{reg_code}", response_model=ConfirmationOut)
def get_confirmation(reg_code: str, db: DbSession):
    registration = db.scalar(select(Registration).where(Registration.reg_code == reg_code.upper()))
    if registration is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Registration not found")
    event = registration.event
    return ConfirmationOut(
        reg_code=registration.reg_code,
        name=registration.name,
        ticket_name=registration.ticket_category.name,
        event_name=event.name,
        event_slug=event.slug,
        event_status=event.status,
        event_date=event.event_date,
        start_time=event.start_time,
        end_time=event.end_time,
        mode=event.mode,
        venue=event.venue,
        email_sent=email_is_configured(),
    )
