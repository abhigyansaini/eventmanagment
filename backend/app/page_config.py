"""The landing page document stored in Event.page_config.

The builder edits this document and the public page renders it, so both always
agree on what the page looks like.
"""

import re
from typing import Annotated, Literal
from uuid import uuid4

from pydantic import AfterValidator, BaseModel, ConfigDict, Field

from app.models import Event, EventMode


def _check_url(value: str) -> str:
    if value and not re.match(r"https?://\S+$", value):
        raise ValueError("must start with http:// or https://")
    return value


# Links and images must be http(s). This blocks "javascript:" links, which would
# run an organizer's code in a visitor's browser.
Url = Annotated[str, Field(max_length=500), AfterValidator(_check_url)]
Color = Annotated[str, Field(pattern=r"^#[0-9a-fA-F]{6}$")]
ShortText = Annotated[str, Field(max_length=300)]
LongText = Annotated[str, Field(max_length=5000)]

SectionType = Literal["about", "schedule", "speakers", "sponsors", "venue", "faqs", "contact", "gallery"]


class StrictModel(BaseModel):
    model_config = ConfigDict(extra="forbid")


class Theme(StrictModel):
    primary_color: Color = "#4f46e5"
    background_color: Color = "#ffffff"
    text_color: Color = "#0f172a"
    font: Literal["sans", "serif", "rounded", "mono"] = "sans"
    corners: Literal["rounded", "square"] = "rounded"


class Hero(StrictModel):
    heading: ShortText = ""
    subheading: ShortText = ""
    banner_url: Url = ""  # empty = use the event's own banner


class SectionItem(StrictModel):
    """One entry in a list section. Each section type uses the fields it needs:

    schedule  title=session, subtitle=time, text=details
    speakers  title=name, subtitle=role, text=bio, image_url=photo
    sponsors  title=name, image_url=logo, link=website
    faqs      title=question, text=answer
    gallery   title=caption, image_url=image
    """

    title: ShortText = ""
    subtitle: ShortText = ""
    text: LongText = ""
    image_url: Url = ""
    link: Url = ""


class Section(StrictModel):
    id: Annotated[str, Field(min_length=1, max_length=50)]
    type: SectionType
    title: ShortText = ""
    body: LongText = ""
    image_url: Url = ""
    items: Annotated[list[SectionItem], Field(max_length=50)] = []


class PageConfig(StrictModel):
    template: Literal["classic", "bold"] = "classic"
    theme: Theme = Theme()
    hero: Hero = Hero()
    highlights: Annotated[list[ShortText], Field(max_length=12)] = []
    sections: Annotated[list[Section], Field(max_length=20)] = []


def get_page_config(event: Event) -> PageConfig:
    """The saved page, or a starter page filled in from the event's details."""
    if event.page_config:
        return PageConfig.model_validate(event.page_config)

    def section(type_: SectionType, title: str, body: str = "") -> Section:
        return Section(id=uuid4().hex, type=type_, title=title, body=body[:5000])

    # An online event's venue is its meeting link, which only registered people should see.
    is_online = event.mode == EventMode.online
    venue = "Online. You'll get the meeting link when you register." if is_online else event.venue

    contact = "\n".join(filter(None, [event.organizer_name, event.contact_email, event.contact_phone]))
    return PageConfig(
        hero=Hero(heading=event.name),
        sections=[
            section("about", "About the Event", event.description or ""),
            section("schedule", "Event Schedule"),
            section("speakers", "Speakers & Guests"),
            section("sponsors", "Sponsors"),
            section("venue", "Venue Details", venue or ""),
            section("faqs", "FAQs"),
            section("contact", "Contact Information", contact),
        ],
    )
