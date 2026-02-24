#!/usr/bin/env python3
"""
Environment Configuration Checker
Validates all required environment variables are set for Healix.ai backend
"""

import os
import sys
from pathlib import Path
from dotenv import load_dotenv

# Load .env file
env_path = Path(__file__).parent.parent / '.env'
if env_path.exists():
    load_dotenv(dotenv_path=env_path)
    print(f"Loaded .env from {env_path}\n")
else:
    print(f"No .env file found at {env_path}")
    print("   Create one from .env.example\n")

# Required environment variables
REQUIRED_VARS = {
    # Gemini API
    'GEMINI_API_KEY': {
        'description': 'Google Gemini API key for voice agent',
        'example': 'AIza...',
        'validation': lambda v: v.startswith('AIza') or v.startswith('...'),
    },

    # Supabase
    'SUPABASE_URL': {
        'description': 'Supabase project URL',
        'example': 'https://xxxxx.supabase.co',
        'validation': lambda v: v.startswith('https://') and 'supabase' in v,
    },
    'SUPABASE_ANON_KEY': {
        'description': 'Supabase anonymous (public) key',
        'example': 'eyJhbGciOiJIUzI1NiIs...',
        'validation': lambda v: v.startswith('eyJ') and len(v) > 100,
    },

    # Twilio
    'TWILIO_ACCOUNT_SID': {
        'description': 'Twilio Account SID',
        'example': 'ACxxxxxxxxxxxxxxxxxxxxx',
        'validation': lambda v: v.startswith('AC') and len(v) == 34,
    },
    'TWILIO_AUTH_TOKEN': {
        'description': 'Twilio Auth Token',
        'example': 'your_auth_token',
        'validation': lambda v: len(v) == 32,
    },

    # SendGrid
    'SENDGRID_API_KEY': {
        'description': 'SendGrid API key for email notifications',
        'example': 'SG.xxxxxxxxxxxxxxxxxxxxx',
        'validation': lambda v: v.startswith('SG.'),
    },
    'SENDGRID_FROM_EMAIL': {
        'description': 'Verified sender email for notifications',
        'example': 'noreply@healix.ai',
        'validation': lambda v: '@' in v,
    },
}

# Optional environment variables
OPTIONAL_VARS = {
    'SUPABASE_SERVICE_KEY': {
        'description': 'Supabase service role key (bypasses RLS)',
        'default': '(uses anon key fallback)',
    },
    'BCRYPT_SALT_ROUNDS': {
        'description': 'Bcrypt salt rounds for password hashing',
        'default': '12',
    },
    'SESSION_EXPIRY_HOURS': {
        'description': 'Session expiration time in hours',
        'default': '24',
    },
    'DEBUG': {
        'description': 'Enable debug mode',
        'default': 'false',
    },
    'PORT': {
        'description': 'Backend server port',
        'default': '8000',
    },
    'HOST': {
        'description': 'Backend server host',
        'default': '0.0.0.0',
    },
    'PUBLIC_URL': {
        'description': 'Public URL for production (for webhooks)',
        'default': 'http://localhost:8000',
    },
}


def check_required_vars():
    """Check all required environment variables"""
    print("=" * 70)
    print("REQUIRED ENVIRONMENT VARIABLES")
    print("=" * 70)

    all_present = True
    all_valid = True

    for var_name, var_info in REQUIRED_VARS.items():
        value = os.getenv(var_name)

        if not value:
            print(f"\n  {var_name}")
            print(f"   Description: {var_info['description']}")
            print(f"   Example: {var_info['example']}")
            print(f"   Status: NOT SET")
            all_present = False
            continue

        is_valid = var_info['validation'](value)

        if is_valid:
            if 'KEY' in var_name or 'TOKEN' in var_name:
                display_value = value[:10] + '...' + value[-4:] if len(value) > 14 else value[:4] + '...'
            else:
                display_value = value

            print(f"\n  {var_name}")
            print(f"   Value: {display_value}")
        else:
            print(f"\n  {var_name}")
            print(f"   Value: {value[:20]}...")
            print(f"   Status: SET BUT INVALID")
            print(f"   Expected: {var_info['example']}")
            all_valid = False

    return all_present and all_valid


def check_optional_vars():
    """Check optional environment variables"""
    print("\n\n" + "=" * 70)
    print("OPTIONAL ENVIRONMENT VARIABLES")
    print("=" * 70)

    for var_name, var_info in OPTIONAL_VARS.items():
        value = os.getenv(var_name)

        if value:
            print(f"\n  {var_name}")
            if 'KEY' in var_name or 'SECRET' in var_name:
                display_value = value[:10] + '...' if len(value) > 10 else value
                print(f"   Value: {display_value}")
            else:
                print(f"   Value: {value}")
        else:
            print(f"\n  {var_name}")
            print(f"   Description: {var_info['description']}")
            print(f"   Default: {var_info['default']}")


def test_supabase_connection():
    """Test Supabase connection"""
    print("\n\n" + "=" * 70)
    print("SUPABASE CONNECTION TEST")
    print("=" * 70)

    url = os.getenv('SUPABASE_URL')
    key = os.getenv('SUPABASE_ANON_KEY')

    if not url or not key:
        print("\n  Cannot test - SUPABASE_URL or SUPABASE_ANON_KEY not set")
        return False

    try:
        from supabase import create_client

        client = create_client(url, key)

        # Test by querying organizations table
        result = client.table('organizations').select('id, name').limit(5).execute()

        print(f"\n  Supabase connected successfully")
        print(f"   URL: {url}")

        if result.data:
            print(f"   Organizations found: {len(result.data)}")
            for org in result.data:
                print(f"     - {org['name']}")
        else:
            print(f"   No organizations found yet (run migration SQL)")

        # Check all required tables exist
        tables_to_check = [
            'organizations', 'clinic_locations', 'users',
            'patient_inquiries', 'call_logs', 'voice_flow_configs',
            'security_logs', 'chat_logs', 'email_logs'
        ]

        print(f"\n   Table check:")
        all_tables_ok = True
        for table in tables_to_check:
            try:
                res = client.table(table).select('id').limit(1).execute()
                print(f"     {table}")
            except Exception as e:
                print(f"     {table} - {e}")
                all_tables_ok = False

        if not all_tables_ok:
            print(f"\n   Some tables missing. Run migration 004_saas_multi_tenant.sql.")

        return True

    except Exception as e:
        print(f"\n  Supabase connection failed: {str(e)}")
        return False


def main():
    """Main function"""
    print("\n")
    print("=" * 68)
    print("   HEALIX.AI ENVIRONMENT CHECKER")
    print("=" * 68)
    print()

    required_ok = check_required_vars()
    check_optional_vars()

    if required_ok:
        supabase_ok = test_supabase_connection()
    else:
        supabase_ok = False

    # Summary
    print("\n\n" + "=" * 70)
    print("SUMMARY")
    print("=" * 70)

    if required_ok:
        print("\n  All required environment variables are set and valid")
    else:
        print("\n  Some required environment variables are missing or invalid")
        print("   Review the output above and update your .env file")

    print("\nConnection Tests:")
    print(f"  Supabase: {'Connected' if supabase_ok else 'Failed'}")

    print("\n" + "=" * 70)

    if required_ok and supabase_ok:
        print("\n  Environment configuration is complete!")
        print("   You can now run: uvicorn main:app --reload")
        return 0
    else:
        print("\n  Please fix the issues above before deploying")
        return 1


if __name__ == '__main__':
    sys.exit(main())
