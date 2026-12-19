"""After-call saving, email, and Stripe's billing updates, with no outside services."""

import asyncio
import sys
from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock

import pytest
from fastapi.testclient import TestClient

import main
from services import call_service, email_service, gemini_live_bridge, whatsapp_service

stripe_routes = sys.modules[main.stripe_router.routes[0].endpoint.__module__]


def finish(monkeypatch, patient):
    db = MagicMock()
    db.save_patient_inquiry = AsyncMock(return_value={"id": "inq-1"})
    db.save_call_log = AsyncMock(return_value={"id": "call-1"})
    for name in ("mark_email_sent", "log_email_sent", "update_call_quality_score"):
        setattr(db, name, AsyncMock())
    email = MagicMock()
    email.send_patient_inquiry_notification.return_value = {"success": True, "message_id": "m"}
    monkeypatch.setattr(call_service, "get_supabase_service", lambda: db)
    monkeypatch.setattr(call_service, "get_email_service", lambda: email)
    monkeypatch.setattr(call_service, "score_call_quality", AsyncMock(return_value={"professionalism": 90}))
    location = SimpleNamespace(location_id="loc", org_id="org", display_name="Clinic",
                               notification_email="c@clinic.test", maya_number="+911")
    bridge = MagicMock(transcript=[{"role": "user", "text": "hi"}])
    bridge.extract_patient_data = AsyncMock(return_value=patient)
    asyncio.run(call_service.finish_call(location, bridge, "call-x", "+912", 30))
    return db, email


def test_finished_call_is_saved_emailed_and_scored(monkeypatch):
    db, email = finish(monkeypatch, {"firstName": "Asha", "preferredLanguage": "te"})
    assert db.save_patient_inquiry.call_args.kwargs["preferred_language"] == "te"
    assert db.save_call_log.call_args.kwargs["patient_data_collected"] is True
    email.send_patient_inquiry_notification.assert_called_once()
    db.mark_email_sent.assert_awaited_once_with("inq-1")
    db.update_call_quality_score.assert_awaited_once()


def test_call_without_patient_details_is_still_logged(monkeypatch):
    db, email = finish(monkeypatch, None)
    db.save_patient_inquiry.assert_not_called()
    email.send_patient_inquiry_notification.assert_not_called()
    db.save_call_log.assert_awaited_once()


def test_specialty_prompt_includes_the_transcript(monkeypatch):
    client = MagicMock()
    client.models.generate_content = MagicMock(
        return_value=SimpleNamespace(text='{"firstName": "Asha", "phone": "98765"}'))
    monkeypatch.setattr(gemini_live_bridge.genai, "Client", lambda **_: client)
    monkeypatch.setenv("GEMINI_API_KEY", "test-only")
    bridge = gemini_live_bridge.GeminiLiveBridge(
        "loc", "hi", extraction_prompt_template='Return {"firstName": ""}')
    bridge.transcript = [{"role": "user", "text": "My name is Asha", "timestamp": ""}]
    data = asyncio.run(bridge.extract_patient_data())
    assert "My name is Asha" in str(client.models.generate_content.call_args)
    assert data["phoneNumber"] == "98765"


def test_email_uses_encrypted_smtp(monkeypatch):
    for key, value in {"SMTP_HOST": "smtp.test", "SMTP_PORT": "587", "SMTP_USERNAME": "u",
                       "SMTP_PASSWORD": "p", "EMAIL_FROM": "Healix <hi@healix.test>"}.items():
        monkeypatch.setenv(key, value)
    server = MagicMock()
    monkeypatch.setattr(email_service.smtplib, "SMTP", lambda *a, **k: server)
    service = email_service.EmailService()
    sent = service.send_patient_inquiry_notification(
        clinic_name="<b>A</b>", clinic_email="c@clinic.test", patient_data={"firstName": None},
        call_metadata={"callSource": "phone", "duration": 5})
    assert sent["success"]
    assert service.send_verification_email("p@clinic.test", "123456")["success"]
    names = [c[0] for c in server.method_calls]
    assert names.index("starttls") < names.index("login") < names.index("send_message")


def test_email_and_whatsapp_never_claim_to_send_when_not_connected(monkeypatch):
    monkeypatch.setenv("SMTP_HOST", "")
    assert not email_service.EmailService().send_verification_email("a@b.test", "1")["success"]
    assert not whatsapp_service.WhatsAppService().send_text_message("+1", "+2", "hi")["success"]


@pytest.mark.parametrize("event, data, expected", [
    ("checkout.session.completed", {"mode": "subscription", "payment_status": "paid", "customer": "cus",
     "subscription": "sub", "metadata": {"org_id": "org", "tier": "starter"}},
     {"billing_plan": "starter", "billing_status": "active"}),
    ("checkout.session.completed", {"mode": "subscription", "payment_status": "unpaid",
     "metadata": {"org_id": "org", "tier": "starter"}}, None),
    ("customer.subscription.updated", {"subscription_id": "sub", "status": "canceled"},
     {"billing_status": "cancelled"}),
    ("customer.subscription.deleted", {"subscription_id": "sub"},
     {"billing_plan": "free", "billing_status": "cancelled"}),
    ("invoice.payment_failed", {"subscription": "sub"}, {"billing_status": "past_due"}),
])
def test_stripe_events_update_the_clinic(monkeypatch, event, data, expected):
    db = MagicMock()
    monkeypatch.setattr(stripe_routes, "get_supabase_service", lambda: db)
    monkeypatch.setattr(stripe_routes, "handle_webhook_event", lambda *_: {"event_type": event, "data": data})
    response = TestClient(main.app).post("/api/stripe/webhook", content=b"{}",
                                         headers={"Stripe-Signature": "x"})
    assert response.status_code == 200
    update = db.client.table.return_value.update
    if expected is None:
        update.assert_not_called()
    else:
        assert expected.items() <= update.call_args.args[0].items()
