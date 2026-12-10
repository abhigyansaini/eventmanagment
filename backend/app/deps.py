"""Shared FastAPI dependencies, including the access-control rules.

Every organizer route depends on `get_current_org`, and every route that
touches one event goes through `get_owned_event`. That is where
"an organization can only see its own data" is enforced on the server.
"""

from typing import Annotated

import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Event, Organization
from app.security import decode_access_token

bearer = HTTPBearer(auto_error=False)

DbSession = Annotated[Session, Depends(get_db)]


def _token_payload(creds: HTTPAuthorizationCredentials | None, role: str) -> dict:
    unauthorized = HTTPException(status.HTTP_401_UNAUTHORIZED, "Not authenticated")
    if creds is None:
        raise unauthorized
    try:
        payload = decode_access_token(creds.credentials)
    except jwt.PyJWTError:
        raise unauthorized
    if payload.get("role") != role:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Wrong account type")
    return payload


def get_current_org(
    db: DbSession,
    creds: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer)],
) -> Organization:
    payload = _token_payload(creds, role="org")
    org = db.get(Organization, int(payload["sub"]))
    if org is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Account not found")
    if not org.is_active:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Account deactivated by admin")
    return org


CurrentOrg = Annotated[Organization, Depends(get_current_org)]


def get_owned_event(event_id: int, org: CurrentOrg, db: DbSession) -> Event:
    """Load an event only if it belongs to the logged-in organization.

    Returns 404 (not 403) for other orgs' events so their IDs aren't revealed.
    """
    event = db.scalar(select(Event).where(Event.id == event_id, Event.org_id == org.id))
    if event is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Event not found")
    return event


OwnedEvent = Annotated[Event, Depends(get_owned_event)]
