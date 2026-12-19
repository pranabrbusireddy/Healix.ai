import os
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

# Fake values, set first so a developer's real .env can't be used by tests
for name in (
    "SUPABASE_URL", "SUPABASE_ANON_KEY", "SUPABASE_SERVICE_KEY", "GEMINI_API_KEY",
    "SMTP_HOST", "STRIPE_SECRET_KEY", "STRIPE_WEBHOOK_SECRET",
):
    os.environ[name] = ""
os.environ["SUPABASE_ANON_KEY"] = "public-anon-key"
os.environ["PUBLIC_URL"] = "https://api.example.test"
os.environ["HEALIX_SIGNING_SECRET"] = "test-signing-secret-" + "x" * 32
