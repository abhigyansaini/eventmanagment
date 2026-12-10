"""Organizer routes for viewing and exporting an event's participants."""

import csv
import io
import re
from datetime import date, datetime, time, timedelta
from typing import Annotated

from fastapi import APIRouter, Depends, Query, Response
from sqlalchemy import or_, select
from sqlalchemy.orm import joinedload

from app.deps import DbSession, OwnedEvent
from app.form_schema import get_form_fields
from app.models import Registration
from app.registration_rules import event_timezone
from app.schemas import ParticipantOut

router = APIRouter(prefix="/api/events/{event_id}/participants", tags=["participants"])


def find_participants(
    event: OwnedEvent,
    db: DbSession,
    q: Annotated[str, Query(max_length=200)] = "",
    ticket_id: int | None = None,
    date_from: date | None = None,
    date_to: date | None = None,
) -> list[Registration]:
    """Participants matching the filters, newest first. Shared by the list and the CSV export."""
    query = (
        select(Registration)
        .where(Registration.event_id == event.id)
        .options(joinedload(Registration.ticket_category))
        .order_by(Registration.created_at.desc(), Registration.id.desc())
    )
    if q.strip():
        text = q.strip()
        query = query.where(
            or_(
                Registration.name.icontains(text, autoescape=True),
                Registration.email.icontains(text, autoescape=True),
                Registration.phone.icontains(text, autoescape=True),
            )
        )
    if ticket_id is not None:
        query = query.where(Registration.ticket_category_id == ticket_id)

    # The organizer picks local days; created_at is compared as an exact moment.
    def start_of_day(day: date) -> datetime:
        return datetime.combine(day, time.min, tzinfo=event_timezone())

    if date_from:
        query = query.where(Registration.created_at >= start_of_day(date_from))
    if date_to:
        query = query.where(Registration.created_at < start_of_day(date_to + timedelta(days=1)))
    return list(db.scalars(query))


Participants = Annotated[list[Registration], Depends(find_participants)]


@router.get("", response_model=list[ParticipantOut])
def list_participants(participants: Participants):
    return [
        ParticipantOut(
            id=reg.id,
            reg_code=reg.reg_code,
            name=reg.name,
            email=reg.email,
            phone=reg.phone,
            ticket_name=reg.ticket_category.name,
            answers=reg.answers,
            created_at=reg.created_at,
        )
        for reg in participants
    ]


def _csv_cell(value) -> str:
    text = "; ".join(value) if isinstance(value, list) else str(value)
    # Spreadsheets run cells starting with these as formulas, so a participant
    # could attack the organizer. A leading ' makes the cell plain text.
    if text.startswith(("=", "+", "-", "@", "\t", "\r")) and not re.fullmatch(r"[+-]?[\d.]+", text):
        return "'" + text
    return text


@router.get("/export.csv")
def export_participants(event: OwnedEvent, participants: Participants):
    # One column per current form field, plus fields that were removed later.
    columns = {field.id: field.label for field in get_form_fields(event)}
    for reg in participants:
        for field_id, answer in reg.answers.items():
            columns.setdefault(field_id, answer["label"])

    out = io.StringIO()
    writer = csv.writer(out)
    header = ["Registration ID", "Ticket", "Registered at", *columns.values()]
    writer.writerow([_csv_cell(cell) for cell in header])
    for reg in participants:
        registered_at = reg.created_at.astimezone(event_timezone()).strftime("%Y-%m-%d %H:%M")
        row = [reg.reg_code, reg.ticket_category.name, registered_at]
        row += [reg.answers.get(field_id, {}).get("value", "") for field_id in columns]
        writer.writerow([_csv_cell(cell) for cell in row])

    return Response(
        "﻿" + out.getvalue(),  # the byte-order mark makes Excel read UTF-8 correctly
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{event.slug}-participants.csv"'},
    )
