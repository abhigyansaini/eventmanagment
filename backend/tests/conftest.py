"""Every test run uses a temporary database and upload folder, never the real ones."""

import os
import tempfile

_tmp = tempfile.mkdtemp(prefix="eventhub-tests-")
os.environ["DATABASE_URL"] = f"sqlite:///{_tmp.replace(os.sep, '/')}/test.db"
os.environ["UPLOAD_DIR"] = f"{_tmp}/uploads"
os.environ["JWT_SECRET"] = "secret-used-only-by-the-tests-0123456789"
os.environ["SMTP_HOST"] = ""

from datetime import date, timedelta  # noqa: E402

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

from app.database import Base, engine  # noqa: E402
from app.main import app  # noqa: E402


@pytest.fixture
def client():
    Base.metadata.drop_all(engine)
    Base.metadata.create_all(engine)
    return TestClient(app)


@pytest.fixture
def sign_up(client):
    def _sign_up(email="org@example.com"):
        data = {"name": f"Org {email}", "email": email, "phone": "9999999999", "password": "password1"}
        token = client.post("/api/auth/signup", data=data).json()["access_token"]
        return {"Authorization": f"Bearer {token}"}

    return _sign_up


@pytest.fixture
def org(sign_up):
    """Login headers for the main test organization."""
    return sign_up()


def event_body(**changes):
    body = {
        "name": "TechFest 2027",
        "category": "Workshop",
        "event_date": str(date.today() + timedelta(days=30)),
        "start_time": "10:00",
        "end_time": "17:00",
        "venue": "Main Hall",
    }
    return {**body, **changes}


@pytest.fixture
def make_event(client, org):
    """Create an event, published with one ticket type unless told otherwise."""

    def _make(quantity=5, publish=True, max_capacity=None, headers=None, **changes):
        headers = headers or org
        event = client.post("/api/events", json=event_body(**changes), headers=headers).json()
        url = f"/api/events/{event['id']}"
        settings = {"tickets": [{"name": "General", "quantity": quantity}], "max_capacity": max_capacity}
        tickets = client.put(f"{url}/tickets", json=settings, headers=headers).json()
        if publish:
            assert client.post(f"{url}/status", json={"action": "publish"}, headers=headers).status_code == 200
        return {"url": url, "slug": event["slug"], "ticket_id": tickets["tickets"][0]["id"]}

    return _make


@pytest.fixture
def register(client):
    def _register(event, email="a@example.com", ticket_id=None, **answers):
        return client.post(
            f"/api/public/events/{event['slug']}/register",
            json={
                "ticket_category_id": ticket_id or event["ticket_id"],
                "answers": {"name": "Asha", "email": email, **answers},
            },
        )

    return _register
