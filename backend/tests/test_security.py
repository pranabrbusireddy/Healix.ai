"""Each test tries an attack that must fail, or the matching normal use that must work."""

import hashlib
import hmac
import sys
import time
from types import SimpleNamespace
from unittest.mock import MagicMock

import pytest
from fastapi.testclient import TestClient

import main
from middleware.auth import get_current_user
from services import signing
from services.whatsapp_service import WhatsAppService


def loaded_module(function):
    """main.py may load routes as routes.* or backend.routes.*; use the one it loaded."""
    return sys.modules[function.__module__]


stripe_routes = loaded_module(main.stripe_router.routes[0].endpoint)
stripe_service = loaded_module(stripe_routes.create_checkout_session)

ORG_A = {"id": "org-a", "stripe_customer_id": "cus_a", "stripe_subscription_id": "sub_a",
         "billing_status": "cancelled"}
OWNER_A = {"id": "user-a", "email": "a@clinic.test", "role": "org_owner", "org_id": "org-a"}


@pytest.fixture
def client():
    yield TestClient(main.app)
    main.app.dependency_overrides.clear()


def sign_in(user):
    main.app.dependency_overrides[get_current_user] = lambda: user


def fake_db(monkeypatch, module, rows):
    """A database that only returns rows whose columns match the filters."""
    class Query:
        def __init__(self): self.rows = rows
        def select(self, *_): return self
        def limit(self, *_): return self
        def eq(self, column, value):
            self.rows = [r for r in self.rows if r.get(column) == value]
            return self
        def execute(self): return SimpleNamespace(data=self.rows)

    db = SimpleNamespace(client=SimpleNamespace(table=lambda _: Query()))
    monkeypatch.setattr(module, "get_supabase_service", lambda: db)


# ---------------- Signed tokens ----------------

def test_pdf_token_works_for_its_own_prescription_only():
    token = WhatsAppService._generate_pdf_token("rx-1")
    assert WhatsAppService.verify_pdf_token("rx-1", token)
    assert not WhatsAppService.verify_pdf_token("rx-2", token)


def test_pdf_token_forged_with_public_key_is_rejected(client):
    expiry = int(time.time()) + 300
    forged = hmac.new(b"public-anon-key", f"rx-1:{expiry}".encode(), hashlib.sha256).hexdigest()
    response = client.get(f"/api/prescriptions/rx-1/pdf/public?token={expiry}.{forged}")
    assert response.status_code == 403


def test_expired_wrong_purpose_and_malformed_tokens_are_rejected():
    assert not signing.verify_token("a", "x", signing.create_token("a", "x", -1))
    assert not signing.verify_token("b", "x", signing.create_token("a", "x", 60))
    for bad in ("", ".", "abc", "123", "9999999999.", "9999999999.é", "²²²²²²²²²²²².aa", None):
        assert not signing.verify_token("a", "x", bad)


@pytest.mark.parametrize("secret", ["", "too-short"])
def test_signing_needs_a_strong_secret(monkeypatch, secret):
    monkeypatch.setenv("HEALIX_SIGNING_SECRET", secret)
    with pytest.raises(RuntimeError):
        signing.create_token("a", "x", 60)


# ---------------- Payments ----------------

@pytest.fixture
def stripe(monkeypatch):
    fake = MagicMock()
    fake.checkout.Session.create.return_value = SimpleNamespace(id="cs_1", url="https://stripe.test")
    fake.billing_portal.Session.create.return_value = SimpleNamespace(url="https://portal.test")
    monkeypatch.setattr(stripe_service, "stripe", fake)
    monkeypatch.setenv("STRIPE_SECRET_KEY", "test-only")
    fake_db(monkeypatch, stripe_routes, [ORG_A])
    return fake


def checkout(client, **overrides):
    return client.post("/api/stripe/create-checkout-session", json={
        "plan": "starter",
        "successUrl": "https://healix-clinicos.vercel.app/ok",
        "cancelUrl": "https://healix-clinicos.vercel.app/no", **overrides,
    })


def test_checkout_ignores_ids_sent_by_the_browser(client, stripe):
    sign_in(OWNER_A)
    response = checkout(client, userId="user-b", email="b@clinic.test", orgId="org-b")
    assert response.status_code == 200
    sent = stripe.checkout.Session.create.call_args.kwargs
    assert sent["customer"] == "cus_a"
    assert sent["metadata"]["org_id"] == "org-a"
    assert sent["metadata"]["user_id"] == "user-a"


def test_checkout_charges_the_advertised_rupee_price(client, stripe):
    sign_in(OWNER_A)
    assert checkout(client).status_code == 200
    price = stripe.checkout.Session.create.call_args.kwargs["line_items"][0]["price_data"]
    assert (price["currency"], price["unit_amount"]) == ("inr", 99900)


def test_checkout_rejects_unknown_plan_and_second_subscription(client, stripe, monkeypatch):
    sign_in(OWNER_A)
    assert checkout(client, plan="free").status_code == 422
    fake_db(monkeypatch, stripe_routes, [{**ORG_A, "billing_status": "active"}])
    assert checkout(client).status_code == 409
    stripe.checkout.Session.create.assert_not_called()


def test_portal_opens_own_customer_only(client, stripe):
    sign_in(OWNER_A)
    url = "/api/stripe/create-portal-session"
    ok = client.post(url, json={"userId": "user-b", "returnUrl": "https://healix.ai/billing"})
    assert ok.status_code == 200
    assert stripe.billing_portal.Session.create.call_args.kwargs["customer"] == "cus_a"
    assert client.post(url, json={"returnUrl": "https://evil.test"}).status_code == 400


def test_cannot_see_or_cancel_another_clinics_subscription(client, stripe):
    sign_in(OWNER_A)
    cancel = "/api/stripe/cancel-subscription"
    assert client.post(cancel, json={"subscriptionId": "sub_b"}).status_code == 404
    assert client.get("/api/stripe/subscription/sub_b").status_code == 404
    stripe.Subscription.modify.assert_not_called()
    stripe.Subscription.retrieve.assert_not_called()

    stripe.Subscription.modify.return_value = SimpleNamespace(
        id="sub_a", status="active", cancel_at_period_end=True, current_period_end=1)
    assert client.post(cancel, json={"subscriptionId": "sub_a"}).status_code == 200


def test_cannot_read_another_clinics_checkout_session(client, stripe):
    sign_in(OWNER_A)
    session = SimpleNamespace(
        id="cs", status="complete", payment_status="paid", customer="cus", mode="subscription",
        subscription=None, amount_total=1, currency="usd", metadata={"org_id": "org-b"})
    stripe.checkout.Session.retrieve.return_value = session
    assert client.get("/api/stripe/verify-session/cs").status_code == 404
    session.metadata = {"org_id": "org-a"}
    assert client.get("/api/stripe/verify-session/cs").status_code == 200


def test_staff_and_signed_out_visitors_cannot_use_billing(client, stripe):
    assert checkout(client).status_code == 401
    sign_in({**OWNER_A, "role": "staff"})
    assert checkout(client).status_code == 403


# ---------------- Rate limits ----------------

def test_each_visitor_has_their_own_limit_and_cannot_fake_an_address(monkeypatch):
    from middleware.rate_limiter import client_address
    request = SimpleNamespace(headers={"CF-Connecting-IP": "1.2.3.4"}, client=SimpleNamespace(host="10.0.0.1"))
    monkeypatch.delenv("RENDER", raising=False)
    assert client_address(request) == "10.0.0.1"
    monkeypatch.setenv("RENDER", "true")
    assert client_address(request) == "1.2.3.4"
