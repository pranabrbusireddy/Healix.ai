"""
Supabase Client
Shared Supabase client for backend services that need direct table access.
"""

import os
from pathlib import Path
from dotenv import load_dotenv
from supabase import create_client, Client

# Load environment variables
backend_env = Path(__file__).resolve().parents[1] / '.env'
if backend_env.exists():
    load_dotenv(dotenv_path=backend_env)

_client: Client = None


def get_supabase_client() -> Client:
    """Get or create the shared Supabase client."""
    global _client
    if _client is not None:
        return _client

    url = os.getenv("SUPABASE_URL")
    if not url:
        print("Warning: SUPABASE_URL not set. Database operations will fail.")
        return None

    # Try service key first, then anon key
    for key_name in ["SUPABASE_SERVICE_KEY", "SUPABASE_ANON_KEY"]:
        candidate = os.getenv(key_name)
        if not candidate:
            continue
        try:
            _client = create_client(url, candidate)
            print(f"[SupabaseClient] Initialized with {key_name}")
            return _client
        except Exception as e:
            print(f"[SupabaseClient] Init with {key_name} failed: {e}")

    print("Warning: Could not initialize Supabase client with any available key.")
    return None
