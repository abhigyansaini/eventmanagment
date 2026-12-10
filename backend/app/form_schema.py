"""The registration form stored in Event.form_schema, and the check that a
participant's answers match it.

Every event has its own form, so answers can't be described by one fixed
Pydantic model. `validate_answers` checks them against the event's fields.
"""

import math
import re
from datetime import date
from typing import Annotated, Any, Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field, TypeAdapter, ValidationError, model_validator

from app.models import Event
from app.schemas import PHONE_PATTERN

FieldType = Literal[
    "short_text", "long_text", "email", "phone", "number", "dropdown", "radio", "checkbox", "date"
]
OPTION_TYPES = {"dropdown", "radio", "checkbox"}

# Always on the form: needed to identify participants and email them.
LOCKED_FIELDS = {"name": "short_text", "email": "email"}


class FormField(BaseModel):
    model_config = ConfigDict(extra="forbid")

    id: Annotated[str, Field(pattern=r"^[a-zA-Z0-9_-]{1,50}$")]
    label: Annotated[str, Field(min_length=1, max_length=200)]
    type: FieldType
    required: bool = False
    options: Annotated[list[Annotated[str, Field(min_length=1, max_length=200)]], Field(max_length=50)] = []

    @model_validator(mode="after")
    def check_options(self):
        if self.type not in OPTION_TYPES:
            self.options = []
        elif not self.options:
            raise ValueError(f'"{self.label}" needs at least one option')
        elif len(set(self.options)) != len(self.options):
            raise ValueError(f'"{self.label}" has the same option twice')
        return self


class FormSchema(BaseModel):
    fields: Annotated[list[FormField], Field(max_length=40)]

    @model_validator(mode="after")
    def check_fields(self):
        by_id = {field.id: field for field in self.fields}
        if len(by_id) != len(self.fields):
            raise ValueError("Two fields have the same id")
        for field_id, field_type in LOCKED_FIELDS.items():
            field = by_id.get(field_id)
            if field is None or field.type != field_type or not field.required:
                raise ValueError("The form must keep the name and email fields, and they must be required")
        if "phone" in by_id and by_id["phone"].type != "phone":
            raise ValueError("The phone field can't change type")
        return self


DEFAULT_FIELDS = [
    FormField(id="name", label="Full name", type="short_text", required=True),
    FormField(id="email", label="Email", type="email", required=True),
    FormField(id="phone", label="Phone", type="phone"),
]


def get_form_fields(event: Event) -> list[FormField]:
    """The saved form, or a starter form."""
    if not event.form_schema:
        return DEFAULT_FIELDS
    return [FormField.model_validate(field) for field in event.form_schema]


_email = TypeAdapter(EmailStr)


def _clean_value(field: FormField, value: Any) -> Any:
    """Return the value ready to store. Raises ValueError with a message for the participant."""
    if field.type == "checkbox":
        if not isinstance(value, list) or any(item not in field.options for item in value):
            raise ValueError("Choose from the listed options")
        return [option for option in field.options if option in value]

    if isinstance(value, bool) or not isinstance(value, (str, int, float)):
        raise ValueError("Invalid value")
    text = str(value).strip()

    if field.type in ("dropdown", "radio"):
        if text not in field.options:
            raise ValueError("Choose one of the listed options")
        return text
    if field.type == "email":
        try:
            return _email.validate_python(text).lower()
        except ValidationError:
            raise ValueError("Enter a valid email")
    if field.type == "phone":
        digits = re.sub(r"[\s()-]", "", text)
        if not re.match(PHONE_PATTERN, digits):
            raise ValueError("Enter 7–15 digits, with an optional leading +")
        return digits
    if field.type == "number":
        try:
            number = float(text)
        except ValueError:
            raise ValueError("Enter a number")
        if not math.isfinite(number):
            raise ValueError("Enter a number")
        return int(number) if number.is_integer() else number
    if field.type == "date":
        try:
            return date.fromisoformat(text).isoformat()
        except ValueError:
            raise ValueError("Enter a valid date")

    limit = 5000 if field.type == "long_text" else 200
    if len(text) > limit:
        raise ValueError(f"Use at most {limit} characters")
    return text


def validate_answers(fields: list[FormField], answers: dict[str, Any]) -> tuple[dict, dict[str, str]]:
    """Return (clean answers, errors by field id). Answers to unknown fields are dropped."""
    clean: dict[str, Any] = {}
    errors: dict[str, str] = {}
    for field in fields:
        value = answers.get(field.id)
        is_empty = value is None or value == [] or (isinstance(value, str) and not value.strip())
        if is_empty:
            if field.required:
                errors[field.id] = "This field is required"
            continue
        try:
            clean[field.id] = _clean_value(field, value)
        except ValueError as e:
            errors[field.id] = str(e)
    return clean, errors
