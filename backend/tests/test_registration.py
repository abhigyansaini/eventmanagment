import csv
import io
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone

NAME = {"id": "name", "label": "Full name", "type": "short_text", "required": True}
EMAIL = {"id": "email", "label": "Email", "type": "email", "required": True}


def test_register_and_confirm(client, make_event, register):
    event = make_event(quantity=3)
    res = register(event, phone="+91 98765-43210")
    assert res.status_code == 201
    confirmation = client.get(f"/api/public/registrations/{res.json()['reg_code']}").json()
    assert confirmation["ticket_name"] == "General"
    assert "email" not in confirmation and "phone" not in confirmation
    page = client.get(f"/api/public/events/{event['slug']}").json()
    assert page["seats_left"] == 2
    assert register(event).status_code == 409  # same email again
    assert client.get(f"/api/public/events/{event['slug']}").json()["seats_left"] == 2  # seat given back


def test_last_seats_cannot_be_oversold(client, make_event, register):
    event = make_event(quantity=3)
    with ThreadPoolExecutor(10) as pool:
        codes = list(pool.map(lambda i: register(event, f"p{i}@example.com").status_code, range(10)))
    assert codes.count(201) == 3
    assert codes.count(409) == 7


def test_event_limit_applies_across_tickets(client, make_event, register):
    event = make_event(quantity=10, max_capacity=2)
    assert [register(event, f"p{i}@example.com").status_code for i in range(3)] == [201, 201, 409]


def test_same_email_registering_twice_at_once(client, make_event, register):
    event = make_event(quantity=10)
    with ThreadPoolExecutor(5) as pool:
        codes = list(pool.map(lambda _: register(event).status_code, range(5)))
    assert codes.count(201) == 1


def test_ticket_from_another_event_is_rejected(make_event, register):
    first, second = make_event(), make_event()
    assert register(first, ticket_id=second["ticket_id"]).status_code == 409


def test_registration_window_and_status(client, org, make_event, register):
    event = make_event()
    now = datetime.now(timezone.utc)
    ticket = {"id": event["ticket_id"], "name": "General", "quantity": 5}

    def window(start=None, end=None):
        body = {"tickets": [ticket], "reg_start": start and start.isoformat(), "reg_end": end and end.isoformat()}
        assert client.put(event["url"] + "/tickets", json=body, headers=org).status_code == 200
        return register(event).status_code

    assert window(start=now + timedelta(hours=1)) == 409
    assert window(end=now - timedelta(hours=1)) == 409
    assert window(start=now - timedelta(hours=1), end=now + timedelta(hours=1)) == 201

    act = lambda a: client.post(event["url"] + "/status", json={"action": a}, headers=org).status_code  # noqa: E731
    assert act("close") == 200
    assert register(event, "b@example.com").status_code == 409
    assert act("publish") == 200
    assert register(event, "b@example.com").status_code == 201
    assert act("unpublish") == 200
    assert register(event, "c@example.com").status_code == 404
    assert client.delete(event["url"], headers=org).status_code == 409  # has registrations


def test_empty_event_can_be_deleted(client, org, make_event):
    event = make_event()
    assert client.delete(event["url"], headers=org).status_code == 204
    assert client.get(event["url"], headers=org).status_code == 404


def test_custom_form_is_validated_on_the_server(client, org, make_event, register):
    event = make_event()
    fields = [
        NAME, EMAIL,
        {"id": "year", "label": "Year", "type": "dropdown", "required": True, "options": ["1st", "2nd"]},
        {"id": "diet", "label": "Diet", "type": "checkbox", "options": ["Veg", "Vegan"]},
        {"id": "age", "label": "Age", "type": "number"},
        {"id": "dob", "label": "Birthday", "type": "date"},
    ]
    assert client.put(event["url"] + "/form", json={"fields": fields}, headers=org).status_code == 200

    bad = register(event, email="nope", year="9th", diet=["Meat"], age="abc", dob="yesterday").json()["detail"]
    assert set(bad["fields"]) == {"email", "year", "diet", "age", "dob"}
    assert set(register(event, name="  ").json()["detail"]["fields"]) == {"name", "year"}
    assert register(event, year="1st", diet="Veg").status_code == 422
    assert register(event, year="1st", diet=["Vegan", "Veg"], age="20", sneaky="x").status_code == 201

    saved = client.get(event["url"] + "/participants", headers=org).json()[0]["answers"]
    assert saved["diet"] == {"label": "Diet", "value": ["Veg", "Vegan"]}
    assert saved["age"]["value"] == 20
    assert "sneaky" not in saved


def test_form_must_keep_name_and_email(client, org, make_event):
    url = make_event()["url"] + "/form"
    assert client.put(url, json={"fields": [NAME]}, headers=org).status_code == 422
    assert client.put(url, json={"fields": [NAME, {**EMAIL, "required": False}]}, headers=org).status_code == 422
    no_options = {"id": "x", "label": "X", "type": "radio"}
    assert client.put(url, json={"fields": [NAME, EMAIL, no_options]}, headers=org).status_code == 422


def test_ticket_editing_rules(client, org, make_event, register):
    event = make_event(quantity=5)
    for i in range(2):
        register(event, f"p{i}@example.com")
    url = event["url"] + "/tickets"
    save = lambda *tickets, **extra: client.put(url, json={"tickets": tickets, **extra}, headers=org)  # noqa: E731
    general = {"id": event["ticket_id"], "name": "General", "quantity": 5}
    vip = {"name": "VIP", "quantity": 2}

    assert save({**general, "quantity": 1}).status_code == 409  # fewer than already registered
    assert save(vip).status_code == 409  # removing a used ticket
    assert save(general, max_capacity=1).status_code == 409
    assert save(general, {"name": "general", "quantity": 1}).status_code == 422
    reordered = save(vip, general).json()
    assert [t["name"] for t in reordered["tickets"]] == ["VIP", "General"]
    assert reordered["total_registered"] == 2 and reordered["seats_left"] == 5
    assert [t["name"] for t in save(general).json()["tickets"]] == ["General"]


def test_participant_search_filters_and_csv(client, org, make_event, register):
    event = make_event()
    register(event, "asha@example.com", phone="9876543210")
    register(event, "ravi@example.com", name="=HYPERLINK(1)")
    url = event["url"] + "/participants"
    found = lambda **params: [p["email"] for p in client.get(url, params=params, headers=org).json()]  # noqa: E731

    assert found() == ["ravi@example.com", "asha@example.com"]
    assert found(q="ASHA") == ["asha@example.com"]
    assert found(q="98765") == ["asha@example.com"]
    assert found(ticket_id=999) == []
    assert found(date_to="2020-01-01") == []
    assert len(found(date_from="2020-01-01")) == 2

    res = client.get(url + "/export.csv", params={"q": "ravi"}, headers=org)
    rows = list(csv.reader(io.StringIO(res.content.decode("utf-8-sig"))))
    assert rows[0] == ["Registration ID", "Ticket", "Registered at", "Full name", "Email", "Phone"]
    assert len(rows) == 2
    assert rows[1][3] == "'=HYPERLINK(1)"  # can't run as a spreadsheet formula


def test_dashboard_counts(client, org, sign_up, make_event, register):
    register(make_event())
    make_event(publish=False)
    data = client.get("/api/dashboard", headers=org).json()
    assert (data["total_events"], data["active_events"], data["total_registrations"]) == (2, 1, 1)
    assert data["recent_registrations"][0]["ticket_name"] == "General"
    other = client.get("/api/dashboard", headers=sign_up("b@example.com")).json()
    assert other["total_events"] == other["total_registrations"] == 0
