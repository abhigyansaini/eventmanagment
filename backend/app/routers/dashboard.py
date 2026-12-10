"""Summary shown to an organization right after login."""

from fastapi import APIRouter
from sqlalchemy import func, select

from app.deps import CurrentOrg, DbSession
from app.models import Event, EventStatus, Registration, TicketCategory
from app.registration_rules import local_today
from app.schemas import DashboardOut, RecentRegistrationOut

router = APIRouter(prefix="/api/dashboard", tags=["dashboard"])

RECENT_LIMIT = 8


@router.get("", response_model=DashboardOut)
def get_dashboard(org: CurrentOrg, db: DbSession):
    today = local_today()
    events = db.scalars(select(Event).where(Event.org_id == org.id).order_by(Event.event_date)).all()
    upcoming = [e for e in events if e.event_date >= today]  # soonest first
    past = [e for e in reversed(events) if e.event_date < today]  # latest first

    total_registrations = db.scalar(
        select(func.count(Registration.id)).join(Event).where(Event.org_id == org.id)
    )
    recent = db.execute(
        select(Registration, Event.name, TicketCategory.name)
        .join(Event, Registration.event_id == Event.id)
        .join(TicketCategory, Registration.ticket_category_id == TicketCategory.id)
        .where(Event.org_id == org.id)
        .order_by(Registration.created_at.desc())
        .limit(RECENT_LIMIT)
    ).all()

    return DashboardOut(
        total_events=len(events),
        # "Active" = public and not over yet.
        active_events=sum(e.status == EventStatus.published for e in upcoming),
        total_registrations=total_registrations,
        upcoming_events=upcoming,
        past_events=past,
        recent_registrations=[
            RecentRegistrationOut(
                id=reg.id,
                reg_code=reg.reg_code,
                name=reg.name,
                email=reg.email,
                event_name=event_name,
                ticket_name=ticket_name,
                created_at=reg.created_at,
            )
            for reg, event_name, ticket_name in recent
        ],
    )
