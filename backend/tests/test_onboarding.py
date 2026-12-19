"""Sign-up and onboarding, run against a small in-memory database."""

from types import SimpleNamespace

import pytest
from fastapi.testclient import TestClient

import main
from middleware.auth import get_current_user
from test_security import loaded_module

onboarding = loaded_module(main.onboarding_router.routes[0].endpoint)
registration = loaded_module(main.registration_router.routes[0].endpoint)

OWNER = {"auth_id": "u-a", "role": "org_owner", "org_id": "org-a"}


class Db:
    """Keeps rows in lists; supports the few query shapes these routes use."""
    def __init__(self, **tables):
        self.tables, self.fail_on, self.client = tables, None, self

    def table(self, name):
        return Query(self, name)

    async def create_organization(self, **row):
        return self.table("organizations").insert({"id": f"org-{row['slug']}", **row}).execute().data[0]

    async def create_clinic_location(self, **row):
        return self.table("clinic_locations").insert({"id": f"loc-{row['org_id']}", "is_active": True, **row}).execute().data[0]

    async def update_clinic_location(self, location_id, org_id, updates):
        self.table("clinic_locations").update(updates).eq("id", location_id).eq("org_id", org_id).execute()


class Query:
    def __init__(self, db, name):
        self.db, self.name, self.filters, self.action = db, name, [], lambda rows: rows

    def select(self, *_): return self

    def eq(self, column, value):
        self.filters.append((column, value))
        return self

    def insert(self, row):
        def run(_):
            if self.db.fail_on == self.name:
                raise RuntimeError("insert failed")
            self.db.tables.setdefault(self.name, []).append(row)
            return [row]
        self.action = run
        return self

    def update(self, values):
        self.action = lambda rows: [r.update(values) or r for r in rows]
        return self

    def delete(self):
        def run(rows):
            self.db.tables[self.name] = [r for r in self.db.tables.get(self.name, []) if r not in rows]
            return rows
        self.action = run
        return self

    def execute(self):
        rows = [r for r in self.db.tables.get(self.name, []) if all(r.get(c) == v for c, v in self.filters)]
        return SimpleNamespace(data=self.action(rows))


@pytest.fixture
def db(monkeypatch):
    db = Db(
        organizations=[{"id": "org-a", "status": "pending_setup"}, {"id": "org-b"}],
        clinic_locations=[{"id": "loc-a", "org_id": "org-a", "is_active": True},
                          {"id": "loc-b", "org_id": "org-b", "is_active": True}],
        specialty_configs=[{"specialty_key": "dental", "is_active": True}],
    )
    db.voice = []
    voice = SimpleNamespace(save_voice_config=lambda **kw: db.voice.append(kw) or True)
    for module in (onboarding, registration):
        monkeypatch.setattr(module, "get_supabase_service", lambda: db)
        monkeypatch.setattr(module, "get_voice_config_service", lambda: voice)
    return db


@pytest.fixture
def client():
    yield TestClient(main.app)
    main.app.dependency_overrides.clear()


def finish(client, user=OWNER, location="loc-a", voice=None, **details):
    main.app.dependency_overrides[get_current_user] = lambda: user
    return client.post("/api/onboarding/complete", json={
        "orgId": "org-a", "locationId": location,
        "voiceConfig": {"systemInstruction": "x" * 120, "supportedLanguages": ["en", "te"], **(voice or {})},
        "clinicDetails": {"phone": "098765 43210", "phoneLine": "jio", "city": "Hyderabad",
                          "state": "Telangana", "numLocations": 2, **details},
    })


def test_finishing_setup_saves_everything(client, db):
    assert finish(client).status_code == 200
    assert db.tables["clinic_locations"][0]["phone"] == "+919876543210"
    assert db.tables["organizations"][0] | {"status": "active", "city": "Hyderabad"} == db.tables["organizations"][0]
    assert db.tables["onboarding_events"][0]["details"]["phoneLine"] == "jio"
    assert db.voice[0]["config"]["supportedLanguages"] == ["en", "te"]


def test_cannot_overwrite_another_clinics_script(client, db):
    assert finish(client, location="loc-b").status_code == 404
    assert db.voice == []


def test_staff_cannot_finish_setup(client, db):
    assert finish(client, user={**OWNER, "role": "staff"}).status_code == 403


@pytest.mark.parametrize("bad", [{"phone": "12345"}, {"phoneLine": "fax"}, {"city": ""},
                                 {"voice": {"supportedLanguages": ["xx"]}}, {"voice": {"voiceName": "Bob"}}])
def test_bad_details_are_rejected(client, db, bad):
    assert finish(client, **bad).status_code == 422
    assert db.voice == []


@pytest.mark.parametrize("phone", ["+91 98765 43210", "9876543210", "09876543210", "040-2345 6789"])
def test_indian_numbers_are_accepted(phone):
    assert onboarding.normalize_indian_phone(phone).startswith("+91")


class AuthApi:
    """Stands in for Supabase's admin user API."""
    users = []
    async def __aenter__(self): return self
    async def __aexit__(self, *_): pass

    async def post(self, *_, json, **__):
        AuthApi.users.append(json["email"])
        return SimpleNamespace(status_code=200, json=lambda: {"id": json["email"]})

    async def delete(self, url, **_):
        AuthApi.users.remove(url.rsplit("/", 1)[1])


@pytest.fixture
def register(client, db, monkeypatch):
    AuthApi.users = []
    monkeypatch.setenv("SUPABASE_URL", "https://db.test")
    monkeypatch.setenv("SUPABASE_SERVICE_KEY", "key")
    monkeypatch.setattr(registration, "httpx", SimpleNamespace(AsyncClient=AuthApi))
    monkeypatch.setattr(registration.limiter, "enabled", False)
    return lambda **kw: client.post("/api/register", json={
        "email": "a@x.test", "password": "secret123", "firstName": "A", "lastName": "B",
        "clinicName": "City Dental", "specialty": "dental", **kw})


def test_two_clinics_can_share_a_name(register, db):
    assert register().status_code == 200
    assert register(email="b@x.test").status_code == 200
    assert register(email="c@x.test", clinicName="సిటీ డెంటల్").status_code == 200
    assert len(db.tables["users"]) == 3


def test_failed_signup_leaves_nothing_behind(register, db):
    db.fail_on = "users"
    assert register().status_code == 500
    assert AuthApi.users == [] and len(db.tables["organizations"]) == 2
    db.fail_on = None
    assert register().status_code == 200


def test_unknown_specialty_is_rejected_before_creating_anything(register):
    assert register(specialty="magic").status_code == 400
    assert AuthApi.users == []
