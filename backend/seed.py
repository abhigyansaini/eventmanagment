"""Add a demo organization with two published events. Safe to run more than once.

    python seed.py

For local demos only: the password is public, so never run this on a live site.
"""

from datetime import time, timedelta

from sqlalchemy import select

from app.database import SessionLocal
from app.models import Event, EventStatus, Organization, TicketCategory
from app.registration_rules import local_today
from app.security import hash_password
from app.slugs import unique_event_slug

DEMO_EMAIL = "demo@example.com"
DEMO_PASSWORD = "demo-eventhub"

EVENTS = [
    ("Beginner Pottery Workshop", "Workshop", 10, "Community Studio", [("General", 20)]),
    ("Campus Music Fest", "Concert", 25, "Open Air Theatre", [("General", 200), ("VIP", 20)]),
]


def main() -> None:
    with SessionLocal() as db:
        if db.scalar(select(Organization.id).where(Organization.email == DEMO_EMAIL)):
            print("Demo organization already exists.")
            return

        org = Organization(
            name="Demo Events",
            email=DEMO_EMAIL,
            phone="9999999999",
            password_hash=hash_password(DEMO_PASSWORD),
            description="Sample organization for trying out EventHub",
        )
        db.add(org)
        db.flush()  # gives org an id
        for name, category, days_ahead, venue, tickets in EVENTS:
            db.add(
                Event(
                    org_id=org.id,
                    slug=unique_event_slug(db, name),
                    name=name,
                    description=f"{name} is a sample event. Register to try it out.",
                    category=category,
                    event_date=local_today() + timedelta(days=days_ahead),
                    start_time=time(17),
                    end_time=time(20),
                    venue=venue,
                    organizer_name=org.name,
                    contact_email=org.email,
                    status=EventStatus.published,
                    ticket_categories=[
                        TicketCategory(name=ticket, quantity=seats, sold_count=0, position=i)
                        for i, (ticket, seats) in enumerate(tickets)
                    ],
                )
            )
        db.commit()
        print(f"Created the demo organization: {DEMO_EMAIL}. Its password is in seed.py.")


if __name__ == "__main__":
    main()
