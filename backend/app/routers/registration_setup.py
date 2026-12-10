"""Organizer routes for an event's registration form and ticket categories."""

from fastapi import APIRouter, HTTPException, status
from sqlalchemy.exc import IntegrityError

from app.deps import DbSession, OwnedEvent
from app.form_schema import FormSchema, get_form_fields
from app.models import Event, TicketCategory
from app.registration_rules import seats_left, total_registered
from app.schemas import TicketOut, TicketSettingsIn, TicketSettingsOut

router = APIRouter(prefix="/api/events/{event_id}", tags=["registration setup"])


@router.get("/form", response_model=FormSchema)
def get_form(event: OwnedEvent):
    return FormSchema(fields=get_form_fields(event))


@router.put("/form", response_model=FormSchema)
def save_form(body: FormSchema, event: OwnedEvent, db: DbSession):
    event.form_schema = [field.model_dump() for field in body.fields]
    db.commit()
    return body


def _ticket_settings(event: Event) -> TicketSettingsOut:
    return TicketSettingsOut(
        tickets=[TicketOut.model_validate(ticket) for ticket in event.ticket_categories],
        max_capacity=event.max_capacity,
        reg_start=event.reg_start,
        reg_end=event.reg_end,
        total_registered=total_registered(event),
        seats_left=seats_left(event),
    )


@router.get("/tickets", response_model=TicketSettingsOut)
def get_tickets(event: OwnedEvent):
    return _ticket_settings(event)


@router.put("/tickets", response_model=TicketSettingsOut)
def save_tickets(body: TicketSettingsIn, event: OwnedEvent, db: DbSession):
    """Replace the whole ticket list: update tickets sent with an id, add the rest, remove missing ones."""

    def conflict(message: str) -> HTTPException:
        return HTTPException(status.HTTP_409_CONFLICT, message)

    if body.max_capacity is not None and body.max_capacity < total_registered(event):
        raise conflict("The registration limit can't be lower than the number already registered")

    existing = {ticket.id: ticket for ticket in event.ticket_categories}
    kept_ids = {item.id for item in body.tickets if item.id is not None}
    if not kept_ids <= existing.keys():
        raise conflict("A ticket no longer exists. Reload the page and try again.")

    for ticket in existing.values():
        if ticket.id not in kept_ids:
            if ticket.sold_count:
                raise conflict(f'"{ticket.name}" already has registrations, so it can\'t be removed')
            event.ticket_categories.remove(ticket)

    for position, item in enumerate(body.tickets):
        if item.id is None:
            ticket = TicketCategory(sold_count=0)
            event.ticket_categories.append(ticket)
        else:
            ticket = existing[item.id]
            if item.quantity < ticket.sold_count:
                raise conflict(f'"{ticket.name}" already has {ticket.sold_count} registrations')
        ticket.name = item.name
        ticket.description = item.description
        ticket.quantity = item.quantity
        ticket.position = position

    event.max_capacity = body.max_capacity
    event.reg_start = body.reg_start
    event.reg_end = body.reg_end
    try:
        db.commit()
    except IntegrityError:  # someone registered while this was being saved
        db.rollback()
        raise conflict("Seats were taken while you were editing. Reload the page and try again.")
    db.expire(event)  # reload tickets in their new order
    return _ticket_settings(event)
