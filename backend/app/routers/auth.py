from typing import Annotated

from fastapi import APIRouter, File, Form, HTTPException, UploadFile, status
from pydantic import EmailStr
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError

from app.deps import CurrentOrg, DbSession
from app.models import Organization
from app.schemas import PHONE_PATTERN, LoginIn, OrgOut, TokenOut
from app.security import create_access_token, hash_password, verify_password
from app.uploads import save_image

router = APIRouter(prefix="/api/auth", tags=["auth"])


def _token_response(org: Organization) -> TokenOut:
    # OrgOut lists only public fields, so password_hash is never returned.
    return TokenOut(access_token=create_access_token(org.id, "org"), org=OrgOut.model_validate(org))


@router.post("/signup", response_model=TokenOut, status_code=status.HTTP_201_CREATED)
def signup(
    db: DbSession,
    # multipart/form-data because the logo file is uploaded in the same request
    name: Annotated[str, Form(min_length=2, max_length=200)],
    email: Annotated[EmailStr, Form()],
    phone: Annotated[str, Form(pattern=PHONE_PATTERN)],
    password: Annotated[str, Form(min_length=8, max_length=72)],
    description: Annotated[str | None, Form(max_length=2000)] = None,
    logo: Annotated[UploadFile | None, File()] = None,
):
    email = email.lower()
    email_taken = HTTPException(status.HTTP_409_CONFLICT, "An account with this email already exists")
    if db.scalar(select(Organization.id).where(Organization.email == email)):
        raise email_taken

    org = Organization(
        name=name.strip(),
        email=email,
        phone=phone,
        password_hash=hash_password(password),
        description=description,
        logo_url=save_image(logo) if logo and logo.filename else None,
    )
    db.add(org)
    try:
        db.commit()
    except IntegrityError:  # same email signed up between the check and the insert
        db.rollback()
        raise email_taken
    return _token_response(org)


@router.post("/login", response_model=TokenOut)
def login(body: LoginIn, db: DbSession):
    org = db.scalar(select(Organization).where(Organization.email == body.email.lower()))
    # Same message for wrong email and wrong password, so emails can't be probed.
    if org is None or not verify_password(body.password, org.password_hash):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Invalid email or password")
    if not org.is_active:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Account deactivated by admin")
    return _token_response(org)


@router.get("/me", response_model=OrgOut)
def me(org: CurrentOrg):
    return org
