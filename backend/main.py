from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from dotenv import load_dotenv
import os
import sys
import logging

# ---- Environment ----
load_dotenv()

# ---- Logging ----
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)
logger = logging.getLogger("healix")

# ---- Path setup (allows running from backend/ or project root) ----
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

try:
    from backend.routes.stripe_routes import router as stripe_router
    from backend.routes.twilio_routes import router as twilio_router
    from backend.routes.registration_routes import router as registration_router
    from backend.routes.org_routes import router as org_router
    from backend.routes.admin_routes import router as admin_router
    from backend.routes.onboarding_routes import router as onboarding_router
    from backend.routes.verification_routes import router as verification_router
    from backend.routes.prescription_routes import router as prescription_router
    from backend.routes.whatsapp_routes import router as whatsapp_router
    from backend.routes.analytics_routes import router as analytics_router
except ImportError:
    from routes.stripe_routes import router as stripe_router
    from routes.twilio_routes import router as twilio_router
    from routes.registration_routes import router as registration_router
    from routes.org_routes import router as org_router
    from routes.admin_routes import router as admin_router
    from routes.onboarding_routes import router as onboarding_router
    from routes.verification_routes import router as verification_router
    from routes.prescription_routes import router as prescription_router
    from routes.whatsapp_routes import router as whatsapp_router
    from routes.analytics_routes import router as analytics_router


# ---- Rate Limiting ----
try:
    from backend.middleware.rate_limiter import limiter
except ImportError:
    from middleware.rate_limiter import limiter

from slowapi import _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded
from slowapi.middleware import SlowAPIMiddleware

# ---- App ----
app = FastAPI(title="Healix.ai API", version="3.0.0")
app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)
app.add_middleware(SlowAPIMiddleware)

# ---- CORS ----
ALLOWED_ORIGINS = [
    "https://healix.ai",
    "https://www.healix.ai",
    "https://healix-clinicos.vercel.app",
    "https://healixdental.vercel.app",
]

# Include localhost origins only in development
if os.getenv("ENVIRONMENT", "development") == "development":
    ALLOWED_ORIGINS += [
        "http://localhost:5173",
        "http://localhost:3000",
        "http://localhost:3001",
        "http://localhost:3002",
    ]

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type", "X-Requested-With", "Accept"],
)

# ---- Routers ----
app.include_router(stripe_router)
app.include_router(twilio_router, prefix="/api")
app.include_router(registration_router, prefix="/api")
app.include_router(org_router, prefix="/api")
app.include_router(admin_router, prefix="/api")
app.include_router(onboarding_router, prefix="/api")
app.include_router(verification_router, prefix="/api")
app.include_router(prescription_router, prefix="/api")
app.include_router(whatsapp_router, prefix="/api")
app.include_router(analytics_router, prefix="/api")

# ---- Health / Root ----

@app.get("/")
def read_root():
    return {"status": "Healix.ai API Running", "version": "3.0.0"}


@app.get("/health")
def health_check():
    """Global health check — returns simple status only."""
    from config.clinic_config import check_environment

    env_status = check_environment()
    all_ok = all(env_status.values())

    return {"status": "healthy" if all_ok else "degraded"}


# ---- Startup logging ----

@app.on_event("startup")
async def startup():
    from config.clinic_config import get_missing_env_vars

    missing = get_missing_env_vars()
    if missing:
        logger.warning(f"Missing environment variables: {', '.join(missing)}")
    else:
        logger.info("All required environment variables are set")

    logger.info("Healix.ai API started")
