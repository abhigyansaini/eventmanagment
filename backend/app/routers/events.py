"""Organizer-side event routes. Every route is scoped to the logged-in org."""

from typing import Annotated

from fastapi import APIRouter, File, HTTPException, UploadFile, status
from sqlalchemy import exists, select

from app.deps import CurrentOrg, DbSession, OwnedEvent
from app.models import Event, EventStatus, Registration
from app.page_config import PageConfig, get_page_config
from app.registration_rules import local_today
from app.schemas import EventCreate, EventOut, StatusIn
from app.slugs import unique_event_slug
from app.uploads import save_image

router = APIRouter(prefix="/api/events", tags=["events"])


@router.get("", response_model=list[EventOut])
def list_my_events(org: CurrentOrg, db: DbSession):
    return db.scalars(
        select(Event).where(Event.org_id == org.id).order_by(Event.event_date.desc())
    ).all()


@router.post("", response_model=EventOut, status_code=status.HTTP_201_CREATED)
def create_event(body: EventCreate, org: CurrentOrg, db: DbSession):
    event = Event(
        **body.model_dump(),
        org_id=org.id,  # always taken from the token, never from the request body
        slug=unique_event_slug(db, body.name),
        page_config={},
        form_schema=[],
    )
    db.add(event)
    db.commit()
    return event


@router.get("/{event_id}", response_model=EventOut)
def get_event(event: OwnedEvent):
    return event


@router.put("/{event_id}", response_model=EventOut)
def update_event(body: EventCreate, event: OwnedEvent, db: DbSession):
    # The slug stays the same, so links already shared keep working.
    for key, value in body.model_dump().items():
        setattr(event, key, value)
    db.commit()
    return event


@router.delete("/{event_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_event(event: OwnedEvent, db: DbSession):
    if db.scalar(select(exists().where(Registration.event_id == event.id))):
        raise HTTPException(
            status.HTTP_409_CONFLICT, "People have registered for this event. Cancel it instead of deleting it."
        )
    db.delete(event)
    db.commit()


# action -> (statuses it's allowed from, resulting status)
STATUS_CHANGES = {
    "publish": ({EventStatus.draft, EventStatus.closed}, EventStatus.published),
    "unpublish": ({EventStatus.published, EventStatus.closed}, EventStatus.draft),
    "close": ({EventStatus.published}, EventStatus.closed),
    "cancel": ({EventStatus.published, EventStatus.closed}, EventStatus.cancelled),
}


@router.post("/{event_id}/status", response_model=EventOut)
def change_status(body: StatusIn, event: OwnedEvent, db: DbSession):
    allowed_from, new_status = STATUS_CHANGES[body.action]
    if event.status not in allowed_from:
        raise HTTPException(status.HTTP_409_CONFLICT, f"You can't {body.action} an event that is {event.status.value}")
    if body.action == "publish":
        if not event.ticket_categories:
            raise HTTPException(status.HTTP_409_CONFLICT, "Add at least one ticket before publishing")
        if event.event_date < local_today():
            raise HTTPException(status.HTTP_409_CONFLICT, "This event's date has passed. Change the date first.")
    event.status = new_status
    db.commit()
    return event


@router.get("/{event_id}/page", response_model=PageConfig)
def get_event_page(event: OwnedEvent):
    return get_page_config(event)


@router.put("/{event_id}/page", response_model=PageConfig)
def save_event_page(body: PageConfig, event: OwnedEvent, db: DbSession):
    event.page_config = body.model_dump()
    db.commit()
    return body


@router.post("/uploads/image")
def upload_image(org: CurrentOrg, file: Annotated[UploadFile, File()]):
    """Upload a banner/logo/section image; returns its URL to store on the event."""
    return {"url": save_image(file)}
