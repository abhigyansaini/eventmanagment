from datetime import date, timedelta

import pytest
from conftest import event_body

from app.form_schema import DEFAULT_FIELDS


def test_signup_rejects_duplicate_email_and_hides_password_hash(client, sign_up):
    sign_up("a@example.com")
    data = {"name": "Other", "email": "A@example.com", "phone": "9999999999", "password": "password1"}
    assert client.post("/api/auth/signup", data=data).status_code == 409
    login = client.post("/api/auth/login", json={"email": "a@example.com", "password": "password1"})
    assert login.status_code == 200
    assert "password" not in login.text
    assert client.post("/api/auth/login", json={"email": "a@example.com", "password": "wrong"}).status_code == 401


@pytest.mark.parametrize(
    "method, path",
    [
        ("get", ""), ("put", ""), ("delete", ""), ("post", "/status"), ("get", "/page"), ("put", "/page"),
        ("get", "/form"), ("put", "/form"), ("get", "/tickets"), ("put", "/tickets"),
        ("get", "/participants"), ("get", "/participants/export.csv"),
    ],
)
def test_other_organizations_cannot_touch_an_event(client, make_event, sign_up, method, path):
    event = make_event()
    stranger = sign_up("stranger@example.com")
    bodies = {
        "": event_body(),
        "/status": {"action": "cancel"},
        "/page": {},
        "/form": {"fields": [field.model_dump() for field in DEFAULT_FIELDS]},
        "/tickets": {"tickets": [{"name": "x", "quantity": 1}]},
    }
    kwargs = {"json": bodies[path]} if method in ("put", "post") else {}
    assert client.request(method, event["url"] + path, headers=stranger, **kwargs).status_code == 404
    assert client.request(method, event["url"] + path, **kwargs).status_code == 401


def test_publishing_needs_tickets_and_a_future_date(client, org):
    event = client.post("/api/events", json=event_body(), headers=org).json()
    url = f"/api/events/{event['id']}"
    publish = lambda: client.post(f"{url}/status", json={"action": "publish"}, headers=org)  # noqa: E731
    assert publish().status_code == 409
    client.put(f"{url}/tickets", json={"tickets": [{"name": "General", "quantity": 1}]}, headers=org)
    client.put(url, json=event_body(event_date="2020-01-01"), headers=org)
    assert publish().status_code == 409
    client.put(url, json=event_body(), headers=org)
    assert publish().status_code == 200


def test_discover_shows_only_public_events(client, make_event):
    live = make_event(name="Live show")
    draft = make_event(name="Secret draft", publish=False)
    cancelled = make_event(name="Cancelled gig")
    client.post(cancelled["url"] + "/status", json={"action": "cancel"}, headers=client_headers(client))
    listed = client.get("/api/public/events").json()
    assert [e["slug"] for e in listed["events"]] == [live["slug"]]
    assert listed["total"] == 1
    assert client.get(f"/api/public/events/{draft['slug']}").status_code == 404
    page = client.get(f"/api/public/events/{cancelled['slug']}").json()
    assert page["registration_state"] == "cancelled"


def client_headers(client):
    login = client.post("/api/auth/login", json={"email": "org@example.com", "password": "password1"}).json()
    return {"Authorization": f"Bearer {login['access_token']}"}


def test_discover_filters(client, make_event):
    soon = str(date.today() + timedelta(days=2))
    make_event(name="Pottery class", category="Workshop", event_date=soon)
    make_event(name="Rock 100% live", category="Concert", venue="City Arena")
    names = lambda **params: [e["name"] for e in client.get("/api/public/events", params=params).json()["events"]]  # noqa: E731
    assert names() == ["Pottery class", "Rock 100% live"]
    assert names(category="Concert") == ["Rock 100% live"]
    assert names(q="arena") == ["Rock 100% live"]
    assert names(q="%") == ["Rock 100% live"]  # % is searched for, not treated as a wildcard
    assert names(date_to=soon) == ["Pottery class"]
    assert names(mode="online") == []
    assert names(limit=1, offset=1) == ["Rock 100% live"]


def test_online_meeting_link_is_private_until_registered(client, make_event, register):
    link = "https://meet.example.com/private-room"
    event = make_event(mode="online", venue=link)
    assert link not in client.get("/api/public/events").text
    assert link not in client.get(f"/api/public/events/{event['slug']}").text
    assert client.get("/api/public/events", params={"q": "private-room"}).json()["total"] == 0
    code = register(event).json()["reg_code"]
    assert client.get(f"/api/public/registrations/{code}").json()["venue"] == link


def test_page_rejects_script_links(client, org, make_event):
    url = make_event()["url"] + "/page"
    page = client.get(url, headers=org).json()
    sponsors = next(s for s in page["sections"] if s["type"] == "sponsors")
    sponsors["items"] = [{"title": "x", "link": "javascript:alert(1)"}]
    assert client.put(url, json=page, headers=org).status_code == 422
